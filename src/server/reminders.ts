import "server-only";
import {
  and,
  between,
  eq,
  exists,
  gt,
  inArray,
  isNotNull,
  isNull,
  lte,
  ne,
  or,
  sql,
} from "drizzle-orm";
import { todayIn } from "@/lib/dates";
import {
  defaultSendDecision,
  effectiveChoice,
  ownChoiceOf,
  reminderBody,
  reminderMoment,
  roundKey,
  sendDecision,
  SNOOZE_MS,
  snoozeMoment,
  snoozeTooOld,
} from "@/modules/reminders/reminder-time";
import type { ReminderChoice } from "@/modules/reminders/schema";
import { db } from "@/server/db/client";
import {
  lists,
  pushSubscriptions,
  session,
  taskReminders,
  tasks,
  userSettings,
} from "@/server/db/schema";
import { getUserSettings } from "@/server/data/settings";
import { runDayReminders } from "@/server/day-reminders";
import {
  completeRecurringTask,
  getTask,
  RecurringRoundTaken,
  setTaskDone,
} from "@/server/data/tasks";
import { pushConfigured, sendToUser, type PushPayload } from "@/server/push";

/**
 * The reminder scheduler (docs/specs/reminders.md §9). Every 30 seconds a tick works out each
 * candidate reminder's moment from what was chosen, claims the round in the database so it is
 * sent once even with two processes or overlapping ticks, then sends it with Web Push.
 */

const DAY = 86_400_000;
export const TICK_MS = 30_000;

export type TickCounts = {
  /** Tasks looked at. */
  considered: number;
  /** Reminders claimed and handed to the push sender (snoozes included). */
  sent: number;
  /** Of those, sent late (the app was away when the moment came). */
  late: number;
  /**
   * Claimed without a notification: more than six hours late, or a default reminder more than
   * 15 minutes late the first time it is seen.
   */
  skipped: number;
  /** Snoozes sent (also counted in `sent`). */
  snoozed: number;
  /** Reminders that failed to claim or send (day nudges and bills included). */
  errors: number;
  /** Grouped day nudges sent (not counted in `sent`; §14). */
  nudges: number;
  /** Bill reminders sent, snoozes included (not counted in `sent`; §15). */
  bills: number;
};

