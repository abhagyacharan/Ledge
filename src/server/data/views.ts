import "server-only";
import {
  and,
  count,
  desc,
  eq,
  gte,
  ilike,
  inArray,
  isNotNull,
  isNull,
  lte,
  min,
  or,
  sql,
  type SQL,
} from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db } from "@/server/db/client";
import { lists, tasks, type Task } from "@/server/db/schema";
import { planTagOf, taskColumns, withPlanTags, withReminderFlags, type TaskRow } from "./tasks";

/**
 * Queries behind the cross-list views: Overview, Today, Upcoming, All and Completed.
 * Every function takes `userId` and filters by it. A task is only returned when it is not in Trash
 * and its list is neither in Trash nor archived (archiving puts a list, and its tasks, away).
 */

export type ViewTask = TaskRow & {
  listName: string;
  listIcon: string | null;
  listIsInbox: boolean;
  /** Title of the parent task when this task is a subtask. */
  parentTitle: string | null;
};

const parent = alias(tasks, "parent_task");

async function fetchViewTasks(
  userId: string,
  where: SQL | undefined,
  options: { order?: SQL; limit?: number } = {},
): Promise<ViewTask[]> {
  const query = db
    .select({
      task: taskColumns,
      listName: lists.name,
      listIcon: lists.icon,
      listIsInbox: lists.isInbox,
      parentTitle: parent.title,
    })
    .from(tasks)
    .innerJoin(lists, and(eq(lists.id, tasks.listId), eq(lists.userId, userId)))
    .leftJoin(parent, and(eq(parent.id, tasks.parentId), eq(parent.userId, userId)))
    .where(
      and(
        eq(tasks.userId, userId),
        isNull(tasks.deletedAt),
        isNull(lists.deletedAt),
        eq(lists.isArchived, false),
        where,
      ),
    )
    .$dynamic();
  const rows = await (options.order ? query.orderBy(options.order) : query).limit(
    options.limit ?? 5000,
  );
  const plain = rows.map((r) => r.task);
  const [flagged, tagged] = await Promise.all([
    withReminderFlags(userId, plain),
    withPlanTags(userId, plain),
  ]);
  return rows.map((r, i) => ({
    ...flagged[i],
    ...planTagOf(tagged[i]),
    listName: r.listName,
    listIcon: r.listIcon,
    listIsInbox: r.listIsInbox,
    parentTitle: r.parentTitle,
  }));
}

/**
 * Full-text search over titles and notes (CLAUDE.md §6.2). Words are matched by their stem
 * ("pay" finds "paying") and as the start of a word while typing ("gro" finds "groceries"), all
 * words must match, and titles are also matched as plain text so a stop word like "the" still
 * finds something. Best matches first. Tasks in Trash, or in a list in Trash or archived, are
 * never returned; the words are reduced to letters and digits before they reach the query.
 */
export function searchTasks(userId: string, text: string, limit = 100): Promise<ViewTask[]> {
  const words = (text.match(/[\p{L}\p{N}]+/gu) ?? []).slice(0, 10);
  if (words.length === 0) return Promise.resolve([]);
  const query = sql`to_tsquery('english', ${words.map((w) => `${w}:*`).join(" & ")})`;
  // Letters and digits only, so nothing in here is a LIKE wildcard.
  const plain = `%${words.join(" ")}%`;
  return fetchViewTasks(userId, or(sql`${tasks.search} @@ ${query}`, ilike(tasks.title, plain)), {
    order: sql`ts_rank(${tasks.search}, ${query}) desc, ${tasks.updatedAt} desc`,
    limit,
  });
}

/** Open tasks due on or before `today` (overdue and today), subtasks included. */
export function getDueByTasks(userId: string, today: string): Promise<ViewTask[]> {
  return fetchViewTasks(
    userId,
    and(eq(tasks.status, "open"), isNotNull(tasks.dueDate), lte(tasks.dueDate, today)),
  );
}

/** Open tasks due between `from` and `to` (inclusive), subtasks included. */
export function getDueBetweenTasks(userId: string, from: string, to: string): Promise<ViewTask[]> {
  return fetchViewTasks(
    userId,
    and(eq(tasks.status, "open"), gte(tasks.dueDate, from), lte(tasks.dueDate, to)),
  );
}

/**
 * Open repeating tasks that follow a fixed schedule and are due on or before `to` (any date up to
 * it, so an overdue or today task still shows its later days in Upcoming).
 */
export function getRepeatingTasks(userId: string, to: string): Promise<ViewTask[]> {
  return fetchViewTasks(
    userId,
    and(
      eq(tasks.status, "open"),
      isNull(tasks.parentId),
      isNotNull(tasks.recurrenceRule),
      eq(tasks.recurrenceMode, "fixed"),
      isNotNull(tasks.dueDate),
      lte(tasks.dueDate, to),
    ),
  );
}

/** Every open repeating task with a date, in either mode (the Repeating cards in Today and Upcoming). */
export function getOpenRepeatingTasks(userId: string): Promise<ViewTask[]> {
  return fetchViewTasks(
    userId,
    and(
      eq(tasks.status, "open"),
      isNull(tasks.parentId),
      isNotNull(tasks.recurrenceRule),
      isNotNull(tasks.dueDate),
    ),
    { order: sql`${tasks.dueDate}, ${tasks.dueTime} nulls last, ${tasks.title}` },
  );
}

/**
 * "Today across your plans" (docs/specs/plans-redesign.md §3): open top-level tasks of the given
 * plans due on or before `today` (overdue first), finished copies of repeats left out.
 */
