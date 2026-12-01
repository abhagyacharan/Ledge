import "server-only";
import { and, eq, isNull } from "drizzle-orm";
import { positionAtEnd, positionBetween } from "@/lib/ordering";
import { parseRule, type RecurrenceMode } from "@/lib/recurrence";
import { rowToChoice } from "@/modules/reminders/reminder-time";
import { db } from "@/server/db/client";
import { plans, tasks, type Task } from "@/server/db/schema";
import { getList } from "../lists";
import { getTaskReminder, setTaskReminder } from "../reminders";
import { activeTask, getTask, getTaskDetail } from "./reads";

/** Creating and changing tasks: create, update, complete, move, reorder and duplicate. */

export type TaskPatch = {
  title?: string;
  notes?: string | null;
  priority?: number;
  dueDate?: string | null;
  dueTime?: string | null;
  /** Canonical rule text (src/lib/recurrence.ts) or null to stop repeating. */
  recurrenceRule?: string | null;
  recurrenceMode?: RecurrenceMode;
  /** Last day the repeat may fall on, or null for no end. */
  recurrenceUntil?: string | null;
};

export async function lastPositionInGroup(
  userId: string,
  listId: string,
  parentId: string | null,
): Promise<string | null> {
  const rows = await db
    .select({ position: tasks.position })
    .from(tasks)
    .where(
      and(
        eq(tasks.userId, userId),
        eq(tasks.listId, listId),
        parentId ? eq(tasks.parentId, parentId) : isNull(tasks.parentId),
      ),
    );
  // Compare as plain strings, the same way the fractional-index library does.
  return rows.reduce<string | null>(
    (max, r) => (max === null || r.position > max ? r.position : max),
    null,
  );
}

export type NewTaskInput = {
  listId: string;
  title: string;
  parentId?: string | null;
  notes?: string | null;
  priority?: number;
  dueDate?: string | null;
  dueTime?: string | null;
  recurrenceRule?: string | null;
  recurrenceMode?: RecurrenceMode;
  recurrenceUntil?: string | null;
  /** The plan this task belongs to (docs/specs/plans-module.md) and the phase of it. Top-level tasks only. */
  planId?: string | null;
  planPhase?: string | null;
};

/**
 * Creates a task at the end of its list (or of its parent's subtasks). Returns null when the list,
 * parent is not the user's, or when the parent is itself a subtask.
 * A subtask always lives in its parent's list.
 */
export async function createTask(userId: string, input: NewTaskInput): Promise<Task | null> {
  let listId = input.listId;
  const parentId = input.parentId ?? null;

  if (parentId) {
    const parent = await getTask(userId, parentId);
    if (!parent || parent.parentId) return null;
    listId = parent.listId;
  } else {
    if (!(await getList(userId, listId))) return null;
  }

  // A plan link must point at one of this user's plans (and only top-level tasks carry it).
  let planId: string | null = null;
  if (input.planId && !parentId) {
    const [own] = await db
      .select({ id: plans.id })
      .from(plans)
      .where(and(eq(plans.id, input.planId), eq(plans.userId, userId)));
    if (!own) return null;
    planId = own.id;
  }

  const dueDate = input.dueDate ?? null;
  const recurrenceRule = input.recurrenceRule ?? null;
  // A repeat needs a due date, a top-level task and a rule we understand.
  if (recurrenceRule && (!dueDate || parentId || !parseRule(recurrenceRule))) return null;
  // An end date only goes with a repeat, and cannot come before the first date.
  const recurrenceUntil = recurrenceRule ? (input.recurrenceUntil ?? null) : null;
  if (recurrenceUntil && dueDate && recurrenceUntil < dueDate) return null;
  const [row] = await db
    .insert(tasks)
    .values({
      userId,
      listId,
      parentId,
      title: input.title,
      notes: input.notes ?? null,
      priority: input.priority ?? 0,
      dueDate,
      dueTime: dueDate ? (input.dueTime ?? null) : null,
      recurrenceRule,
      recurrenceMode: input.recurrenceMode ?? "fixed",
      recurrenceUntil,
      planId,
      planPhase: planId ? (input.planPhase?.slice(0, 40) ?? null) : null,
      position: positionAtEnd(await lastPositionInGroup(userId, listId, parentId)),
    })
    .returning();
  return row;
}

