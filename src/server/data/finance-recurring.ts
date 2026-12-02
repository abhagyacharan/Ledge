import "server-only";
import { and, asc, eq, gte, isNull, lt, lte, or, sql } from "drizzle-orm";
import type { IsoDate } from "@/lib/dates";
import {
  inTemplateRange,
  monthEnd,
  monthStart,
  recurringDateIn,
} from "@/modules/expenses/recurring-dates";
import { db } from "@/server/db/client";
import {
  financeEntries,
  financeRecurring,
  type FinanceEntry,
  type FinanceRecurring,
  type RecurringKind,
  type SpendLabel,
} from "@/server/db/schema";

/**
 * Repeating money (docs/specs/money-first-roadmap.md, "Repeating money"): monthly templates that
 * make an unconfirmed entry on their day. Every function takes the authenticated `userId` and
 * filters by it (CLAUDE.md §5); another user's template looks exactly like one that does not
 * exist. Amounts are integer paise.
 */

export type RecurringInput = {
  kind: RecurringKind;
  title: string;
  category: string;
  amountMinor: number;
  /** Expenses only. */
  paymentMethod?: string | null;
  /** Expenses only. */
  spendLabel?: SpendLabel | null;
  /** 1 to 31; clamped to the month's last day. */
  dayOfMonth: number;
  startsOn: IsoDate;
  endsOn?: IsoDate | null;
};

/** The columns to write for a template. Expense-only columns are cleared on other kinds. */
function columnsFor(input: RecurringInput) {
  const isExpense = input.kind === "expense";
  return {
    kind: input.kind,
    title: input.title,
    category: input.category,
    amountMinor: input.amountMinor,
    paymentMethod: isExpense ? (input.paymentMethod ?? null) : null,
    spendLabel: isExpense ? (input.spendLabel ?? null) : null,
    dayOfMonth: input.dayOfMonth,
    startsOn: input.startsOn,
    endsOn: input.endsOn ?? null,
  };
}

const owned = (userId: string, id: string) =>
  and(eq(financeRecurring.userId, userId), eq(financeRecurring.id, id));

/** The user's templates: running ones first, then by name. */
export function listRecurring(userId: string): Promise<FinanceRecurring[]> {
  return db
    .select()
    .from(financeRecurring)
    .where(eq(financeRecurring.userId, userId))
    .orderBy(asc(financeRecurring.paused), asc(financeRecurring.title), asc(financeRecurring.id));
}

export async function getRecurring(userId: string, id: string): Promise<FinanceRecurring | null> {
  const [row] = await db.select().from(financeRecurring).where(owned(userId, id));
  return row ?? null;
}

/**
 * Creates a template. Pass `lastMadeOn` when an entry for its first month already exists (for
 * example the entry it was made from), so `materializeRecurring` does not make a second one.
 */
export async function createRecurring(
  userId: string,
  input: RecurringInput,
  options: { lastMadeOn?: IsoDate | null } = {},
): Promise<FinanceRecurring> {
  const [row] = await db
    .insert(financeRecurring)
    .values({ userId, ...columnsFor(input), lastMadeOn: options.lastMadeOn ?? null })
    .returning();
  return row;
}

/** Updates a template. Null when it is not the user's or is not of the given kind. */
export async function updateRecurring(
  userId: string,
  id: string,
  input: RecurringInput,
): Promise<FinanceRecurring | null> {
  const [row] = await db
    .update(financeRecurring)
    .set(columnsFor(input))
    .where(and(owned(userId, id), eq(financeRecurring.kind, input.kind)))
    .returning();
  return row ?? null;
}

/** Changes only the amount (the Subscriptions list). Null when it is not the user's. */
export async function setRecurringAmount(
  userId: string,
  id: string,
  amountMinor: number,
): Promise<FinanceRecurring | null> {
  const [row] = await db
    .update(financeRecurring)
    .set({ amountMinor })
    .where(owned(userId, id))
    .returning();
  return row ?? null;
}

