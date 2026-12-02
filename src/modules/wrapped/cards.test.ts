import { describe, expect, it } from "vitest";
import { buildCards, busiestMonth, shareRows } from "./cards";
import type { YearInReview } from "./types";

const empty = (): YearInReview => ({
  year: 2026,
  tasksByMonth: Array(12).fill(0),
  tasksDone: 0,
  routine: null,
  money: {
    incomeMinor: 0,
    spentMinor: 0,
    investedMinor: 0,
    savingsRateByMonth: Array(12).fill(null),
    savingsRate: null,
  },
  topCategories: [],
  needWant: { needMinor: 0, wantMinor: 0 },
  plansFinished: [],
  journal: { days: 0, moodByMonth: Array(12).fill(null), avgMood: null },
});

const full = (): YearInReview => ({
  ...empty(),
  tasksByMonth: [1, 2, 9, 0, 0, 0, 0, 0, 0, 0, 0, 3],
  tasksDone: 15,
  routine: { title: "Run", days: 12 },
  money: {
    incomeMinor: 100_000_00,
    spentMinor: 60_000_00,
    investedMinor: 10_000_00,
    savingsRateByMonth: [40, null, 35, ...Array(9).fill(null)],
    savingsRate: 40,
  },
  topCategories: [{ category: "Food", amountMinor: 20_000_00, sharePct: 33.3 }],
  needWant: { needMinor: 30_000_00, wantMinor: 10_000_00 },
  plansFinished: [{ title: "Learn Spanish" }],
  journal: { days: 20, moodByMonth: [4, ...Array(11).fill(null)], avgMood: 4 },
});

describe("busiestMonth", () => {
  it("picks the biggest month, earliest on a tie, null for none", () => {
    expect(busiestMonth([0, 3, 3, 1])).toEqual({ month: "February", count: 3 });
    expect(busiestMonth(Array(12).fill(0))).toBeNull();
  });
});

describe("buildCards", () => {
  it("keeps only the opening and the share card for an empty year", () => {
    expect(buildCards(empty()).map((c) => c.kind)).toEqual(["intro", "share"]);
  });

  it("builds every card, in order, for a full year", () => {
    expect(buildCards(full()).map((c) => c.kind)).toEqual([
      "intro",
      "tasks",
      "routine",
      "money",
      "savings",
      "categories",
      "needwant",
      "journal",
      "share",
    ]);
  });

  it("puts finished plans on the tasks card, or on their own card without tasks", () => {
    const withTasks = buildCards(full()).find((c) => c.kind === "tasks");
    expect(withTasks).toMatchObject({ plans: ["Learn Spanish"] });
    const noTasks = { ...empty(), plansFinished: [{ title: "P" }] };
    expect(buildCards(noTasks).map((c) => c.kind)).toEqual(["intro", "plans", "share"]);
  });

  it("skips money cards when only needs and wants are missing, and splits the percent to 100", () => {
    const r = { ...full(), needWant: { needMinor: 1, wantMinor: 2 } };
    const nw = buildCards(r).find((c) => c.kind === "needwant");
    expect(nw).toMatchObject({ needPct: 33, wantPct: 67 });
    const noNw = { ...full(), needWant: { needMinor: 0, wantMinor: 0 } };
    expect(buildCards(noNw).some((c) => c.kind === "needwant")).toBe(false);
  });

  it("skips savings when no month has income", () => {
    const r = full();
    r.money.savingsRateByMonth = Array(12).fill(null);
    expect(buildCards(r).some((c) => c.kind === "savings")).toBe(false);
  });
});

describe("shareRows", () => {
  const fmt = (n: number) => `Rs ${n / 100}`;
  it("shows only counts and percentages by default", () => {
    const text = JSON.stringify(shareRows(full(), false, fmt));
    expect(text).not.toContain("Rs ");
    expect(text).toContain("Food · 33%");
    expect(text).toContain("40%");
  });
  it("adds amounts when switched on", () => {
    const text = JSON.stringify(shareRows(full(), true, fmt));
    expect(text).toContain("Money in");
    expect(text).toContain("Rs 100000");
  });
});
