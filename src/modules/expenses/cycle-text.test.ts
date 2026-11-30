import { describe, expect, it } from "vitest";
import {
  moneySummary,
  ordinal,
  paydayText,
  periodDatesText,
  previewCycles,
  previewLine,
} from "./cycle-text";

const second = { payday: "second_last_working", day: null } as const;

describe("ordinal", () => {
  it("handles the odd teens and the 1st, 2nd, 3rd", () => {
    expect([1, 2, 3, 4, 11, 12, 13, 21, 22, 23, 31].map(ordinal)).toEqual([
      "1st",
      "2nd",
      "3rd",
      "4th",
      "11th",
      "12th",
      "13th",
      "21st",
      "22nd",
      "23rd",
      "31st",
    ]);
  });
});

describe("moneySummary", () => {
  it("says By month unless cycles are on and a payday is saved", () => {
    expect(moneySummary("month", second)).toBe("By month");
    expect(moneySummary("cycle", null)).toBe("By month");
    expect(moneySummary("cycle", second)).toBe("Salary cycle · 2nd-last working day");
    expect(moneySummary("cycle", { payday: "last_working", day: null })).toBe(
      "Salary cycle · last working day",
    );
    expect(moneySummary("cycle", { payday: "fixed", day: 1 })).toBe(
      "Salary cycle · 1st of the month",
    );
  });
  it("words each rule", () => {
    expect(paydayText({ payday: "fixed", day: 22 })).toBe("22nd of the month");
  });
});

describe("previewCycles", () => {
  it("shows this cycle and the next from today, as the spec's example", () => {
    const lines = previewCycles("2026-11-28", second).map(previewLine);
    expect(lines).toEqual(["Dec cycle · 27 Nov – 29 Dec", "Jan cycle · 30 Dec – 27 Jan"]);
  });
  it("rolls over the year end", () => {
    const labels = previewCycles("2026-12-30", second).map((p) => p.label);
    expect(labels).toEqual(["Jan cycle", "Feb cycle"]);
  });
});

describe("periodDatesText", () => {
  it("gives a cycle's dates, and a whole year its years", () => {
    expect(periodDatesText({ year: 2026, month: 12 }, second, [])).toBe("27 Nov – 29 Dec");
    expect(periodDatesText({ year: 2026, month: "all" }, second, [])).toMatch(/2025 – .*2026$/);
  });
});
