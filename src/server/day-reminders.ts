import "server-only";
import { and, eq, exists, gt, or, sql } from "drizzle-orm";
import { todayIn } from "@/lib/dates";
import {
  BILL_LATE_LIMIT_MS,
  billSentKey,
  billText,
  billUrl,
  dayDecision,
  dayMoment,
  NUDGE_LATE_LIMIT_MS,
  nudgeText,
  readBillKey,
  slotTime,
} from "@/modules/reminders/day-reminders";
import { snoozeMoment, snoozeTooOld } from "@/modules/reminders/reminder-time";
import { db } from "@/server/db/client";
import {
  DAY_NUDGE_SLOTS,
  pushSubscriptions,
  session,
  userSettings,
  type DayNudgeSlot,
} from "@/server/db/schema";
import { claimBillReminder, listBillsDue, type DueBill } from "@/server/data/bill-reminders";
import { claimDayNudge, listNudgeTasks, nudgeSlotsSent } from "@/server/data/day-nudges";
import { materializeRecurring } from "@/server/data/finance-recurring";
import { sendToUser } from "@/server/push";

/**
 * The once-a-day parts of the reminder tick (docs/specs/reminders.md §14, §15): the grouped
 * morning and evening nudges for date-only tasks due today, and the morning bill reminders. Both
 * run for the user's own today only, so earlier days never nag.
 */

export type DayCounts = {
  /** Day nudges sent. */
  nudges: number;
  /** Bill reminders sent (snoozes included). */
  bills: number;
  /** Failures (logged by kind only). */
  errors: number;
};

type DayUser = Awaited<ReturnType<typeof loadDayUsers>>[number];

/** Users with day nudges or bill reminders on and at least one live push subscription. */
function loadDayUsers(now: Date) {
  return db
    .select({
      userId: userSettings.userId,
      timezone: userSettings.timezone,
      locale: userSettings.locale,
      currency: userSettings.currency,
      morningTime: userSettings.reminderMorningTime,
      eveningTime: userSettings.reminderEveningTime,
      dayNudgesOn: userSettings.dayNudgesOn,
      billRemindersOn: userSettings.billRemindersOn,
      quietStart: userSettings.quietStart,
      quietEnd: userSettings.quietEnd,
    })
    .from(userSettings)
    .where(
      and(
        or(eq(userSettings.dayNudgesOn, true), eq(userSettings.billRemindersOn, true)),
        exists(
          db
            .select({ one: sql`1` })
            .from(pushSubscriptions)
            .innerJoin(session, eq(session.id, pushSubscriptions.sessionId))
            .where(
              and(eq(pushSubscriptions.userId, userSettings.userId), gt(session.expiresAt, now)),
            ),
        ),
      ),
    );
}

/**
 * The day's nudges for one user. A slot goes out at its time (held by quiet hours) up to two hours
 * late, only when there is something to list, and is claimed in `day_nudges` first so it is sent
 * once. When both slots are due at once (the app was away, or the times are close) only the later
 * one is sent; the earlier is claimed silently. A slot more than two hours past is left unclaimed,
 * so moving the time later the same day still sends it.
 */
async function nudgeUser(u: DayUser, today: string, now: Date, counts: DayCounts): Promise<void> {
  const sent = await nudgeSlotsSent(u.userId, today);
  const due: { slot: DayNudgeSlot; at: number }[] = [];
  for (const slot of DAY_NUDGE_SLOTS) {
    if (sent.includes(slot)) continue;
    const moment = dayMoment({
      date: today,
      time: slotTime(slot, u.morningTime, u.eveningTime),
      timeZone: u.timezone,
      quietStart: u.quietStart,
      quietEnd: u.quietEnd,
    });
    // A quiet-hours hold that runs past midnight belongs to another day: never sent.
    if (todayIn(u.timezone, moment.at) !== today) continue;
    if (dayDecision(now, moment.at, NUDGE_LATE_LIMIT_MS) === "send") {
      due.push({ slot, at: moment.at.getTime() });
    }
  }
  if (due.length === 0) return;
  const items = await listNudgeTasks(u.userId, today);
  if (items.length === 0) return;
  due.sort((x, y) => y.at - x.at);
  const [latest, ...earlier] = due;
  for (const older of earlier) await claimDayNudge(u.userId, today, older.slot);
  if (!(await claimDayNudge(u.userId, today, latest.slot))) return;
  const text = nudgeText(items.map((t) => t.title));
  await sendToUser(u.userId, {
    type: "nudge",
    title: text.title,
    body: text.body,
    url: "/today",
    tag: "ledge-day-nudge",
  });
  counts.nudges += 1;
}

