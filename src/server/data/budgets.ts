import "server-only";
import { and, eq, isNull, sql } from "drizzle-orm";
import { db } from "@/server/db/client";
import { budgets, type Budget } from "@/server/db/schema";

/**
 * The monthly budget (docs/specs/money-first-roadmap.md, "Budget"): one total per user, applied to
 * each month or salary cycle. Every function takes the authenticated `userId` and filters by it
 * (CLAUDE.md §5). Amounts are integer paise.
 */

const total = (userId: string) => and(eq(budgets.userId, userId), isNull(budgets.category));

/** The user's total budget, or null when none is set. */
export async function getBudget(userId: string): Promise<Budget | null> {
  const [row] = await db.select().from(budgets).where(total(userId));
  return row ?? null;
}

/** Sets (or replaces) the user's total budget. */
export async function setBudget(userId: string, amountMinor: number): Promise<Budget> {
  const [row] = await db
    .insert(budgets)
    .values({ userId, category: null, amountMinor })
    .onConflictDoUpdate({
      target: budgets.userId,
      targetWhere: sql`${budgets.category} is null`,
      set: { amountMinor, updatedAt: new Date() },
    })
    .returning();
  return row;
}

/** Removes the user's total budget. False when there was none. */
export async function clearBudget(userId: string): Promise<boolean> {
  const rows = await db.delete(budgets).where(total(userId)).returning({ id: budgets.id });
  return rows.length > 0;
}
