import { describe, expect, it } from "vitest";
import {
  createRecurringSchema,
  dismissSuggestionSchema,
  recurringAmountSchema,
  setBudgetSchema,
  updateRecurringSchema,
} from "./money-first-schema";

const ID = "8f0b1a8e-2d34-4c55-9a77-1b2c3d4e5f60";

describe("setBudgetSchema", () => {
  it("turns a typed amount into paise", () => {
    expect(setBudgetSchema.parse({ amount: "30,000.50" })).toEqual({ amount: 3_000_050 });
  });

  it("refuses zero and nonsense", () => {
    expect(setBudgetSchema.safeParse({ amount: "0" }).success).toBe(false);
    expect(setBudgetSchema.safeParse({ amount: "abc" }).success).toBe(false);
  });
});

describe("createRecurringSchema", () => {
  const netflix = {
    kind: "expense",
    title: " Netflix ",
    category: "Subscriptions & Tech",
    paymentMethod: "Credit card",
    spendLabel: "",
    amount: "649",
    dayOfMonth: "5",
    startsOn: "2027-01-01",
  };

  it("parses an expense template", () => {
    const parsed = createRecurringSchema.safeParse(netflix);
    if (!parsed.success) throw new Error(parsed.error.message);
    expect(parsed.data).toMatchObject({
      kind: "expense",
      title: "Netflix",
      amount: 64_900,
      dayOfMonth: 5,
      spendLabel: null,
    });
  });

  it("needs a payment method on an expense, and a category of the kind", () => {
    expect(createRecurringSchema.safeParse({ ...netflix, paymentMethod: undefined }).success).toBe(
      false,
    );
    expect(createRecurringSchema.safeParse({ ...netflix, category: "Salary" }).success).toBe(false);
  });

  it("refuses EMIs (they have their own series)", () => {
    expect(createRecurringSchema.safeParse({ ...netflix, kind: "emi" }).success).toBe(false);
  });

  it("keeps the day between 1 and 31", () => {
    expect(createRecurringSchema.safeParse({ ...netflix, dayOfMonth: 0 }).success).toBe(false);
    expect(createRecurringSchema.safeParse({ ...netflix, dayOfMonth: 32 }).success).toBe(false);
    expect(createRecurringSchema.safeParse({ ...netflix, dayOfMonth: 31 }).success).toBe(true);
  });

  it("refuses an end before the start", () => {
    const bad = createRecurringSchema.safeParse({ ...netflix, endsOn: "2026-12-31" });
    expect(bad.success).toBe(false);
    expect(bad.error?.issues[0]?.path).toEqual(["endsOn"]);
  });

  it("parses income without expense fields", () => {
    const salary = createRecurringSchema.safeParse({
      kind: "income",
      title: "Salary",
      category: "Salary",
      amount: "85000",
      dayOfMonth: 28,
      startsOn: "2027-01-01",
      endsOn: null,
    });
    expect(salary.success).toBe(true);
  });
});

describe("other schemas", () => {
  it("update needs an id", () => {
    const base = {
      kind: "investment",
      title: "Index fund SIP",
      category: "Mutual fund",
      amount: "5000",
      dayOfMonth: 10,
      startsOn: "2027-01-01",
    };
    expect(updateRecurringSchema.safeParse(base).success).toBe(false);
    expect(updateRecurringSchema.safeParse({ ...base, id: ID }).success).toBe(true);
  });

  it("amount edit and dismissal keys", () => {
    expect(recurringAmountSchema.parse({ id: ID, amount: "119" })).toEqual({
      id: ID,
      amount: 11_900,
    });
    expect(dismissSuggestionSchema.safeParse({ key: "  " }).success).toBe(false);
    expect(dismissSuggestionSchema.parse({ key: " spotify " })).toEqual({ key: "spotify" });
  });
});
