import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  createEntry,
  dailyKindTotals,
  salaryDates,
  trashEntry,
  type EntryInput,
} from "@/server/data/finance";
import { getUserSettings } from "@/server/data/settings";
import { db } from "@/server/db/client";
import { userSettings } from "@/server/db/schema";
import { testAuth } from "../helpers/action-session";
import { dbError, PG } from "../helpers/data";
import { createUser, resetAuthData, type TestUser } from "../helpers/fast-users";

// The signed-in user, shared with other action tests (see the helper).
vi.mock("@/server/session", async () => (await import("../helpers/action-session")).sessionModule);
vi.mock("next/headers", async () => (await import("../helpers/action-session")).headersModule);
vi.mock("next/cache", () => ({ revalidatePath: () => undefined }));

const { setMoneyViewAction, saveSalaryPaydayAction } =
  await import("@/modules/expenses/cycle-actions");
const { loadMoneyPeriods } = await import("@/modules/expenses/money-period");
const { exportEverything } = await import("@/server/data/export");

let a: TestUser;
let b: TestUser;

beforeEach(async () => {
  process.env.ALLOW_SIGNUP = "true";
  await resetAuthData();
  a = await createUser("a@example.com", "A");
  b = await createUser("b@example.com", "B");
  testAuth.reset(a.id);
});

const YEAR = { from: "2026-01-01", to: "2026-12-31" };

const salary = (entryDate: string, over: Partial<EntryInput> = {}): EntryInput => ({
  kind: "income",
  entryDate,
  title: "Salary",
  category: "Salary",
  amountMinor: 10_000_000,
  ...over,
});

const expense = (entryDate: string, amountMinor: number): EntryInput => ({
  kind: "expense",
  entryDate,
  title: "Groceries",
  category: "Food & Groceries",
  paymentMethod: "UPI",
  amountMinor,
});

const settingsOf = async (userId: string) => {
  const [row] = await db.select().from(userSettings).where(eq(userSettings.userId, userId));
  return row;
};

describe("salaryDates", () => {
  it("reads only the user's own live Salary income in the window", async () => {
    await createEntry(a.id, salary("2026-10-29"));
    await createEntry(a.id, salary("2026-11-27"));
    await createEntry(a.id, salary("2026-11-27")); // the same day twice comes back once
    await createEntry(a.id, salary("2027-02-01")); // outside the window
    await createEntry(a.id, salary("2026-09-29", { category: "Bonus" })); // not Salary
    await createEntry(a.id, expense("2026-08-31", 100)); // not income
    const trashed = await createEntry(a.id, salary("2026-07-30"));
    await trashEntry(a.id, trashed.id);
    await createEntry(b.id, salary("2026-06-29")); // another user's

    expect(await salaryDates(a.id, "2026-01-01", "2026-12-31")).toEqual([
      "2026-10-29",
      "2026-11-27",
    ]);
    expect(await salaryDates(b.id, "2026-01-01", "2026-12-31")).toEqual(["2026-06-29"]);
  });
});

describe("dailyKindTotals", () => {
  it("sums per day and kind, for the user only, skipping Trash", async () => {
    await createEntry(a.id, expense("2026-11-02", 400));
    await createEntry(a.id, expense("2026-11-02", 600));
    await createEntry(a.id, salary("2026-11-02"));
    await createEntry(a.id, expense("2026-11-03", 50));
    const gone = await createEntry(a.id, expense("2026-11-03", 9_999));
    await trashEntry(a.id, gone.id);
    await createEntry(a.id, expense("2027-01-01", 1)); // outside the range
    await createEntry(b.id, expense("2026-11-02", 7_777));

    expect(await dailyKindTotals(a.id, YEAR)).toEqual([
      { date: "2026-11-02", kind: "expense", amount: 1_000 },
      { date: "2026-11-02", kind: "income", amount: 10_000_000 },
      { date: "2026-11-03", kind: "expense", amount: 50 },
    ]);
    expect(await dailyKindTotals(b.id, YEAR)).toEqual([
      { date: "2026-11-02", kind: "expense", amount: 7_777 },
    ]);
  });
});

describe("the settings columns", () => {
  it("start in month view with no payday", async () => {
    const s = await getUserSettings(a.id);
    expect(s).toMatchObject({ moneyView: "month", salaryPayday: null, salaryDay: null });
  });

  it("need a day for a fixed date, and no day otherwise", async () => {
    const set = (patch: Partial<typeof userSettings.$inferInsert>) =>
      db.update(userSettings).set(patch).where(eq(userSettings.userId, a.id));
    expect((await dbError(set({ salaryPayday: "fixed", salaryDay: null }))).code).toBe(
      PG.checkViolation,
    );
    expect((await dbError(set({ salaryPayday: "fixed", salaryDay: 32 }))).code).toBe(
      PG.checkViolation,
    );
    expect((await dbError(set({ salaryPayday: "last_working", salaryDay: 5 }))).code).toBe(
      PG.checkViolation,
    );
    expect((await dbError(set({ salaryPayday: null, salaryDay: 5 }))).code).toBe(PG.checkViolation);
    await set({ salaryPayday: "fixed", salaryDay: 31 });
    expect(await settingsOf(a.id)).toMatchObject({ salaryPayday: "fixed", salaryDay: 31 });
  });
});

