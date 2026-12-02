import { normalizeKey } from "./rules";

/**
 * The subscription finder (docs/specs/money-first-roadmap.md, "Repeating money"): looks at the
 * last four months of confirmed spending and suggests one expense that looks like a subscription,
 * "Spotify, around the 5th, three months running". Pure; `src/server/data/subscription-suggestion.ts`
 * loads the rows.
 */

/** How many calendar months back the finder looks, this one included. */
export const FINDER_MONTHS = 4;
/** The least number of different months a name must appear in. */
export const FINDER_MIN_MONTHS = 3;
/** How far an amount may stray from the median and still count as the same price. */
export const FINDER_TOLERANCE = 0.1;

export type FinderRow = {
  title: string;
  /** YYYY-MM-DD */
  entryDate: string;
  amountMinor: number;
  category: string;
  paymentMethod: string | null;
  spendLabel: "need" | "want" | null;
};

export type Suggestion = {
  /** `normalizeKey(title)`: what a template or a dismissal is matched on. */
  matchKey: string;
  /** The name as it was last written. */
  title: string;
  /** The usual amount, in paise. */
  medianMinor: number;
  /** The usual day of the month, 1 to 31. */
  day: number;
  /** In how many different months it showed up at the usual price. */
  months: number;
  /** True when those months run up to the latest one without a gap. */
  running: boolean;
  category: string;
  paymentMethod: string | null;
  spendLabel: "need" | "want" | null;
};

export type FinderInput = {
  rows: readonly FinderRow[];
  today: string;
  templateKeys: ReadonlySet<string>;
  dismissed: ReadonlySet<string>;
};

/** The longest key a dismissal is stored with (the data layer cuts there too). */
export const MAX_DISMISSAL_KEY = 200;

/** What a dismissal is stored under, cut so a very long name still matches after storing. */
export function dismissalKey(matchKey: string): string {
  return `sub:${matchKey}`.slice(0, MAX_DISMISSAL_KEY).trimEnd();
}

/** Months since year 0, so months can be compared and counted. */
const monthIndex = (iso: string) => Number(iso.slice(0, 4)) * 12 + Number(iso.slice(5, 7)) - 1;

/** The first day of the oldest month the finder reads (a YYYY-MM-DD date). */
export function finderWindowStart(today: string): string {
  const index = monthIndex(today) - (FINDER_MONTHS - 1);
  const year = Math.floor(index / 12);
  const month = (index % 12) + 1;
  return `${year}-${String(month).padStart(2, "0")}-01`;
}

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : Math.round((sorted[mid - 1] + sorted[mid]) / 2);
}

/**
 * Every name that looks like a subscription, best first (most months, then the higher amount, then
 * by name so the answer never flips). `rows` are confirmed expenses not made by a template; rows
 * older than the window or in the future are ignored. A name is left out when `templateKeys` has
 * it or `dismissed` has its dismissal key.
 */
export function findSubscriptions(input: FinderInput): Suggestion[] {
  const { rows, today, templateKeys, dismissed } = input;
  const from = finderWindowStart(today);
  const latestMonth = monthIndex(today);
  const groups = new Map<string, FinderRow[]>();
  for (const row of rows) {
    if (row.entryDate < from || monthIndex(row.entryDate) > latestMonth) continue;
    const key = normalizeKey(row.title);
    if (!key || templateKeys.has(key) || dismissed.has(dismissalKey(key))) continue;
    const list = groups.get(key);
    if (list) list.push(row);
    else groups.set(key, [row]);
  }

  const found: Suggestion[] = [];
  for (const [matchKey, group] of groups) {
    const typical = median(group.map((r) => r.amountMinor));
    const close = group.filter(
      (r) => Math.abs(r.amountMinor - typical) <= typical * FINDER_TOLERANCE,
    );
    const months = [...new Set(close.map((r) => monthIndex(r.entryDate)))].sort((a, b) => a - b);
    if (months.length < FINDER_MIN_MONTHS) continue;
    const newest = [...close].sort((a, b) => b.entryDate.localeCompare(a.entryDate))[0];
    found.push({
      matchKey,
      title: newest.title,
      medianMinor: median(close.map((r) => r.amountMinor)),
      day: median(close.map((r) => Number(r.entryDate.slice(8, 10)))),
      months: months.length,
      running: months[months.length - 1] - months[0] === months.length - 1,
      category: newest.category,
      paymentMethod: newest.paymentMethod,
      spendLabel: newest.spendLabel,
    });
  }
  return found.sort(
    (a, b) =>
      b.months - a.months || b.medianMinor - a.medianMinor || a.matchKey.localeCompare(b.matchKey),
  );
}

/** The single best suggestion, or null. */
export function bestSubscription(input: FinderInput): Suggestion | null {
  return findSubscriptions(input)[0] ?? null;
}

const COUNT_WORDS: Record<number, string> = { 3: "three", 4: "four" };

/** "three months running", or "three of the last four months" when there is a gap. */
export function monthsPhrase(suggestion: Pick<Suggestion, "months" | "running">): string {
  const word = COUNT_WORDS[suggestion.months] ?? String(suggestion.months);
  return suggestion.running
    ? `${word} months running`
    : `${word} of the last ${COUNT_WORDS[FINDER_MONTHS]} months`;
}
