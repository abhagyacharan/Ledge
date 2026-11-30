import { describe, expect, it } from "vitest";
import { addDaysIso } from "@/lib/dates";
import {
  bucketByCycle,
  cycleLabel,
  cycleOfDate,
  cyclePeriodRange,
  cycleRange,
  cycleShortLabel,
  cycleYearRange,
  expectedPayday,
  formatCycleDates,
  payday,
  type SalaryRule,
} from "./salary-cycle";

const LAST: SalaryRule = { payday: "last_working", day: null };
const SECOND_LAST: SalaryRule = { payday: "second_last_working", day: null };
const fixed = (day: number): SalaryRule => ({ payday: "fixed", day });

describe("expectedPayday: working-day rules", () => {
  it("last working day: the last day when it is a weekday, else the Friday before", () => {
    expect(expectedPayday(2026, 11, LAST)).toBe("2026-11-30"); // Monday
    expect(expectedPayday(2026, 12, LAST)).toBe("2026-12-31"); // Thursday
    expect(expectedPayday(2026, 1, LAST)).toBe("2026-01-30"); // 31st is a Saturday
    expect(expectedPayday(2026, 5, LAST)).toBe("2026-05-29"); // 31st is a Sunday
  });

  it("second-last working day skips the weekend between the two", () => {
    expect(expectedPayday(2026, 11, SECOND_LAST)).toBe("2026-11-27"); // last is Mon 30
    expect(expectedPayday(2026, 8, SECOND_LAST)).toBe("2026-08-28"); // last is Mon 31
    expect(expectedPayday(2026, 12, SECOND_LAST)).toBe("2026-12-30");
    expect(expectedPayday(2026, 1, SECOND_LAST)).toBe("2026-01-29"); // last is Fri 30
    expect(expectedPayday(2026, 5, SECOND_LAST)).toBe("2026-05-28"); // last is Fri 29
  });
});

describe("expectedPayday: a fixed date", () => {
  it("stays on a weekday", () => {
    expect(expectedPayday(2026, 1, fixed(1))).toBe("2026-01-01");
    expect(expectedPayday(2026, 12, fixed(15))).toBe("2026-12-15");
  });

  it("moves back to the Friday before from a weekend", () => {
    expect(expectedPayday(2026, 2, fixed(15))).toBe("2026-02-13"); // Sunday
    expect(expectedPayday(2026, 8, fixed(15))).toBe("2026-08-14"); // Saturday
  });

  it("moves the 1st forward to Monday, so it stays in its month", () => {
    expect(expectedPayday(2026, 11, fixed(1))).toBe("2026-11-02"); // Sunday
    expect(expectedPayday(2026, 8, fixed(1))).toBe("2026-08-03"); // Saturday
  });

  it("moves forward too when the Friday before is in the previous month", () => {
    // 2 Aug 2026 is a Sunday and 1 Aug a Saturday: the Friday before is 31 July.
    expect(expectedPayday(2026, 8, fixed(2))).toBe("2026-08-03");
  });

  it("becomes the month's last day past its end, then follows the weekend rule", () => {
    expect(expectedPayday(2026, 2, fixed(31))).toBe("2026-02-27"); // 28th is a Saturday
    expect(expectedPayday(2027, 2, fixed(31))).toBe("2027-02-26"); // 28th is a Sunday
    expect(expectedPayday(2028, 2, fixed(31))).toBe("2028-02-29"); // leap year, a Tuesday
    expect(expectedPayday(2028, 2, fixed(30))).toBe("2028-02-29");
    expect(expectedPayday(2026, 4, fixed(31))).toBe("2026-04-30"); // Thursday
  });
});

describe("payday: a logged salary near the expected day wins", () => {
  // Expected: Fri 27 Nov 2026.
  it("uses the expected day with no salary logged nearby", () => {
    expect(payday(2026, 11, SECOND_LAST, [])).toBe("2026-11-27");
    expect(payday(2026, 11, SECOND_LAST, ["2026-11-19", "2026-12-05", "2026-10-29"])).toBe(
      "2026-11-27",
    );
  });

  it("takes a salary up to 7 days either side", () => {
    expect(payday(2026, 11, SECOND_LAST, ["2026-11-20"])).toBe("2026-11-20");
    expect(payday(2026, 11, SECOND_LAST, ["2026-12-04"])).toBe("2026-12-04");
    expect(payday(2026, 11, SECOND_LAST, ["2026-11-27"])).toBe("2026-11-27");
  });

  it("takes the closest, and the earlier one on a tie", () => {
    expect(payday(2026, 11, SECOND_LAST, ["2026-11-23", "2026-11-28"])).toBe("2026-11-28");
    expect(payday(2026, 11, SECOND_LAST, ["2026-11-29", "2026-11-25"])).toBe("2026-11-25");
    expect(payday(2026, 11, SECOND_LAST, ["2026-11-25", "2026-11-29"])).toBe("2026-11-25");
  });
});

