import type { Metadata } from "next";
import { MoneySection } from "@/modules/account/components/money-section";
import { getBudget } from "@/server/data/budgets";
import { getUserSettings } from "@/server/data/settings";
import { requireUser } from "@/server/session";

export const metadata: Metadata = { title: "Money" };

/** Settings › Money: count the Expense Tracker by month or by salary cycle, and the payday. */
export default async function MoneyPage() {
  const { userId } = await requireUser();
  const [settings, budget] = await Promise.all([getUserSettings(userId), getBudget(userId)]);
  return (
    <MoneySection
      view={settings.moneyView}
      rule={
        settings.salaryPayday ? { payday: settings.salaryPayday, day: settings.salaryDay } : null
      }
      budgetMinor={budget?.amountMinor ?? null}
      currency={settings.currency}
    />
  );
}
