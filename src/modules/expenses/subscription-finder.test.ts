import { describe, expect, it } from "vitest";
import {
  bestSubscription,
  dismissalKey,
  findSubscriptions,
  finderWindowStart,
  monthsPhrase,
  type FinderRow,
} from "./subscription-finder";
import { ordinalDay, repeatsOnText } from "./recurring-text";

const row = (title: string, entryDate: string, amountMinor: number): FinderRow => ({
  title,
  entryDate,
  amountMinor,
  category: "Entertainment",
  paymentMethod: "UPI",
  spendLabel: "want",
});

const none = new Set<string>();
const today = "2026-12-10";

function find(
  rows: FinderRow[],
  extra: { templateKeys?: Set<string>; dismissed?: Set<string> } = {},
) {
  return findSubscriptions({
    rows,
    today,
    templateKeys: extra.templateKeys ?? none,
    dismissed: extra.dismissed ?? none,
  });
}

describe("finderWindowStart", () => {
  it("is the first day of the month three months back", () => {
    expect(finderWindowStart("2026-12-10")).toBe("2026-09-01");
    expect(finderWindowStart("2026-02-01")).toBe("2025-11-01");
  });
});

describe("findSubscriptions", () => {
  it("suggests a name seen in three months at about the same price", () => {
    const [s] = find([
      row("Spotify", "2026-10-05", 11900),
      row("Spotify", "2026-11-05", 11900),
      row("Spotify", "2026-12-06", 11900),
    ]);
    expect(s).toMatchObject({ matchKey: "spotify", medianMinor: 11900, day: 5, months: 3 });
    expect(s.running).toBe(true);
  });

  it("matches names regardless of case and spaces", () => {
    expect(
      find([
        row("Spotify", "2026-10-05", 11900),
        row(" spotify ", "2026-11-05", 11900),
        row("SPOTIFY", "2026-12-05", 11900),
      ]),
    ).toHaveLength(1);
  });

  it("needs three different months, not three entries", () => {
    expect(
      find([
        row("Gym", "2026-11-02", 50000),
        row("Gym", "2026-11-09", 50000),
        row("Gym", "2026-12-02", 50000),
      ]),
    ).toEqual([]);
  });

  it("ignores amounts more than 10% from the median", () => {
    expect(
      find([
        row("Swiggy", "2026-10-05", 20000),
        row("Swiggy", "2026-11-05", 45000),
        row("Swiggy", "2026-12-05", 80000),
      ]),
    ).toEqual([]);
    // 10% apart still counts
    expect(
      find([
        row("Cloud", "2026-10-05", 10000),
        row("Cloud", "2026-11-05", 10500),
        row("Cloud", "2026-12-05", 11000),
      ]),
    ).toHaveLength(1);
  });

  it("drops a stray amount but keeps the price that repeats", () => {
    const [s] = find([
      row("Netflix", "2026-09-05", 64900),
      row("Netflix", "2026-10-05", 64900),
      row("Netflix", "2026-11-05", 64900),
      row("Netflix", "2026-11-20", 150000),
    ]);
    expect(s.medianMinor).toBe(64900);
    expect(s.months).toBe(3);
  });

  it("ignores entries older than four months and ones in the future", () => {
    expect(
      find([
        row("Old", "2026-08-31", 10000),
        row("Old", "2026-10-05", 10000),
        row("Old", "2026-11-05", 10000),
      ]),
    ).toEqual([]);
    expect(
      find([
        row("Later", "2026-11-05", 10000),
        row("Later", "2026-12-05", 10000),
        row("Later", "2027-01-05", 10000),
      ]),
    ).toEqual([]);
  });

  it("leaves out names that already repeat or were turned down", () => {
    const rows = [
      row("Spotify", "2026-10-05", 11900),
      row("Spotify", "2026-11-05", 11900),
      row("Spotify", "2026-12-05", 11900),
    ];
    expect(find(rows, { templateKeys: new Set(["spotify"]) })).toEqual([]);
    expect(find(rows, { dismissed: new Set([dismissalKey("spotify")]) })).toEqual([]);
  });

  it("works across a year change", () => {
    const rows = [
      row("Rent app", "2026-11-05", 10000),
      row("Rent app", "2026-12-05", 10000),
      row("Rent app", "2027-01-05", 10000),
    ];
    const found = findSubscriptions({
      rows,
      today: "2027-01-12",
      templateKeys: none,
      dismissed: none,
    });
    expect(found).toHaveLength(1);
  });

  it("marks a gap as not running", () => {
    const [s] = find([
      row("Audible", "2026-09-05", 19900),
      row("Audible", "2026-10-05", 19900),
      row("Audible", "2026-12-05", 19900),
    ]);
    expect(s.running).toBe(false);
    expect(monthsPhrase(s)).toBe("three of the last four months");
  });

  it("picks the one with most months, then the higher amount", () => {
    const rows = [
      row("Small", "2026-10-05", 10000),
      row("Small", "2026-11-05", 10000),
      row("Small", "2026-12-05", 10000),
      row("Big", "2026-10-07", 90000),
      row("Big", "2026-11-07", 90000),
      row("Big", "2026-12-07", 90000),
      row("Longest", "2026-09-07", 5000),
      row("Longest", "2026-10-07", 5000),
      row("Longest", "2026-11-07", 5000),
      row("Longest", "2026-12-07", 5000),
    ];
    expect(find(rows).map((s) => s.matchKey)).toEqual(["longest", "big", "small"]);
    expect(bestSubscription({ rows, today, templateKeys: none, dismissed: none })?.matchKey).toBe(
      "longest",
    );
  });

  it("returns null with nothing to suggest", () => {
    expect(bestSubscription({ rows: [], today, templateKeys: none, dismissed: none })).toBeNull();
  });
});

describe("dismissalKey", () => {
  it("never passes the stored limit, so long names still match", () => {
    expect(dismissalKey("spotify")).toBe("sub:spotify");
    expect(dismissalKey("y".repeat(200)).length).toBeLessThanOrEqual(200);
    expect(dismissalKey(`${"y".repeat(195)} zzz`).endsWith(" ")).toBe(false);
  });
});

describe("repeating money wording", () => {
  it("writes ordinals", () => {
    expect([1, 2, 3, 4, 11, 12, 13, 21, 22, 23, 30, 31].map(ordinalDay)).toEqual([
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
      "30th",
      "31st",
    ]);
    expect(repeatsOnText(5)).toBe("Repeats on the 5th each month");
  });
});
