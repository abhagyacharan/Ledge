"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useOptimistic, useRef, useState } from "react";
import { toast } from "sonner";
import { PillTabs } from "@/components/dash/pill-tabs";
import { modules } from "@/config/modules";
import type { IsoDate } from "@/lib/dates";
import type { MoneyView } from "@/server/db/schema";
import { setMoneyViewAction } from "../cycle-actions";
import { parsePeriod, periodFromToday, type Period } from "../periods";
import { cycleOfDate, type SalaryRule } from "../salary-cycle";
import { usePending } from "./pending";
import { PeriodControl } from "./period-control";
import { SalaryCycleSheet } from "./salary-cycle-sheet";

/** Keeps only the period in the query string (filters belong to one tab). */
function periodQuery(search: URLSearchParams): string {
  const keep = new URLSearchParams();
  for (const key of ["y", "m"]) {
    const value = search.get(key);
    if (value) keep.set(key, value);
  }
  const text = keep.toString();
  return text ? `?${text}` : "";
}

/**
 * The five sections as one pill bar (docs/design/dashboard-design.md §5c), from the module registry. The chosen
 * period travels with you from tab to tab.
 */
export function ExpensesTabs() {
  const pathname = usePathname();
  const search = useSearchParams();
  const query = periodQuery(new URLSearchParams(search.toString()));
  const expenses = modules.find((m) => m.id === "expenses");
  return (
    <PillTabs
      label="Expense sections"
      id="expenses-tab"
      tabs={(expenses?.nav ?? []).map((item) => ({
        label: item.label,
        icon: item.icon,
        href: `${item.route}${query}`,
        current: pathname === item.route,
      }))}
    />
  );
}

/** What the picker needs to count by month or by salary cycle (from `loadMoneyPeriods`). */
export type MoneyViewData = {
  view: MoneyView;
  rule: SalaryRule | null;
  salaryDates: IsoDate[];
  today: IsoDate;
  locale: string;
};

/** The period shown when the address has none: this month, or the cycle holding today. */
function currentPeriod(view: MoneyView, money: MoneyViewData): Period {
  if (view === "cycle" && money.rule) {
    try {
      return cycleOfDate(money.today, money.rule, money.salaryDates);
    } catch {
      // Fall through to the calendar month.
    }
  }
  return periodFromToday(money.today);
}

/**
 * The Summary's period picker: the period control, with the choice kept in the URL as `?y=&m=`.
 * It answers at once and the page follows. It also holds the Month · Salary cycle switch: the
 * switch answers at once (optimistic), saves, and refreshes the page in place. The first time
 * cycles are chosen, with no payday saved, the setup sheet opens instead.
 */
export function PeriodPicker({
  money,
  compact = false,
}: {
  money: MoneyViewData;
  compact?: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();
  const params = Object.fromEntries(search.entries());
  const { start: startTransition } = usePending();
  const [setupOpen, setSetupOpen] = useState(false);
  const pillRef = useRef<HTMLButtonElement>(null);
  const [view, setView] = useOptimistic(money.view);
  const fallback = currentPeriod(view, money);
  // Two quick clicks on "previous" move two months: the second reads the optimistic month.
  const [period, setPeriod] = useOptimistic(parsePeriod(params, fallback));

  function changeView(next: MoneyView) {
    if (next === "cycle" && !money.rule) {
      setSetupOpen(true);
      return;
    }
    startTransition(async () => {
      setView(next);
      let saved = false;
      try {
        saved = (await setMoneyViewAction({ view: next })).ok;
      } catch {
        saved = false;
      }
      // The action revalidates the layout, so its response already carries the re-rendered page.
      if (!saved) toast.error("Couldn't change how money is counted. Try again.");
    });
  }

  function go(next: Period) {
    const query = new URLSearchParams(search.toString());
    query.set("y", String(next.year));
    query.set("m", String(next.month));
    startTransition(() => {
      setPeriod(next);
      router.replace(`${pathname}?${query.toString()}`, { scroll: false });
    });
  }

  return (
    <>
      <PeriodControl
        period={period}
        fallback={fallback}
        onChange={go}
        compact={compact}
        triggerRef={pillRef}
        cycle={{
          view,
          rule: money.rule,
          salaryDates: money.salaryDates,
          locale: money.locale,
          onViewChange: changeView,
        }}
      />
      <SalaryCycleSheet
        open={setupOpen}
        onOpenChange={setSetupOpen}
        today={money.today}
        locale={money.locale}
        salaryDates={money.salaryDates}
        initial={money.rule}
        finalFocus={pillRef}
      />
    </>
  );
}