describe("cycleRange: the spec's examples", () => {
  it("second-last working day in 2026: December and January cycles", () => {
    expect(cycleRange(2026, 12, SECOND_LAST, [])).toEqual({
      from: "2026-11-27",
      to: "2026-12-29",
    });
    expect(cycleRange(2027, 1, SECOND_LAST, [])).toEqual({
      from: "2026-12-30",
      to: "2027-01-27",
    });
  });

  it("a fixed 1st: the November cycle is 2 to 30 November", () => {
    expect(cycleRange(2026, 11, fixed(1), [])).toEqual({ from: "2026-11-02", to: "2026-11-30" });
  });
});

describe("cycleRange: naming by the 15th", () => {
  it("an early-month payday names the cycle that starts on it", () => {
    const r = cycleRange(2026, 3, fixed(10), []);
    expect(r).toEqual({ from: "2026-03-10", to: "2026-04-09" });
    expect(r.from <= "2026-03-15" && "2026-03-15" <= r.to).toBe(true);
  });

  it("a late-month payday names the cycle after the next month", () => {
    const r = cycleRange(2026, 3, fixed(20), []);
    expect(r).toEqual({ from: "2026-02-20", to: "2026-03-19" });
    expect(r.from <= "2026-03-15" && "2026-03-15" <= r.to).toBe(true);
    expect(cycleRange(2026, 11, LAST, [])).toEqual({ from: "2026-10-30", to: "2026-11-29" });
  });

  it("a payday of the 15th on a weekend still names its own month", () => {
    // 15 Feb 2026 is a Sunday, so salary comes Fri 13 Feb; 15 March is also a Sunday (Fri 13).
    expect(cycleRange(2026, 2, fixed(15), [])).toEqual({ from: "2026-02-13", to: "2026-03-12" });
  });

  it("a late salary moves the cycle edge, and the cycles still meet", () => {
    // November's salary (expected 27 Nov) came on 2 Dec.
    const dates = ["2026-12-02"];
    expect(cycleRange(2026, 11, SECOND_LAST, dates).to).toBe("2026-12-01");
    expect(cycleRange(2026, 12, SECOND_LAST, dates)).toEqual({
      from: "2026-12-02",
      to: "2026-12-29",
    });
  });

  it("an early salary for a fixed 1st moves the start into the previous month", () => {
    // December's salary (expected Tue 1 Dec) came on 26 Nov.
    const dates = ["2026-11-26"];
    expect(cycleRange(2026, 11, fixed(1), dates)).toEqual({
      from: "2026-11-02",
      to: "2026-11-25",
    });
    expect(cycleRange(2026, 12, fixed(1), dates).from).toBe("2026-11-26");
  });

  it("every month has exactly one cycle and the cycles leave no gaps", () => {
    const rules = [
      LAST,
      SECOND_LAST,
      fixed(1),
      fixed(2),
      fixed(14),
      fixed(15),
      fixed(16),
      fixed(31),
    ];
    const dates = ["2026-03-03", "2026-06-24", "2026-09-18"];
    for (const rule of rules) {
      for (let m = 1; m <= 12; m++) {
        const here = cycleRange(2026, m, rule, dates);
        const next =
          m === 12 ? cycleRange(2027, 1, rule, dates) : cycleRange(2026, m + 1, rule, dates);
        expect(here.from <= here.to).toBe(true);
        expect(addDaysIso(here.to, 1)).toBe(next.from);
      }
    }
  });
});

describe("December into January across years", () => {
  it("joins the two years", () => {
    expect(cycleRange(2026, 12, fixed(1), [])).toEqual({ from: "2026-12-01", to: "2026-12-31" });
    expect(cycleRange(2027, 1, fixed(1), [])).toEqual({ from: "2027-01-01", to: "2027-01-31" });
    expect(cycleRange(2026, 1, SECOND_LAST, []).from).toBe("2025-12-30");
  });
});

