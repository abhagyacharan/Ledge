import "server-only";
import { and, eq, gte, isNull, lte, ne, sql } from "drizzle-orm";
import type { IsoDate } from "@/lib/dates";
import { loadMoneyPeriods } from "@/modules/expenses/money-period";
import {
  computeSafeToSpend,
  emiDueItems,
  repeatingDueItems,
  unconfirmedDueItems,
  type SafeToSpendResult,
} from "@/modules/expenses/safe-to-spend";
import { getBudget } from "@/server/data/budgets";
import { listRecurring } from "@/server/data/finance-recurring";
import { db } from "@/server/db/client";
import { financeEntries, type MoneyView } from "@/server/db/schema";

/**
 * Safe to spend until salary for the current period (docs/specs/money-first-roadmap.md, section 2).
 * Takes the authenticated `userId` and filters every query by it (CLAUDE.md §5). Null when the
 * user has no budget.
 */

export type SafeToSpend = SafeToSpendResult & {
  view: MoneyView;
  range: { from: IsoDate; to: IsoDate };
  currency: string;
  locale: string;
};

const sum = sql<number>`coalesce(sum(${financeEntries.amountMinor}), 0)`.mapWith(Number);

export async function getSafeToSpend(userId: string, today: IsoDate): Promise<SafeToSpend | null> {
  const budget = await getBudget(userId);
  if (!budget) return null;

  const periods = await loadMoneyPeriods(userId);
  const range = periods.rangeFor(periods.periodOf(today));

  const mine = and(
    eq(financeEntries.userId, userId),
    isNull(financeEntries.deletedAt),
    gte(financeEntries.entryDate, range.from),
    lte(financeEntries.entryDate, range.to),
  );
  const columns = {
    id: financeEntries.id,
    title: financeEntries.title,
    entryDate: financeEntries.entryDate,
    amountMinor: financeEntries.amountMinor,
  };

  const [[spent], [emiPaid], emisDue, unconfirmed, templates] = await Promise.all([
    db
      .select({ amount: sum })
      .from(financeEntries)
      .where(and(mine, eq(financeEntries.kind, "expense"), eq(financeEntries.confirmed, true))),
    db
      .select({ amount: sum })
      .from(financeEntries)
      .where(and(mine, eq(financeEntries.kind, "emi"), eq(financeEntries.status, "paid"))),
    // Scheduled or delayed: not paid yet, so still to come out (a late one is still owed).
    db
      .select(columns)
      .from(financeEntries)
      .where(and(mine, eq(financeEntries.kind, "emi"), ne(financeEntries.status, "paid"))),
    db
      .select(columns)
      .from(financeEntries)
      .where(and(mine, eq(financeEntries.kind, "expense"), eq(financeEntries.confirmed, false))),
    listRecurring(userId),
  ]);

  const result = computeSafeToSpend({
    budgetMinor: budget.amountMinor,
    range,
    today,
    spentMinor: spent.amount,
    emiPaidMinor: emiPaid.amount,
    dueItems: [
      ...emiDueItems(emisDue),
      ...unconfirmedDueItems(unconfirmed),
      ...repeatingDueItems(
        templates.filter((t) => t.kind === "expense"),
        today,
        range.to,
      ),
    ],
  });

  return {
    ...result,
    view: periods.view,
    range,
    currency: periods.currency,
    locale: periods.locale,
  };
}
