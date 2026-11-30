import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { and, asc, eq, gte, inArray, isNull, sql } from "drizzle-orm";
import { MAX_NOTES, MAX_SUBTASKS, MAX_TASK_TITLE, type DraftTask } from "@/modules/planner/schema";
import { db } from "@/server/db/client";
import { plans, tasks, type Task } from "@/server/db/schema";
import { z } from "zod";
import { getTask } from "../tasks";
import { positionAtEnd, positionBetween } from "@/lib/ordering";
import { composeNotes, parseEstimateLine } from "@/modules/planner/estimate";
import {
  changeSummary,
  SAVED_CHANGE_UNDO_MS,
  savedChangeUndoSchema,
  type ChangeKind,
  type SavedChangeReceipt,
  type SavedChangeUndo,
} from "@/modules/planner/change";
import { getEnv } from "@/server/env";
import { lenient } from "./records";

/** "Ask Ledge to change this" on a saved task, with a signed Undo (docs/specs/plans-redesign.md §5). */

/** A saved plan task that may be changed: open, top level, not a finished copy, of this plan. */
export async function getChangeableTask(
  userId: string,
  planId: string,
  taskId: string,
): Promise<{ task: Task; subtasks: Task[] } | null> {
  const task = await getTask(userId, taskId);
  if (
    !task ||
    task.planId !== planId ||
    task.parentId !== null ||
    task.recurrenceOriginId !== null ||
    task.status !== "open"
  ) {
    return null;
  }
  const subtasks = await db
    .select()
    .from(tasks)
    .where(and(eq(tasks.userId, userId), eq(tasks.parentId, taskId), isNull(tasks.deletedAt)))
    .orderBy(asc(tasks.position));
  return { task, subtasks };
}

/**
 * The review card a saved task reads as, for the change request: the estimate from the notes'
 * first line, the open subtasks' titles, and whether it is one of the plan's milestones (a split
 * moves the milestone to the last part, as in the review). A saved repeat keeps its own rule;
 * `repeat` only marks it as repeating so the change keeps its date and drops subtasks.
 */
export function savedTaskAsDraft(task: Task, subtasks: Task[], milestone = false): DraftTask {
  const { minutes, rest } = parseEstimateLine(task.notes);
  const repeats = task.recurrenceRule !== null;
  return {
    key: "t1",
    title: task.title.slice(0, MAX_TASK_TITLE),
    notes: rest.slice(0, MAX_NOTES),
    phaseId: task.planPhase ?? "p1",
    dueDate: task.dueDate,
    priority: task.priority,
    repeat: repeats ? "daily" : "none",
    repeatUntil: repeats ? task.recurrenceUntil : null,
    estimateMinutes: minutes,
    milestone,
    subtasks: repeats
      ? []
      : subtasks
          .filter((s) => s.status === "open")
          .map((s) => s.title.slice(0, MAX_TASK_TITLE))
          .slice(0, MAX_SUBTASKS),
    check: null,
  };
}

/** Between two neighbours; hand-made positions the library cannot place between go to the end. */
function safeBetween(before: string, after: string | null): string {
  try {
    return positionBetween(before, after);
  } catch {
    return positionAtEnd(after && after > before ? after : before);
  }
}

function undoSignature(body: string): string {
  return createHmac("sha256", getEnv().BETTER_AUTH_SECRET)
    .update(`plan-change-undo:${body}`)
    .digest("base64url");
}