/**
 * Updates fields of a task. Clearing the due date also clears the due time. Returns null when the
 * task is not the user's, or the repeat rule cannot apply.
 */
export async function updateTask(
  userId: string,
  taskId: string,
  patch: TaskPatch,
): Promise<Task | null> {
  const current = await getTask(userId, taskId);
  if (!current) return null;

  const set: Partial<typeof tasks.$inferInsert> = {};
  if (patch.title !== undefined) set.title = patch.title;
  if (patch.notes !== undefined) set.notes = patch.notes;
  if (patch.priority !== undefined) set.priority = patch.priority;
  if (patch.dueDate !== undefined) {
    set.dueDate = patch.dueDate;
    if (patch.dueDate === null) set.dueTime = null;
  }
  if (patch.dueTime !== undefined && patch.dueDate !== null) {
    const effectiveDate = patch.dueDate ?? current.dueDate;
    set.dueTime = effectiveDate ? patch.dueTime : null;
  }
  if (patch.recurrenceRule !== undefined) {
    if (patch.recurrenceRule !== null) {
      // Only a top-level task with a due date can repeat, and the rule must be one we understand.
      const effectiveDue = patch.dueDate === undefined ? current.dueDate : patch.dueDate;
      if (current.parentId || !effectiveDue || !parseRule(patch.recurrenceRule)) return null;
    }
    set.recurrenceRule = patch.recurrenceRule;
    if (patch.recurrenceRule === null) set.recurrenceUntil = null; // no repeat, nothing to end
  } else if (patch.dueDate === null && current.recurrenceRule) {
    set.recurrenceRule = null; // a repeating task with no date has nothing to repeat from
    set.recurrenceUntil = null;
  }
  if (patch.recurrenceMode !== undefined) set.recurrenceMode = patch.recurrenceMode;
  if (patch.recurrenceUntil !== undefined && set.recurrenceRule !== null) {
    const effectiveRule =
      patch.recurrenceRule === undefined ? current.recurrenceRule : patch.recurrenceRule;
    const effectiveDue = patch.dueDate === undefined ? current.dueDate : patch.dueDate;
    if (patch.recurrenceUntil !== null) {
      // An end date needs a repeat, and cannot come before the date it starts from.
      if (!effectiveRule || (effectiveDue && patch.recurrenceUntil < effectiveDue)) return null;
    }
    set.recurrenceUntil = patch.recurrenceUntil;
  }
  if (Object.keys(set).length === 0) return current;

  const [row] = await db.update(tasks).set(set).where(activeTask(userId, taskId)).returning();
  return row ?? null;
}

/** Completes or reopens a task. Completing sets `completed_at`; it never touches the parent. */
export async function setTaskDone(
  userId: string,
  taskId: string,
  done: boolean,
): Promise<Task | null> {
  const [row] = await db
    .update(tasks)
    .set({ status: done ? "done" : "open", completedAt: done ? new Date() : null })
    .where(activeTask(userId, taskId))
    .returning();
  return row ?? null;
}

/**
 * Moves a top-level task, with its subtasks, to the end of another list. Subtasks cannot be moved
 * on their own.
 * The database requires a subtask to share its parent's list at every step, so the subtasks are
 * detached, the parent moved, and the subtasks reattached, all in one transaction.
 */
