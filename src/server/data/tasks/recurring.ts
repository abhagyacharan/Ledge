import "server-only";
import { and, eq, isNull, sql } from "drizzle-orm";
import { nextDueDate, parseRule } from "@/lib/recurrence";
import { db } from "@/server/db/client";
import { tasks } from "@/server/db/schema";
import { getTask } from "./reads";

/** Repeating tasks: completing a round (a finished copy plus the next date), its Undo, and reopening a copy. */

export type RecurringCompletion = {
  /** The finished copy that now sits in Completed. */
  snapshotId: string;
  previousDueDate: string | null;
  previousDueTime: string | null;
  nextDueDate: string;
  /** Subtasks that were done and were reopened for the next round. */
  reopenedSubtaskIds: string[];
};

/** Thrown by `completeRecurringTask` with `exclusive` when another call finished the round first. */
export class RecurringRoundTaken extends Error {
  constructor() {
    super("This round was already finished");
    this.name = "RecurringRoundTaken";
  }
}

/**
 * Completing a repeating task (CLAUDE.md §6.2): a finished copy ("snapshot", pointing back at the
 * task through `recurrence_origin_id`) is added to Completed, and the task itself stays open with
 * its due date moved to the next date. Its done subtasks are reopened. Returns null when the task is not the user's, is not a repeating open task, or the rule is
 * not understood (then the caller completes it like any other task).
 *
 * With `exclusive` (the notification's Done) the due date only moves if it is still the one read
 * here, so two presses at once finish one round: the second throws `RecurringRoundTaken` and its
 * copy is rolled back.
 */
export async function completeRecurringTask(
  userId: string,
  taskId: string,
  completedOn: string,
  options: { exclusive?: boolean } = {},
): Promise<RecurringCompletion | null> {
  const task = await getTask(userId, taskId);
  if (!task || task.status !== "open" || task.parentId || !task.recurrenceRule) return null;
  const rule = parseRule(task.recurrenceRule);
  if (!rule) return null;
  const nextDue = nextDueDate({
    rule,
    mode: task.recurrenceMode,
    dueDate: task.dueDate,
    completedOn,
  });
  // The repeat has run its course: finish the task like any other (the caller does that).
  if (task.recurrenceUntil && nextDue > task.recurrenceUntil) return null;

  return db.transaction(async (tx) => {
    const [snapshot] = await tx
      .insert(tasks)
      .values({
        userId,
        listId: task.listId,
        title: task.title,
        notes: task.notes,
        priority: task.priority,
        status: "done",
        completedAt: new Date(),
        dueDate: task.dueDate,
        dueTime: task.dueTime,
        recurrenceOriginId: task.id,
        position: task.position,
      })
      .returning({ id: tasks.id });

    const reopened = await tx
      .update(tasks)
      .set({ status: "open", completedAt: null })
      .where(
        and(
          eq(tasks.userId, userId),
          eq(tasks.parentId, task.id),
          eq(tasks.status, "done"),
          isNull(tasks.deletedAt),
        ),
      )
      .returning({ id: tasks.id });

    const advanced = await tx
      .update(tasks)
      .set({ dueDate: nextDue })
      .where(
        and(
          eq(tasks.userId, userId),
          eq(tasks.id, task.id),
          options.exclusive
            ? and(
                eq(tasks.status, "open"),
                sql`${tasks.dueDate} is not distinct from ${task.dueDate}`,
              )
            : undefined,
        ),
      )
      .returning({ id: tasks.id });
    // Someone else finished this round first: take back the copy made here.
    if (options.exclusive && advanced.length === 0) throw new RecurringRoundTaken();

    return {
      snapshotId: snapshot.id,
      previousDueDate: task.dueDate,
      previousDueTime: task.dueTime,
      nextDueDate: nextDue,
      reopenedSubtaskIds: reopened.map((r) => r.id),
    };
  });
}

/**
 * Undo for `completeRecurringTask`: removes the finished copy, puts the old due date back and
 * marks the reopened subtasks done again. Only works on this user's own snapshot of this task.
 */
export async function undoRecurringCompletion(
  userId: string,
  input: {
    taskId: string;
    snapshotId: string;
    previousDueDate: string | null;
    previousDueTime: string | null;
    reopenedSubtaskIds: string[];
  },
): Promise<boolean> {
  return db.transaction(async (tx) => {
    const removed = await tx
      .delete(tasks)
      .where(
        and(
          eq(tasks.userId, userId),
          eq(tasks.id, input.snapshotId),
          eq(tasks.recurrenceOriginId, input.taskId),
          eq(tasks.status, "done"),
        ),
      )
      .returning({ id: tasks.id });
    if (removed.length === 0) return false;

    await tx
      .update(tasks)
      .set({ dueDate: input.previousDueDate, dueTime: input.previousDueTime })
      .where(and(eq(tasks.userId, userId), eq(tasks.id, input.taskId)));

    if (input.reopenedSubtaskIds.length > 0) {
      for (const id of input.reopenedSubtaskIds) {
        await tx
          .update(tasks)
          .set({ status: "done", completedAt: new Date() })
          .where(and(eq(tasks.userId, userId), eq(tasks.id, id), eq(tasks.parentId, input.taskId)));
      }
    }
    return true;
  });
}

/**
 * Unticking the finished copy of a repeating task (O, 2026-11-22): it undoes that round instead of
 * leaving a loose copy behind. The copy is removed and, if the task had moved past the copy's
 * date, it goes back to that date. Returns false when `copyId` is not this user's finished copy
 * of a repeating task that still exists (the caller then reopens it like any other task).
 */
export async function reopenRecurringCopy(userId: string, copyId: string): Promise<boolean> {
  const copy = await getTask(userId, copyId);
  if (!copy || copy.status !== "done" || !copy.recurrenceOriginId) return false;
  const origin = await getTask(userId, copy.recurrenceOriginId);
  if (!origin || !origin.recurrenceRule) return false;

  return db.transaction(async (tx) => {
    await tx.delete(tasks).where(and(eq(tasks.userId, userId), eq(tasks.id, copy.id)));
    const set: Partial<typeof tasks.$inferInsert> = {};
    // A repeat that had run its course was finished for good on its last tick: open it again.
    if (origin.status === "done") Object.assign(set, { status: "open", completedAt: null });
    if (copy.dueDate && (!origin.dueDate || origin.dueDate > copy.dueDate)) {
      Object.assign(set, { dueDate: copy.dueDate, dueTime: copy.dueTime });
    }
    if (Object.keys(set).length > 0) {
      await tx
        .update(tasks)
        .set(set)
        .where(and(eq(tasks.userId, userId), eq(tasks.id, origin.id)));
    }
    return true;
  });
}
