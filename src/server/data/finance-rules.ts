import "server-only";
import { and, asc, eq, sql } from "drizzle-orm";
import { normalizeKey } from "@/modules/expenses/rules";
import { db } from "@/server/db/client";
import {
  financeRules,
  financeSuggestionDismissals,
  type EntryKind,
  type FinanceRule,
  type SpendLabel,
} from "@/server/db/schema";

/**
 * Rules that learn from edits and the subscription finder's dismissals
 * (docs/specs/money-first-roadmap.md, "Rules"). Every function takes the authenticated `userId`
 * and filters by it (CLAUDE.md §5).
 */

/** The user's rules, by kind then name. */
export function listRules(userId: string): Promise<FinanceRule[]> {
  return db
    .select()
    .from(financeRules)
    .where(eq(financeRules.userId, userId))
    .orderBy(asc(financeRules.kind), asc(financeRules.matchKey));
}

/** Removes one rule. False when it is not the user's. */
export async function deleteRule(userId: string, id: string): Promise<boolean> {
  const rows = await db
    .delete(financeRules)
    .where(and(eq(financeRules.userId, userId), eq(financeRules.id, id)))
    .returning({ id: financeRules.id });
  return rows.length > 0;
}

export type LearnInput = {
  kind: EntryKind;
  title: string;
  /** Left as it was when null or missing. */
  category?: string | null;
  /** Expenses only. Missing leaves it as it was; null clears it (saved without Need/Want). */
  spendLabel?: SpendLabel | null;
};

/**
 * Remembers the category and Need/Want saved with an entry, for that name and kind (upsert by
 * `normalizeKey(title)`). Does nothing when the name is empty after normalising, or when there is
 * nothing to remember. Returns the rule, or null when nothing was stored.
 */
export async function learnRule(userId: string, input: LearnInput): Promise<FinanceRule | null> {
  const matchKey = normalizeKey(input.title);
  if (!matchKey) return null;
  const category = input.category ? input.category : null;
  // Need/Want belongs to expenses only.
  const labelGiven = input.kind === "expense" && input.spendLabel !== undefined;
  const spendLabel = labelGiven ? (input.spendLabel ?? null) : null;
  if (!category && !(labelGiven && spendLabel)) {
    // Nothing new to remember; a cleared label still clears an existing rule's label.
    if (labelGiven) {
      const [row] = await db
        .update(financeRules)
        .set({ spendLabel: null })
        .where(
          and(
            eq(financeRules.userId, userId),
            eq(financeRules.kind, input.kind),
            eq(financeRules.matchKey, matchKey),
          ),
        )
        .returning();
      return row ?? null;
    }
    return null;
  }

  // On a second save, keep what the rule already knew for anything not given this time.
  const [row] = await db
    .insert(financeRules)
    .values({ userId, kind: input.kind, matchKey, category, spendLabel })
    .onConflictDoUpdate({
      target: [financeRules.userId, financeRules.kind, financeRules.matchKey],
      set: {
        updatedAt: new Date(),
        category: category ?? sql`${financeRules.category}`,
        spendLabel: labelGiven ? spendLabel : sql`${financeRules.spendLabel}`,
      },
    })
    .returning();
  return row;
}

/** Keys of the subscription finder suggestions the user turned down. */
export async function listDismissals(userId: string): Promise<string[]> {
  const rows = await db
    .select({ key: financeSuggestionDismissals.key })
    .from(financeSuggestionDismissals)
    .where(eq(financeSuggestionDismissals.userId, userId))
    .orderBy(asc(financeSuggestionDismissals.key));
  return rows.map((r) => r.key);
}

/** Records "Not a subscription" for a suggestion. Adding the same key twice is fine. */
export async function addDismissal(userId: string, key: string): Promise<void> {
  const trimmed = key.trim();
  if (!trimmed) return;
  await db
    .insert(financeSuggestionDismissals)
    .values({ userId, key: trimmed.slice(0, 200) })
    .onConflictDoNothing({
      target: [financeSuggestionDismissals.userId, financeSuggestionDismissals.key],
    });
}