export function getPlansDueByTasks(
  userId: string,
  planIds: string[],
  today: string,
): Promise<ViewTask[]> {
  if (planIds.length === 0) return Promise.resolve([]);
  return fetchViewTasks(
    userId,
    and(
      eq(tasks.status, "open"),
      isNull(tasks.parentId),
      isNull(tasks.recurrenceOriginId),
      isNotNull(tasks.dueDate),
      lte(tasks.dueDate, today),
      inArray(tasks.planId, planIds),
    ),
    {
      order: sql`${tasks.dueDate}, ${tasks.dueTime} nulls last, ${tasks.priority} desc, ${tasks.position}`,
    },
  );
}

/**
 * Every task, subtasks included, so parents can show progress. With `openOnly`, finished tasks are
 * left out, except the finished subtasks of an open task (its "2/5" needs them): years of finished
 * tasks would otherwise be sent to a page that hides them.
 */
export function getAllTasks(
  userId: string,
  options: { openOnly?: boolean } = {},
): Promise<ViewTask[]> {
  return fetchViewTasks(
    userId,
    options.openOnly ? or(eq(tasks.status, "open"), eq(parent.status, "open")) : undefined,
    // Open tasks first, then the latest finished, so the row limit only ever cuts the oldest ones.
    { order: sql`${tasks.completedAt} desc nulls first` },
  );
}

/** How many finished top-level tasks All tasks holds (for its "12 completed"), without reading them. */
export async function countDoneTasks(userId: string): Promise<number> {
  const [row] = await db
    .select({ n: count() })
    .from(tasks)
    .innerJoin(lists, and(eq(lists.id, tasks.listId), eq(lists.userId, userId)))
    .where(
      and(
        eq(tasks.userId, userId),
        eq(tasks.status, "done"),
        isNull(tasks.parentId),
        isNull(tasks.deletedAt),
        isNull(lists.deletedAt),
        eq(lists.isArchived, false),
      ),
    );
  return row?.n ?? 0;
}

/** The most recently finished tasks, newest first. */
export function getCompletedTasks(userId: string, limit = 200): Promise<ViewTask[]> {
  return fetchViewTasks(userId, eq(tasks.status, "done"), {
    order: desc(tasks.completedAt),
    limit,
  });
}

/**
 * Finished on one day (a floating date, read in `timeZone`). Written as a range of moments, not as
 * a date worked out per row, so the index on `completed_at` finds them.
 */
function finishedOn(date: string, timeZone: string): SQL | undefined {
  return and(
    eq(tasks.status, "done"),
    sql`${tasks.completedAt} >= (${date}::date)::timestamp at time zone ${timeZone}`,
    sql`${tasks.completedAt} < (${date}::date + 1)::timestamp at time zone ${timeZone}`,
  );
}

/** Tasks finished on one day (a floating date, read in `timeZone`), newest first. */
export function getCompletedTasksOn(
  userId: string,
  date: string,
  timeZone: string,
): Promise<ViewTask[]> {
  return fetchViewTasks(userId, finishedOn(date, timeZone), { order: desc(tasks.completedAt) });
}

/**
 * The task figures on Home, counted by the database: reading every due task in full only to count
 * them also looked up their reminders and plans. Same tasks as `getDueByTasks` and
 * `getCompletedTasksOn`, subtasks included.
 */
export async function getTodayTaskCounts(
  userId: string,
  today: string,
  timeZone: string,
): Promise<{ dueToday: number; overdue: number; doneToday: number; overdueDate: string | null }> {
  const inView = and(
    eq(tasks.userId, userId),
    isNull(tasks.deletedAt),
    isNull(lists.deletedAt),
    eq(lists.isArchived, false),
  );
  const ownList = and(eq(lists.id, tasks.listId), eq(lists.userId, userId));
  const [[due], [done]] = await Promise.all([
    db
      .select({
        dueToday: sql<number>`count(*) filter (where ${tasks.dueDate} = ${today})`.mapWith(Number),
        overdue: sql<number>`count(*) filter (where ${tasks.dueDate} < ${today})`.mapWith(Number),
        oldest: min(tasks.dueDate),
      })
      .from(tasks)
      .innerJoin(lists, ownList)
      .where(and(inView, eq(tasks.status, "open"), lte(tasks.dueDate, today))),
    db
      .select({ n: count() })
      .from(tasks)
      .innerJoin(lists, ownList)
      .where(and(inView, finishedOn(today, timeZone))),
  ]);
  const overdue = due?.overdue ?? 0;
  return {
    dueToday: due?.dueToday ?? 0,
    overdue,
    doneToday: done?.n ?? 0,
    overdueDate: overdue === 1 ? (due?.oldest ?? null) : null,
  };
}

export type { Task };

export type ListProgress = { listId: string; open: number; done: number };

/**
 * Open and finished top-level tasks per list (subtasks and Trash left out), for the progress
 * bars on the Tasks overview. Lists with no tasks are simply absent.
 */
export async function getListProgress(userId: string): Promise<ListProgress[]> {
  const rows = await db
    .select({
      listId: tasks.listId,
      open: sql<number>`count(*) filter (where ${tasks.status} = 'open')`.mapWith(Number),
      done: sql<number>`count(*) filter (where ${tasks.status} = 'done')`.mapWith(Number),
    })
    .from(tasks)
    .innerJoin(lists, and(eq(lists.id, tasks.listId), eq(lists.userId, userId)))
    .where(
      and(
        eq(tasks.userId, userId),
        isNull(tasks.parentId),
        isNull(tasks.deletedAt),
        isNull(lists.deletedAt),
        eq(lists.isArchived, false),
        // A repeating task's finished copies would inflate "done"; count the task itself only.
        isNull(tasks.recurrenceOriginId),
      ),
    )
    .groupBy(tasks.listId);
  return rows;
}
