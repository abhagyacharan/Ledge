import { ExpensesHeader } from "@/modules/expenses/components/expenses-header";
import { ExpensesPendingProvider, PendingRegion } from "@/modules/expenses/components/pending";
import { TransactionLauncher } from "@/modules/expenses/components/transaction-launcher";
import { loadMoneyPeriods } from "@/modules/expenses/money-period";
import { requireUser } from "@/server/session";

/**
 * The expense tracker's frame (docs/design/dashboard-design.md §5c): the title, one toolbar with the five tabs and
 * the period, and the "Log a transaction" button. While a new period or filter loads, the current
 * figures stay visible, dimmed (PendingRegion).
 */
export default async function ExpensesLayout({ children }: LayoutProps<"/expenses">) {
  const { userId } = await requireUser();
  const { view, cycle, currency, locale, today } = await loadMoneyPeriods(userId);

  return (
    <ExpensesPendingProvider>
      <TransactionLauncher
        currency={currency}
        today={today}
        cycle={view === "cycle" ? cycle : null}
      >
        <div className="dash">
          <ExpensesHeader
            money={{ view, rule: cycle.rule, salaryDates: cycle.salaryDates, today, locale }}
          />
        </div>
        <PendingRegion>{children}</PendingRegion>
      </TransactionLauncher>
    </ExpensesPendingProvider>
  );
}