describe("setMoneyViewAction", () => {
  it("validates the view", async () => {
    expect(await setMoneyViewAction({ view: "week" })).toMatchObject({ ok: false });
    expect(await setMoneyViewAction({})).toMatchObject({ ok: false });
  });

  it("refuses a cycle with no payday saved", async () => {
    const result = await setMoneyViewAction({ view: "cycle" });
    expect(result).toMatchObject({ ok: false, error: expect.stringMatching(/salary/i) });
    expect((await settingsOf(a.id)).moneyView).toBe("month");
  });

  it("keeps the payday when switching back to month", async () => {
    await saveSalaryPaydayAction({ payday: "second_last_working", view: "cycle" });
    expect(await setMoneyViewAction({ view: "month" })).toEqual({ ok: true, data: undefined });
    expect(await settingsOf(a.id)).toMatchObject({
      moneyView: "month",
      salaryPayday: "second_last_working",
      salaryDay: null,
    });
    // On again: no setup needed.
    expect(await setMoneyViewAction({ view: "cycle" })).toEqual({ ok: true, data: undefined });
    expect((await settingsOf(a.id)).moneyView).toBe("cycle");
  });

  it("changes only the signed-in user's settings", async () => {
    await saveSalaryPaydayAction({ payday: "last_working", view: "cycle" });
    expect(await settingsOf(b.id)).toMatchObject({ moneyView: "month", salaryPayday: null });
  });
});

describe("saveSalaryPaydayAction", () => {
  it("validates the rule and the day", async () => {
    for (const bad of [
      { payday: "fixed" },
      { payday: "fixed", day: null },
      { payday: "fixed", day: 0 },
      { payday: "fixed", day: 32 },
      { payday: "fixed", day: 2.5 },
      { payday: "weekly" },
      { payday: "last_working", view: "year" },
      { payday: "last_working", extra: true },
    ]) {
      expect(await saveSalaryPaydayAction(bad)).toMatchObject({ ok: false });
    }
    expect(await settingsOf(a.id)).toMatchObject({ salaryPayday: null, moneyView: "month" });
  });

  it("saves the payday alone, leaving the view", async () => {
    expect(await saveSalaryPaydayAction({ payday: "fixed", day: 1 })).toEqual({
      ok: true,
      data: undefined,
    });
    expect(await settingsOf(a.id)).toMatchObject({
      moneyView: "month",
      salaryPayday: "fixed",
      salaryDay: 1,
    });
  });

  it("saves the payday and the view together, dropping a day the rule does not use", async () => {
    await saveSalaryPaydayAction({ payday: "second_last_working", day: 12, view: "cycle" });
    expect(await settingsOf(a.id)).toMatchObject({
      moneyView: "cycle",
      salaryPayday: "second_last_working",
      salaryDay: null,
    });
  });
});

describe("loadMoneyPeriods", () => {
  beforeEach(async () => {
    await createEntry(a.id, salary("2026-11-27"));
    await createEntry(a.id, expense("2026-11-26", 500)); // November cycle
    await createEntry(a.id, expense("2026-11-28", 700)); // December cycle
    await createEntry(b.id, salary("2026-11-20"));
  });

  it("is month view by default, as before", async () => {
    const m = await loadMoneyPeriods(a.id);
    expect(m.view).toBe("month");
    expect(m.cycle).toEqual({ rule: null, salaryDates: ["2026-11-27"] });
    expect(m.rangeFor({ year: 2026, month: 11 })).toEqual({ from: "2026-11-01", to: "2026-11-30" });
    expect(m.labelFor({ year: 2026, month: 11 })).toBe("November 2026");
    expect(m.periodOf("2026-11-28")).toEqual({ year: 2026, month: 11 });
    expect(await m.monthTotalsFor(2026)).toEqual([
      { month: 11, income: 10_000_000, emi: 0, expense: 1_200, investment: 0 },
    ]);
  });

  it("reads a cycle chosen without a payday as month view", async () => {
    await db.update(userSettings).set({ moneyView: "cycle" }).where(eq(userSettings.userId, a.id));
    expect((await loadMoneyPeriods(a.id)).view).toBe("month");
  });

  it("counts by cycle once chosen", async () => {
    await saveSalaryPaydayAction({ payday: "second_last_working", view: "cycle" });
    const m = await loadMoneyPeriods(a.id);
    expect(m.view).toBe("cycle");
    expect(m.cycle.rule).toEqual({ payday: "second_last_working", day: null });
    expect(m.rangeFor({ year: 2026, month: 12 })).toEqual({ from: "2026-11-27", to: "2026-12-29" });
    expect(m.labelFor({ year: 2026, month: 12 })).toBe("December cycle");
    expect(m.labelFor({ year: 2026, month: "all" })).toBe("2026 · salary cycles");
    expect(m.periodOf("2026-11-26")).toEqual({ year: 2026, month: 11 });
    expect(m.periodOf("2026-11-28")).toEqual({ year: 2026, month: 12 });
    expect(await m.monthTotalsFor(2026)).toEqual([
      { month: 11, income: 0, emi: 0, expense: 500, investment: 0 },
      { month: 12, income: 10_000_000, emi: 0, expense: 700, investment: 0 },
    ]);
  });
});

describe("export", () => {
  it("includes the salary cycle settings", async () => {
    await saveSalaryPaydayAction({ payday: "fixed", day: 1, view: "cycle" });
    const data = await exportEverything(a.id);
    expect(data.settings).toMatchObject({
      moneyView: "cycle",
      salaryPayday: "fixed",
      salaryDay: 1,
    });
  });
});
