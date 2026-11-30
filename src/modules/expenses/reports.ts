import "server-only";
import { z } from "zod";
import { formatDate } from "@/lib/dates";
import { categoryTotals } from "@/server/data/finance";
import { loadMoneyPeriods } from "./money-period";
import { MAX_YEAR, MIN_YEAR, type Period } from "./periods";
import { breakdownPdf, cashFlowPdf, cycleDates, cycleTitle, reportFileName } from "./report-pdf";
import { annualTrend, expenseBreakdown } from "./summary";

/**
 * The PDF downloads behind the Summary cards' download buttons and Settings (docs/specs/expenses.md).
 * Each takes the signed-in user's id and reads only that user's entries.
 */

const year = z.coerce.number().int().min(MIN_YEAR).max(MAX_YEAR);

/** `?y=2026&m=11` or `?y=2026&m=all`. */
export const breakdownQuery = z.object({
  y: year,
  m: z.union([z.literal("all"), z.coerce.number().int().min(1).max(12)]),
});

/** `?y=2026`. */
export const cashFlowQuery = z.object({ y: year });

export type PdfFile = { bytes: Uint8Array; fileName: string };

export async function breakdownReport(userId: string, period: Period): Promise<PdfFile> {
  const money = await loadMoneyPeriods(userId);
  const range = money.rangeFor(period);
  const cycle = money.view === "cycle";
  const rows = await categoryTotals(userId, "expense", range);
  const { rows: breakdown, total } = expenseBreakdown(rows);
  const bytes = breakdownPdf({
    periodLabel: cycle
      ? cycleTitle(money.labelFor(period), range, money.locale)
      : money.labelFor(period),
    rows: breakdown,
    total,
    fmt: { currency: money.currency, locale: money.locale },
    madeOn: formatDate(money.today, money.locale),
  });
  return {
    bytes,
    fileName: reportFileName("expense-breakdown", period.year, period.month, cycle),
  };
}

export async function cashFlowReport(userId: string, forYear: number): Promise<PdfFile> {
  const money = await loadMoneyPeriods(userId);
  const cycle = money.view === "cycle";
  const { months, total } = annualTrend(await money.monthTotalsFor(forYear));
  const bytes = cashFlowPdf({
    year: forYear,
    cycle: cycle
      ? {
          dates: cycleDates(money.rangeFor({ year: forYear, month: "all" }), money.locale),
        }
      : null,
    months,
    total,
    fmt: { currency: money.currency, locale: money.locale },
    madeOn: formatDate(money.today, money.locale),
  });
  return { bytes, fileName: reportFileName("cash-flow", forYear, undefined, cycle) };
}

/** A PDF as a download, never cached (it is personal and changes with every new entry). */
export function pdfResponse({ bytes, fileName }: PdfFile): Response {
  return new Response(bytes.slice().buffer as ArrayBuffer, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${fileName}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
