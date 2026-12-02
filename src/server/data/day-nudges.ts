import "server-only";
import { and, asc, desc, eq, isNull, or } from "drizzle-orm";
import { db } from "@/server/db/client";
import { dayNudges, lists, taskReminders, tasks, type DayNudgeSlot } from "@/server/db/schema";

/**
 * Data for the grouped day nudges (docs/specs/reminders.md §14). Every function takes `userId` and
 * filters by it (CLAUDE.md §5).
 */

export type NudgeTask = { id: string; title: string };

/**
 * The tasks a nudge for `date` lists: open, not in Trash, top level, due that day with no time, in
 * a list that is not archived or in Trash, and with no reminder of their own (a task with its own reminder,
 * None included, is left to it). Highest priority first, then oldest.
 */
export function listNudgeTasks(userId: string, date: string): Promise<NudgeTask[]> {
  return db
    .select({ id: tasks.id, title: tasks.title })
    .from(tasks)
    .innerJoin(
      lists,
      and(eq(lists.id, tasks.listId), isNull(lists.deletedAt), eq(lists.isArchived, false)),
    )
    .leftJoin(
      taskReminders,
      and(eq(taskReminders.taskId, tasks.id), eq(taskReminders.userId, tasks.userId)),
    )
    .where(
      and(
        eq(tasks.userId, userId),
        eq(tasks.dueDate, date),
        isNull(tasks.dueTime),
        eq(tasks.status, "open"),
        isNull(tasks.deletedAt),
        isNull(tasks.parentId),
        // No reminder of its own: no row, or only one the scheduler made for a default reminder.
        or(isNull(taskReminders.id), eq(taskReminders.fromDefault, true)),
      ),
    )
    .orderBy(desc(tasks.priority), asc(tasks.createdAt), asc(tasks.id));
}

/** The slots already claimed for the user on `date`. */
export async function nudgeSlotsSent(userId: string, date: string): Promise<DayNudgeSlot[]> {
  const rows = await db
    .select({ slot: dayNudges.slot })
    .from(dayNudges)
    .where(and(eq(dayNudges.userId, userId), eq(dayNudges.date, date)));
  return rows.map((r) => r.slot);
}

/**
 * Claims the nudge for the user, day and slot. True only for the one caller that inserted the row,
 * so a second process or an overlapping tick never sends it twice.
 */
export async function claimDayNudge(
  userId: string,
  date: string,
  slot: DayNudgeSlot,
): Promise<boolean> {
  const rows = await db
    .insert(dayNudges)
    .values({ userId, date, slot })
    .onConflictDoNothing({ target: [dayNudges.userId, dayNudges.date, dayNudges.slot] })
    .returning({ id: dayNudges.id });
  return rows.length > 0;
}
