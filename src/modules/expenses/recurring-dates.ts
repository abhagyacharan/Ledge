import type { IsoDate } from "@/lib/dates";

/**
 * Dates for repeating money templates (docs/specs/money-first-roadmap.md, "Repeating money"). A
 * template repeats on a day of the month; a day past the month's end lands on its last day, so the
 * 31st is 30 April and 28 (or 29) February, and the next month is the 31st again (no drift).
 * Pure; the data layer and safe to spend both use it.
 */

const pad = (n: number) => String(n).padStart(2, "0");

/** Days in a month (`month` 1 to 12), leap years included. */
export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/** First day of the month that contains `iso`. */
export function monthStart(iso: IsoDate): IsoDate {
  return `${iso.slice(0, 7)}-01`;
}

/** Last day of the month that contains `iso`. */
export function monthEnd(iso: IsoDate): IsoDate {
  const year = Number(iso.slice(0, 4));
  const month = Number(iso.slice(5, 7));
  return `${iso.slice(0, 7)}-${pad(daysInMonth(year, month))}`;
}

/** The template's date in the month that contains `iso`, clamped to the month's last day. */
export function recurringDateIn(iso: IsoDate, dayOfMonth: number): IsoDate {
  const year = Number(iso.slice(0, 4));
  const month = Number(iso.slice(5, 7));
  const day = Math.min(Math.max(1, Math.floor(dayOfMonth)), daysInMonth(year, month));
  return `${iso.slice(0, 7)}-${pad(day)}`;
}

export type RecurringTiming = {
  dayOfMonth: number;
  startsOn: IsoDate;
  endsOn: IsoDate | null;
};

/** True when the template may make an entry dated `date` (inside its start and end). */
export function inTemplateRange(t: RecurringTiming, date: IsoDate): boolean {
  return date >= t.startsOn && (t.endsOn === null || date <= t.endsOn);
}

/**
 * Every date the template falls on from `from` to `to` (inclusive), oldest first, inside its own
 * start and end. Pausing is not considered here; callers skip paused templates.
 */
export function recurringDatesBetween(t: RecurringTiming, from: IsoDate, to: IsoDate): IsoDate[] {
  if (to < from) return [];
  const dates: IsoDate[] = [];
  let year = Number(from.slice(0, 4));
  let month = Number(from.slice(5, 7));
  const lastKey = to.slice(0, 7);
  for (;;) {
    const key = `${year}-${pad(month)}`;
    if (key > lastKey) break;
    const date = recurringDateIn(`${key}-01`, t.dayOfMonth);
    if (date >= from && date <= to && inTemplateRange(t, date)) dates.push(date);
    month += 1;
    if (month > 12) {
      month = 1;
      year += 1;
    }
  }
  return dates;
}
