import type { ReactNode } from "react";
import { formatAmount } from "@/lib/money";
import { cn } from "@/lib/utils";
import { MONTH_NAMES } from "../periods";
import type { PeriodTotals, TrendRow } from "../summary";

type Fmt = { currency: string; locale: string };

const amount = (minor: number, f: Fmt) => formatAmount(minor, f.currency, f.locale);

function ScrollRegion({ label, children }: { label: string; children: ReactNode }) {
  return (
    // Keyboard users must be able to scroll a table that is wider than the screen.
    <div
      role="region"
      aria-label={label}
      tabIndex={0}
      className="overflow-x-auto rounded-xl outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      {children}
    </div>
  );
}

/** Header cells form a grey band with rounded ends, like the table in the design. */
const th =
  "bg-dash-well px-2.5 py-2 text-left text-xs font-medium text-dash-ink-soft first:rounded-l-xl last:rounded-r-xl";

/** Numbers in the narrow details table: a little smaller and tighter so five columns fit half a row. */
const tnum = "figures px-2 py-2.5 text-right text-xs";

/** January to December with a full-year row. The chosen month is marked with text and a tint. */
export function TrendTable({
  months,
  total,
  selectedMonth,
  year,
  cycle = false,
  fmt,
}: {
  months: TrendRow[];
  total: PeriodTotals;
  selectedMonth: number | "all";
  year: number;
  /** Salary cycle view: each row is the cycle named for that month. */
  cycle?: boolean;
  fmt: Fmt;
}) {
  return (
    <ScrollRegion
      label={cycle ? `Cash flow by salary cycle for ${year}` : `Annual cash flow trend for ${year}`}
    >
      <table className="w-full min-w-[26rem] text-sm">
        <caption className="sr-only">
          {cycle
            ? `Cash flow for each salary cycle of ${year}`
            : `Cash flow for each month of ${year}`}
        </caption>
        <thead>
          <tr>
            <th scope="col" className={cn(th, "sticky left-0 z-10 w-20")}>
              Month
            </th>
            <th scope="col" className={cn(th, "px-2 text-right")}>
              Total inflow
            </th>
            <th scope="col" className={cn(th, "px-2 text-right")}>
              EMI & debt
            </th>
            <th scope="col" className={cn(th, "px-2 text-right")}>
              Expenses
            </th>
            <th scope="col" className={cn(th, "px-2 text-right")}>
              Net savings
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-dash-edge">
          {months.map((row) => {
            const selected = selectedMonth === row.month;
            const empty = row.income + row.emi + row.expense === 0;
            return (
              <tr
                key={row.month}
                aria-current={selected ? "true" : undefined}
                className={cn(
                  selected && "bg-dash-well font-medium",
                  empty && !selected && "text-dash-ink-soft",
                )}
              >
                <th
                  scope="row"
                  className={cn(
                    "sticky left-0 px-2.5 py-2.5 text-left font-normal",
                    selected ? "bg-dash-well" : "bg-dash-card",
                  )}
                >
                  {MONTH_NAMES[row.month - 1]}
                  {/* The tint shows the chosen month; this says it in words for screen readers. */}
                  {selected ? <span className="sr-only"> (selected)</span> : null}
                </th>
                <td className={tnum}>{amount(row.income, fmt)}</td>
                <td className={tnum}>{amount(row.emi, fmt)}</td>
                <td className={tnum}>{amount(row.expense, fmt)}</td>
                <td className={tnum}>{amount(row.netSavings, fmt)}</td>
              </tr>
            );
          })}
        </tbody>
        <tfoot className="border-t border-dash-edge font-semibold">
          <tr>
            <th scope="row" className="sticky left-0 bg-dash-card px-2.5 py-2.5 text-left">
              Full year total
            </th>
            <td className={cn(tnum, "rule-double")}>{amount(total.income, fmt)}</td>
            <td className={cn(tnum, "rule-double")}>{amount(total.emi, fmt)}</td>
            <td className={cn(tnum, "rule-double")}>{amount(total.expense, fmt)}</td>
            <td className={cn(tnum, "rule-double")}>{amount(total.netSavings, fmt)}</td>
          </tr>
        </tfoot>
      </table>
    </ScrollRegion>
  );
}
