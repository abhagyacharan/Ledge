import "server-only";
import { and, asc, eq, isNull, sql } from "drizzle-orm";
import { db } from "@/server/db/client";
import { lists, tasks, type Task } from "@/server/db/schema";
import {
  type TaskData,
  type TaskRow,
  planTagOf,
  taskColumns,
  withPlanTags,
  withReminderFlags,
} from "./rows";

/** Reading tasks: a list's tasks, one task, a task with its subtasks. */

/** The task's list has not been moved to Trash. */
const listIsActive = sql`exists (select 1 from ${lists} where ${lists.id} = ${tasks.listId} and ${lists.deletedAt} is null)`;

export const activeTask = (userId: string, taskId: string) =>
  and(eq(tasks.userId, userId), eq(tasks.id, taskId), isNull(tasks.deletedAt), listIsActive);

/** Active tasks in a list (top level and subtasks, open and done), in position order. */
export async function listTasksInList(userId: string, listId: string): Promise<TaskData[]> {
  return db
    .select(taskColumns)
    .from(tasks)
    .where(
      and(
        eq(tasks.userId, userId),
        eq(tasks.listId, listId),
        isNull(tasks.deletedAt),
        listIsActive,
      ),
    )
    .orderBy(asc(tasks.position));
}

export async function getListTasks(userId: string, listId: string): Promise<TaskRow[]> {
  const rows = await listTasksInList(userId, listId);
  const [flagged, tagged] = await Promise.all([
    withReminderFlags(userId, rows),
    withPlanTags(userId, rows),
  ]);
  return flagged.map((r, i) => ({ ...r, ...planTagOf(tagged[i]) }));
}

export async function getTask(userId: string, taskId: string): Promise<Task | null> {
  const [row] = await db.select().from(tasks).where(activeTask(userId, taskId));
  return row ?? null;
}

/** A task and its subtasks (for the detail drawer). */
export async function getTaskDetail(
  userId: string,
  taskId: string,
): Promise<{ task: TaskRow; subtasks: TaskRow[] } | null> {
  const found = await getTask(userId, taskId);
  if (!found) return null;
  const [task] = await withReminderFlags(userId, [found]);
  const subtasks = await db
    .select()
    .from(tasks)
    .where(and(eq(tasks.userId, userId), eq(tasks.parentId, taskId), isNull(tasks.deletedAt)))
    .orderBy(asc(tasks.position));
  return { task, subtasks };
}