async function sendBill(u: DayUser, bill: DueBill, held: boolean): Promise<void> {
  const text = billText({
    title: bill.title,
    amountMinor: bill.amountMinor,
    currency: u.currency,
    locale: u.locale,
    held,
  });
  await sendToUser(u.userId, {
    type: "bill",
    entryId: bill.id,
    title: text.title,
    body: text.body,
    url: billUrl(bill.kind, bill.entryDate),
    tag: `bill-${bill.id}`,
    round: bill.entryDate,
  });
}

/**
 * The day's bill reminders for one user: one per open bill dated today, at the morning time (held
 * by quiet hours), up to six hours late. A snoozed bill rings again when its snooze ends. Each send
 * is claimed on the entry's `reminded_key` first.
 */
async function billUser(u: DayUser, today: string, now: Date, counts: DayCounts): Promise<void> {
  const moment = dayMoment({
    date: today,
    time: u.morningTime,
    timeZone: u.timezone,
    quietStart: u.quietStart,
    quietEnd: u.quietEnd,
  });
  const decision = dayDecision(now, moment.at, BILL_LATE_LIMIT_MS);
  // Today's entries from repeating templates are made here too, so their reminder does not wait
  // for the Expense Tracker to be opened. Idempotent; at most one entry per template a month.
  if (decision === "send") await materializeRecurring(u.userId, today);
  const bills = await listBillsDue(u.userId, today);
  for (const bill of bills) {
    const state = readBillKey(bill.remindedKey, bill.entryDate);
    if (state.state === "sent") continue;
    if (state.state === "snoozed") {
      const ring = snoozeMoment({
        until: state.until,
        timeZone: u.timezone,
        quietStart: u.quietStart,
        quietEnd: u.quietEnd,
      });
      if (ring.at.getTime() > now.getTime()) continue;
      const won = await claimBillReminder(
        u.userId,
        bill.id,
        bill.remindedKey,
        billSentKey(bill.entryDate),
      );
      if (!won || snoozeTooOld(now, ring.at)) continue;
      await sendBill(u, bill, ring.held);
      counts.bills += 1;
      continue;
    }
    if (decision !== "send") continue;
    const won = await claimBillReminder(
      u.userId,
      bill.id,
      bill.remindedKey,
      billSentKey(bill.entryDate),
    );
    if (!won) continue;
    await sendBill(u, bill, moment.held);
    counts.bills += 1;
  }
}

/** Errors are logged by kind only: a database error's text could carry task or money details. */
function logSafely(context: string, error: unknown) {
  const cause = (error as { cause?: { code?: unknown } } | null)?.cause;
  const code = typeof cause?.code === "string" ? ` (${cause.code})` : "";
  const name = error instanceof Error ? error.name : typeof error;
  console.error(`${context}: ${name}${code}`);
}

/** One pass of the day nudges and bill reminders at `now`. Safe to run twice at once. */
export async function runDayReminders(now: Date): Promise<DayCounts> {
  const counts: DayCounts = { nudges: 0, bills: 0, errors: 0 };
  const users = await loadDayUsers(now);
  await Promise.all(
    users.map(async (u) => {
      const today = todayIn(u.timezone, now);
      if (u.dayNudgesOn) {
        try {
          await nudgeUser(u, today, now, counts);
        } catch (error) {
          counts.errors += 1;
          logSafely("Day nudge failed", error);
        }
      }
      if (u.billRemindersOn) {
        try {
          await billUser(u, today, now, counts);
        } catch (error) {
          counts.errors += 1;
          logSafely("Bill reminder failed", error);
        }
      }
    }),
  );
  return counts;
}
