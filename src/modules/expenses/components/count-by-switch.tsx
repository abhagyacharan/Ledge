"use client";

import { motion, useReducedMotion } from "motion/react";
import { useId, useRef, type KeyboardEvent } from "react";
import { cn } from "@/lib/utils";
import type { MoneyView } from "@/server/db/schema";

const OPTIONS: { value: MoneyView; label: string }[] = [
  { value: "month", label: "Month" },
  { value: "cycle", label: "Salary cycle" },
];

/**
 * "Count by: Month · Salary cycle" (docs/specs/salary-cycle.md §7): a two-part segmented control.
 * The chosen half is a raised pill that slides across (it jumps with reduced motion). It is a
 * radio group: arrow keys move and choose, only the chosen half is in the tab order, and the
 * chosen label is heavier and in full ink, so state is never colour alone.
 */
export function CountBySwitch({
  value,
  onChange,
  label = "Count by",
  className,
}: {
  value: MoneyView;
  onChange: (next: MoneyView) => void;
  label?: string;
  className?: string;
}) {
  const reduceMotion = useReducedMotion();
  // One pill per switch on screen, so two switches never trade pills.
  const pillId = `count-by-${useId()}`;
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const step =
      event.key === "ArrowRight" || event.key === "ArrowDown"
        ? 1
        : event.key === "ArrowLeft" || event.key === "ArrowUp"
          ? -1
          : 0;
    if (step === 0) return;
    event.preventDefault();
    const at = OPTIONS.findIndex((o) => o.value === value);
    const next = (at + step + OPTIONS.length) % OPTIONS.length;
    buttons.current[next]?.focus();
    onChange(OPTIONS[next].value);
  }

  return (
    <div
      role="radiogroup"
      aria-label={label}
      onKeyDown={onKeyDown}
      className={cn(
        "grid grid-cols-2 gap-1 rounded-full bg-dash-track p-1 shadow-[inset_0_0_0_1px_var(--dash-track-edge)]",
        className,
      )}
    >
      {OPTIONS.map((option, i) => {
        const on = option.value === value;
        return (
          <button
            key={option.value}
            ref={(node) => {
              buttons.current[i] = node;
            }}
            type="button"
            role="radio"
            aria-checked={on}
            tabIndex={on ? 0 : -1}
            onClick={() => (on ? undefined : onChange(option.value))}
            className={cn(
              "relative z-0 flex h-11 items-center justify-center rounded-full px-3 text-sm whitespace-nowrap outline-none transition-colors duration-150 focus-visible:ring-3 focus-visible:ring-ring/50 md:h-9",
              on
                ? "font-semibold text-dash-ink"
                : "font-medium text-dash-ink-soft hover:text-dash-ink",
            )}
          >
            {on ? (
              <motion.span
                aria-hidden
                layoutId={pillId}
                transition={
                  reduceMotion ? { duration: 0 } : { duration: 0.2, ease: [0.23, 1, 0.32, 1] }
                }
                className="absolute inset-0 -z-10 rounded-full bg-dash-raised shadow-(--dash-lift)"
              />
            ) : null}
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
