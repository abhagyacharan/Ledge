import "server-only";
import { and, eq, isNotNull, isNull, sql } from "drizzle-orm";
import { percentOf } from "@/lib/money";
import { periodTotals, fillYear } from "@/modules/expenses/summary";
import { longestStreak } from "@/modules/wrapped/streak";
import type { YearInReview } from "@/modules/wrapped/types";
import { db } from "@/server/db/client";
import { financeEntries, journalEntries, plans, tasks, userSettings } from "@/server/db/schema";
import { categoryTotals, monthlyTotals } from "./finance";

/**
 * Data for the year in review (docs/specs/money-first-roadmap.md, Ledge Wrapped). Every function
 * takes the authenticated `userId` and filters by it (CLAUDE.md §5). Task and plan moments are
 * timestamps, so they are cut into days and months in the user's timezone; money and journal dates
 * are already floating days.
 */

/** The user's own calendar day of a timestamp column. */
const localDay = (column: unknown, timeZone: string) =>
  sql<string>`((${column} at time zone ${timeZone})::date)`;

/** `column` falls inside `year` in the user's timezone. */
function inYear(column: unknown, year: number, timeZone: string) {
  return sql`(${column} >= (${`${year}-01-01`}::date::timestamp at time zone ${timeZone}) and ${column} < (${`${year + 1}-01-01`}::date::timestamp at time zone ${timeZone}))`;
}

const monthArray = <T>(rows: { month: number; value: T }[], empty: T): T[] => {
  const out = Array.from({ length: 12 }, () => empty);
  for (const r of rows) out[r.month - 1] = r.value;
  return out;
};

const round1 = (n: number) => Math.round(n * 10) / 10;

async function tasksDoneByMonth(userId: string, year: number, timeZone: string) {
  const month = sql<number>`extract(month from ${localDay(tasks.completedAt, timeZone)})`.mapWith(
    Number,
  );
  const rows = await db
    .select({ month, n: sql<number>`count(*)`.mapWith(Number) })
    .from(tasks)
    .where(
      and(
        eq(tasks.userId, userId),
        eq(tasks.status, "done"),
        isNull(tasks.deletedAt),
        isNull(tasks.parentId),
        inYear(tasks.completedAt, year, timeZone),
      ),
    )
    // By column number: the timezone is a query parameter, so the expression would not match.
    .groupBy(sql`1`);
  return monthArray(
    rows.map((r) => ({ month: r.month, value: r.n })),
    0,
  );
}

/** The routine with the most days in a row (a "round" is a finished copy pointing at its origin). */
async function longestRoutine(userId: string, year: number, timeZone: string) {
  const day = localDay(tasks.completedAt, timeZone);
  const rows = await db
    .selectDistinct({ originId: tasks.recurrenceOriginId, day })
    .from(tasks)
    .where(
      and(
        eq(tasks.userId, userId),
        eq(tasks.status, "done"),
        isNull(tasks.deletedAt),
        isNotNull(tasks.recurrenceOriginId),
        inYear(tasks.completedAt, year, timeZone),
      ),
    );
  const byOrigin = new Map<string, string[]>();
  for (const r of rows) {
    if (!r.originId) continue;
    byOrigin.set(r.originId, [...(byOrigin.get(r.originId) ?? []), String(r.day)]);
  }
  let best: { originId: string; days: number } | null = null;
  for (const [originId, days] of byOrigin) {
    const run = longestStreak(days);
    if (run >= 2 && (!best || run > best.days)) best = { originId, days: run };
  }
  if (!best) return null;
  const [origin] = await db
    .select({ title: tasks.title })
    .from(tasks)
    .where(and(eq(tasks.userId, userId), eq(tasks.id, best.originId)));
  return origin ? { title: origin.title, days: best.days } : null;
}

async function needWantTotals(userId: string, year: number) {
  const rows = await db
    .select({
      label: financeEntries.spendLabel,
      amount: sql<number>`sum(${financeEntries.amountMinor})`.mapWith(Number),
    })
    .from(financeEntries)
    .where(
      and(
        eq(financeEntries.userId, userId),
        isNull(financeEntries.deletedAt),
        eq(financeEntries.confirmed, true),
        eq(financeEntries.kind, "expense"),
        sql`${financeEntries.entryDate} >= ${`${year}-01-01`}::date and ${financeEntries.entryDate} <= ${`${year}-12-31`}::date`,
      ),
    )
    .groupBy(financeEntries.spendLabel);
  const of = (label: string) => rows.find((r) => r.label === label)?.amount ?? 0;
  return { needMinor: of("need"), wantMinor: of("want") };
}

