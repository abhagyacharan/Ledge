"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Check, Minus, Plus } from "lucide-react";
import { useId, useMemo, useState, useTransition, type FormEvent, type RefObject } from "react";
import { DashButton } from "@/components/dash/dash-button";
import { Sheet, SheetBody, SheetFooter, SheetHeader } from "@/components/dash/sheet";
import type { IsoDate } from "@/lib/dates";
import { cn } from "@/lib/utils";
import type { SalaryPayday } from "@/server/db/schema";
import { saveSalaryPaydayAction } from "../cycle-actions";
import { previewCycles, previewLine } from "../cycle-text";
import type { SalaryRule } from "../salary-cycle";

export const PAYDAY_CHOICES: { value: SalaryPayday; label: string }[] = [
  { value: "last_working", label: "Last working day" },
  { value: "second_last_working", label: "Second-last working day" },
  { value: "fixed", label: "A fixed date" },
];

const EASE = [0.22, 1, 0.36, 1] as const;

/**
 * The three payday choices as single-choice chips (a well when off, an ink fill with a tick when
 * on) and, for "A fixed date", a 1 to 31 stepper that opens by height. Shared by the setup sheet
 * and Settings › Money.
 */
export function PaydayFields({
  payday,
  day,
  onPayday,
  onDay,
  labelledBy,
}: {
  payday: SalaryPayday | null;
  day: number;
  onPayday: (next: SalaryPayday) => void;
  onDay: (next: number) => void;
  labelledBy: string;
}) {
  const reduceMotion = useReducedMotion();
  const stepperLabel = useId();
  return (
    <div className="flex flex-col">
      <div role="radiogroup" aria-labelledby={labelledBy} className="flex flex-wrap gap-2">
        {PAYDAY_CHOICES.map((choice) => {
          const on = payday === choice.value;
          return (
            <button
              key={choice.value}
              type="button"
              role="radio"
              aria-checked={on}
              // With nothing chosen yet the first chip is the way in.
              tabIndex={on || (payday === null && choice.value === "last_working") ? 0 : -1}
              onClick={() => (on ? undefined : onPayday(choice.value))}
              onKeyDown={(event) => {
                const step =
                  event.key === "ArrowRight" || event.key === "ArrowDown"
                    ? 1
                    : event.key === "ArrowLeft" || event.key === "ArrowUp"
                      ? -1
                      : 0;
                if (step === 0) return;
                event.preventDefault();
                const at = PAYDAY_CHOICES.findIndex((c) => c.value === (payday ?? choice.value));
                const next = PAYDAY_CHOICES[(at + step + PAYDAY_CHOICES.length) % 3];
                const group = event.currentTarget.parentElement;
                group
                  ?.querySelectorAll<HTMLButtonElement>("[role=radio]")
                  [PAYDAY_CHOICES.indexOf(next)]?.focus();
                onPayday(next.value);
              }}
              className={cn(
                "inline-flex h-11 items-center gap-1.5 rounded-full px-4 text-[14px] outline-none transition-[transform,background-color,color] duration-150 ease-snap focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.97] md:h-9",
                on
                  ? "bg-dash-ink font-semibold text-dash-card"
                  : "bg-dash-well font-medium text-dash-ink hover:bg-dash-edge",
              )}
            >
              {on ? <Check aria-hidden className="size-3.5" strokeWidth={3} /> : null}
              {choice.label}
            </button>
          );
        })}
      </div>

      <AnimatePresence initial={false}>
        {payday === "fixed" ? (
          <motion.div
            key="stepper"
            // Opens by height like quick add's More options, so nothing jumps.
            initial={reduceMotion ? { opacity: 0 } : { height: 0, opacity: 0 }}
            animate={reduceMotion ? { opacity: 1 } : { height: "auto", opacity: 1 }}
            exit={reduceMotion ? { opacity: 0 } : { height: 0, opacity: 0 }}
            transition={{ duration: 0.24, ease: EASE }}
            className="-mx-1 overflow-hidden px-1"
          >
            <div className="flex items-center gap-3 pt-3">
              <span id={stepperLabel} className="flex-1 text-[14px] font-medium">
                Day of the month
              </span>
              <div role="group" aria-labelledby={stepperLabel} className="flex items-center gap-1">
                <DashButton
                  variant="well"
                  size="icon"
                  aria-label="Earlier day"
                  disabled={day <= 1}
                  onClick={() => onDay(Math.max(1, day - 1))}
                >
                  <Minus />
                </DashButton>
                <span
                  aria-live="polite"
                  className="w-10 text-center font-mono text-[16px] font-semibold tabular-nums"
                >
                  {day}
                </span>
                <DashButton
                  variant="well"
                  size="icon"
                  aria-label="Later day"
                  disabled={day >= 31}
                  onClick={() => onDay(Math.min(31, day + 1))}
                >
                  <Plus />
                </DashButton>
              </div>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

/** One line of text that fades into the next without moving anything (the slot has a fixed height). */
function FadeLine({ text, className }: { text: string; className?: string }) {
  const reduceMotion = useReducedMotion();
  return (
    <span className={cn("relative block h-6", className)}>
      <AnimatePresence initial={false}>
        <motion.span
          key={text}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reduceMotion ? 0 : 0.15 }}
          className="absolute inset-0 truncate"
        >
          {text}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

/**
 * "When does your salary come?" (docs/specs/salary-cycle.md §7): the setup sheet opened the first
 * time someone counts by salary cycle. Standalone, so the period picker opens it. Saving stores
 * the payday, switches the view and refreshes the page in place (no reload).
 */
export function SalaryCycleSheet({
  open,
  onOpenChange,
  today,
  locale,
  salaryDates,
  initial,
  finalFocus,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  today: IsoDate;
  locale: string;
  salaryDates: IsoDate[];
  /** A payday saved earlier (cycles turned off again), shown pre-chosen. */
  initial: SalaryRule | null;
  /** What to focus when the sheet closes (the period pill that opened it). */
  finalFocus?: RefObject<HTMLElement | null>;
}) {
  const [saving, startSaving] = useTransition();
  const [payday, setPayday] = useState<SalaryPayday>(initial?.payday ?? "last_working");
  const [day, setDay] = useState(initial?.day ?? 1);
  const [error, setError] = useState<string | null>(null);
  const heading = useId();

  const lines = useMemo(() => {
    const rule: SalaryRule = { payday, day: payday === "fixed" ? day : null };
    return previewCycles(today, rule, salaryDates, locale).map(previewLine);
  }, [today, payday, day, salaryDates, locale]);

  function submit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    startSaving(async () => {
      let result;
      try {
        result = await saveSalaryPaydayAction({
          payday,
          day: payday === "fixed" ? day : null,
          view: "cycle",
        });
      } catch {
        setError("Couldn't save. Try again.");
        return;
      }
      if (!result.ok) {
        setError(result.fieldErrors?.day ?? result.error);
        return;
      }
      // The action revalidates the layout, so the page behind already re-renders with the response.
      onOpenChange(false);
    });
  }

  return (
    <Sheet
      open={open}
      onOpenChange={(next) => (saving ? undefined : onOpenChange(next))}
      finalFocus={finalFocus}
      onClosed={() => setError(null)}
    >
      <form onSubmit={submit} noValidate className="flex min-h-0 flex-1 flex-col">
        <SheetHeader title="When does your salary come?" />
        <SheetBody>
          <div className="flex flex-col gap-5">
            <div className="flex flex-col gap-2">
              <span id={heading} className="sr-only">
                Payday
              </span>
              <PaydayFields
                payday={payday}
                day={day}
                onPayday={setPayday}
                onDay={setDay}
                labelledBy={heading}
              />
            </div>

            <div className="flex flex-col gap-1 rounded-2xl bg-dash-well px-4 py-3">
              <span className="text-[12px] font-medium text-dash-ink-soft">Your next cycles</span>
              <div aria-live="polite" className="font-mono text-[13px] text-dash-ink">
                <FadeLine text={lines[0] ?? ""} />
                <FadeLine text={lines[1] ?? ""} />
              </div>
            </div>

            <p className="text-[13px] leading-relaxed text-dash-ink-soft">
              Weekends are skipped. When you log your salary under Income › Salary, the cycle starts
              on the day it actually came.
            </p>

            {error ? (
              <p role="alert" className="text-[13px] font-medium text-dash-bad">
                {error}
              </p>
            ) : null}
          </div>
        </SheetBody>
        <SheetFooter>
          <DashButton
            variant="primary"
            type="submit"
            disabled={saving}
            className="flex-1 md:flex-none"
          >
            {saving ? "Saving…" : "Start counting by cycle"}
          </DashButton>
          <DashButton variant="secondary" disabled={saving} onClick={() => onOpenChange(false)}>
            Cancel
          </DashButton>
        </SheetFooter>
      </form>
    </Sheet>
  );
}
