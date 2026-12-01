import Link from "next/link";
import { cn } from "@/lib/utils";
import { safeLineText } from "@/modules/expenses/safe-to-spend";
import type { SafeToSpend } from "@/server/data/safe-to-spend";

/**
 * Home's one line about money (docs/specs/money-first-roadmap.md, section 2): "₹8,400 left · ₹600
 * a day until salary", or "until 31 Dec" when counting by month. It turns into "Getting close" from
 * 80 percent of the budget and "Over budget by ₹X" from 100. Links to the Expense Tracker. Shows
 * nothing when the user has no budget (`data` is null).
 */
export function SafeToSpendLine({
  data,
  className,
}: {
  data: SafeToSpend | null;
  className?: string;
}) {
  if (!data) return null;
  const text = safeLineText(data, {
    currency: data.currency,
    locale: data.locale,
    view: data.view,
    periodEnd: data.range.to,
  });
  return (
    <Link
      href="/expenses"
      className={cn(
        "flex min-h-11 items-center rounded-xl text-[15px] leading-snug font-medium text-dash-ink outline-none hover:underline hover:underline-offset-4 focus-visible:ring-3 focus-visible:ring-ring/50",
        data.state === "over" && "text-dash-bad",
        className,
      )}
    >
      <span className="min-w-0">{text}</span>
    </Link>
  );
}
