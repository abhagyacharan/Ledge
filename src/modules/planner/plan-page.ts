import { addDaysIso, isoWeekday, daysBetween } from "@/lib/dates";
import { phasePrefix } from "./phase-label";
import { parseEstimateLine } from "./estimate";
import type { ReschedulePreview, StatusTask } from "./plan-status";
import type { PlanPhase } from "./schema";

/**
 * Pure helpers for a plan's page (docs/specs/plans-redesign.md §6, screens 10l to 10v): the banner
 * and reschedule sentences, "in 3 days", a phase's short range and what it ends with, when to
 * suggest "Get next steps", and the View choices of a plan's own list. No server code; tested.
 */

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** "3 tasks are overdue. Move open tasks by 4 days?" */
export function bannerWords(overdue: number, days: number): string {
  return `${plural(overdue, "task is", "tasks are")} overdue. Move open tasks by ${plural(days, "day", "days")}?`;
}

/** "in 3 days", "today", "tomorrow", "yesterday", "2 days ago". */
export function inDaysWords(date: string, today: string): string {
  const n = daysBetween(today, date);
  if (n === 0) return "today";
  if (n === 1) return "tomorrow";
  if (n === -1) return "yesterday";
  return n > 0 ? `in ${n} days` : `${-n} days ago`;
}

/** "7 – 20 Dec", "30 Nov – 6 Dec" (the year is left out; a phase is inside one plan). */
export function shortRange(from: string, to: string, locale = "en-IN"): string {
  const parse = (iso: string) => new Date(`${iso}T12:00:00Z`);
  const day = new Intl.DateTimeFormat(locale, { day: "numeric", timeZone: "UTC" });
  const month = new Intl.DateTimeFormat(locale, { month: "short", timeZone: "UTC" });
  const a = parse(from);
  const b = parse(to);
  if (month.format(a) === month.format(b)) {
    return from === to
      ? `${day.format(a)} ${month.format(a)}`
      : `${day.format(a)} – ${day.format(b)} ${month.format(b)}`;
  }
  return `${day.format(a)} ${month.format(a)} – ${day.format(b)} ${month.format(b)}`;
}

type PhaseTask = Pick<StatusTask, "id" | "title" | "parentId" | "dueDate" | "status">;

/** What a phase ends with: its last milestone, else its last dated task. Null when it has none. */
export function phaseEndsWith(tasks: PhaseTask[], milestoneIds: string[]): string | null {
  const top = tasks.filter((t) => t.parentId === null);
  const byDate = (a: PhaseTask, b: PhaseTask) =>
    (a.dueDate ?? "9999").localeCompare(b.dueDate ?? "9999");
  const milestone = top.filter((t) => milestoneIds.includes(t.id)).sort(byDate);
  if (milestone.length > 0) return milestone[milestone.length - 1].title;
  const dated = top.filter((t) => t.dueDate).sort(byDate);
  return dated.length > 0 ? dated[dated.length - 1].title : null;
}

/** A phase's place for the page: finished, now, or later (a past phase with open tasks is "now"). */
export type PhaseState = "done" | "current" | "later";

export function phaseState(
  phase: { id: string; endDate?: string },
  tasks: Pick<StatusTask, "status" | "parentId">[],
  currentId: string | null,
  today?: string,
): PhaseState {
  const top = tasks.filter((t) => t.parentId === null);
  if (top.length > 0 && top.every((t) => t.status === "done")) return "done";
  if (phase.id === currentId) return "current";
  // A phase whose dates are past but still has open tasks is where a behind plan is late: it reads
  // as "now" (open, with its count), never like a future phase.
  const late =
    today !== undefined &&
    phase.endDate !== undefined &&
    phase.endDate < today &&
    top.some((t) => t.status === "open");
  return late ? "current" : "later";
}

/** The overdue task ids as one string, for remembering what "Not now" was pressed over. */
export function overdueSignature(ids: string[]): string {
  return [...ids].sort().join(",");
}

/**
 * Whether "Not now" still hides the behind banner: only while every task that is overdue now was
 * overdue when it was pressed. A different task becoming overdue brings the banner back.
 */
export function bannerStaysHidden(stored: string | null, currentIds: string[]): boolean {
  if (stored === null) return false;
  const seen = new Set(stored.split(",").filter(Boolean));
  return currentIds.every((id) => seen.has(id));
}

/** A next phase with this many tasks or fewer is "short" (the suggestion's rule). */
export const SHORT_PHASE = 3;

/**
 * "Week 2 is almost done. Get next steps?": the current phase has exactly one open task left and
 * the phase after it is short (or there is none). Null otherwise.
 */