/** The signed Undo token: the payload in base64url, a dot, its HMAC. */
export function signSavedChangeUndo(payload: SavedChangeUndo): string {
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${body}.${undoSignature(body)}`;
}

/**
 * The Undo payload in a token, or null when the signature is wrong, it is someone else's, it is
 * older than 10 minutes (or from the future), or it does not read as a payload.
 */
export function readSavedChangeUndo(
  token: string,
  userId: string,
  now = Date.now(),
): SavedChangeUndo | null {
  const dot = token.lastIndexOf(".");
  if (dot <= 0) return null;
  const body = token.slice(0, dot);
  const expected = Buffer.from(undoSignature(body));
  const given = Buffer.from(token.slice(dot + 1));
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  let raw: unknown;
  try {
    raw = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
  } catch {
    return null;
  }
  const parsed = savedChangeUndoSchema.safeParse(raw);
  if (!parsed.success || parsed.data.userId !== userId) return null;
  const age = now - parsed.data.issuedAt;
  if (age < -60_000 || age > SAVED_CHANGE_UNDO_MS) return null;
  return parsed.data;
}

const sameSubtasks = (a: Task[], b: Task[]) =>
  a.length === b.length &&
  a.every(
    (s, i) =>
      s.id === b[i]?.id &&
      s.title === b[i]?.title &&
      s.status === b[i]?.status &&
      s.position === b[i]?.position,
  );

export type SavedChangeOutcome =
  | { ok: true; receipt: SavedChangeReceipt }
  /** gone: not this user's open task of this plan; changed: edited while the change was asked. */
  | { ok: false; reason: "gone" | "changed" };

/**
 * Applies a change to a saved plan task in place, in one transaction: the task takes the first
 * part's title, notes (with the estimate line) and date; its open subtasks are replaced when the
 * reply changes them (done ones stay); a split's second part is a new task right after it in the
 * same list and phase, carrying the plan (and the milestone, when the task was one). A repeating
 * task keeps its date and rule.
 *
 * `seen` is the task and subtasks as read before the model was asked: the task is read again
 * inside the transaction (locked) and the change is refused when it was edited in the meantime,
 * so an edit made during the request is never overwritten. Returns a signed token for Undo.
 */
export async function applySavedTaskChange(
  userId: string,
  input: {
    planId: string;
    taskId: string;
    kind: ChangeKind;
    replacement: DraftTask[];
    seen: { task: Task; subtasks: Task[] };
  },
): Promise<SavedChangeOutcome> {
  const [first, second] = input.replacement;
  if (!first) return { ok: false, reason: "gone" };
  const seen = input.seen.task;

  return db.transaction(async (tx): Promise<SavedChangeOutcome> => {
    const [task] = await tx
      .select()
      .from(tasks)
      .where(and(eq(tasks.userId, userId), eq(tasks.id, input.taskId), isNull(tasks.deletedAt)))
      .for("update");
    if (
      !task ||
      task.planId !== input.planId ||
      task.parentId !== null ||
      task.recurrenceOriginId !== null ||
      task.status !== "open"
    ) {
      return { ok: false, reason: "gone" };
    }
    const subtasks = await tx
      .select()
      .from(tasks)
      .where(and(eq(tasks.userId, userId), eq(tasks.parentId, task.id), isNull(tasks.deletedAt)))
      .orderBy(asc(tasks.position));
    if (
      task.updatedAt.getTime() !== seen.updatedAt.getTime() ||
      task.title !== seen.title ||
      task.notes !== seen.notes ||
      task.dueDate !== seen.dueDate ||
      task.recurrenceRule !== seen.recurrenceRule ||
      !sameSubtasks(subtasks, input.seen.subtasks)
    ) {
      return { ok: false, reason: "changed" };
    }

    const repeats = task.recurrenceRule !== null;
    const open = subtasks.filter((s) => s.status === "open");
    const sameSteps =
      open.length === first.subtasks.length && open.every((s, i) => s.title === first.subtasks[i]);
    const replaceSteps = !repeats && !sameSteps;
    const newNotes = composeNotes(first.estimateMinutes, first.notes);
    const issuedAt = Date.now();
    const madeAt: Date[] = [];

    const [written] = await tx
      .update(tasks)
      .set({
        title: first.title,
        notes: newNotes,
        ...(repeats
          ? {}
          : { dueDate: first.dueDate, dueTime: first.dueDate ? task.dueTime : null }),
      })
      .where(and(eq(tasks.userId, userId), eq(tasks.id, task.id)))
      .returning({ title: tasks.title, notes: tasks.notes });

    const removed = replaceSteps ? open : [];
    const newSubtaskIds: string[] = [];
    if (replaceSteps) {
      if (removed.length > 0) {
        await tx.delete(tasks).where(
          and(
            eq(tasks.userId, userId),
            eq(tasks.parentId, task.id),
            inArray(
              tasks.id,
              removed.map((s) => s.id),
            ),
          ),
        );
      }
      let last = subtasks.reduce<string | null>(
        (max, s) => (max === null || s.position > max ? s.position : max),
        null,
      );
      for (const title of first.subtasks) {
        const position = positionAtEnd(last);
        last = position;
        const [row] = await tx
          .insert(tasks)
          .values({ userId, listId: task.listId, parentId: task.id, title, position })
          .returning({ id: tasks.id, createdAt: tasks.createdAt });
        newSubtaskIds.push(row.id);
        madeAt.push(row.createdAt);
      }
    }

    const addedTaskIds: string[] = [];
    let milestoneMoved = false;
    if (second) {
      const [next] = await tx
        .select({ position: tasks.position })
        .from(tasks)
        .where(
          and(
            eq(tasks.userId, userId),
            eq(tasks.listId, task.listId),
            isNull(tasks.parentId),
            sql`${tasks.position} > ${task.position}`,
          ),
        )
        .orderBy(asc(tasks.position))
        .limit(1);
      const [row] = await tx
        .insert(tasks)
        .values({
          userId,
          listId: task.listId,
          title: second.title,
          notes: composeNotes(second.estimateMinutes, second.notes),
          priority: task.priority,
          dueDate: second.dueDate,
          planId: input.planId,
          planPhase: task.planPhase,
          position: safeBetween(task.position, next?.position ?? null),
        })
        .returning({ id: tasks.id, createdAt: tasks.createdAt });
      addedTaskIds.push(row.id);
      madeAt.push(row.createdAt);
      let last: string | null = null;
      for (const title of second.subtasks) {
        const position = positionAtEnd(last);
        last = position;
        await tx
          .insert(tasks)
          .values({ userId, listId: task.listId, parentId: row.id, title, position });
      }

      // A milestone moves to the last part, as a split does in the review.
      const [planRow] = await tx
        .select({ milestoneTaskIds: plans.milestoneTaskIds })
        .from(plans)
        .where(and(eq(plans.userId, userId), eq(plans.id, input.planId)))
        .for("update");
      const ids = lenient(z.array(z.uuid()), planRow?.milestoneTaskIds) ?? [];
      if (ids.includes(task.id)) {
        await tx
          .update(plans)
          .set({ milestoneTaskIds: ids.map((id) => (id === task.id ? row.id : id)) })
          .where(and(eq(plans.userId, userId), eq(plans.id, input.planId)));
        milestoneMoved = true;
      }
    }

    const createdFrom = madeAt.reduce<Date | null>(
      (min, at) => (min === null || at < min ? at : min),
      null,
    );
    const token = signSavedChangeUndo({
      v: 1,
      userId,
      planId: input.planId,
      taskId: task.id,
      kind: input.kind,
      issuedAt,
      createdFrom: createdFrom ? createdFrom.toISOString() : null,
      planPhase: task.planPhase,
      before: { title: task.title, notes: task.notes, dueDate: task.dueDate },
      after: { title: written?.title ?? first.title, notes: written?.notes ?? newNotes },
      oldSubtasks: removed.map((s) => ({
        id: s.id,
        title: s.title,
        notes: s.notes,
        status: s.status,
        priority: s.priority,
        position: s.position,
        completedAt: s.completedAt ? s.completedAt.toISOString() : null,
        createdAt: s.createdAt.toISOString(),
      })),
      newSubtaskIds,
      addedTaskIds,
      milestoneMoved,
    });
    return {
      ok: true,
      receipt: {
        token,
        taskId: task.id,
        addedTaskIds,
        summary: changeSummary(input.kind, task.title),
      },
    };
  });
}

/**
 * Undo of a saved change, from its signed token: the task's title, notes and date as they were,
 * the replaced subtasks back with their ids and order, the subtasks and the split's second part
 * the change made removed (only rows made by it: the right parent, plan and phase, created at the
 * change or later), and a moved milestone moved back. Nothing that existed before the change is
 * removed. Returns the task's id; null (refused) when the token is not valid for this user, is
 * older than 10 minutes, or the task no longer reads what the change wrote (it was edited since,
 * or already undone).
 */
export async function undoSavedTaskChange(userId: string, token: string): Promise<string | null> {
  const change = readSavedChangeUndo(token, userId);
  if (!change) return null;
  return db.transaction(async (tx) => {
    const [task] = await tx
      .select()
      .from(tasks)
      .where(and(eq(tasks.userId, userId), eq(tasks.id, change.taskId), isNull(tasks.deletedAt)))
      .for("update");
    if (
      !task ||
      task.planId !== change.planId ||
      task.parentId !== null ||
      task.title !== change.after.title ||
      task.notes !== change.after.notes
    ) {
      return null;
    }
    const repeats = task.recurrenceRule !== null;
    await tx
      .update(tasks)
      .set({
        title: change.before.title,
        notes: change.before.notes,
        ...(repeats
          ? {}
          : {
              dueDate: change.before.dueDate,
              dueTime: change.before.dueDate ? task.dueTime : null,
            }),
      })
      .where(and(eq(tasks.userId, userId), eq(tasks.id, task.id)));

    const createdFrom = change.createdFrom ? new Date(change.createdFrom) : null;
    if (createdFrom && change.newSubtaskIds.length > 0) {
      await tx
        .delete(tasks)
        .where(
          and(
            eq(tasks.userId, userId),
            eq(tasks.parentId, task.id),
            inArray(tasks.id, change.newSubtaskIds),
            gte(tasks.createdAt, createdFrom),
          ),
        );
    }
    if (createdFrom && change.addedTaskIds.length > 0) {
      // The added part's subtasks go with it (the parent foreign key cascades).
      await tx
        .delete(tasks)
        .where(
          and(
            eq(tasks.userId, userId),
            eq(tasks.planId, change.planId),
            isNull(tasks.parentId),
            change.planPhase === null
              ? isNull(tasks.planPhase)
              : eq(tasks.planPhase, change.planPhase),
            inArray(tasks.id, change.addedTaskIds),
            gte(tasks.createdAt, createdFrom),
          ),
        );
      if (change.milestoneMoved) {
        const [planRow] = await tx
          .select({ milestoneTaskIds: plans.milestoneTaskIds })
          .from(plans)
          .where(and(eq(plans.userId, userId), eq(plans.id, change.planId)))
          .for("update");
        const ids = lenient(z.array(z.uuid()), planRow?.milestoneTaskIds) ?? [];
        const added = new Set(change.addedTaskIds);
        const next = ids.filter((id) => !added.has(id));
        if (!next.includes(task.id)) next.push(task.id);
        await tx
          .update(plans)
          .set({ milestoneTaskIds: next })
          .where(and(eq(plans.userId, userId), eq(plans.id, change.planId)));
      }
    }
    for (const s of change.oldSubtasks) {
      await tx
        .insert(tasks)
        .values({
          id: s.id,
          userId,
          listId: task.listId,
          parentId: task.id,
          title: s.title,
          notes: s.notes,
          status: s.status,
          priority: s.priority,
          position: s.position,
          completedAt: s.completedAt ? new Date(s.completedAt) : null,
          createdAt: new Date(s.createdAt),
        })
        .onConflictDoNothing();
    }
    return task.id;
  });
}
