import { z } from "zod";
import { isIsoDate } from "@/lib/dates";
import { parseMoney } from "@/lib/money";
import { SPEND_LABELS } from "@/server/db/schema";
import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  INVESTMENT_TYPES,
  PAYMENT_METHODS,
} from "./categories";

/**
 * Zod schemas for the money-first features (docs/specs/money-first-roadmap.md, "Build plan"):
 * budgets, repeating money templates, confirming entries, rules and finder dismissals. Shared by
 * the server actions and the forms.
 */

const id = z.uuid("Invalid id");
const date = z.string().refine(isIsoDate, "Enter a valid date");
const title = z.string().trim().min(1, "Enter a name").max(200, "Use at most 200 characters");

/** Typed amount ("1,234.50") to integer paise, above zero. Never goes through floating point. */
export const amountSchema = z.string().transform((value, ctx) => {
  const parsed = parseMoney(value);
  if (!parsed.ok) {
    ctx.addIssue({ code: "custom", message: parsed.error });
    return z.NEVER;
  }
  if (parsed.minor <= 0) {
    ctx.addIssue({ code: "custom", message: "Enter an amount above zero" });
    return z.NEVER;
  }
  return parsed.minor;
});

const oneOf = <const T extends readonly [string, ...string[]]>(list: T, message: string) =>
  z.enum(list, { error: message });

// Budgets -----------------------------------------------------------------------------------------

/** The total monthly budget (per month or salary cycle). */
export const setBudgetSchema = z.object({ amount: amountSchema });
export type SetBudgetInput = z.infer<typeof setBudgetSchema>;

// Repeating money ---------------------------------------------------------------------------------

const dayOfMonth = z.coerce
  .number({ error: "Pick a day" })
  .int("Pick a day")
  .min(1, "Pick a day from 1 to 31")
  .max(31, "Pick a day from 1 to 31");

const timing = {
  /** 1 to 31; a day past the month's end lands on its last day. */
  dayOfMonth,
  startsOn: date,
  endsOn: date.nullable().optional(),
};

const incomeTemplate = {
  kind: z.literal("income"),
  title,
  category: oneOf(INCOME_CATEGORIES, "Pick a category"),
  amount: amountSchema,
  ...timing,
};

const expenseTemplate = {
  kind: z.literal("expense"),
  title,
  category: oneOf(EXPENSE_CATEGORIES, "Pick a category"),
  paymentMethod: oneOf(PAYMENT_METHODS, "Pick a payment method"),
  spendLabel: z
    .union([z.enum(SPEND_LABELS), z.literal("")])
    .nullable()
    .optional()
    .transform((v) => (v ? v : null)),
  amount: amountSchema,
  ...timing,
};

const investmentTemplate = {
  kind: z.literal("investment"),
  title,
  category: oneOf(INVESTMENT_TYPES, "Pick a type"),
  amount: amountSchema,
  ...timing,
};

/** An end date, when there is one, cannot come before the start. */
function endsAfterStart<T extends { startsOn: string; endsOn?: string | null }>(
  value: T,
  ctx: z.RefinementCtx,
) {
  if (value.endsOn && value.endsOn < value.startsOn) {
    ctx.addIssue({ code: "custom", path: ["endsOn"], message: "End after it starts" });
  }
}

export const createRecurringSchema = z
  .discriminatedUnion("kind", [
    z.object(incomeTemplate),
    z.object(expenseTemplate),
    z.object(investmentTemplate),
  ])
  .superRefine(endsAfterStart);

export const updateRecurringSchema = z
  .discriminatedUnion("kind", [
    z.object({ id, ...incomeTemplate }),
    z.object({ id, ...expenseTemplate }),
    z.object({ id, ...investmentTemplate }),
  ])
  .superRefine(endsAfterStart);

export const recurringIdSchema = z.object({ id });
export const pauseRecurringSchema = z.object({ id, paused: z.boolean() });
/** The Subscriptions list edits only the amount. */
export const recurringAmountSchema = z.object({ id, amount: amountSchema });

export type CreateRecurringInput = z.infer<typeof createRecurringSchema>;
export type UpdateRecurringInput = z.infer<typeof updateRecurringSchema>;

// Unconfirmed entries, rules, finder -------------------------------------------------------------

export const confirmEntrySchema = z.object({ id });
export const ruleIdSchema = z.object({ id });
/** "Not a subscription": the finder's key for the suggestion. */
export const dismissSuggestionSchema = z.object({
  key: z.string().trim().min(1, "Missing key").max(200, "Key too long"),
});
