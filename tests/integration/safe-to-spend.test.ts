import { beforeEach, describe, expect, it } from "vitest";
import { clearBudget, setBudget } from "@/server/data/budgets";
import { createEntry, trashEntry, type EntryInput } from "@/server/data/finance";
import { confirmEntry, createRecurring, pauseRecurring } from "@/server/data/finance-recurring";
import { getSafeToSpend } from "@/server/data/safe-to-spend";
import { updateUserSettings } from "@/server/data/settings";
import { db } from "@/server/db/client";
import { financeEntries } from "@/server/db/schema";
import { eq } from "drizzle-orm";
import { createUser, resetAuthData, type TestUser } from "../helpers/fast-users";

let a: TestUser;
let b: TestUser;

beforeEach(async () => {
  process.env.ALLOW_SIGNUP = "true";
  await resetAuthData();
  a = await createUser("a@example.com", "A");
  b = await createUser("b@example.com", "B");
});

const R = (n: number) => n * 100;
const TODAY = "2026-12-18";

const expense = (over: Partial<EntryInput> = {}): EntryInput => ({
  kind: "expense",
  entryDate: "2026-12-05",
  title: "Groceries",
  category: "Food & Dining",
  paymentMethod: "UPI",
  amountMinor: R(1000),
  ...over,
});

const emi = (over: Partial<EntryInput> = {}): EntryInput => ({
  kind: "emi",
  entryDate: "2026-12-05",
  title: "Phone EMI",
  category: "Loan",
  amountMinor: R(2000),
  status: "scheduled",
  ...over,
});

describe("getSafeToSpend", () => {
  it("is null without a budget, and again after the budget is cleared", async () => {
    expect(await getSafeToSpend(a.id, TODAY)).toBeNull();
    await setBudget(a.id, R(20000));
    expect(await getSafeToSpend(a.id, TODAY)).not.toBeNull();
    await clearBudget(a.id);
    expect(await getSafeToSpend(a.id, TODAY)).toBeNull();
  });

  it("budget with nothing logged: the whole budget over the days left, month view", async () => {
    await setBudget(a.id, R(14000));
    const r = await getSafeToSpend(a.id, TODAY);
    expect(r).toMatchObject({
      view: "month",
      range: { from: "2026-12-01", to: "2026-12-31" },
      leftMinor: R(14000),
      daysLeft: 14,
      perDayMinor: R(1000),
      state: "ok",
    });
  });

  it("counts confirmed expenses and paid EMIs, not income, investments or other months", async () => {
    await setBudget(a.id, R(20000));
    await createEntry(a.id, expense({ amountMinor: R(3000) }));
    await createEntry(a.id, expense({ entryDate: "2026-11-30", amountMinor: R(9999) }));
    await createEntry(a.id, emi({ status: "paid", paidOn: "2026-12-05", amountMinor: R(2000) }));
    await createEntry(a.id, {
      kind: "income",
      entryDate: "2026-12-01",
      title: "Pay",
      category: "Salary",
      amountMinor: R(90000),
    });
    await createEntry(a.id, {
      kind: "investment",
      entryDate: "2026-12-02",
      title: "SIP",
      category: "Mutual funds",
      amountMinor: R(5000),
    });
    const trashed = await createEntry(a.id, expense({ amountMinor: R(700) }));
    await trashEntry(a.id, trashed.id);
    const r = await getSafeToSpend(a.id, TODAY);
    expect(r).toMatchObject({
      spentMinor: R(3000),
      emiPaidMinor: R(2000),
      dueMinor: 0,
      leftMinor: R(15000),
    });
  });

  it("takes still-due EMIs, unconfirmed expenses and templates still ahead off what is left", async () => {
    await setBudget(a.id, R(20000));
    await createEntry(a.id, emi({ entryDate: "2026-12-25", amountMinor: R(2000) }));
    await createEntry(
      a.id,
      emi({ entryDate: "2026-12-03", status: "delayed", amountMinor: R(500) }),
    );
    const unconfirmed = await createEntry(a.id, expense({ title: "Gym", amountMinor: R(1500) }));
    await db
      .update(financeEntries)
      .set({ confirmed: false })
      .where(eq(financeEntries.id, unconfirmed.id));
    await createRecurring(a.id, {
      kind: "expense",
      title: "Netflix",
      category: "Subscriptions & Tech",
      amountMinor: R(649),
      dayOfMonth: 25,
      startsOn: "2026-01-01",
    });
    // A paused template does not count.
    const paused = await createRecurring(a.id, {
      kind: "expense",
      title: "Paused",
      category: "Subscriptions & Tech",
      amountMinor: R(300),
      dayOfMonth: 28,
      startsOn: "2026-01-01",
    });
    await pauseRecurring(a.id, paused.id, true);
    const r = await getSafeToSpend(a.id, TODAY);
    expect(r?.due.map((d) => [d.title, d.source])).toEqual([
      ["Phone EMI", "emi"],
      ["Gym", "unconfirmed"],
      ["Netflix", "repeating"],
      ["Phone EMI", "emi"],
    ]);
    expect(r?.dueMinor).toBe(R(500 + 1500 + 2000 + 649));
    // Confirming the unconfirmed expense moves it from "due" to "spent": same total.
    await confirmEntry(a.id, unconfirmed.id);
    const after = await getSafeToSpend(a.id, TODAY);
    expect(after?.spentMinor).toBe(R(1500));
    expect(after?.leftMinor).toBe(r?.leftMinor);
  });

  it("says over budget with how far", async () => {
    await setBudget(a.id, R(1000));
    await createEntry(a.id, expense({ amountMinor: R(1400) }));
    const r = await getSafeToSpend(a.id, TODAY);
    expect(r).toMatchObject({ state: "over", overByMinor: R(400), perDayMinor: 0 });
  });

  it("uses the salary cycle when the user counts by cycle", async () => {
    await updateUserSettings(a.id, {
      moneyView: "cycle",
      salaryPayday: "fixed",
      salaryDay: 10,
    });
    await setBudget(a.id, R(10000));
    // Cycle of 5 Dec 2026: 10 Nov to 9 Dec (payday 10 Dec 2026 is a Thursday).
    await createEntry(a.id, expense({ entryDate: "2026-11-20", amountMinor: R(4000) }));
    await createEntry(a.id, expense({ entryDate: "2026-12-12", amountMinor: R(8888) }));
    const r = await getSafeToSpend(a.id, "2026-12-05");
    expect(r).toMatchObject({
      view: "cycle",
      range: { from: "2026-11-10", to: "2026-12-09" },
      daysLeft: 5,
      spentMinor: R(4000),
      leftMinor: R(6000),
      perDayMinor: R(1200),
    });
  });

  it("never counts another user's rows or budget", async () => {
    await setBudget(a.id, R(10000));
    await createEntry(b.id, expense({ amountMinor: R(5000) }));
    await createEntry(b.id, emi({ amountMinor: R(3000) }));
    await createRecurring(b.id, {
      kind: "expense",
      title: "B's Netflix",
      category: "Subscriptions & Tech",
      amountMinor: R(649),
      dayOfMonth: 25,
      startsOn: "2026-01-01",
    });
    const r = await getSafeToSpend(a.id, TODAY);
    expect(r).toMatchObject({ spentMinor: 0, dueMinor: 0, leftMinor: R(10000) });
    expect(await getSafeToSpend(b.id, TODAY)).toBeNull();
  });
});
