import { daysBetween, formatDate, type IsoDate } from "@/lib/dates";
import { minorDigits } from "@/lib/money";
import { recurringDatesBetween, type RecurringTiming } from "./recurring-dates";

/**
 * Safe to spend until salary (docs/specs/money-first-roadmap.md, section 2). One total budget per
 * period (calendar month, or salary cycle when the user counts by cycle). It covers expenses and
 * EMIs; investments are not spending and income is not involved.
 *
 *   left    = budget - spent so far - still due before the period ends
 *   per day = left / days left (today counts as a day)
 *
 * Pure and integer paise throughout; the data layer reads the rows.
 */

export type DueSource = "emi" | "unconfirmed" | "repeating";

/** Money that is not spent yet but will be before the period ends. */
export type DueItem = {
  id: string;
  title: string;
  date: IsoDate;
  amountMinor: number;
  source: DueSource;
};

export type SafeState = "ok" | "close" | "over";

/** From this share of the budget used the card says "Getting close". */
export const CLOSE_RATIO = 0.8;

export type SafeToSpendResult = {
  budgetMinor: number;
  spentMinor: number;
  emiPaidMinor: number;
  dueMinor: number;
  /** Budget minus spent minus still due. Negative when over budget. */
  leftMinor: number;
  /** What is left per day, in paise, never negative; show it with `wholeMajor`. */
  perDayMinor: number;
  /** Days from today to the last day of the period, today included (at least 1). */
  daysLeft: number;
  /** (spent + still due) as a share of the budget; 1 is the whole budget. */
  usedRatio: number;
  state: SafeState;
  /** How far over the budget, in paise; 0 unless the state is "over". */
  overByMinor: number;
  /** Still-due items, soonest first. */
  due: DueItem[];
};

export function computeSafeToSpend(input: {
  budgetMinor: number;
  range: { from: IsoDate; to: IsoDate };
  today: IsoDate;
  /** Confirmed expenses in the period. */
  spentMinor: number;
  /** EMIs paid in the period. */
  emiPaidMinor: number;
  dueItems: DueItem[];
}): SafeToSpendResult {
  const { budgetMinor, range, today, spentMinor, emiPaidMinor } = input;
  const due = [...input.dueItems].sort(
    (a, b) =>
      a.date.localeCompare(b.date) || a.title.localeCompare(b.title) || a.id.localeCompare(b.id),
  );
  const dueMinor = due.reduce((sum, item) => sum + item.amountMinor, 0);
  const committed = spentMinor + emiPaidMinor + dueMinor;
  const leftMinor = budgetMinor - committed;
  const daysLeft = Math.max(1, daysBetween(today, range.to) + 1);
  const usedRatio = budgetMinor > 0 ? committed / budgetMinor : 1;
  const state: SafeState = usedRatio >= 1 ? "over" : usedRatio >= CLOSE_RATIO ? "close" : "ok";
  return {
    budgetMinor,
    spentMinor,
    emiPaidMinor,
    dueMinor,
    leftMinor,
    perDayMinor: leftMinor > 0 ? Math.floor(leftMinor / daysLeft) : 0,
    daysLeft,
    usedRatio,
    state,
    overByMinor: leftMinor < 0 ? -leftMinor : 0,
    due,
  };
}

// Building due items from rows ---------------------------------------------------------------------

type EntryRow = { id: string; title: string; entryDate: IsoDate; amountMinor: number };

/** EMIs not yet paid in the period (scheduled or delayed), late ones included. */
export function emiDueItems(rows: EntryRow[]): DueItem[] {
  return rows.map((r) => ({
    id: r.id,
    title: r.title,
    date: r.entryDate,
    amountMinor: r.amountMinor,
    source: "emi" as const,
  }));
}

/** Expenses a repeating template made that the user has not confirmed yet. */
export function unconfirmedDueItems(rows: EntryRow[]): DueItem[] {
  return rows.map((r) => ({
    id: r.id,
    title: r.title,
    date: r.entryDate,
    amountMinor: r.amountMinor,
    source: "unconfirmed" as const,
  }));
}

export type RepeatingExpense = RecurringTiming & {
  id: string;
  title: string;
  amountMinor: number;
  paused: boolean;
  /** The date of the entry the template last made. */
  lastMadeOn: IsoDate | null;
};

/**
 * Dates of running expense templates that are still ahead (today to the end of the period) and
 * not made yet. A date the template already made is an entry, which is counted on its own.
 */
export function repeatingDueItems(
  templates: RepeatingExpense[],
  today: IsoDate,
  periodEnd: IsoDate,
): DueItem[] {
  return templates
    .filter((t) => !t.paused)
    .flatMap((t) =>
      recurringDatesBetween(t, today, periodEnd)
        .filter((date) => date !== t.lastMadeOn)
        .map((date) => ({
          id: `${t.id}:${date}`,
          title: t.title,
          date,
          amountMinor: t.amountMinor,
          source: "repeating" as const,
        })),
    );
}

// Words and figures ---------------------------------------------------------------------------------

/** Paise rounded down to whole rupees, still in paise ("about 600 a day", never 600.55). */
export function wholeMajor(minor: number, currency: string): number {
  const per = 10 ** minorDigits(currency);
  return Math.floor(minor / per) * per;
}

/** "₹8,400" with no paise (rounded toward zero). */
export function formatWhole(minor: number, currency: string, locale: string): string {
  const per = 10 ** minorDigits(currency);
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(Math.trunc(minor / per));
}

/** "31 Dec" for the last day of the period. */
export function endLabel(iso: IsoDate, locale: string): string {
  return formatDate(iso, locale).replace(/\s\d{4}$/, "");
}

/** "14 days" / "1 day". */
export function daysText(days: number): string {
  return days === 1 ? "1 day" : `${days} days`;
}

/** Whole percent used, for text next to the bar (capped at 999). */
export function usedPercent(ratio: number): number {
  return Math.min(999, Math.round(ratio * 100));
}

/** "until salary" in cycle view, "until 31 Dec" in month view. */
export function untilText(view: "month" | "cycle", periodEnd: IsoDate, locale: string): string {
  return view === "cycle" ? "until salary" : `until ${endLabel(periodEnd, locale)}`;
}

/**
 * The one line for Home: "₹8,400 left · ₹600 a day until salary". At 80 percent used it starts with
 * "Getting close"; over budget it says by how much and nothing else.
 */
export function safeLineText(
  r: Pick<SafeToSpendResult, "state" | "leftMinor" | "overByMinor" | "perDayMinor">,
  fmt: { currency: string; locale: string; view: "month" | "cycle"; periodEnd: IsoDate },
): string {
  if (r.state === "over") {
    return r.overByMinor > 0
      ? `Over budget by ${formatWhole(r.overByMinor, fmt.currency, fmt.locale)}`
      : "Budget used up";
  }
  const left = formatWhole(r.leftMinor, fmt.currency, fmt.locale);
  const day = formatWhole(r.perDayMinor, fmt.currency, fmt.locale);
  const until = untilText(fmt.view, fmt.periodEnd, fmt.locale);
  const line = `${left} left · ${day} a day ${until}`;
  return r.state === "close" ? `Getting close · ${line}` : line;
}
