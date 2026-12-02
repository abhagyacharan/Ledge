"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { ok } from "@/lib/result";
import { guarded } from "@/server/action-guard";
import { clearBudget, setBudget } from "@/server/data/budgets";
import { setBudgetSchema } from "./money-first-schema";

/**
 * The monthly budget (docs/specs/money-first-roadmap.md, section 2). One total per user, applied
 * to each month or salary cycle. Both actions re-render the Expense Tracker and Home, where safe
 * to spend shows.
 */

function refreshMoney() {
  revalidatePath("/expenses", "layout");
  revalidatePath("/");
}

/** Sets or replaces the budget. `amount` is typed text ("20,000"), read into paise on the server. */
export async function setBudgetAction(input: unknown) {
  return guarded(setBudgetSchema, input, async ({ amount }, userId) => {
    await setBudget(userId, amount);
    refreshMoney();
    return ok();
  });
}

/** Removes the budget; safe to spend disappears from Home and the Summary asks for one again. */
export async function clearBudgetAction() {
  return guarded(z.object({}), {}, async (_data, userId) => {
    await clearBudget(userId);
    refreshMoney();
    return ok();
  });
}
