import { trimTime, type IsoDate, type IsoTime } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { KIND_ROUTES } from "@/modules/expenses/categories";
import type { EntryKind } from "@/server/db/schema";
import { LATE_LIMIT_MS, snoozeMoment, zonedTimeToUtc } from "./reminder-time";

/**
 * Day nudges and bill reminders (docs/specs/reminders.md §14, §15). Pure: no server imports, no
 * clock of its own. Both go out once a day at a set time in the user's timezone (the morning time,
 * and the evening time for the second nudge), held by quiet hours like task reminders.
 */

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

/** A day nudge up to this late is still sent; an older one is dropped for the day (§14). */
export const NUDGE_LATE_LIMIT_MS = 2 * HOUR;

/** A bill reminder up to this late is still sent, like a task reminder (§15). */
export const BILL_LATE_LIMIT_MS = LATE_LIMIT_MS;

/** How many task names a nudge's text lists before "+N". */
export const NUDGE_NAMES_SHOWN = 2;

export type DaySlot = "morning" | "evening";

export type DayMomentInput = {
  /** The user's local day. */
  date: IsoDate;
  /** The wall-clock time on that day. */
  time: IsoTime;
  timeZone: string;
  quietStart: IsoTime | null;
  quietEnd: IsoTime | null;
};

/**
 * When a once-a-day notification goes out: `time` on `date` in the user's timezone, or the end of
 * quiet hours when it falls inside them (`held`).
 */
export function dayMoment(input: DayMomentInput): { at: Date; held: boolean } {
  const at = zonedTimeToUtc(input.date, trimTime(input.time), input.timeZone);
  return snoozeMoment({
    until: at,
    timeZone: input.timeZone,
    quietStart: input.quietStart,
    quietEnd: input.quietEnd,
  });
}

/** The wall-clock time of a nudge slot. */
export function slotTime(slot: DaySlot, morningTime: IsoTime, eveningTime: IsoTime): IsoTime {
  return slot === "morning" ? morningTime : eveningTime;
}

export type DayDecision = "wait" | "send" | "skip";

/** Not yet, now, or too late to bother (more than `limitMs` after its moment). */
export function dayDecision(now: Date, at: Date, limitMs: number): DayDecision {
  const lateBy = now.getTime() - at.getTime();
  if (lateBy < 0) return "wait";
  return lateBy > limitMs ? "skip" : "send";
}

/** "3 tasks for today" and "Pay rent, Call bank, +1". */
export function nudgeText(titles: readonly string[]): { title: string; body: string } {
  const count = titles.length;
  const title = `${count} ${count === 1 ? "task" : "tasks"} for today`;
  const shown = titles.slice(0, NUDGE_NAMES_SHOWN);
  const rest = count - shown.length;
  const body = rest > 0 ? [...shown, `+${rest}`].join(", ") : shown.join(", ");
  return { title, body };
}

/** "Bill due today" and "Home loan · ₹12,500.00". */
export function billText(input: {
  title: string;
  amountMinor: number;
  currency: string;
  locale: string;
  held: boolean;
}): { title: string; body: string } {
  const parts = [input.title, formatMoney(input.amountMinor, input.currency, input.locale)];
  if (input.held) parts.push("Held during quiet hours");
  return { title: "Bill due today", body: parts.join(" · ") };
}

/** The entry's tab on the Expense Tracker, at the entry's month. */
export function billUrl(kind: EntryKind, date: IsoDate): string {
  const year = Number(date.slice(0, 4));
  const month = Number(date.slice(5, 7));
  return `${KIND_ROUTES[kind]}?y=${year}&m=${month}`;
}

/**
 * What an entry's `reminded_key` says about its bill reminder for `date` (the entry's date): not
 * sent yet, sent, or sent and snoozed until a moment. A key for another date (the entry moved)
 * reads as not sent.
 *
 * Stored forms: `null`, `"<date>"` (sent), `"<date>|snooze|<ISO instant>"` (sent, ring again then).
 */
export type BillKeyState =
  { state: "unsent" } | { state: "sent" } | { state: "snoozed"; until: Date };

const SNOOZE_MARK = "|snooze|";

export function readBillKey(stored: string | null, date: IsoDate): BillKeyState {
  if (stored === date) return { state: "sent" };
  if (stored?.startsWith(`${date}${SNOOZE_MARK}`)) {
    const until = new Date(stored.slice(date.length + SNOOZE_MARK.length));
    if (!Number.isNaN(until.getTime())) return { state: "snoozed", until };
    // A key that cannot be read is treated as sent, never as a reason to send again.
    return { state: "sent" };
  }
  return { state: "unsent" };
}

/** The key that marks the bill reminder for `date` as sent. */
export function billSentKey(date: IsoDate): string {
  return date;
}

/** The key that marks it sent and snoozed until `until`. */
export function billSnoozeKey(date: IsoDate, until: Date): string {
  return `${date}${SNOOZE_MARK}${until.toISOString()}`;
}

/**
 * True for a bill that still needs paying: a scheduled EMI, or an unconfirmed expense (made by a
 * repeating template). Repeating income and investments are not bills.
 */
export function isOpenBill(entry: {
  kind: EntryKind;
  status: string | null;
  confirmed: boolean;
}): boolean {
  return (
    (entry.kind === "emi" && entry.status === "scheduled") ||
    (entry.kind === "expense" && !entry.confirmed)
  );
}

/** True for a kind a bill reminder can be about (its Paid button only acts on these). */
export function isBillKind(kind: EntryKind): boolean {
  return kind === "emi" || kind === "expense";
}