/** Pauses or resumes a template. Null when it is not the user's. */
export async function pauseRecurring(
  userId: string,
  id: string,
  paused: boolean,
): Promise<FinanceRecurring | null> {
  const [row] = await db
    .update(financeRecurring)
    .set({ paused })
    .where(owned(userId, id))
    .returning();
  return row ?? null;
}

/**
 * Deletes a template. Entries it already made stay, no longer linked to it. False when it is not
 * the user's.
 */
export async function deleteRecurring(userId: string, id: string): Promise<boolean> {
  const rows = await db
    .delete(financeRecurring)
    .where(owned(userId, id))
    .returning({ id: financeRecurring.id });
  return rows.length > 0;
}

/**
 * Makes this month's entry for each of the user's running templates whose day has come: one
 * unconfirmed entry dated the template's day (clamped to the month's end), never before it starts
 * or after it ends. Returns the entries made. Only the current month is made; months missed while
 * the app was not opened are not filled in.
 *
 * Idempotent and safe to call at the same time from two requests: each template is claimed with a
 * conditional update of `last_made_on` (only when it is still before this month and no entry for
 * the template exists this month, Trash included) inside the same transaction as the insert. The
 * update locks the template's row, so a second caller waits, then re-checks `last_made_on`, finds
 * this month's date and makes nothing. A template's own date column is used instead of a unique
 * index on the entry's month, so moving a made entry to another month never breaks a constraint.
 */
export async function materializeRecurring(
  userId: string,
  today: IsoDate,
): Promise<FinanceEntry[]> {
  const from = monthStart(today);
  const to = monthEnd(today);
  const candidates = await db
    .select()
    .from(financeRecurring)
    .where(
      and(
        eq(financeRecurring.userId, userId),
        eq(financeRecurring.paused, false),
        lte(financeRecurring.startsOn, today),
        or(isNull(financeRecurring.endsOn), gte(financeRecurring.endsOn, from)),
        or(isNull(financeRecurring.lastMadeOn), lt(financeRecurring.lastMadeOn, from)),
      ),
    );

  const made: FinanceEntry[] = [];
  for (const template of candidates) {
    const date = recurringDateIn(today, template.dayOfMonth);
    if (date > today || !inTemplateRange(template, date)) continue;
    const entry = await db.transaction(async (tx) => {
      const claimed = await tx
        .update(financeRecurring)
        .set({ lastMadeOn: date })
        .where(
          and(
            owned(userId, template.id),
            eq(financeRecurring.paused, false),
            or(isNull(financeRecurring.lastMadeOn), lt(financeRecurring.lastMadeOn, from)),
            sql`not exists (select 1 from ${financeEntries} where ${financeEntries.recurringId} = ${financeRecurring.id} and ${financeEntries.entryDate} between ${from} and ${to})`,
          ),
        )
        .returning();
      const current = claimed[0];
      if (!current) return null;
      const isExpense = current.kind === "expense";
      const [row] = await tx
        .insert(financeEntries)
        .values({
          userId,
          kind: current.kind,
          entryDate: date,
          title: current.title,
          category: current.category,
          amountMinor: current.amountMinor,
          paymentMethod: isExpense ? current.paymentMethod : null,
          spendLabel: isExpense ? current.spendLabel : null,
          confirmed: false,
          recurringId: current.id,
        })
        .returning();
      return row;
    });
    if (entry) made.push(entry);
  }
  return made;
}

/** Ticks an unconfirmed entry, so it counts in totals. Null when it is not the user's. */
export async function confirmEntry(userId: string, id: string): Promise<FinanceEntry | null> {
  const [row] = await db
    .update(financeEntries)
    .set({ confirmed: true })
    .where(
      and(
        eq(financeEntries.userId, userId),
        eq(financeEntries.id, id),
        isNull(financeEntries.deletedAt),
      ),
    )
    .returning();
  return row ?? null;
}