async function journalSummary(userId: string, year: number) {
  const month = sql<number>`extract(month from ${journalEntries.entryDate})`.mapWith(Number);
  const rows = await db
    .select({
      month,
      days: sql<number>`count(*)`.mapWith(Number),
      moods: sql<number>`count(${journalEntries.mood})`.mapWith(Number),
      moodSum: sql<number>`coalesce(sum(${journalEntries.mood}), 0)`.mapWith(Number),
    })
    .from(journalEntries)
    .where(
      and(
        eq(journalEntries.userId, userId),
        sql`${journalEntries.entryDate} >= ${`${year}-01-01`}::date and ${journalEntries.entryDate} <= ${`${year}-12-31`}::date`,
      ),
    )
    .groupBy(month);
  const days = rows.reduce((n, r) => n + r.days, 0);
  const moods = rows.reduce((n, r) => n + r.moods, 0);
  const moodSum = rows.reduce((n, r) => n + r.moodSum, 0);
  return {
    days,
    moodByMonth: monthArray(
      rows.map((r) => ({ month: r.month, value: r.moods ? round1(r.moodSum / r.moods) : null })),
      null as number | null,
    ),
    avgMood: moods ? round1(moodSum / moods) : null,
  };
}

async function plansFinished(userId: string, year: number, timeZone: string) {
  return db
    .select({ title: plans.title })
    .from(plans)
    .where(
      and(
        eq(plans.userId, userId),
        eq(plans.status, "done"),
        isNull(plans.deletedAt),
        inYear(plans.completedAt, year, timeZone),
      ),
    )
    .orderBy(plans.completedAt);
}

export async function getYearInReview(
  userId: string,
  year: number,
  timeZone: string,
): Promise<YearInReview> {
  const range = { from: `${year}-01-01`, to: `${year}-12-31` };
  const [tasksByMonth, routine, months, categories, needWant, journal, finished] =
    await Promise.all([
      tasksDoneByMonth(userId, year, timeZone),
      longestRoutine(userId, year, timeZone),
      monthlyTotals(userId, year),
      categoryTotals(userId, "expense", range),
      needWantTotals(userId, year),
      journalSummary(userId, year),
      plansFinished(userId, year, timeZone),
    ]);
  const filled = fillYear(months);
  const total = periodTotals(months, "all");
  const expenseTotal = categories.reduce((n, c) => n + c.amountMinor, 0);
  return {
    year,
    tasksByMonth,
    tasksDone: tasksByMonth.reduce((n, v) => n + v, 0),
    routine,
    money: {
      incomeMinor: total.income,
      spentMinor: total.emi + total.expense,
      investedMinor: total.investment,
      savingsRateByMonth: filled.map((m) => periodTotals(months, m.month).savingsRate),
      savingsRate: total.savingsRate,
    },
    topCategories: [...categories]
      .sort((a, b) => b.amountMinor - a.amountMinor)
      .slice(0, 3)
      .map((c) => ({
        category: c.category,
        amountMinor: c.amountMinor,
        sharePct: percentOf(c.amountMinor, expenseTotal) ?? 0,
      })),
    needWant,
    plansFinished: finished,
    journal,
  };
}

/** Every year in which the user has anything to look back on, newest first. */
export async function getWrappedYears(userId: string, timeZone = "UTC"): Promise<number[]> {
  const result = await db.execute<{ y: number }>(sql`
    select distinct y::int as y from (
      select extract(year from ${localDay(tasks.completedAt, timeZone)}) as y
        from ${tasks} where ${tasks.userId} = ${userId} and ${tasks.status} = 'done' and ${tasks.deletedAt} is null
      union all
      select extract(year from ${financeEntries.entryDate}) from ${financeEntries}
        where ${financeEntries.userId} = ${userId} and ${financeEntries.deletedAt} is null and ${financeEntries.confirmed}
      union all
      select extract(year from ${journalEntries.entryDate}) from ${journalEntries}
        where ${journalEntries.userId} = ${userId}
    ) t where y is not null order by y desc`);
  return result.rows.map((r) => Number(r.y));
}

/** Hides Home's "your year is ready" card for a year. */
export async function dismissWrapped(userId: string, year: number): Promise<void> {
  await db
    .update(userSettings)
    .set({ wrappedDismissedYear: year })
    .where(eq(userSettings.userId, userId));
}
