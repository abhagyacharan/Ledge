import type { IsoDate } from "@/lib/dates";
import type { MoneyView } from "@/server/db/schema";
import type { Period } from "./periods";
import {
  cycleOfDate,
  cyclePeriodRange,
  cycleRange,
  cycleShortLabel,
  formatCycleDates,
  type SalaryRule,
} from "./salary-cycle";

/**
 * Words and previews for the salary cycle screens (docs/specs/salary-cycle.md §7): pure, so the
 * period picker, the setup sheet and Settings › Money say the same thing and it can be tested.
 */

/** 1 → "1st", 22 → "22nd", 13 → "13th". */
export function ordinal(n: number): string {
  const rest = n % 100;
  if (rest >= 11 && rest <= 13) return `${n}th`;
  return `${n}${({ 1: "st", 2: "nd", 3: "rd" } as Record<number, string>)[n % 10] ?? "th"}`;
}

/** The payday rule in a few words: "2nd-last working day", "1st of the month". */
export function paydayText(rule: SalaryRule): string {
  if (rule.payday === "last_working") return "last working day";
  if (rule.payday === "second_last_working") return "2nd-last working day";
  return `${ordinal(rule.day ?? 1)} of the month`;
}

/** The phone settings home row: "By month" or "Salary cycle · 2nd-last working day". */
export function moneySummary(view: MoneyView, rule: SalaryRule | null): string {
  return view === "cycle" && rule ? `Salary cycle · ${paydayText(rule)}` : "By month";
}

export type CyclePreview = { label: string; dates: string };

/** The cycle holding today and the one after it: "Dec cycle" and "27 Nov – 29 Dec". */
export function previewCycles(
  today: IsoDate,
  rule: SalaryRule,
  salaryDates: readonly IsoDate[] = [],
  locale = "en-IN",
): CyclePreview[] {
  let current: { year: number; month: number };
  try {
    current = cycleOfDate(today, rule, salaryDates);
  } catch {
    return [];
  }
  return [0, 1].map((step) => {
    const index = current.year * 12 + (current.month - 1) + step;
    const year = Math.floor(index / 12);
    const month = (index % 12) + 1;
    return {
      label: cycleShortLabel({ year, month }),
      dates: formatCycleDates(cycleRange(year, month, rule, salaryDates), locale),
    };
  });
}

/** "Dec cycle · 27 Nov – 29 Dec" as one line. */
export function previewLine(preview: CyclePreview): string {
  return `${preview.label} · ${preview.dates}`;
}

/** The dates of a period in cycle view; a whole year shows its years ("28 Dec 2025 – 29 Dec 2026"). */
export function periodDatesText(
  period: Period,
  rule: SalaryRule,
  salaryDates: readonly IsoDate[],
  locale = "en-IN",
): string {
  const range = cyclePeriodRange(period, rule, salaryDates);
  return formatCycleDates(range, locale, period.month === "all");
}
