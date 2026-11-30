import "server-only";
import { and, eq, isNull, or } from "drizzle-orm";
import { positionAtEnd } from "@/lib/ordering";
import { db } from "@/server/db/client";
import { tasks } from "@/server/db/schema";
import { getInbox, getList, trashList } from "../lists";
import { listTasksInList } from "./reads";
import { lastPositionInGroup, moveTaskToList } from "./writes";

/** Tasks in Trash: trash, restore, delete forever, and moving tasks out of a list before it is trashed. */

/** Moves a task and its subtasks to Trash (soft delete), all with the same timestamp. */
export async function trashTask(userId: string, taskId: string): Promise<boolean> {
  const rows = await db
    .update(tasks)
    .set({ deletedAt: new Date() })
    .where(
      and(
        eq(tasks.userId, userId),
        or(eq(tasks.id, taskId), eq(tasks.parentId, taskId)),
        isNull(tasks.deletedAt),
      ),
    )
    .returning({ id: tasks.id });
  return rows.some((r) => r.id === taskId);
}

/** Restores a trashed task together with the subtasks trashed at the same moment. */
export async function restoreTask(userId: string, taskId: string): Promise<boolean> {
  const [task] = await db
    .select({ deletedAt: tasks.deletedAt })
    .from(tasks)
    .where(and(eq(tasks.userId, userId), eq(tasks.id, taskId)));
  if (!task?.deletedAt) return false;
  const rows = await db
    .update(tasks)
    .set({ deletedAt: null })
    .where(
      and(
        eq(tasks.userId, userId),
        or(eq(tasks.id, taskId), eq(tasks.parentId, taskId)),
        eq(tasks.deletedAt, task.deletedAt),
      ),
    )
    .returning({ id: tasks.id });
  return rows.some((r) => r.id === taskId);
}

/** Permanently deletes a task (and its subtasks). */
export async function deleteTaskForever(userId: string, taskId: string): Promise<boolean> {
  const rows = await db
    .delete(tasks)
    .where(and(eq(tasks.userId, userId), eq(tasks.id, taskId)))
    .returning({ id: tasks.id });
  return rows.length > 0;
}

/**
 * Deletes a list but keeps its tasks (docs/design/new-design.md screen 2i): every task in it, with its
 * subtasks, moves to the end of `targetListId` first, then the empty list goes to Trash. Returns
 * false when either list is not the user's, they are the same list, or the list is General.
 */
export async function trashListKeepingTasks(
  userId: string,
  listId: string,
  targetListId: string,
): Promise<boolean> {
  if (listId === targetListId) return false;
  const [list, target] = await Promise.all([
    getList(userId, listId),
    getList(userId, targetListId),
  ]);
  if (!list || !target || list.isInbox) return false;
  for (const task of await listTasksInList(userId, listId)) {
    if (!task.parentId) await moveTaskToList(userId, task.id, targetListId);
  }
  return trashList(userId, listId);
}

/**
 * Restores a task from Trash where it can be seen (docs/design/new-design.md screen 6i): if its list is
 * still in Trash, a top-level task moves to General. Returns the list it ended up in, or null when
 * the task was not in the user's Trash.
 */
export async function restoreTaskVisibly(
  userId: string,
  taskId: string,
): Promise<{ listId: string; listName: string; movedToGeneral: boolean } | null> {
  if (!(await restoreTask(userId, taskId))) return null;
  // Read the row directly: getTask hides tasks whose list is in Trash, which is the case here.
  const [task] = await db
    .select()
    .from(tasks)
    .where(and(eq(tasks.userId, userId), eq(tasks.id, taskId)));
  if (!task) return null;
  const list = await getList(userId, task.listId, { includeTrashed: true });
  if (list && !list.deletedAt)
    return { listId: list.id, listName: list.name, movedToGeneral: false };

  const inbox = await getInbox(userId);
  const topId = task.parentId ?? task.id;
  const position = positionAtEnd(await lastPositionInGroup(userId, inbox.id, null));
  // Same steps as moveTaskToList: a subtask must share its parent's list at every moment.
  await db.transaction(async (tx) => {
    const children = await tx
      .select({ id: tasks.id })
      .from(tasks)
      .where(and(eq(tasks.userId, userId), eq(tasks.parentId, topId)));
    if (children.length > 0) {
      await tx
        .update(tasks)
        .set({ parentId: null })
        .where(and(eq(tasks.userId, userId), eq(tasks.parentId, topId)));
    }
    await tx
      .update(tasks)
      .set({ listId: inbox.id, sectionId: null, position, deletedAt: null })
      .where(and(eq(tasks.userId, userId), eq(tasks.id, topId)));
    for (const child of children) {
      await tx
        .update(tasks)
        .set({ listId: inbox.id, parentId: topId })
        .where(and(eq(tasks.userId, userId), eq(tasks.id, child.id)));
    }
  });
  return { listId: inbox.id, listName: inbox.name, movedToGeneral: true };
}
