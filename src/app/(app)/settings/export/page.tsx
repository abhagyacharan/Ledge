import type { Metadata } from "next";
import { ExportSettings } from "@/modules/account/components/data-sections";
import { SectionHeader } from "@/modules/account/components/ui";
import { loadMoneyPeriods } from "@/modules/expenses/money-period";
import { getUserSettings } from "@/server/data/settings";
import { getWrappedYears } from "@/server/data/wrapped";
import { requireUser } from "@/server/session";

export const metadata: Metadata = { title: "Reports & export" };

/** Settings › Reports & export (screen 9m). */
export default async function ExportPage() {
  const { userId } = await requireUser();
  const [money, settings] = await Promise.all([loadMoneyPeriods(userId), getUserSettings(userId)]);
  const wrappedYears = await getWrappedYears(userId, settings.timezone);
  return (
    <>
      <SectionHeader title="Reports & export" />
      <ExportSettings
        wrappedYears={wrappedYears}
        thisMonth={money.defaultPeriod}
        cycle={
          money.view === "cycle"
            ? {
                view: money.view,
                rule: money.cycle.rule,
                salaryDates: money.cycle.salaryDates,
                locale: money.locale,
              }
            : undefined
        }
      />
    </>
  );
}