describe("cycleYearRange", () => {
  it("runs from the January cycle's first day to the December cycle's last", () => {
    expect(cycleYearRange(2026, SECOND_LAST, [])).toEqual({
      from: "2025-12-30",
      to: "2026-12-29",
    });
    expect(cycleYearRange(2026, fixed(1), [])).toEqual({ from: "2026-01-01", to: "2026-12-31" });
  });

  it("cyclePeriodRange picks a cycle or the whole year", () => {
    expect(cyclePeriodRange({ year: 2026, month: "all" }, SECOND_LAST, [])).toEqual(
      cycleYearRange(2026, SECOND_LAST, []),
    );
    expect(cyclePeriodRange({ year: 2026, month: 12 }, SECOND_LAST, [])).toEqual(
      cycleRange(2026, 12, SECOND_LAST, []),
    );
  });
});

describe("cycleOfDate", () => {
  it("names the cycle on both of its edges", () => {
    expect(cycleOfDate("2026-11-26", SECOND_LAST, [])).toEqual({ year: 2026, month: 11 });
    expect(cycleOfDate("2026-11-27", SECOND_LAST, [])).toEqual({ year: 2026, month: 12 });
    expect(cycleOfDate("2026-12-29", SECOND_LAST, [])).toEqual({ year: 2026, month: 12 });
    expect(cycleOfDate("2026-12-30", SECOND_LAST, [])).toEqual({ year: 2027, month: 1 });
  });

  it("follows the logged salary", () => {
    expect(cycleOfDate("2026-11-28", SECOND_LAST, ["2026-12-02"])).toEqual({
      year: 2026,
      month: 11,
    });
    expect(cycleOfDate("2026-11-01", fixed(1), [])).toEqual({ year: 2026, month: 10 });
    expect(cycleOfDate("2026-11-02", fixed(1), [])).toEqual({ year: 2026, month: 11 });
  });
});

describe("bucketByCycle", () => {
  it("adds each day into its cycle's month and leaves other years out", () => {
    const rows = [
      { date: "2025-12-29", kind: "expense" as const, amount: 999 }, // December 2025 cycle
      { date: "2025-12-30", kind: "income" as const, amount: 100_000 }, // January cycle
      { date: "2026-01-10", kind: "expense" as const, amount: 2_000 },
      { date: "2026-11-26", kind: "expense" as const, amount: 500 }, // November cycle
      { date: "2026-11-27", kind: "income" as const, amount: 200_000 }, // December cycle
      { date: "2026-11-27", kind: "emi" as const, amount: 30_000 },
      { date: "2026-12-05", kind: "investment" as const, amount: 10_000 },
      { date: "2026-12-29", kind: "expense" as const, amount: 700 },
      { date: "2026-12-30", kind: "expense" as const, amount: 888 }, // January 2027 cycle
    ];
    expect(bucketByCycle(rows, 2026, SECOND_LAST, [])).toEqual([
      { month: 1, income: 100_000, emi: 0, expense: 2_000, investment: 0 },
      { month: 11, income: 0, emi: 0, expense: 500, investment: 0 },
      { month: 12, income: 200_000, emi: 30_000, expense: 700, investment: 10_000 },
    ]);
  });

  it("returns nothing for no rows", () => {
    expect(bucketByCycle([], 2026, LAST, [])).toEqual([]);
  });
});

describe("labels", () => {
  it("names cycles and the whole year", () => {
    expect(cycleLabel({ year: 2026, month: 12 })).toBe("December cycle");
    expect(cycleLabel({ year: 2026, month: "all" })).toBe("2026 · salary cycles");
    expect(cycleShortLabel({ year: 2026, month: 12 })).toBe("Dec cycle");
    expect(cycleShortLabel({ year: 2026, month: "all" })).toBe("2026 · salary cycles");
    expect(cycleShortLabel({ year: 2026, month: 9 })).toBe("Sep cycle");
  });

  it("shows a cycle's dates without the year", () => {
    expect(formatCycleDates({ from: "2026-11-27", to: "2026-12-29" })).toBe("27 Nov – 29 Dec");
    expect(formatCycleDates({ from: "2026-12-30", to: "2027-01-27" })).toBe("30 Dec – 27 Jan");
    expect(formatCycleDates({ from: "2026-12-30", to: "2027-01-27" }, "en-IN", true)).toBe(
      "30 Dec 2026 – 27 Jan 2027",
    );
  });
});
