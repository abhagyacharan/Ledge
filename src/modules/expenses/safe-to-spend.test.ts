import { describe, expect, it } from "vitest";
import {
  computeSafeToSpend,
  emiDueItems,
  formatWhole,
  repeatingDueItems,
  safeLineText,
  unconfirmedDueItems,
  wholeMajor,
  type DueItem,
  type RepeatingExpense,
} from "./safe-to-spend";

const R = (n: number) => n * 100;
const month = { from: "2026-12-01", to: "2026-12-31" };

const item = (over: Partial<DueItem> = {}): DueItem => ({
  id: "x",
  title: "Rent",
  date: "2026-12-20",
  amountMinor: R(1000),
  source: "emi",
  ...over,
});

describe("computeSafeToSpend", () => {
  it("counts today as a day: 1 Dec to 31 Dec is 31 days", () => {
    const r = computeSafeToSpend({
      budgetMinor: R(31000),
      range: month,
      today: "2026-12-01",
      spentMinor: 0,
      emiPaidMinor: 0,
      dueItems: [],
    });
    expect(r.daysLeft).toBe(31);
    expect(r.leftMinor).toBe(R(31000));
    expect(r.perDayMinor).toBe(R(1000));
    expect(r.state).toBe("ok");
    expect(r.due).toEqual([]);
  });

  it("the last day of the period is 1 day left and the whole rest is today's", () => {
    const r = computeSafeToSpend({
      budgetMinor: R(10000),
      range: month,
      today: "2026-12-31",
      spentMinor: R(7000),
      emiPaidMinor: R(1000),
      dueItems: [],
    });
    expect(r.daysLeft).toBe(1);
    expect(r.leftMinor).toBe(R(2000));
    expect(r.perDayMinor).toBe(R(2000));
  });

  it("takes spent, paid EMIs and still-due items off the budget", () => {
    const r = computeSafeToSpend({
      budgetMinor: R(20000),
      range: month,
      today: "2026-12-18",
      spentMinor: R(6000),
      emiPaidMinor: R(2000),
      dueItems: [item({ amountMinor: R(3600) })],
    });
    expect(r.dueMinor).toBe(R(3600));
    expect(r.leftMinor).toBe(R(8400));
    expect(r.daysLeft).toBe(14);
    expect(r.perDayMinor).toBe(R(600));
    expect(r.usedRatio).toBeCloseTo(0.58);
  });

  it("works for a salary cycle that crosses a month end", () => {
    const r = computeSafeToSpend({
      budgetMinor: R(30000),
      range: { from: "2026-11-27", to: "2026-12-26" },
      today: "2026-12-20",
      spentMinor: R(24000),
      emiPaidMinor: 0,
      dueItems: [],
    });
    expect(r.daysLeft).toBe(7);
    expect(r.leftMinor).toBe(R(6000));
    expect(r.perDayMinor).toBe(Math.floor(R(6000) / 7));
    expect(r.state).toBe("close");
  });

  it("says close from 80 percent used and over from 100", () => {
    const base = {
      budgetMinor: R(1000),
      range: month,
      today: "2026-12-10",
      emiPaidMinor: 0,
      dueItems: [],
    };
    expect(computeSafeToSpend({ ...base, spentMinor: R(799) }).state).toBe("ok");
    expect(computeSafeToSpend({ ...base, spentMinor: R(800) }).state).toBe("close");
    expect(computeSafeToSpend({ ...base, spentMinor: R(1000) }).state).toBe("over");
  });

  it("over budget shows how far and no per-day amount", () => {
    const r = computeSafeToSpend({
      budgetMinor: R(1000),
      range: month,
      today: "2026-12-10",
      spentMinor: R(1200),
      emiPaidMinor: 0,
      dueItems: [],
    });
    expect(r.state).toBe("over");
    expect(r.leftMinor).toBe(-R(200));
    expect(r.overByMinor).toBe(R(200));
    expect(r.perDayMinor).toBe(0);
  });

  it("still-due money can push it over before anything is spent", () => {
    const r = computeSafeToSpend({
      budgetMinor: R(5000),
      range: month,
      today: "2026-12-02",
      spentMinor: 0,
      emiPaidMinor: 0,
      dueItems: [item({ amountMinor: R(6000) })],
    });
    expect(r.state).toBe("over");
    expect(r.overByMinor).toBe(R(1000));
  });

  it("sorts due items soonest first", () => {
    const r = computeSafeToSpend({
      budgetMinor: R(9000),
      range: month,
      today: "2026-12-02",
      spentMinor: 0,
      emiPaidMinor: 0,
      dueItems: [item({ id: "b", date: "2026-12-25" }), item({ id: "a", date: "2026-12-05" })],
    });
    expect(r.due.map((d) => d.id)).toEqual(["a", "b"]);
  });
});

