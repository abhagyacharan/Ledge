import { z } from "zod";
import { isIsoDate } from "@/lib/dates";
import { moveOffWeekend } from "./resolve";
import {
  describeBasics,
  draftTaskSchema,
  MAX_ESTIMATE,
  MAX_NOTES,
  MAX_SUBTASKS,
  MAX_TASK_TITLE,
  MIN_ESTIMATE,
  type DraftTask,
  type PlanBasics,
} from "./schema";

/**
 * "Ask Ledge to change this" (docs/specs/plans-redesign.md §5, §7): Easier, Harder, Split in two or
 * Shorter for one task. Only that task (title, notes, subtasks, estimate, date, phase name), the
 * plan's basics and its goal are sent: nothing from other tasks, other plans, money or the journal.
 * The reply is held to the same caps as a plan: a split makes exactly two tasks and the others
 * one, dates stay inside the plan, estimates are 5 to 240 minutes, at most 5 subtasks, titles 1 to
 * 200 characters (a review card's limit; a saved task allows 500). Pure, so it is unit tested.
 */

export const CHANGE_KINDS = ["easier", "harder", "split", "shorter"] as const;
export type ChangeKind = (typeof CHANGE_KINDS)[number];

/** The chip words, in the order the chips show. */
export const CHANGE_LABELS: Record<ChangeKind, string> = {
  easier: "Easier",
  harder: "Harder",
  split: "Split in two",
  shorter: "Shorter",
};

/** How many tasks each kind gives back. */
export const CHANGE_COUNT: Record<ChangeKind, number> = {
  easier: 1,
  harder: 1,
  split: 2,
  shorter: 1,
};

/** A repeating task is one practice: it can be made easier, harder or shorter, not split. */
export const NO_SPLIT_REPEAT = "A repeating task can't be split. Try Easier or Shorter.";

// ---------------------------------------------------------------------------------------------
// The model's reply (strict mode; every field present, null for "not said")

export const modelChangeTask = z.object({
  title: z.string(),
  notes: z.string().nullable(),
  dueDate: z.string().nullable(),
  estimateMinutes: z.number().nullable(),
  subtasks: z.array(z.string()),
});
export const modelChange = z.object({ tasks: z.array(modelChangeTask) });
export type ModelChange = z.infer<typeof modelChange>;
export type ModelChangeTask = z.infer<typeof modelChangeTask>;

const str = { type: "string" } as const;
const strOrNull = { type: ["string", "null"] } as const;

export const CHANGE_JSON_SCHEMA = {
  type: "object",
  properties: {
    tasks: {
      type: "array",
      description: "The replacement: exactly two tasks for a split, otherwise exactly one.",
      items: {
        type: "object",
        properties: {
          title: str,
          notes: strOrNull,
          dueDate: strOrNull,
          estimateMinutes: { type: ["integer", "null"] },
          subtasks: {
            type: "array",
            description: `At most ${MAX_SUBTASKS} short steps; empty when it has none.`,
            items: str,
          },
        },
        required: ["title", "notes", "dueDate", "estimateMinutes", "subtasks"],
        additionalProperties: false,
      },
    },
  },
  required: ["tasks"],
  additionalProperties: false,
} as const;

// ---------------------------------------------------------------------------------------------
// The prompt (fixed; the request's facts go in the user message)

export const CHANGE_SYSTEM_PROMPT = `You rewrite one task of a person's plan in Ledge, their personal task list. You are given the plan's goal, its first and last day, the time they can give, the task, and the change they asked for.

The changes:
- easier: a gentler version of the same step for someone who finds it hard: a smaller piece, simpler steps, usually less time. Return one task.
- harder: a stretch version of the same step: more depth or a real challenge, still doable in one sitting. Return one task.
- split: exactly two tasks that together do the same work, in the order to do them. The second is due on the same day as the first or later. Their estimates add up to about the original. Return two tasks.
- shorter: the same aim in less time, about half the estimate or less. Return one task.

Each task:
- title: concrete and doable in one sitting, starting with a verb, first letter capital, under 100 characters.
- notes: how to do it, then why it matters for the goal, in at most ${MAX_NOTES} characters; or null.
- dueDate: YYYY-MM-DD between the plan's first and last day; keep the task's own date unless the change needs another; null when the task has no date.
- estimateMinutes: whole minutes from ${MIN_ESTIMATE} to ${MAX_ESTIMATE}, fitted to the time they can give each day; or null.
- subtasks: up to ${MAX_SUBTASKS} short steps when the task has steps; otherwise an empty list. A repeating task has none.

Never give a web address. Plain words, no emoji.`;

export type ChangeContext = { today: string; weekday: string; timeZone: string };

