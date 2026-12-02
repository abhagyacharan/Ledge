import type { Metadata } from "next";
import { loadMoneyPeriods } from "@/modules/expenses/money-period";
import { TrendTable } from "@/modules/expenses/components/summary-sections";
import {
  BreakdownList,
  InvestTiles,
  SummarySum,
  SummaryTiles,
} from "@/modules/expenses/components/summary-sum";
import { CashFlowCard } from "@/modules/expenses/components/cash-flow-card";
import { CashFlowChart } from "@/modules/expenses/components/cash-flow-chart";
import { DownloadReport } from "@/modules/expenses/components/download-report";
import { SummaryEmpty } from "@/modules/expenses/components/summary-empty";
import { SafeToSpendCard } from "@/modules/expenses/components/safe-to-spend-card";
import { getSafeToSpend } from "@/server/data/safe-to-spend";
import { SubscriptionSuggestion } from "@/modules/expenses/components/subscription-suggestion";
import { SubscriptionsCard } from "@/modules/expenses/components/subscriptions-card";
import { listRecurring } from "@/server/data/finance-recurring";
import { ensureRecurringMade } from "@/server/data/recurring-today";
import { getSubscriptionSuggestion } from "@/server/data/subscription-suggestion";
import { parsePeriod } from "@/modules/expenses/periods";
import {
  annualTrend,
  emiProgress,
  expenseBreakdown,
  periodTotals,
  previousMonthTotals,
} from "@/modules/expenses/summary";
import { categoryTotals, emiStatusTotals } from "@/server/data/finance";
import { requireUser } from "@/server/session";

export const metadata: Metadata = { title: "Expenses summary" };

/**
 * The Summary (docs/design/new-design.md screens 3a and 3f). Phone: the period written as a sum, two
 * small figures for investing, where the money went, then the year's cash flow. Desktop: five
 * figures in a row, the cash flow chart with its table beside the breakdown.
 */
export default async function ExpensesSummaryPage({ searchParams }: PageProps<"/expenses">) {
  const { userId } = await requireUser();
  const [money, params] = await Promise.all([loadMoneyPeriods(userId), searchParams]);
  const period = parsePeriod(params, money.defaultPeriod);
  const range = money.rangeFor(period);
  const cycleView = money.view === "cycle";
  const fmt = { currency: money.currency, locale: money.locale };

  // Safe to spend is about now, so it shows only on the current month or cycle.
  // The layout makes today's repeating entries too, but it renders alongside this page.
  await ensureRecurringMade(userId, money.today);
  const isCurrent =
    period.year === money.defaultPeriod.year && period.month === money.defaultPeriod.month;
  const [monthly, previousYear, expenseRows, emiRows, safe, templates, suggestion] =
    await Promise.all([
      money.monthTotalsFor(period.year),
      // Only January needs last year, to compare with December.
      period.month === 1 ? money.monthTotalsFor(period.year - 1) : Promise.resolve([]),
      categoryTotals(userId, "expense", range),
      emiStatusTotals(userId, range),
      isCurrent ? getSafeToSpend(userId, money.today) : Promise.resolve(null),
      listRecurring(userId),
      isCurrent ? getSubscriptionSuggestion(userId, money.today) : Promise.resolve(null),
    ]);

  const totals = periodTotals(monthly, period.month);
  const previous =
    period.month === "all" ? null : previousMonthTotals(monthly, previousYear, period.month);
  const previousMonth = period.month === "all" ? null : period.month === 1 ? 12 : period.month - 1;
  const trend = annualTrend(monthly);
  const breakdown = expenseBreakdown(expenseRows);
  const emi = emiProgress(emiRows);
  const nothingYet = totals.income + totals.emi + totals.expense + totals.investment === 0;
  const label = money.labelFor(period);
  // The summary's figures open their tabs for the same period.
  const query = `?y=${period.year}&m=${period.month}`;

  const breakdownPdf = (
    <DownloadReport
      href={`/api/export/expense-breakdown?y=${period.year}&m=${period.month}`}
      label={`Download the expense breakdown for ${label} as a PDF`}
    />
  );

  return (
    <div className="dash flex flex-col gap-3 md:gap-4">
      <h2 className="sr-only">Summary for {label}</h2>

      {nothingYet ? <SummaryEmpty periodLabel={label} /> : null}

      <div className="flex flex-col gap-2.5 md:hidden">
        <SummarySum
          totals={totals}
          previous={previous}
          previousMonth={previousMonth}
          cycle={cycleView}
          emi={emi}
          fmt={fmt}
          query={query}
        />
        <InvestTiles totals={totals} fmt={fmt} query={query} />
      </div>
      <div className="hidden md:block">
        <SummaryTiles
          totals={totals}
          previous={previous}
          previousMonth={previousMonth}
          cycle={cycleView}
          emi={emi}
          expenseCount={breakdown.total.count}
          fmt={fmt}
          query={query}
        />
      </div>

      <SubscriptionSuggestion suggestion={suggestion} {...fmt} />
      <SubscriptionsCard templates={templates} today={money.today} {...fmt} />

      <div className="grid gap-3 md:gap-4 xl:grid-cols-12 xl:items-start">
        {/* The budget sits on top of the breakdown, in the same column and at the same width. */}
        <div className="order-first flex min-w-0 flex-col gap-3 md:gap-4 xl:order-last xl:col-span-5">
          {isCurrent ? <SafeToSpendCard data={safe} /> : null}
          <section
            aria-labelledby="breakdown-title"
            className="rounded-2xl border border-dash-edge bg-dash-card px-4 pt-4 pb-2 text-dash-ink shadow-(--dash-card-shadow) md:rounded-3xl md:px-5"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 id="breakdown-title" className="text-[15px] font-semibold">
                <span className="md:hidden">Where it went</span>
                <span className="hidden md:inline">Expense breakdown</span>
              </h2>
              {breakdownPdf}
            </div>
            <BreakdownList
              rows={[...breakdown.rows].sort((a, b) => b.amountMinor - a.amountMinor)}
              fmt={fmt}
            />
          </section>
        </div>

        <div className="xl:col-span-7">
          <CashFlowCard
            title={
              cycleView
                ? `Cash flow by salary cycle, ${period.year}`
                : `Annual cash flow, ${period.year}`
            }
            actions={
              <DownloadReport
                href={`/api/export/cash-flow?y=${period.year}`}
                label={`Download the ${cycleView ? "cash flow by salary cycle" : "annual cash flow trend"} for ${period.year} as a PDF`}
              />
            }
            chart={
              <CashFlowChart
                months={trend.months}
                year={period.year}
                selectedMonth={period.month}
                fmt={fmt}
              />
            }
            table={
              <TrendTable
                months={trend.months}
                total={trend.total}
                selectedMonth={period.month}
                year={period.year}
                cycle={cycleView}
                fmt={fmt}
              />
            }
          />
        </div>
      </div>
    </div>
  );
}
