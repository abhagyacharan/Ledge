import "server-only";
import { cache } from "react";
import type { IsoDate } from "@/lib/dates";
import { dailyKindTotals, monthlyTotals, salaryDates } from "@/server/data/finance";
import { getUserSettings } from "@/server/data/settings";
import type { MoneyView } from "@/server/db/schema";
import { loadMoneyContext, type MoneyContext } from "./context";
import { MAX_YEAR, MIN_YEAR, periodLabel, periodRange, type Period } from "./periods";
import {
  bucketByCycle,
  cycleLabel,
  cycleOfDate,
  cyclePeriodRange,
  cycleYearRange,
  type DateRange,
  type SalaryRule,
} from "./salary-cycle";
import type { MonthTotals } from "./summary";

/**
 * Month or salary cycle (docs/specs/salary-cycle.md §9): what every Expense Tracker screen needs to
 * turn a period from the URL into dates, a label and monthly totals, in whichever view the user
 * counts by. Month view gives exactly what the calendar-month code always gave.
 */

/** Plain data for client components (the period picker, the setup sheet's preview). */
export type CycleSettings = {
  /** The saved payday rule, or null when salary cycles were never set up. */
  rule: SalaryRule | null;
  /** Every date the user logged Salary income (not in Trash), oldest first. */
  salaryDates: IsoDate[];
};

export type MoneyPeriods = MoneyContext & {
  /** "cycle" only when it is chosen and a payday is saved; otherwise "month". */
  view: MoneyView;
  cycle: CycleSettings;
  /** First and last day (inclusive) of a period in the current view. */
  rangeFor: (period: Period) => DateRange;
  /** The period (calendar month, or salary cycle in cycle view) that contains a date. */
  periodOf: (date: IsoDate) => Period;
  /** "November 2026" / "2026" in month view; "December cycle" / "2026 · salary cycles" in cycle view. */
  labelFor: (period: Period) => string;
  /** Totals per month (calendar or cycle) of a year; months with nothing are left out. */
  monthTotalsFor: (year: number) => Promise<MonthTotals[]>;
};

/** Wide enough for any year the period picker can show. */
const SALARY_WINDOW = { from: `${MIN_YEAR - 1}-12-01`, to: `${MAX_YEAR + 1}-01-31` };

function calendarPeriodOf(date: IsoDate): Period {
  return { year: Number(date.slice(0, 4)), month: Number(date.slice(5, 7)) };
}

/** Read once per request: the layout, the page and safe to spend all ask for it. */
export const loadMoneyPeriods = cache(async (userId: string): Promise<MoneyPeriods> => {
  const [money, settings, dates] = await Promise.all([
    loadMoneyContext(userId),
    getUserSettings(userId),
    salaryDates(userId, SALARY_WINDOW.from, SALARY_WINDOW.to),
  ]);
  const rule: SalaryRule | null = settings.salaryPayday
    ? { payday: settings.salaryPayday, day: settings.salaryDay }
    : null;
  const cycle: CycleSettings = { rule, salaryDates: dates };

  if (settings.moneyView !== "cycle" || !rule) {
    return {
      ...money,
      view: "month",
      cycle,
      rangeFor: periodRange,
      periodOf: calendarPeriodOf,
      labelFor: periodLabel,
      monthTotalsFor: (year) => monthlyTotals(userId, year),
    };
  }

  return {
    ...money,
    view: "cycle",
    cycle,
    defaultPeriod: cycleOfDate(money.today, rule, dates),
    rangeFor: (period) => cyclePeriodRange(period, rule, dates),
    periodOf: (date) => cycleOfDate(date, rule, dates),
    labelFor: cycleLabel,
    monthTotalsFor: async (year) => {
      const rows = await dailyKindTotals(userId, cycleYearRange(year, rule, dates));
      return bucketByCycle(rows, year, rule, dates);
    },
  };
});
