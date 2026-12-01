import "server-only";
import { and, asc, eq, isNull, or, sql } from "drizzle-orm";
import {
  billSentKey,
  billSnoozeKey,
  isBillKind,
  isOpenBill,
} from "@/modules/reminders/day-reminders";
import { SNOOZE_MS } from "@/modules/reminders/reminder-time";
import { db } from "@/server/db/client";
import { financeEntries, type FinanceEntry } from "@/server/db/schema";
import { confirmEntry } from "@/server/data/finance-recurring";
import { getEntry, markEmiPaid } from "@/server/data/finance";

/**
 * Data for bill reminders (docs/specs/reminders.md §15): EMIs still scheduled and repeating
 * entries not yet confirmed, on the day they are due. Every function takes `userId` and filters by
 * it (CLAUDE.md §5); another user's entry looks like one that does not exist.
 */

export type DueBill = Pick<
  FinanceEntry,
  "id" | "kind" | "title" | "amountMinor" | "entryDate" | "status" | "confirmed" | "remindedKey"
>;

/** The user's open bills dated `date`: scheduled EMIs and unconfirmed expenses, not in Trash. */
export function listBillsDue(userId: string, date: string): Promise<DueBill[]> {
  return db
    .select({
      id: financeEntries.id,
      kind: financeEntries.kind,
      title: financeEntries.title,
      amountMinor: financeEntries.amountMinor,
      entryDate: financeEntries.entryDate,
      status: financeEntries.status,
      confirmed: financeEntries.confirmed,
      remindedKey: financeEntries.remindedKey,
    })
    .from(financeEntries)
    .where(
      and(
        eq(financeEntries.userId, userId),
        eq(financeEntries.entryDate, date),
        isNull(financeEntries.deletedAt),
        // Bills are money going out: repeating income and investments are never reminded.
        or(
          and(eq(financeEntries.kind, "emi"), eq(financeEntries.status, "scheduled")),
          and(eq(financeEntries.kind, "expense"), eq(financeEntries.confirmed, false)),
        ),
      ),
    )
    .orderBy(asc(financeEntries.createdAt), asc(financeEntries.id));
}

/**
 * Moves an entry's `reminded_key` from the value the caller read to `next`. True only for the one
 * caller whose read was still current, so two ticks never both send.
 */
export async function claimBillReminder(
  userId: string,
  entryId: string,
  read: string | null,
  next: string,
): Promise<boolean> {
  const rows = await db
    .update(financeEntries)
    .set({ remindedKey: next })
    .where(
      and(
        eq(financeEntries.userId, userId),
        eq(financeEntries.id, entryId),
        isNull(financeEntries.deletedAt),
        sql`${financeEntries.remindedKey} is not distinct from ${read}::text`,
        sql`${financeEntries.remindedKey} is distinct from ${next}::text`,
      ),
    )
    .returning({ id: financeEntries.id });
  return rows.length > 0;
}

export type BillPaidResult = "done" | "not_found" | "stale";

/**
 * Paid from a notification: an EMI is marked paid on `today` (the user's day); an unconfirmed
 * expense is confirmed. Already paid or confirmed is fine ("done"). A notification for another
 * date (`round`, the entry date it was sent for) is "stale": the entry moved since. Income and
 * investments are never bills, so Paid does nothing to them ("stale" opens the app).
 */
export async function markBillPaid(
  userId: string,
  entryId: string,
  today: string,
  round?: string | null,
): Promise<BillPaidResult> {
  const entry = await getEntry(userId, entryId);
  if (!entry) return "not_found";
  if (typeof round === "string" && round !== entry.entryDate) return "stale";
  if (!isBillKind(entry.kind)) return "stale";
  if (entry.kind === "emi" && entry.status !== "paid") {
    if (!(await markEmiPaid(userId, entryId, today))) return "not_found";
  }
  if (!entry.confirmed && !(await confirmEntry(userId, entryId))) return "not_found";
  // A pending snooze must not ring for a bill that is paid.
  await db
    .update(financeEntries)
    .set({ remindedKey: billSentKey(entry.entryDate) })
    .where(and(eq(financeEntries.userId, userId), eq(financeEntries.id, entryId)));
  return "done";
}

/**
 * Snooze from a notification: the same bill reminder again in ten minutes, today only. Returns when
 * it rings again, "stale" for a notification about another date or a bill already paid, or null
 * when the entry is not this user's.
 */
export async function snoozeBill(
  userId: string,
  entryId: string,
  now: Date,
  round?: string | null,
): Promise<Date | "stale" | null> {
  const entry = await getEntry(userId, entryId);
  if (!entry) return null;
  if (typeof round === "string" && round !== entry.entryDate) return "stale";
  if (!isOpenBill(entry)) return "stale";
  const until = new Date(now.getTime() + SNOOZE_MS);
  const rows = await db
    .update(financeEntries)
    .set({ remindedKey: billSnoozeKey(entry.entryDate, until) })
    .where(
      and(
        eq(financeEntries.userId, userId),
        eq(financeEntries.id, entryId),
        isNull(financeEntries.deletedAt),
      ),
    )
    .returning({ id: financeEntries.id });
  return rows.length > 0 ? until : null;
}
