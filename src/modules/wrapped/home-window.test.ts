import { describe, expect, it } from "vitest";
import { wrappedHomeWindow, wrappedHomeYear } from "./home-window";

describe("wrappedHomeWindow", () => {
  it("opens on 20 December with that year", () => {
    expect(wrappedHomeWindow("2026-12-19")).toBeNull();
    expect(wrappedHomeWindow("2026-12-20")).toEqual({ year: 2026 });
    expect(wrappedHomeWindow("2026-12-31")).toEqual({ year: 2026 });
  });
  it("stays open to 15 January, for the year before", () => {
    expect(wrappedHomeWindow("2027-01-01")).toEqual({ year: 2026 });
    expect(wrappedHomeWindow("2027-01-15")).toEqual({ year: 2026 });
    expect(wrappedHomeWindow("2027-01-16")).toBeNull();
  });
  it("is closed the rest of the year and for bad input", () => {
    expect(wrappedHomeWindow("2026-06-15")).toBeNull();
    expect(wrappedHomeWindow("nonsense")).toBeNull();
  });
});

describe("wrappedHomeYear", () => {
  it("returns the year unless that year was dismissed", () => {
    expect(wrappedHomeYear("2026-12-25", null)).toBe(2026);
    expect(wrappedHomeYear("2026-12-25", 2025)).toBe(2026);
    expect(wrappedHomeYear("2026-12-25", 2026)).toBeNull();
    expect(wrappedHomeYear("2027-01-05", 2026)).toBeNull();
    expect(wrappedHomeYear("2026-07-01", null)).toBeNull();
  });
});
