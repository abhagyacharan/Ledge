import { sql } from "drizzle-orm";
import { check, pgTable, text, unique, uuid } from "drizzle-orm/pg-core";
import { createdAt, id, updatedAt } from "./_columns";
import { user } from "./auth";
import { ENTRY_KINDS, SPEND_LABELS } from "./finance";

/**
 * Rules that learn from edits (docs/specs/money-first-roadmap.md, "Rules"): saving an entry with a
 * category or Need/Want remembers it for that name, per kind. `match_key` is the name lower-cased
 * and trimmed (`normalizeKey` in src/modules/expenses/rules.ts).
 */
export const financeRules = pgTable(
  "finance_rules",
  {
    id: id(),
    userId: uuid("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    kind: text("kind", { enum: ENTRY_KINDS }).notNull(),
    matchKey: text("match_key").notNull(),
    category: text("category"),
    /** Expenses only. */
    spendLabel: text("spend_label", { enum: SPEND_LABELS }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    unique("finance_rules_user_kind_key_key").on(t.userId, t.kind, t.matchKey),
    check("finance_rules_kind_check", sql`${t.kind} in ('income', 'emi', 'expense', 'investment')`),
    check("finance_rules_match_key_check", sql`char_length(${t.matchKey}) between 1 and 200`),
    check(
      "finance_rules_category_check",
      sql`${t.category} is null or char_length(${t.category}) between 1 and 60`,
    ),
    check(
      "finance_rules_spend_label_check",
      sql`${t.spendLabel} is null or (${t.kind} = 'expense' and ${t.spendLabel} in ('need', 'want'))`,
    ),
  ],
);

export type FinanceRule = typeof financeRules.$inferSelect;

/**
 * Subscription finder suggestions the user turned down ("Not a subscription"), so the same one is
 * never offered again. `key` is whatever the finder uses to name a suggestion.
 */
export const financeSuggestionDismissals = pgTable(
  "finance_suggestion_dismissals",
  {
    id: id(),
    userId: uuid("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    key: text("key").notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    unique("finance_suggestion_dismissals_user_key_key").on(t.userId, t.key),
    check("finance_suggestion_dismissals_key_check", sql`char_length(${t.key}) between 1 and 200`),
  ],
);

export type FinanceSuggestionDismissal = typeof financeSuggestionDismissals.$inferSelect;
