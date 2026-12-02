/**
 * What the year in review is made of. Plain numbers and strings, read in the database by
 * `src/server/data/wrapped.ts` and turned into story cards by `cards.ts`. Amounts are integer paise.
 */
export type YearInReview = {
  year: number;
  /** Top-level tasks finished in the year, by month (index 0 is January). */
  tasksByMonth: number[];
  tasksDone: number;
  /** The routine with the most days in a row, with how long (null when none ran 2+ days in a row). */
  routine: { title: string; days: number } | null;
  money: {
    incomeMinor: number;
    /** EMIs plus expenses: what went out. */
    spentMinor: number;
    investedMinor: number;
    /** Savings rate by month, one decimal; null for a month with no income. */
    savingsRateByMonth: (number | null)[];
    /** Savings rate for the whole year; null with no income. */
    savingsRate: number | null;
  };
  /** The biggest expense categories; share is a percent of all expenses. */
  topCategories: { category: string; amountMinor: number; sharePct: number }[];
  needWant: { needMinor: number; wantMinor: number };
  plansFinished: { title: string }[];
  journal: {
    days: number;
    /** Average mood by month (1 to 5, one decimal); null for a month with none. */
    moodByMonth: (number | null)[];
    avgMood: number | null;
  };
};
