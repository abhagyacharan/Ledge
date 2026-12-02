"use client";

import { CalendarDays, Check, ChevronDown, ChevronUp, Minus, Plus } from "lucide-react";
import { useId, useRef, useState, type ReactNode } from "react";
import { DashButton } from "@/components/dash/dash-button";
import { addDaysIso, formatRowDay } from "@/lib/dates";
import { cn } from "@/lib/utils";
import type { EntryKind } from "@/server/db/schema";
import { CategoryIcon } from "../category-icons";

/** The entry sheet's building blocks: quick dates, labelled fields, chip groups, the date pill and the month stepper. */

export function QuickDate({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "h-11 rounded-full px-3.5 text-[13px] font-medium outline-none transition-[transform,background-color,color] duration-150 ease-snap focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.97] md:h-9",
        active ? "bg-dash-ink text-dash-card" : "bg-dash-well text-dash-ink hover:bg-dash-edge",
      )}
    >
      {children}
    </button>
  );
}

export function Field({
  id,
  label,
  hint,
  error,
  hideLabel = false,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  /** The field shows its name as a placeholder instead (screen 1c). */
  hideLabel?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className={hideLabel ? "sr-only" : "text-[13px] font-medium"}>
        {label}
      </label>
      {children}
      {hint ? <p className="text-xs text-dash-ink-soft">{hint}</p> : null}
      <FieldError id={`${id}-error`} error={error} />
    </div>
  );
}

export function FieldError({ id, error }: { id: string; error?: string }) {
  if (!error) return null;
  return (
    <p id={id} role="alert" className="mt-1 text-[13px] font-medium text-dash-bad">
      {error}
    </p>
  );
}

/**
 * One choice from a short list, as tappable chips. Real radio buttons underneath, so arrow keys,
 * screen readers and forms behave as they should. `segmented` lays them out as one even bar.
 */
export function ChoiceGroup({
  id,
  label,
  value,
  onChange,
  options,
  optionLabel = (o) => o,
  iconKind,
  error,
  segmented = false,
  clearable = false,
  hint,
  limit,
  twoRows = false,
  hideLabel = false,
}: {
  /** Show only this many chips (plus the chosen one) until "N more" is tapped. */
  limit?: number;
  /** Two even rows of chips that always fit the sheet (payment methods, O 2026-12-02). */
  twoRows?: boolean;
  /** Keep the label for screen readers only (the segmented Need or want bar). */
  hideLabel?: boolean;
  id: string;
  label: string;
  /** Optional: tapping the chosen chip again (or Delete on it) clears the choice. */
  clearable?: boolean;
  hint?: string;
  value: string;
  onChange: (value: string) => void;
  options: readonly string[];
  optionLabel?: (option: string) => string;
  /** Show each option's category icon (category chips only). */
  iconKind?: EntryKind;
  error?: string;
  segmented?: boolean;
}) {
  const name = useId();
  const [expanded, setExpanded] = useState(false);
  const shown = limit && !expanded ? options.filter((o, i) => i < limit || o === value) : options;
  const hidden = options.length - shown.length;
  return (
    <div className="flex flex-col gap-1.5">
      <div
        role="radiogroup"
        aria-labelledby={`${id}-label`}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
      >
        <p id={`${id}-label`} className={hideLabel ? "sr-only" : "mb-2 text-[13px] font-medium"}>
          {label}
          {hint && value ? (
            <span className="ml-1.5 font-normal text-dash-ink-soft">{hint}</span>
          ) : null}
        </p>
        <div
          className={cn(
            segmented
              ? "grid auto-cols-fr grid-flow-col gap-1 rounded-full bg-dash-well p-1"
              : twoRows
                ? "grid grid-flow-col grid-rows-2 auto-cols-fr gap-2"
                : "flex flex-wrap gap-2",
          )}
        >
          {shown.map((option) => {
            const checked = value === option;
            return (
              <label
                key={option}
                className={cn(
                  "relative inline-flex h-11 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full px-3.5 text-[13px] font-medium whitespace-nowrap transition-[transform,background-color,color,box-shadow] duration-150 ease-snap select-none has-focus-visible:ring-3 has-focus-visible:ring-ring/50 active:scale-[0.97] md:h-9",
                  segmented
                    ? checked
                      ? "bg-dash-raised text-dash-ink shadow-(--dash-lift)"
                      : "text-dash-ink-soft hover:text-dash-ink"
                    : checked
                      ? "bg-dash-ink text-dash-card"
                      : "bg-dash-well text-dash-ink hover:bg-dash-edge",
                  error && !segmented && !checked && "ring-1 ring-dash-bad/50",
                  twoRows && "min-w-0 px-2",
                )}
              >
                <input
                  type="radio"
                  name={name}
                  value={option}
                  checked={checked}
                  onChange={() => onChange(option)}
                  onClick={clearable && checked ? () => onChange("") : undefined}
                  onKeyDown={
                    clearable && checked
                      ? (e) => {
                          if (e.key === "Delete" || e.key === "Backspace") onChange("");
                        }
                      : undefined
                  }
                  // Invisible but covering the whole chip, so a tap anywhere lands on the radio.
                  className="absolute inset-0 m-0 cursor-pointer appearance-none rounded-full opacity-0"
                />
                {checked && !segmented ? (
                  <Check aria-hidden className="size-3.5" strokeWidth={2.5} />
                ) : checked && segmented ? (
                  <Check aria-hidden className="size-3.5" />
                ) : iconKind ? (
                  <CategoryIcon kind={iconKind} category={option} className="size-3.5" />
                ) : null}
                {optionLabel(option)}
              </label>
            );
          })}
          {hidden > 0 ? (
            <button
              type="button"
              onClick={() => setExpanded(true)}
              className="inline-flex h-11 items-center gap-1 rounded-full bg-dash-well px-3.5 text-[13px] font-medium text-dash-ink outline-none hover:bg-dash-edge focus-visible:ring-3 focus-visible:ring-ring/50 md:h-9"
            >
              {hidden} more
              <ChevronDown aria-hidden className="size-3.5" />
            </button>
          ) : null}
          {limit && expanded && options.length > limit ? (
            // After the last category: fold the list back to the first few.
            <button
              type="button"
              onClick={() => setExpanded(false)}
              className="inline-flex h-11 items-center gap-1 rounded-full bg-dash-well px-3.5 text-[13px] font-medium text-dash-ink outline-none hover:bg-dash-edge focus-visible:ring-3 focus-visible:ring-ring/50 md:h-9"
            >
              Show less
              <ChevronUp aria-hidden className="size-3.5" />
            </button>
          ) : null}
        </div>
      </div>
      <FieldError id={`${id}-error`} error={error} />
    </div>
  );
}