function utcDate(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

/** A user with at least one subscription whose sign-in session is still live. */
const hasLiveSubscription = (now: Date) =>
  exists(
    db
      .select({ one: sql`1` })
      .from(pushSubscriptions)
      .innerJoin(session, eq(session.id, pushSubscriptions.sessionId))
      .where(and(eq(pushSubscriptions.userId, tasks.userId), gt(session.expiresAt, now))),
  );

async function loadCandidates(now: Date) {
  const lo = utcDate(now.getTime() - 2 * DAY);
  const hi = utcDate(now.getTime() + 2 * DAY);
  const due = between(tasks.dueDate, lo, hi);
  return db
    .select({
      taskId: tasks.id,
      userId: tasks.userId,
      title: tasks.title,
      dueDate: tasks.dueDate,
      dueTime: tasks.dueTime,
      taskUpdatedAt: tasks.updatedAt,
      listName: lists.name,
      timezone: userSettings.timezone,
      locale: userSettings.locale,
      reminderDefault: userSettings.reminderDefault,
      reminderDefaultSince: userSettings.reminderDefaultSince,
      morningTime: userSettings.reminderMorningTime,
      quietStart: userSettings.quietStart,
      quietEnd: userSettings.quietEnd,
      reminder: {
        id: taskReminders.id,
        kind: taskReminders.kind,
        offsetMinutes: taskReminders.offsetMinutes,
        customDate: taskReminders.customDate,
        customTime: taskReminders.customTime,
        sentKey: taskReminders.sentKey,
        snoozedUntil: taskReminders.snoozedUntil,
        snoozedKey: taskReminders.snoozedKey,
        fromDefault: taskReminders.fromDefault,
        updatedAt: taskReminders.updatedAt,
      },
    })
    .from(tasks)
    .innerJoin(lists, and(eq(lists.id, tasks.listId), isNull(lists.deletedAt)))
    .innerJoin(userSettings, eq(userSettings.userId, tasks.userId))
    .leftJoin(
      taskReminders,
      and(eq(taskReminders.taskId, tasks.id), eq(taskReminders.userId, tasks.userId)),
    )
    .where(
      and(
        eq(tasks.status, "open"),
        isNull(tasks.deletedAt),
        hasLiveSubscription(now),
        or(
          and(isNotNull(taskReminders.snoozedUntil), lte(taskReminders.snoozedUntil, now)),
          and(
            eq(taskReminders.fromDefault, false),
            inArray(taskReminders.kind, ["at_due", "before"]),
            due,
          ),
          and(
            eq(taskReminders.fromDefault, false),
            eq(taskReminders.kind, "custom"),
            between(taskReminders.customDate, lo, hi),
          ),
          // The default (§5): every open task with a date and time and no choice of its own (no
          // row, or a row the scheduler made for an earlier default reminder).
          and(
            or(isNull(taskReminders.id), eq(taskReminders.fromDefault, true)),
            isNotNull(tasks.dueTime),
            due,
            ne(userSettings.reminderDefault, "none"),
          ),
        ),
      ),
    );
}

type Candidate = Awaited<ReturnType<typeof loadCandidates>>[number];

/** Marks a reminder row's round as sent. True only for the one caller that won the claim. */
async function claimRow(userId: string, reminderId: string, key: string): Promise<boolean> {
  const rows = await db
    .update(taskReminders)
    .set({ sentKey: key })
    .where(
      and(
        eq(taskReminders.id, reminderId),
        eq(taskReminders.userId, userId),
        sql`${taskReminders.sentKey} is distinct from ${key}`,
      ),
    )
    .returning({ id: taskReminders.id });
  return rows.length > 0;
}

/**
 * Claims a round of a default reminder. The task has no choice of its own, so the claim inserts
 * (or updates) a row marked `from_default`: it only remembers what was sent, and the task keeps
 * following the current default. A row the person made in the meantime (None, say) is left alone.
 */
async function claimDefault(
  userId: string,
  taskId: string,
  choice: ReminderChoice,
  key: string,
): Promise<boolean> {
  if (choice.kind !== "at_due" && choice.kind !== "before") return false;
  const offsetMinutes = choice.kind === "before" ? choice.offsetMinutes : null;
  const rows = await db
    .insert(taskReminders)
    .values({ userId, taskId, kind: choice.kind, offsetMinutes, sentKey: key, fromDefault: true })
    .onConflictDoUpdate({
      target: taskReminders.taskId,
      set: { kind: choice.kind, offsetMinutes, sentKey: key, updatedAt: new Date() },
      setWhere: sql`${taskReminders.sentKey} is distinct from ${key}
        and ${taskReminders.userId} = ${userId}
        and ${taskReminders.fromDefault} = true`,
    })
    .returning({ id: taskReminders.id });
  return rows.length > 0;
}

/**
 * Clears a snooze that has come due. With `sentKey` the round is also marked sent. True only for
 * the caller that won the claim.
 */
async function claimSnooze(
  userId: string,
  reminderId: string,
  now: Date,
  sentKey: string | null,
): Promise<boolean> {
  const rows = await db
    .update(taskReminders)
    .set(
      sentKey
        ? { snoozedUntil: null, snoozedKey: null, sentKey }
        : { snoozedUntil: null, snoozedKey: null },
    )
    .where(
      and(
        eq(taskReminders.id, reminderId),
        eq(taskReminders.userId, userId),
        lte(taskReminders.snoozedUntil, now),
      ),
    )
    .returning({ id: taskReminders.id });
  return rows.length > 0;
}

/**
 * Snoozes that came due on a task finished or put in Trash in the meantime (a plain task ticked
 * in the app, say) are dropped, so reopening it later does not ring an old snooze.
 */
async function dropFinishedSnoozes(now: Date): Promise<void> {
  await db
    .update(taskReminders)
    .set({ snoozedUntil: null, snoozedKey: null })
    .where(
      and(
        lte(taskReminders.snoozedUntil, now),
        exists(
          db
            .select({ one: sql`1` })
            .from(tasks)
            .where(
              and(
                eq(tasks.id, taskReminders.taskId),
                or(ne(tasks.status, "open"), isNotNull(tasks.deletedAt)),
              ),
            ),
        ),
      ),
    );
}

function payloadFor(c: Candidate, now: Date, held: boolean, late: boolean): PushPayload {
  return {
    type: "reminder",
    taskId: c.taskId,
    title: c.title,
    body: reminderBody({
      dueDate: c.dueDate,
      dueTime: c.dueTime,
      listName: c.listName,
      held,
      now,
      timeZone: c.timezone,
      locale: c.locale,
    }),
    url: `/today?task=${c.taskId}`,
    tag: c.taskId,
    late,
    round: roundFor(choiceFor(c), c.dueDate),
  };
}

/** The round a notification belongs to: its due date, or null for a custom reminder. */
function roundFor(choice: ReminderChoice, dueDate: string | null): string | null {
  return choice.kind === "custom" ? null : dueDate;
}

function choiceFor(c: Candidate): ReminderChoice {
  return effectiveChoice({
    own: ownChoiceOf(c.reminder),
    reminderDefault: c.reminderDefault,
    dueTime: c.dueTime,
  });
}

async function handle(c: Candidate, now: Date, counts: TickCounts): Promise<void> {
  const choice = choiceFor(c);
  const moment = reminderMoment({
    taskId: c.taskId,
    dueDate: c.dueDate,
    dueTime: c.dueTime,
    choice,
    morningTime: c.morningTime,
    timeZone: c.timezone,
    quietStart: c.quietStart,
    quietEnd: c.quietEnd,
  });

  // A snooze that has come due sends the same reminder again (§7), whatever the choice, but only
  // for the round it was pressed on: ticked, moved or changed since, it is dropped silently.
  const reminder = c.reminder;
  if (reminder?.snoozedUntil && reminder.snoozedUntil.getTime() <= now.getTime()) {
    const key = roundKey(c.taskId, c.dueDate, c.dueTime, choice);
    if (reminder.snoozedKey !== null && reminder.snoozedKey !== key) {
      await claimSnooze(c.userId, reminder.id, now, null);
      return;
    }
    // Quiet hours hold a snooze too (§6): it waits, still pending, until they end.
    const ring = snoozeMoment({
      until: reminder.snoozedUntil,
      timeZone: c.timezone,
      quietStart: c.quietStart,
      quietEnd: c.quietEnd,
    });
    if (ring.at.getTime() > now.getTime()) return;
    // Mark the round sent only when its own moment has come, so a snooze pressed early (from a
    // test, say) does not swallow the reminder itself.
    const sentKey =
      reminder.snoozedKey !== null && moment && moment.at.getTime() <= now.getTime()
        ? moment.key
        : null;
    if (!(await claimSnooze(c.userId, reminder.id, now, sentKey))) return;
    if (snoozeTooOld(now, ring.at)) {
      counts.skipped += 1;
      return;
    }
    await sendToUser(c.userId, payloadFor(c, now, ring.held, false));
    counts.sent += 1;
    counts.snoozed += 1;
    return;
  }

  if (!moment) return;
  if (reminder && reminder.sentKey === moment.key) return;
  const changedTimes = [c.taskUpdatedAt, reminder?.updatedAt].filter(
    (d): d is Date => d instanceof Date,
  );
  const changedAt =
    changedTimes.length > 0 ? new Date(Math.max(...changedTimes.map((d) => d.getTime()))) : null;
  // A default reminder whose moment came before the default last changed is marked sent without a
  // notification, so switching the default sends no backlog (§5); otherwise the six-hour rule.
  const own = ownChoiceOf(reminder) !== null;
  const decision = own
    ? sendDecision(now, moment.at, changedAt)
    : defaultSendDecision(now, moment.at, changedAt, c.reminderDefaultSince);
  if (decision.action === "wait") return;

  const won =
    own && reminder
      ? await claimRow(c.userId, reminder.id, moment.key)
      : await claimDefault(c.userId, c.taskId, choice, moment.key);
  if (!won) return;
  if (decision.action === "skip") {
    counts.skipped += 1;
    return;
  }
  await sendToUser(c.userId, payloadFor(c, now, moment.held, decision.late));
  counts.sent += 1;
  if (decision.late) counts.late += 1;
}

/** Errors are logged by kind only: a database error's text could carry task details. */
function logSafely(context: string, error: unknown) {
  const cause = (error as { cause?: { code?: unknown } } | null)?.cause;
  const code = typeof cause?.code === "string" ? ` (${cause.code})` : "";
  const name = error instanceof Error ? error.name : typeof error;
  console.error(`${context}: ${name}${code}`);
}

/**
 * One pass of the scheduler at `now` (injectable for tests). Safe to run twice at once: each
 * round is claimed in the database before it is sent.
 */
export async function runReminderTick(now: Date): Promise<TickCounts> {
  const counts: TickCounts = {
    considered: 0,
    sent: 0,
    late: 0,
    skipped: 0,
    snoozed: 0,
    errors: 0,
    nudges: 0,
    bills: 0,
  };
  if (!pushConfigured()) return counts;
  try {
    await dropFinishedSnoozes(now);
  } catch (error) {
    logSafely("Reminder snooze clean-up failed", error);
  }
  const candidates = await loadCandidates(now);
  counts.considered = candidates.length;
  await Promise.all(
    candidates.map(async (c) => {
      try {
        await handle(c, now, counts);
      } catch (error) {
        counts.errors += 1;
        logSafely("Reminder failed", error);
      }
    }),
  );
  try {
    const day = await runDayReminders(now);
    counts.nudges = day.nudges;
    counts.bills = day.bills;
    counts.errors += day.errors;
  } catch (error) {
    counts.errors += 1;
    logSafely("Day reminders failed", error);
  }
  return counts;
}

type SchedulerGlobal = typeof globalThis & {
  __ledgeReminderScheduler?: ReturnType<typeof setInterval>;
};

/**
 * Starts the 30-second tick, once per process (instrumentation.ts). A tick still running when the
 * next is due is not overlapped; the next one simply waits for the following interval.
 */
export function startReminderScheduler(intervalMs: number = TICK_MS): void {
  const g = globalThis as SchedulerGlobal;
  if (g.__ledgeReminderScheduler) return;
  let running = false;
  const run = async () => {
    if (running) return;
    running = true;
    try {
      await runReminderTick(new Date());
    } catch (error) {
      logSafely("Reminder tick failed", error);
    } finally {
      running = false;
    }
  };
  const timer = setInterval(() => void run(), intervalMs);
  // Never keep the process alive just for reminders.
  timer.unref?.();
  g.__ledgeReminderScheduler = timer;
  void run();
}

/** Stops the scheduler (tests and hot reload). */
export function stopReminderScheduler(): void {
  const g = globalThis as SchedulerGlobal;
  if (g.__ledgeReminderScheduler) clearInterval(g.__ledgeReminderScheduler);
  g.__ledgeReminderScheduler = undefined;
}

export type ReminderDoneResult = "done" | "not_found" | "too_early" | "stale";

/**
 * True when a notification's round (its due date, sent in the payload) is not the task's round
 * any more: ticked in the app, moved, or a second press after a repeat moved on. Older
 * notifications send no round (undefined) and a custom reminder's is null; neither is checked.
 */
function isStale(round: string | null | undefined, dueDate: string | null): boolean {
  return typeof round === "string" && round !== dueDate;
}

/**
 * Done from a notification (§7): the same path as ticking the task in the app. A repeating task
 * moves to its next round; a repeat whose day has not come is refused, never ticked ahead. Two
 * presses at once finish one round: the due date only moves if it has not moved already.
 */
export async function completeFromReminder(
  userId: string,
  taskId: string,
  now: Date,
  round?: string | null,
): Promise<ReminderDoneResult> {
  const task = await getTask(userId, taskId);
  if (!task) return "not_found";
  if (isStale(round, task.dueDate)) return "stale";
  if (task.status === "done") return "done";
  const { timezone } = await getUserSettings(userId);
  const today = todayIn(timezone, now);
  if (task.recurrenceRule && !task.parentId && task.dueDate && task.dueDate > today) {
    return "too_early";
  }
  // A pending snooze must not ring for the next round (the tick's key check also drops it).
  await db
    .update(taskReminders)
    .set({ snoozedUntil: null, snoozedKey: null })
    .where(and(eq(taskReminders.taskId, taskId), eq(taskReminders.userId, userId)));
  try {
    if (await completeRecurringTask(userId, taskId, today, { exclusive: true })) return "done";
  } catch (error) {
    // Another press finished this round a moment ago.
    if (error instanceof RecurringRoundTaken) return "done";
    throw error;
  }
  return (await setTaskDone(userId, taskId, true)) ? "done" : "not_found";
}

/**
 * Snooze from a notification (§7): the same reminder again in ten minutes, for this round only
 * (the round's key is stored with it). A task reminded by the default gets a row holding the
 * default's choice; this round stays marked as sent. Returns when it will ring again, "stale"
 * for a notification whose round has passed, or null when the task is not this user's open task.
 */
export async function snoozeReminder(
  userId: string,
  taskId: string,
  now: Date,
  round?: string | null,
): Promise<Date | "stale" | null> {
  const task = await getTask(userId, taskId);
  if (!task || task.status !== "open") return null;
  if (isStale(round, task.dueDate)) return "stale";
  const until = new Date(now.getTime() + SNOOZE_MS);
  const [row] = await db
    .select()
    .from(taskReminders)
    .where(and(eq(taskReminders.taskId, taskId), eq(taskReminders.userId, userId)));
  const settings = await getUserSettings(userId);
  // The task's own choice, or the current default (a row made for a default reminder follows it).
  const choice = effectiveChoice({
    own: ownChoiceOf(row),
    reminderDefault: settings.reminderDefault,
    dueTime: task.dueTime,
  });
  const key = roundKey(task.id, task.dueDate, task.dueTime, choice);
  if (row) {
    await db
      .update(taskReminders)
      .set({ snoozedUntil: until, snoozedKey: key })
      .where(and(eq(taskReminders.id, row.id), eq(taskReminders.userId, userId)));
    return until;
  }

  // No row yet: one marked from_default remembers the snooze, and this round as sent.
  const values =
    choice.kind === "at_due" || choice.kind === "before"
      ? {
          kind: choice.kind,
          offsetMinutes: choice.kind === "before" ? choice.offsetMinutes : null,
          sentKey: key,
        }
      : { kind: "none" as const, offsetMinutes: null, sentKey: null };
  await db
    .insert(taskReminders)
    .values({ userId, taskId, ...values, fromDefault: true, snoozedUntil: until, snoozedKey: key })
    .onConflictDoUpdate({
      target: taskReminders.taskId,
      set: { snoozedUntil: until, snoozedKey: key },
      setWhere: sql`${taskReminders.userId} = ${userId}`,
    });
  return until;
}