export type ChangeRequest = {
  kind: ChangeKind;
  goal: string;
  basics: PlanBasics | null;
  /** The plan's first and last day. */
  start: string;
  end: string;
  /** The task's phase name, or null when it has none. */
  phaseName: string | null;
  task: Pick<
    DraftTask,
    "title" | "notes" | "subtasks" | "estimateMinutes" | "dueDate" | "repeat" | "milestone"
  >;
};

/** The user message: the goal, the plan's dates and time, the change, and this one task only. */
export function buildChangeMessage(c: ChangeContext, request: ChangeRequest): string {
  const time = request.basics ? describeBasics(request.basics).time : "not said";
  const task = {
    title: request.task.title,
    notes: request.task.notes || null,
    subtasks: request.task.subtasks,
    estimateMinutes: request.task.estimateMinutes,
    dueDate: request.task.dueDate,
    phase: request.phaseName,
    repeats: request.task.repeat !== "none",
    milestone: request.task.milestone,
  };
  return `Context:\n${JSON.stringify({ today: c.today, weekday: c.weekday, timeZone: c.timeZone })}\n\nTheir goal:\n"""${request.goal}"""\n\nPlan: first day ${request.start}, last day ${request.end}\nTime they can give: ${time}\n\nChange asked: ${request.kind}\n\nThe task:\n${JSON.stringify(task)}`;
}

// ---------------------------------------------------------------------------------------------
// The resolver

const clean = (text: string, max: number) => text.replace(/\s+/g, " ").trim().slice(0, max).trim();

const clampEstimate = (minutes: number) =>
  Math.min(MAX_ESTIMATE, Math.max(MIN_ESTIMATE, Math.round(minutes)));

/** A key for the second part of a split: the original's with "s2" (or s3...), never one taken. */
export function splitKey(key: string, taken: Iterable<string> = []): string {
  const used = new Set(taken);
  used.add(key);
  for (let n = 2; n < 100; n++) {
    const suffix = `s${n}`;
    const candidate = `${key.slice(0, 20 - suffix.length)}${suffix}`;
    if (!used.has(candidate)) return candidate;
  }
  return `${key.slice(0, 16)}s${Date.now() % 1000}`;
}

export type ChangeWindow = {
  kind: ChangeKind;
  original: DraftTask;
  /** The plan's first and last day: every date is held inside them. */
  start: string;
  end: string;
  weekdaysOnly?: boolean;
  /** Keys already used in the review, so the second part of a split gets a fresh one. */
  takenKeys?: Iterable<string>;
};

/**
 * The replacement tasks for one change, or null when the reply cannot be used (a split that is
 * not two tasks, or no task with a title). What the reply cannot change stays as it was: the
 * phase, the priority, the repeat, and (on the last part) the milestone.
 */
export function resolveChange(reply: ModelChange, window: ChangeWindow): DraftTask[] | null {
  const { kind, original, start, end } = window;
  const repeats = original.repeat !== "none";
  if (kind === "split" && repeats) return null;
  const want = CHANGE_COUNT[kind];
  const usable = reply.tasks.filter((t) => clean(t.title, MAX_TASK_TITLE) !== "");
  if (usable.length < want) return null;
  const parts = usable.slice(0, want);

  const inPlan = (d: string | null): d is string =>
    d !== null && isIsoDate(d) && d >= start && d <= end;
  // The task's own date stays when the reply's does not fit: it is the user's, even if late.
  const fallbackDate = original.dueDate;

  let previousDate: string | null = null;
  const out = parts.map((raw, index): DraftTask => {
    const last = index === parts.length - 1;
    // Dates: a repeat keeps its own; otherwise the reply's when it fits the plan, else the task's.
    let dueDate: string | null = repeats
      ? original.dueDate
      : inPlan(raw.dueDate)
        ? raw.dueDate
        : fallbackDate;
    if (!repeats && dueDate && window.weekdaysOnly) dueDate = moveOffWeekend(dueDate, start, end);
    if (previousDate && (dueDate === null || dueDate < previousDate)) dueDate = previousDate;
    previousDate = dueDate;

    let estimate =
      raw.estimateMinutes === null || !Number.isFinite(raw.estimateMinutes)
        ? null
        : clampEstimate(raw.estimateMinutes);
    if (estimate === null && original.estimateMinutes !== null) {
      estimate =
        kind === "split"
          ? clampEstimate(original.estimateMinutes / 2)
          : kind === "shorter"
            ? clampEstimate(original.estimateMinutes / 2)
            : original.estimateMinutes;
    }
    // Shorter must really be shorter.
    if (
      kind === "shorter" &&
      estimate !== null &&
      original.estimateMinutes !== null &&
      estimate >= original.estimateMinutes
    ) {
      estimate = clampEstimate(original.estimateMinutes / 2);
    }

    const subtasks = repeats
      ? []
      : raw.subtasks
          .map((s) => clean(s, MAX_TASK_TITLE))
          .filter(Boolean)
          .slice(0, MAX_SUBTASKS);

    return {
      key: index === 0 ? original.key : splitKey(original.key, window.takenKeys),
      title: clean(raw.title, MAX_TASK_TITLE),
      notes: (raw.notes ?? "").trim().slice(0, MAX_NOTES),
      phaseId: original.phaseId,
      dueDate,
      priority: original.priority,
      repeat: original.repeat,
      repeatUntil: repeats ? original.repeatUntil : null,
      estimateMinutes: estimate,
      milestone: original.milestone && last,
      subtasks,
      check: null,
    };
  });
  // Every part must still be a valid review card.
  return out.every((t) => draftTaskSchema.safeParse(t).success) ? out : null;
}

