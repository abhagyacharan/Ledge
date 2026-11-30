import { addDaysIso, daysBetween, isoWeekday, type IsoDate } from "@/lib/dates";
import type { EntryKind, SalaryPayday } from "@/server/db/schema";
import { MONTH_NAMES, type Period } from "./periods";
import type { MonthTotals } from "./summary";

/**
 * Salary cycles (docs/specs/salary-cycle.md §3 to §5): a cycle runs from one payday to the day
 * before the next. Pure functions over floating `YYYY-MM-DD` dates, so they run on the server and
 * in the browser alike.
 *
 * - Each month has one expected payday from the rule (Monday to Friday are working days).
 * - A Salary income logged within 7 days of it moves that month's payday to the logged date.
 * - Each cycle is named after one month, so the month grid and `?y=&m=` keep working. The spec
 *   names a cycle after the month whose 15th it contains. Taken literally that can give one cycle
 *   two names (or none) when a fixed payday near the 15th moves across it, so the naming is fixed
 *   per rule from the rule's own day, which gives the same answer as the 15th whenever the payday
 *   sits where the rule puts it: a rule whose day is the 15th or earlier starts its month's cycle
 *   ("1st" → the November cycle starts in November); a later day starts the next month's cycle
 *   (second-last working day 27 Nov → the December cycle).
 */

export type SalaryRule = {
  payday: SalaryPayday;
  /** Day of the month for the fixed rule (1 to 31); null for the working-day rules. */
  day: number | null;
};

export type DateRange = { from: IsoDate; to: IsoDate };

/** How far (in days) a logged salary may be from the expected payday and still move it. */
export const ANCHOR_WINDOW_DAYS = 7;

const pad = (n: number) => String(n).padStart(2, "0");

const isoOf = (year: number, month: number, day: number): IsoDate =>
  `${year}-${pad(month)}-${pad(day)}`;

function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

const isWeekend = (date: IsoDate) => isoWeekday(date) >= 6;

/** One month on or back: `{ year, month }` with the year rolled over. */
function shiftMonth(year: number, month: number, step: number): { year: number; month: number } {
  const index = year * 12 + (month - 1) + step;
  return { year: Math.floor(index / 12), month: (index % 12) + 1 };
}

/** The fixed rule's day, kept between 1 and 31 (a missing day reads as the 1st). */
function fixedDay(rule: SalaryRule): number {
  const day = Math.trunc(rule.day ?? 1);
  return Math.min(31, Math.max(1, day));
}

/** The latest working day on or before `date`. */
function workingDayOnOrBefore(date: IsoDate): IsoDate {
  let d = date;
  while (isWeekend(d)) d = addDaysIso(d, -1);
  return d;
}

/** The earliest working day on or after `date`. */
function workingDayOnOrAfter(date: IsoDate): IsoDate {
  let d = date;
  while (isWeekend(d)) d = addDaysIso(d, 1);
  return d;
}

/**
 * The payday the rule gives for a month (spec §3). A fixed date past the month's end becomes the
 * last day; a weekend moves to the Friday before, except that a move that would leave the month
 * (the 1st, as the spec says) goes forward to the Monday instead.
 */
export function expectedPayday(year: number, month: number, rule: SalaryRule): IsoDate {
  const last = isoOf(year, month, daysInMonth(year, month));
  if (rule.payday === "last_working") return workingDayOnOrBefore(last);
  if (rule.payday === "second_last_working") {
    return workingDayOnOrBefore(addDaysIso(workingDayOnOrBefore(last), -1));
  }
  const date = isoOf(year, month, Math.min(fixedDay(rule), daysInMonth(year, month)));
  const back = workingDayOnOrBefore(date);
  return back.slice(0, 7) === date.slice(0, 7) ? back : workingDayOnOrAfter(date);
}

/**
 * The month's real payday (spec §4): a logged Salary date within 7 days either side of the
 * expected payday wins; the closest one, and the earlier one on a tie.
 */
export function payday(
  year: number,
  month: number,
  rule: SalaryRule,
  salaryDates: readonly IsoDate[],
): IsoDate {
  const expected = expectedPayday(year, month, rule);
  const from = addDaysIso(expected, -ANCHOR_WINDOW_DAYS);
  const to = addDaysIso(expected, ANCHOR_WINDOW_DAYS);
  let best: IsoDate | null = null;
  let bestDistance = Infinity;
  for (const date of salaryDates) {
    if (date < from || date > to) continue;
    const distance = Math.abs(daysBetween(expected, date));
    if (distance < bestDistance || (distance === bestDistance && best !== null && date < best)) {
      best = date;
      bestDistance = distance;
    }
  }
  return best ?? expected;
}

