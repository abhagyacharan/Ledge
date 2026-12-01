import { describe, expect, it } from "vitest";
import {
  daysInMonth,
  inTemplateRange,
  monthEnd,
  monthStart,
  recurringDateIn,
  recurringDatesBetween,
} from "./recurring-dates";

describe("month helpers", () => {
  it("counts days in each month, leap years included", () => {
    expect(daysInMonth(2026, 1)).toBe(31);
    expect(daysInMonth(2026, 2)).toBe(28);
    expect(daysInMonth(2028, 2)).toBe(29);
    expect(daysInMonth(2100, 2)).toBe(28);
    expect(daysInMonth(2000, 2)).toBe(29);
    expect(daysInMonth(2026, 4)).toBe(30);
    expect(daysInMonth(2026, 12)).toBe(31);
  });

  it("finds the first and last day of a month", () => {
    expect(monthStart("2026-02-17")).toBe("2026-02-01");
    expect(monthEnd("2026-02-17")).toBe("2026-02-28");
    expect(monthEnd("2028-02-01")).toBe("2028-02-29");
    expect(monthEnd("2026-12-05")).toBe("2026-12-31");
  });
});

describe("recurringDateIn", () => {
  it("uses the day when the month has it", () => {
    expect(recurringDateIn("2026-03-10", 5)).toBe("2026-03-05");
    expect(recurringDateIn("2026-03-10", 31)).toBe("2026-03-31");
  });

  it("clamps a day past the month's end to its last day", () => {
    expect(recurringDateIn("2026-02-01", 31)).toBe("2026-02-28");
    expect(recurringDateIn("2028-02-01", 31)).toBe("2028-02-29");
    expect(recurringDateIn("2026-02-01", 29)).toBe("2026-02-28");
    expect(recurringDateIn("2026-04-15", 31)).toBe("2026-04-30");
  });
});

describe("recurringDatesBetween", () => {
  const monthly31 = { dayOfMonth: 31, startsOn: "2026-01-01", endsOn: null };

  it("lands on each month's last day without drifting", () => {
    expect(recurringDatesBetween(monthly31, "2026-01-01", "2026-05-31")).toEqual([
      "2026-01-31",
      "2026-02-28",
      "2026-03-31",
      "2026-04-30",
      "2026-05-31",
    ]);
  });

  it("keeps only dates inside the range", () => {
    const fifth = { dayOfMonth: 5, startsOn: "2026-01-01", endsOn: null };
    expect(recurringDatesBetween(fifth, "2026-01-06", "2026-03-04")).toEqual(["2026-02-05"]);
    expect(recurringDatesBetween(fifth, "2026-01-05", "2026-01-05")).toEqual(["2026-01-05"]);
  });

  it("respects the template's start and end", () => {
    const t = { dayOfMonth: 10, startsOn: "2026-02-15", endsOn: "2026-05-09" };
    expect(recurringDatesBetween(t, "2026-01-01", "2026-12-31")).toEqual([
      "2026-03-10",
      "2026-04-10",
    ]);
  });

  it("crosses a year end (a salary cycle can)", () => {
    const t = { dayOfMonth: 28, startsOn: "2020-01-01", endsOn: null };
    expect(recurringDatesBetween(t, "2026-12-01", "2027-01-31")).toEqual([
      "2026-12-28",
      "2027-01-28",
    ]);
  });

  it("is empty when the range is backwards", () => {
    expect(recurringDatesBetween(monthly31, "2026-03-01", "2026-02-01")).toEqual([]);
  });
});

describe("inTemplateRange", () => {
  it("includes the first and last day", () => {
    const t = { dayOfMonth: 1, startsOn: "2026-01-01", endsOn: "2026-03-01" };
    expect(inTemplateRange(t, "2026-01-01")).toBe(true);
    expect(inTemplateRange(t, "2026-03-01")).toBe(true);
    expect(inTemplateRange(t, "2025-12-31")).toBe(false);
    expect(inTemplateRange(t, "2026-03-02")).toBe(false);
    expect(inTemplateRange({ ...t, endsOn: null }, "2099-01-01")).toBe(true);
  });
});