/**
 * The day as one pill ("Today, 13 Nov") that opens the system date picker; used beside Need or
 * want on the expense sheet. The real date input sits inside it, invisible, so the form still
 * submits a proper date.
 */
export function DatePill({
  id,
  label,
  value,
  today,
  onChange,
  invalid,
}: {
  id: string;
  label: string;
  value: string;
  today: string;
  onChange: (value: string) => void;
  invalid: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  const dayMonth = (iso: string) => formatRowDay(iso, today).replace(/^\S+ /, "");
  const text =
    value === today
      ? `Today, ${dayMonth(value)}`
      : value === addDaysIso(today, -1)
        ? `Yesterday, ${dayMonth(value)}`
        : value
          ? formatRowDay(value, today)
          : "Pick a day";
  function open() {
    const el = input.current;
    if (!el) return;
    try {
      el.showPicker();
    } catch {
      el.focus();
    }
  }
  return (
    <div
      className={cn(
        "relative inline-flex h-13 shrink-0 items-center rounded-full bg-dash-well has-focus-visible:ring-3 has-focus-visible:ring-ring/50 md:h-11",
        invalid && "ring-1 ring-dash-bad/60",
      )}
    >
      <button
        type="button"
        onClick={open}
        aria-label={`${label}: ${text}. Change`}
        aria-describedby={invalid ? `${id}-error` : undefined}
        className="inline-flex h-full items-center gap-2 rounded-full px-4 text-[13px] font-medium whitespace-nowrap text-dash-ink outline-none"
      >
        <CalendarDays aria-hidden className="size-4" />
        {text}
      </button>
      <input
        ref={input}
        id={id}
        type="date"
        tabIndex={-1}
        aria-hidden
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="pointer-events-none absolute inset-0 opacity-0"
      />
    </div>
  );
}

/** A small number with minus and plus buttons on either side (thumb friendly). */
export function Stepper({
  id,
  value,
  onChange,
  max,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  max: number;
}) {
  const n = Math.max(0, Math.min(max, Number(value) || 0));
  return (
    <div className="inline-flex items-center gap-1 self-start rounded-full bg-dash-well p-1">
      <DashButton
        variant="ghost"
        size="icon"
        aria-label="One month fewer"
        disabled={n <= 0}
        onClick={() => onChange(String(n - 1))}
        className="bg-dash-card"
      >
        <Minus />
      </DashButton>
      <input
        id={id}
        type="number"
        min={0}
        max={max}
        inputMode="numeric"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="figures h-11 w-14 bg-transparent text-center text-base text-dash-ink outline-none [appearance:textfield] focus-visible:rounded-lg focus-visible:ring-3 focus-visible:ring-ring/40 md:h-9 [&::-webkit-inner-spin-button]:appearance-none"
      />
      <DashButton
        variant="ghost"
        size="icon"
        aria-label="One month more"
        disabled={n >= max}
        onClick={() => onChange(String(n + 1))}
        className="bg-dash-card"
      >
        <Plus />
      </DashButton>
    </div>
  );
}
