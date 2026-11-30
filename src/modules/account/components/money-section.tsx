"use client";

import { useEffect, useId, useRef, useState } from "react";
import { saveSalaryPaydayAction, setMoneyViewAction } from "@/modules/expenses/cycle-actions";
import { CountBySwitch } from "@/modules/expenses/components/count-by-switch";
import { PaydayFields } from "@/modules/expenses/components/salary-cycle-sheet";
import type { SalaryRule } from "@/modules/expenses/salary-cycle";
import type { MoneyView, SalaryPayday } from "@/server/db/schema";
import { SavedMark } from "./saved-mark";
import { ErrorLine, GroupLabel, SectionHeader, settingsCard, Sub } from "./ui";
import { useSave } from "./use-save";

/** How long the day stepper waits after the last press before it saves. */
const DAY_SAVE_DELAY_MS = 450;

/**
 * Settings › Money: "Count money by" (Month · Salary cycle, the same switch as the Expense
 * Tracker's period picker) and the payday. Every change saves on its own with the "Saved" mark.
 * Turning cycles off keeps the payday. Choosing the cycle with no payday saved yet does not fail:
 * it asks for the payday below, and saving that starts counting by cycle.
 */
export function MoneySection({
  view: savedView,
  rule,
}: {
  view: MoneyView;
  rule: SalaryRule | null;
}) {
  const viewSave = useSave({ refresh: false });
  const paydaySave = useSave({ refresh: false });
  const paydayTitle = useId();
  const [view, setView] = useState<MoneyView>(rule ? savedView : "month");
  const [payday, setPayday] = useState<SalaryPayday | null>(rule?.payday ?? null);
  const [day, setDay] = useState(rule?.day ?? 1);
  // Cycle chosen before any payday exists: shown as chosen, saved with the payday.
  const [askPayday, setAskPayday] = useState(false);
  const savedDay = useRef(rule?.day ?? 1);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  /** The day waiting for the stepper's delay to pass, if any. */
  const pendingDay = useRef<number | null>(null);

  // Leaving the page with a day change still waiting saves it instead of dropping it.
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
      if (pendingDay.current !== null) {
        void saveSalaryPaydayAction({ payday: "fixed", day: pendingDay.current }).catch(
          () => undefined,
        );
      }
    },
    [],
  );

  function cancelPendingDay() {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    pendingDay.current = null;
  }

  const shownView: MoneyView = askPayday ? "cycle" : view;

  function changeView(next: MoneyView) {
    if (next === "month") {
      setAskPayday(false);
      if (view === "month") return;
    } else if (!payday) {
      setAskPayday(true);
      return;
    }
    const before = view;
    viewSave.save(() => setMoneyViewAction({ view: next }), {
      apply: () => setView(next),
      undo: () => setView(before),
    });
  }

  function savePayday(next: SalaryPayday, nextDay: number) {
    // A chosen chip (or the day timer firing) wins over a day change that is still waiting.
    cancelPendingDay();
    const before = { payday, day: savedDay.current, view, ask: askPayday };
    const withView = askPayday ? ("cycle" as const) : undefined;
    paydaySave.save(
      async () => {
        const result = await saveSalaryPaydayAction({
          payday: next,
          day: next === "fixed" ? nextDay : null,
          view: withView,
        });
        if (result.ok) savedDay.current = nextDay;
        return result;
      },
      {
        apply: () => {
          setPayday(next);
          setDay(nextDay);
          if (withView) {
            setView("cycle");
            setAskPayday(false);
          }
        },
        undo: () => {
          setPayday(before.payday);
          setDay(before.day);
          setView(before.view);
          setAskPayday(before.ask);
        },
      },
    );
  }

  function changeDay(next: number) {
    setDay(next);
    if (timer.current) clearTimeout(timer.current);
    pendingDay.current = next;
    timer.current = setTimeout(() => savePayday("fixed", next), DAY_SAVE_DELAY_MS);
  }

  return (
    <div className="flex flex-col gap-3">
      <SectionHeader title="Money" />

      <div className="flex items-center">
        <GroupLabel>Count money by</GroupLabel>
        <SavedMark at={viewSave.savedAt} />
      </div>
      <div className={`${settingsCard} flex flex-col gap-2.5 p-4`}>
        <CountBySwitch value={shownView} onChange={changeView} label="Count money by" />
        {/* One line whose room is always kept, so choosing never moves what is below. */}
        <div aria-live="polite" className="min-h-10 md:min-h-5">
          <Sub>
            {askPayday
              ? "Choose when your salary comes below to start counting by cycle."
              : shownView === "cycle"
                ? "From one payday to the day before the next."
                : "Calendar months, from the 1st to the last day."}
          </Sub>
        </div>
        {viewSave.retry ? (
          <ErrorLine onRetry={viewSave.retry}>Couldn&apos;t save.</ErrorLine>
        ) : null}
      </div>

      <div className="flex items-center">
        <GroupLabel id={paydayTitle}>Payday</GroupLabel>
        <SavedMark at={paydaySave.savedAt} />
      </div>
      <div className={`${settingsCard} flex flex-col gap-3 p-4`}>
        <PaydayFields
          payday={payday}
          day={day}
          labelledBy={paydayTitle}
          onPayday={(next) => savePayday(next, day)}
          onDay={changeDay}
        />
        <Sub>
          Weekends are skipped. When you log your salary under Income › Salary, the cycle starts on
          the day it actually came.
        </Sub>
        {paydaySave.retry ? (
          <ErrorLine onRetry={paydaySave.retry}>Couldn&apos;t save.</ErrorLine>
        ) : null}
      </div>
    </div>
  );
}
