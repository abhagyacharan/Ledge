import { sql } from "drizzle-orm";
import { bigint, check, pgTable, text, unique, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { createdAt, id, updatedAt } from "./_columns";
import { user } from "./auth";
import { MAX_AMOUNT_MINOR } from "./finance";

/**
 * Monthly budgets (docs/specs/money-first-roadmap.md, "Budget"): one total per month or salary
 * cycle, covering expenses and EMIs. `category` null is the total; a category row is a later
 * per-category budget. Amounts are integer minor units (paise), never decimals.
 */
export const budgets = pgTable(
  "budgets",
  {
    id: id(),
    userId: uuid("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    /** Null: the total budget. Otherwise an expense category (not used yet). */
    category: text("category"),
    amountMinor: bigint("amount_minor", { mode: "number" }).notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    // One total per user (a plain unique constraint lets many nulls through).
    uniqueIndex("budgets_user_total_idx")
      .on(t.userId)
      .where(sql`${t.category} is null`),
    unique("budgets_user_category_key").on(t.userId, t.category),
    check(
      "budgets_amount_check",
      sql`${t.amountMinor} > 0 and ${t.amountMinor} <= ${sql.raw(String(MAX_AMOUNT_MINOR))}`,
    ),
    check(
      "budgets_category_check",
      sql`${t.category} is null or char_length(${t.category}) between 1 and 60`,
    ),
  ],
);

export type Budget = typeof budgets.$inferSelect;
