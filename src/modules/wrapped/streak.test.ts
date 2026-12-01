import { describe, expect, it } from "vitest";
import { longestStreak } from "./streak";

describe("longestStreak", () => {
  it("is 0 for no days and 1 for a single day", () => {
    expect(longestStreak([])).toBe(0);
    expect(longestStreak(["2026-03-01"])).toBe(1);
  });
  it("finds the longest run, ignoring order and repeats", () => {
    expect(
      longestStreak(["2026-03-05", "2026-03-01", "2026-03-02", "2026-03-02", "2026-03-03"]),
    ).toBe(3);
  });
  it("runs across month and year ends", () => {
    expect(longestStreak(["2026-02-28", "2026-03-01", "2026-03-02"])).toBe(3);
    expect(longestStreak(["2025-12-31", "2026-01-01"])).toBe(2);
  });
  it("breaks on a gap", () => {
    expect(longestStreak(["2026-03-01", "2026-03-03", "2026-03-04"])).toBe(2);
  });
});