/** Whether the rule's cycle named for a month starts on that month's payday (else the month before's). */
function startsInOwnMonth(rule: SalaryRule): boolean {
  return rule.payday === "fixed" && fixedDay(rule) <= 15;
}

/** First and last day (both inclusive) of the cycle named for `month` of `year` (spec §5). */
export function cycleRange(
  year: number,
  month: number,
  rule: SalaryRule,
  salaryDates: readonly IsoDate[],
): DateRange {
  const start = startsInOwnMonth(rule) ? { year, month } : shiftMonth(year, month, -1);
  const next = shiftMonth(start.year, start.month, 1);
  return {
    from: payday(start.year, start.month, rule, salaryDates),
    to: addDaysIso(payday(next.year, next.month, rule, salaryDates), -1),
  };
}

/** The whole year in cycle view: the January cycle's first day to the December cycle's last. */
export function cycleYearRange(
  year: number,
  rule: SalaryRule,
  salaryDates: readonly IsoDate[],
): DateRange {
  return {
    from: cycleRange(year, 1, rule, salaryDates).from,
    to: cycleRange(year, 12, rule, salaryDates).to,
  };
}

/** The range of a period: one cycle, or the whole year of cycles. */
export function cyclePeriodRange(
  period: Period,
  rule: SalaryRule,
  salaryDates: readonly IsoDate[],
): DateRange {
  return period.month === "all"
    ? cycleYearRange(period.year, rule, salaryDates)
    : cycleRange(period.year, period.month, rule, salaryDates);
}

/** Which cycle (by its month name) a date falls in. */
export function cycleOfDate(
  date: IsoDate,
  rule: SalaryRule,
  salaryDates: readonly IsoDate[],
): { year: number; month: number } {
  const year = Number(date.slice(0, 4));
  const month = Number(date.slice(5, 7));
  // Cycles never start more than a few weeks from their month, so the answer is close by.
  for (const step of [0, 1, -1, 2, -2]) {
    const candidate = shiftMonth(year, month, step);
    const { from, to } = cycleRange(candidate.year, candidate.month, rule, salaryDates);
    if (date >= from && date <= to) return candidate;
  }
  throw new Error(`No salary cycle contains ${date}`);
}

/** Totals per cycle of one year, in the same shape `monthlyTotals` returns (empty cycles left out). */
export function bucketByCycle(
  rows: readonly { date: IsoDate; kind: EntryKind; amount: number }[],
  year: number,
  rule: SalaryRule,
  salaryDates: readonly IsoDate[],
): MonthTotals[] {
  const ranges = Array.from({ length: 12 }, (_, i) => ({
    month: i + 1,
    ...cycleRange(year, i + 1, rule, salaryDates),
  }));
  const byMonth = new Map<number, MonthTotals>();
  for (const row of rows) {
    const range = ranges.find((r) => row.date >= r.from && row.date <= r.to);
    if (!range) continue;
    const entry = byMonth.get(range.month) ?? {
      month: range.month,
      income: 0,
      emi: 0,
      expense: 0,
      investment: 0,
    };
    entry[row.kind] += row.amount;
    byMonth.set(range.month, entry);
  }
  return [...byMonth.values()].sort((a, b) => a.month - b.month);
}

/** "December cycle", or "2026 · salary cycles" for the whole year. */
export function cycleLabel(period: Period): string {
  return period.month === "all"
    ? `${period.year} · salary cycles`
    : `${MONTH_NAMES[period.month - 1]} cycle`;
}

/** "Dec cycle" (the period pill), or "2026 · salary cycles" for the whole year. */
export function cycleShortLabel(period: Period): string {
  return period.month === "all"
    ? cycleLabel(period)
    : `${MONTH_NAMES[period.month - 1]?.slice(0, 3)} cycle`;
}

/** One floating date as "27 Nov", or "27 Nov 2026" with the year. The one date formatter for cycles. */
export function formatCycleDay(iso: IsoDate, locale = "en-IN", withYear = false): string {
  return new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "short",
    ...(withYear ? { year: "numeric" } : {}),
    timeZone: "UTC",
  }).format(new Date(`${iso}T00:00:00Z`));
}

/** "27 Nov – 29 Dec": a cycle's dates, without the year ("27 Nov 2026 – 29 Dec 2026" with it). */
export function formatCycleDates(range: DateRange, locale = "en-IN", withYear = false): string {
  return `${formatCycleDay(range.from, locale, withYear)} – ${formatCycleDay(range.to, locale, withYear)}`;
}