describe("due items", () => {
  const tpl = (over: Partial<RepeatingExpense> = {}): RepeatingExpense => ({
    id: "t1",
    title: "Netflix",
    amountMinor: R(649),
    paused: false,
    lastMadeOn: null,
    dayOfMonth: 25,
    startsOn: "2026-01-01",
    endsOn: null,
    ...over,
  });

  it("a template later this period is due on its day", () => {
    const items = repeatingDueItems([tpl()], "2026-12-10", "2026-12-31");
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({
      date: "2026-12-25",
      amountMinor: R(649),
      source: "repeating",
    });
  });

  it("skips a template whose date is behind, paused, ended or already made", () => {
    expect(repeatingDueItems([tpl({ dayOfMonth: 5 })], "2026-12-10", "2026-12-31")).toEqual([]);
    expect(repeatingDueItems([tpl({ paused: true })], "2026-12-10", "2026-12-31")).toEqual([]);
    expect(repeatingDueItems([tpl({ endsOn: "2026-12-01" })], "2026-12-10", "2026-12-31")).toEqual(
      [],
    );
    expect(
      repeatingDueItems([tpl({ lastMadeOn: "2026-12-25" })], "2026-12-25", "2026-12-31"),
    ).toEqual([]);
  });

  it("finds the next-month date inside a cycle that crosses the month end", () => {
    const items = repeatingDueItems([tpl({ dayOfMonth: 3 })], "2026-12-20", "2027-01-05");
    expect(items.map((i) => i.date)).toEqual(["2027-01-03"]);
  });

  it("an unconfirmed entry and a late EMI become items", () => {
    const rows = [{ id: "e1", title: "Gym", entryDate: "2026-12-03", amountMinor: R(1500) }];
    expect(unconfirmedDueItems(rows)[0]).toMatchObject({
      source: "unconfirmed",
      date: "2026-12-03",
    });
    expect(emiDueItems(rows)[0]).toMatchObject({ source: "emi", amountMinor: R(1500) });
  });
});

describe("safeLineText", () => {
  const fmt = { currency: "INR", locale: "en-IN", view: "month" as const, periodEnd: "2026-12-31" };
  it("reads as one line", () => {
    const base = { overByMinor: 0, leftMinor: R(8400), perDayMinor: R(600) };
    expect(safeLineText({ ...base, state: "ok" }, fmt)).toBe(
      "₹8,400 left · ₹600 a day until 31 Dec",
    );
    expect(safeLineText({ ...base, state: "ok" }, { ...fmt, view: "cycle" })).toBe(
      "₹8,400 left · ₹600 a day until salary",
    );
    expect(safeLineText({ ...base, state: "close" }, fmt)).toMatch(/^Getting close · /);
  });
  it("names the overspend", () => {
    const over = { state: "over" as const, leftMinor: -R(250), perDayMinor: 0 };
    expect(safeLineText({ ...over, overByMinor: R(250) }, fmt)).toBe("Over budget by ₹250");
    expect(safeLineText({ ...over, leftMinor: 0, overByMinor: 0 }, fmt)).toBe("Budget used up");
  });
});

describe("figures", () => {
  it("rounds down to whole rupees", () => {
    expect(wholeMajor(60055, "INR")).toBe(60000);
    expect(formatWhole(60055, "INR", "en-IN")).toBe("₹600");
    expect(formatWhole(R(840000), "INR", "en-IN")).toBe("₹8,40,000");
  });
});
