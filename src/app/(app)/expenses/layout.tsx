import { ExpensesHeader } from "@/modules/expenses/components/expenses-header";
import { ExpensesPendingProvider, PendingRegion } from "@/modules/expenses/components/pending";
import { TransactionLauncher } from "@/modules/expenses/components/transaction-launcher";
import { loadMoneyPeriods } from "@/modules/expenses/money-period";
import { ensureRecurringMade } from "@/server/data/recurring-today";
import { listRules } from "@/server/data/finance-rules";
import { requireUser } from "@/server/session";

/**
 * The expense tracker's frame (docs/design/dashboard-design.md §5c): the title, one toolbar with the five tabs and
 * the period, and the "Log a transaction" button. While a new period or filter loads, the current
 * figures stay visible, dimmed (PendingRegion). It also makes this month's repeating entries
 * (cheap, and does nothing the second time) and hands the remembered names to the entry sheet.
 */
export default async function ExpensesLayout({ children }: LayoutProps<"/expenses">) {
  const { userId } = await requireUser();
  const [{ view, cycle, currency, locale, today }, rules] = await Promise.all([
    loadMoneyPeriods(userId),
    listRules(userId),
  ]);
  await ensureRecurringMade(userId, today);

  return (
    <ExpensesPendingProvider>
      <TransactionLauncher
        currency={currency}
        today={today}
        cycle={view === "cycle" ? cycle : null}
        rules={rules.map(({ kind, matchKey, category, spendLabel }) => ({
          kind,
          matchKey,
          category,
          spendLabel,
        }))}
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