export async function moveTaskToList(
  userId: string,
  taskId: string,
  listId: string,
): Promise<Task | null> {
  const task = await getTask(userId, taskId);
  if (!task || task.parentId) return null;
  if (!(await getList(userId, listId))) return null;
  const position = positionAtEnd(await lastPositionInGroup(userId, listId, null));

  return db.transaction(async (tx) => {
    const children = await tx
      .select({ id: tasks.id })
      .from(tasks)
      .where(and(eq(tasks.userId, userId), eq(tasks.parentId, taskId)));
    if (children.length > 0) {
      await tx
        .update(tasks)
        .set({ parentId: null })
        .where(and(eq(tasks.userId, userId), eq(tasks.parentId, taskId)));
    }
    const [moved] = await tx
      .update(tasks)
      .set({ listId, sectionId: null, position })
      .where(and(eq(tasks.userId, userId), eq(tasks.id, taskId)))
      .returning();
    for (const child of children) {
      await tx
        .update(tasks)
        .set({ listId, parentId: taskId })
        .where(and(eq(tasks.userId, userId), eq(tasks.id, child.id)));
    }
    return moved ?? null;
  });
}

/**
 * Puts a task between two neighbours (drag and drop). `afterId` is the task that should come
 * right before it and `beforeId` the one right after; either may be null at an edge. Both must be
 * the user's active tasks in the same list with the same parent, otherwise nothing changes and
 * null is returned.
 */
export async function reorderTask(
  userId: string,
  taskId: string,
  move: { afterId?: string | null; beforeId?: string | null },
): Promise<Task | null> {
  const task = await getTask(userId, taskId);
  if (!task) return null;

  const neighbour = async (id: string | null | undefined) => {
    if (!id) return null;
    if (id === taskId) return undefined;
    const row = await getTask(userId, id);
    if (!row || row.listId !== task.listId || row.parentId !== task.parentId) return undefined;
    return row;
  };
  const [after, before] = await Promise.all([neighbour(move.afterId), neighbour(move.beforeId)]);
  if (after === undefined || before === undefined) return null;

  const set: Partial<typeof tasks.$inferInsert> = {};

  if (after && before && after.position >= before.position) {
    // The two neighbours are tied or out of order (should not happen): put it after the first.
    set.position = positionAtEnd(after.position);
  } else {
    set.position = positionBetween(after?.position ?? null, before?.position ?? null);
  }

  const [row] = await db.update(tasks).set(set).where(activeTask(userId, taskId)).returning();
  return row ?? null;
}

/** Kept for the ownership tests and simple callers: change only the title. */
export async function updateTaskTitle(
  userId: string,
  taskId: string,
  title: string,
): Promise<Task | null> {
  return updateTask(userId, taskId, { title });
}

/**
 * Duplicate (CLAUDE.md §6.2, P1): a copy at the end of the same list (or of the same parent's
 * subtasks), titled "<title> (copy)", with the same notes, priority, dates and repeat. A task's
 * subtasks are copied too, all open. Returns null when the task is not the user's.
 */
export async function duplicateTask(userId: string, taskId: string): Promise<Task | null> {
  const detail = await getTaskDetail(userId, taskId);
  if (!detail) return null;
  const { task: source, subtasks } = detail;
  const copy = await createTask(userId, {
    listId: source.listId,
    parentId: source.parentId,
    title: `${source.title} (copy)`.slice(0, 500),
    notes: source.notes,
    priority: source.priority,
    dueDate: source.dueDate,
    dueTime: source.dueTime,
    recurrenceRule: source.recurrenceRule,
    recurrenceMode: source.recurrenceMode,
    recurrenceUntil: source.recurrenceUntil,
  });
  if (!copy) return null;
  // The reminder comes along, "None" included (it may be switching the default off). A row made
  // for a default reminder is not a choice: the copy follows the default by itself.
  const reminder = await getTaskReminder(userId, source.id);
  if (reminder && !reminder.fromDefault) {
    await setTaskReminder(userId, copy.id, rowToChoice(reminder));
  }
  if (!source.parentId) {
    for (const sub of subtasks) {
      await createTask(userId, {
        listId: source.listId,
        parentId: copy.id,
        title: sub.title,
        notes: sub.notes,
        priority: sub.priority,
        dueDate: sub.dueDate,
        dueTime: sub.dueTime,
      });
    }
  }
  return copy;
}
