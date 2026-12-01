import "server-only";
import { and, eq, gte, isNull, lte } from "drizzle-orm";
import { monthEnd, monthStart } from "@/modules/expenses/recurring-dates";
import { normalizeKey } from "@/modules/expenses/rules";
import {
  bestSubscription,
  findSubscriptions,
  finderWindowStart,
  type FinderInput,
  type Suggestion,
} from "@/modules/expenses/subscription-finder";
import { db } from "@/server/db/client";
import { financeEntries } from "@/server/db/schema";
import { listDismissals } from "./finance-rules";
import { listRecurring } from "./finance-recurring";

/**
 * Loads what the subscription finder reads: the user's last four months of confirmed expenses
 * (leaving out the ones a template made), their repeating expenses and the suggestions they turned
 * down. Every query filters by `userId` (CLAUDE.md §5).
 */

async function loadInput(userId: string, today: string): Promise<FinderInput> {
  const [rows, templates, dismissals] = await Promise.all([
    db
      .select({
        title: financeEntries.title,
        entryDate: financeEntries.entryDate,
        amountMinor: financeEntries.amountMinor,
        category: financeEntries.category,
        paymentMethod: financeEntries.paymentMethod,
        spendLabel: financeEntries.spendLabel,
      })
      .from(financeEntries)
      .where(
        and(
          eq(financeEntries.userId, userId),
          eq(financeEntries.kind, "expense"),
          eq(financeEntries.confirmed, true),
          isNull(financeEntries.deletedAt),
          isNull(financeEntries.recurringId),
          gte(financeEntries.entryDate, finderWindowStart(today)),
          lte(financeEntries.entryDate, today),
        ),
      ),
    listRecurring(userId),
    listDismissals(userId),
  ]);
  return {
    rows,
    today,
    templateKeys: new Set(
      templates.filter((t) => t.kind === "expense").map((t) => normalizeKey(t.title)),
    ),
    dismissed: new Set(dismissals),
  };
}

/** The one suggestion to show, or null. */
export async function getSubscriptionSuggestion(
  userId: string,
  today: string,
): Promise<Suggestion | null> {
  return bestSubscription(await loadInput(userId, today));
}

/** The suggestion with this match key right now, or null (it may have been dealt with already). */
export async function findSuggestionByKey(
  userId: string,
  today: string,
  matchKey: string,
): Promise<Suggestion | null> {
  const all = findSubscriptions(await loadInput(userId, today));
  return all.find((s) => s.matchKey === matchKey) ?? null;
}

/**
 * The date of a live expense this month with this name (matched on `normalizeKey`), or null. A
 * new repeat counts this month as made only when the charge is already there.
 */
export async function entryDateThisMonth(
  userId: string,
  today: string,
  matchKey: string,
): Promise<string | null> {
  const rows = await db
    .select({ title: financeEntries.title, entryDate: financeEntries.entryDate })
    .from(financeEntries)
    .where(
      and(
        eq(financeEntries.userId, userId),
        eq(financeEntries.kind, "expense"),
        isNull(financeEntries.deletedAt),
        gte(financeEntries.entryDate, monthStart(today)),
        lte(financeEntries.entryDate, monthEnd(today)),
      ),
    );
  return rows.find((r) => normalizeKey(r.title) === matchKey)?.entryDate ?? null;
}