export function nextStepsSuggestion(input: {
  phases: PlanPhase[];
  tasks: StatusTask[];
  currentId: string | null;
  startDate: string | null;
  endDate: string | null;
}): { phaseId: string; line: string } | null {
  const { phases, tasks, currentId, startDate, endDate } = input;
  if (!currentId || !startDate || !endDate) return null;
  const index = phases.findIndex((p) => p.id === currentId);
  if (index < 0) return null;
  const top = tasks.filter((t) => t.parentId === null && t.recurrenceOriginId === null);
  const mine = top.filter((t) => t.planPhase === currentId);
  const open = mine.filter((t) => t.status === "open").length;
  if (mine.length < 2 || open !== 1) return null;
  const next = phases[index + 1];
  if (next && top.filter((t) => t.planPhase === next.id).length > SHORT_PHASE) return null;
  return {
    phaseId: currentId,
    line: `${phasePrefix(phases[index], startDate, endDate)} is almost done. Get next steps?`,
  };
}

/** The sentences a reschedule preview shows (10n), in words, before anything changes. */
export function rescheduleSentences(
  preview: ReschedulePreview,
  formatDate: (iso: string) => string,
): string[] {
  const lines: string[] = [];
  const head = plural(preview.moved, "open task moves", "open tasks move");
  lines.push(preview.newEndDate ? `${head} · ends ${formatDate(preview.newEndDate)}` : head);
  if (preview.milestone) {
    lines.push(`${preview.milestone.title} moves to ${formatDate(preview.milestone.to)}.`);
  }
  if (preview.overdue > 0 && preview.overdueLandOn) {
    lines.push(
      `The ${plural(preview.overdue, "overdue task lands", "overdue tasks land")} on ${formatDate(preview.overdueLandOn)}${preview.overdue > 1 ? " or later" : ""}.`,
    );
  }
  lines.push("Done tasks don't move.");
  return lines;
}

// ---------------------------------------------------------------------------------------------
// A plan's own list: the View button (10r)

export const LIST_GROUPS = ["phase", "due", "manual"] as const;
export type ListGroup = (typeof LIST_GROUPS)[number];
export const GROUP_WORDS: Record<ListGroup, string> = {
  phase: "By phase",
  due: "By due date",
  manual: "Manual order",
};

export type ListView = { group: ListGroup; showDone: boolean; onlyThisWeek: boolean };

/** The View choices from the URL (`?by=due|manual`, `?done=1`, `?week=1`); anything else is the default. */
export function parseListView(get: (key: string) => string | null | undefined): ListView {
  const by = get("by");
  return {
    group: by === "due" || by === "manual" ? by : "phase",
    showDone: get("done") === "1",
    onlyThisWeek: get("week") === "1",
  };
}

/** The URL parameters for a View, leaving out the defaults. */
export function listViewParams(view: ListView): Record<string, string> {
  const out: Record<string, string> = {};
  if (view.group !== "phase") out.by = view.group;
  if (view.showDone) out.done = "1";
  if (view.onlyThisWeek) out.week = "1";
  return out;
}

/** The calendar week holding `today`, from `weekStartsOn` (1 = Monday) to six days later. */
export function weekBounds(today: string, weekStartsOn: number): { from: string; to: string } {
  const back = (isoWeekday(today) - weekStartsOn + 7) % 7;
  const from = addDaysIso(today, -back);
  return { from, to: addDaysIso(from, 6) };
}

type ViewTask = StatusTask & { position?: string };

/**
 * The tasks a plan's list view shows, as a flat list in the chosen order (By phase keeps the
 * server's phase order; the page groups it). "Only this week" keeps overdue and this week's open
 * tasks and this week's done ones; undated tasks are left out. Subtasks follow their parent.
 */
export function applyListView<T extends ViewTask>(
  tasks: T[],
  view: ListView,
  bounds: { from: string; to: string },
): T[] {
  const top = tasks.filter((t) => t.parentId === null);
  let kept = top;
  if (!view.showDone) kept = kept.filter((t) => t.status === "open" || t.recurrenceRule);
  if (view.onlyThisWeek) {
    kept = kept.filter(
      (t) =>
        t.dueDate !== null &&
        t.dueDate <= bounds.to &&
        (t.dueDate >= bounds.from || t.status === "open"),
    );
  }
  if (view.group === "due") {
    kept = [...kept].sort((a, b) => (a.dueDate ?? "9999").localeCompare(b.dueDate ?? "9999"));
  } else if (view.group === "manual") {
    kept = [...kept].sort((a, b) => (a.position ?? "").localeCompare(b.position ?? ""));
  }
  const ids = new Set(kept.map((t) => t.id));
  const subs = tasks.filter((t) => t.parentId !== null && ids.has(t.parentId));
  return [...kept, ...subs];
}

/** "14 of 16 done, 2 cut" */
export function finishLine(done: number, total: number, cut: number): string {
  return `${done} of ${total} done${cut > 0 ? `, ${cut} cut` : ""}`;
}

/** The estimate of a task as minutes, or null (the notes' first line). */
export function taskMinutes(task: Pick<StatusTask, "notes">): number | null {
  return parseEstimateLine(task.notes).minutes;
}