// ---------------------------------------------------------------------------------------------
// What the actions accept and return

const planId = z.uuid();

export const suggestTaskChangeInput = z.object({
  planId,
  kind: z.enum(CHANGE_KINDS),
  task: draftTaskSchema,
  /** The review's other card keys, so a split's second part gets a key of its own. */
  takenKeys: z.array(z.string().max(20)).max(100).optional(),
});

export const changeSavedTaskInput = z.object({
  planId,
  taskId: z.uuid(),
  kind: z.enum(CHANGE_KINDS),
});

const isoDate = z.string().refine(isIsoDate, "Pick a valid date");

/** A subtask as it was before the change, so Undo can put it back exactly. */
export const savedSubtaskSchema = z.object({
  id: z.uuid(),
  title: z.string().min(1).max(500),
  notes: z.string().max(10_000).nullable(),
  status: z.enum(["open", "done"]),
  priority: z.number().int().min(0).max(3),
  position: z.string().min(1).max(200),
  completedAt: z.iso.datetime({ offset: true }).nullable(),
  createdAt: z.iso.datetime({ offset: true }),
});
export type SavedSubtask = z.infer<typeof savedSubtaskSchema>;

/**
 * What Undo needs, kept inside a token the server signs (HMAC with BETTER_AUTH_SECRET), so the
 * client only carries it back: nothing in it can be chosen by the client. Undo checks the
 * signature, the user, the age, and that the task still reads what the change wrote.
 */
export const savedChangeUndoSchema = z.object({
  v: z.literal(1),
  userId: z.string().min(1).max(200),
  planId,
  taskId: z.uuid(),
  kind: z.enum(CHANGE_KINDS),
  /** When the change was made (ms since 1970, the app's clock): Undo works for 10 minutes. */
  issuedAt: z.number().int().nonnegative(),
  /** The database's created_at of the first row the change made: rows it made are this or later. */
  createdFrom: z.iso.datetime({ offset: true }).nullable(),
  /** The task's phase at the change: the split's second part carries it. */
  planPhase: z.string().max(40).nullable(),
  before: z.object({
    title: z.string().min(1).max(500),
    notes: z.string().max(10_000).nullable(),
    dueDate: isoDate.nullable(),
  }),
  /** What the change wrote: Undo is refused once the task no longer reads this. */
  after: z.object({
    title: z.string().min(1).max(500),
    notes: z.string().max(10_000).nullable(),
  }),
  /** The subtasks the change replaced (removed, put back by Undo). */
  oldSubtasks: z.array(savedSubtaskSchema).max(50),
  /** The subtasks the change made (removed by Undo). */
  newSubtaskIds: z.array(z.uuid()).max(MAX_SUBTASKS),
  /** The second part of a split (removed by Undo, with its subtasks). */
  addedTaskIds: z.array(z.uuid()).max(1),
  /** The task was a milestone and the split moved it to part two: Undo moves it back. */
  milestoneMoved: z.boolean(),
});
export type SavedChangeUndo = z.infer<typeof savedChangeUndoSchema>;

/** How long a saved change can be undone. */
export const SAVED_CHANGE_UNDO_MS = 10 * 60 * 1000;

/** What `changeSavedTaskAction` returns: the signed token for Undo, and words for the toast. */
export type SavedChangeReceipt = {
  token: string;
  taskId: string;
  /** The second part of a split, when there is one. */
  addedTaskIds: string[];
  /** "Split in two: Build two sample sites", for the toast. */
  summary: string;
};

/** What `undoChangeSavedTaskAction` accepts: the receipt (only its token is used). */
export const undoSavedChangeInput = z.object({ token: z.string().min(1).max(1_000_000) });

/** The toast line after a change: "Split in two: Build two sample sites". */
export function changeSummary(kind: ChangeKind, title: string): string {
  return `${CHANGE_LABELS[kind]}: ${title}`.slice(0, 300);
}
