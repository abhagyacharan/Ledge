"use client";

import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";

import { Popover } from "radix-ui";
import { useRef, useState, type ReactNode, type Ref } from "react";
import { createPortal } from "react-dom";
import type { IsoDate } from "@/lib/dates";
import { cn } from "@/lib/utils";
import type { MoneyView } from "@/server/db/schema";
import { periodDatesText } from "../cycle-text";
import { MAX_YEAR, MIN_YEAR, MONTH_NAMES, periodLabel, shiftPeriod, type Period } from "../periods";
import { cycleShortLabel, type SalaryRule } from "../salary-cycle";
import { CountBySwitch } from "./count-by-switch";

function RoundButton({
  label,
  onClick,
  disabled,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="grid size-11 shrink-0 place-items-center rounded-full border border-dash-edge bg-dash-card text-dash-ink shadow-(--dash-card-shadow) outline-none transition-[transform,background-color] duration-150 ease-snap hover:bg-dash-well focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-95 disabled:pointer-events-none disabled:opacity-40 md:size-9"
    >
      {children}
    </button>
  );
}

/**
 * Month or salary cycle (docs/specs/salary-cycle.md §7). With it, the popover gets the "Count by"
 * switch, the pill names cycles ("Dec cycle") and the calendar shows the chosen cycle's dates.
 */
export type CycleControl = {
  view: MoneyView;
  /** The saved payday; null until salary cycles were set up. */
  rule: SalaryRule | null;
  salaryDates: IsoDate[];
  locale: string;
  /**
   * Choosing a view. Choosing the cycle with no payday saved should open the setup sheet. Left
   * out, the popover has no "Count by" switch (a picker that only follows the chosen view).
   */
  onViewChange?: (next: MoneyView) => void;
};

/**
 * The period control: one pill with "previous" and "next" either side of the chosen month.
 * Tapping the month opens a small calendar of months with a year stepper, "Whole year" and
 * "This month". `yearOnly` steps whole years and has no calendar (reports that cover a year).
 * Controlled: the parent keeps the period (the Summary keeps it in the URL, Settings in state).
 */
export function PeriodControl({
  period,
  fallback,
  onChange,
  yearOnly = false,
  label: groupLabel = "Period",
  compact = false,
  cycle,
  triggerRef,
}: {
  period: Period;
  /** The current month: marked in the calendar and used by "This month". */
  fallback: Period;
  onChange: (next: Period) => void;
  yearOnly?: boolean;
  label?: string;
  /** Only the pill ("Nov 2026"), for the entry tabs' top bar (docs/design/new-design.md screen 3b). */
  compact?: boolean;
  cycle?: CycleControl;
  /** The pill that opens the calendar, for a sheet that should hand focus back to it. */
  triggerRef?: Ref<HTMLButtonElement>;
}) {
  const [open, setOpen] = useState(false);
  const [viewYear, setViewYear] = useState(period.year);
  // Set while the popover closes to hand over to the setup sheet, so focus is not pulled back.
  const handOver = useRef(false);
  const cycleRule = cycle?.view === "cycle" ? cycle.rule : null;

  function chooseView(next: MoneyView) {
    if (!cycle?.onViewChange || next === cycle.view) return;
    if (next === "cycle" && !cycle.rule) {
      handOver.current = true;
      setOpen(false);
    }
    cycle.onViewChange(next);
  }

  function go(next: Period) {
    setOpen(false);
    onChange(next);
  }

  const stepLabel = yearOnly || period.month === "all" ? "year" : cycleRule ? "cycle" : "month";
  const label = yearOnly
    ? String(period.year)
    : cycleRule
      ? cycleShortLabel(period)
      : compact && period.month !== "all"
        ? `${MONTH_NAMES[period.month - 1]?.slice(0, 3)} ${period.year}`
        : periodLabel(period);
  const isThisMonth = period.year === fallback.year && period.month === fallback.month;
  const dates =
    cycleRule && cycle ? periodDatesText(period, cycleRule, cycle.salaryDates, cycle.locale) : null;
  // "Dec cycle · 27 Nov – 29 Dec" in the calendar; a whole year is already named by the dates.
  const datesLine = dates
    ? period.month === "all"
      ? dates
      : `${cycleShortLabel(period)} · ${dates}`
    : null;

  return (
    <div
      role="group"
      aria-label={groupLabel}
      className={cn("flex items-center gap-2", compact ? "w-auto" : "w-full sm:w-auto")}
    >
      {compact ? null : (
        <RoundButton
          label={`Previous ${stepLabel}`}
          disabled={
            period.year <= MIN_YEAR && (yearOnly || period.month === "all" || period.month === 1)
          }
          onClick={() =>
            go(yearOnly ? { year: period.year - 1, month: "all" } : shiftPeriod(period, -1))
          }
        >
          <ChevronLeft className="size-4" />
        </RoundButton>
      )}

      {yearOnly ? (
        <span className="flex h-11 min-w-0 flex-1 items-center justify-center gap-2 rounded-full border border-dash-edge bg-dash-card px-4 text-sm font-medium text-dash-ink sm:min-w-48 sm:flex-none md:h-9">
          <CalendarDays aria-hidden className="size-4 text-dash-ink-soft" />
          <span className="tabular-nums">{period.year}</span>
        </span>
      ) : (
        <Popover.Root
          open={open}
          onOpenChange={(next) => {
            if (next) setViewYear(period.year);
            setOpen(next);
          }}
        >
          <Popover.Trigger
            ref={triggerRef}
            className={cn(
              "group flex h-11 min-w-0 items-center justify-center gap-2 rounded-full border border-dash-edge bg-dash-card px-4 text-[15px] font-semibold text-dash-ink shadow-(--dash-card-shadow) outline-none transition-colors duration-150 hover:bg-dash-well focus-visible:ring-3 focus-visible:ring-ring/50 data-[state=open]:bg-dash-well md:h-10 md:text-sm",
              // The width is fixed per kind, so "Nov 2026" and "Nov cycle" never move the header.
              compact
                ? cycle
                  ? "min-w-36 flex-none"
                  : "flex-none"
                : "flex-1 sm:min-w-52 sm:flex-none",
            )}
          >
            <span className="sr-only">Choose period: </span>
            <span className="flex min-w-0 flex-col items-center gap-0.5">
              <span
                key={cycleRule ? "cycle" : "month"}
                className={cn(
                  "max-w-full truncate tabular-nums",
                  cycle && "animate-in duration-150 fade-in-0",
                )}
              >
                {label}
              </span>
              {period.month !== "all" && dates ? (
                <span
                  aria-hidden
                  className="hidden max-w-full truncate font-mono text-[10px] leading-none font-medium text-dash-ink-soft md:block"
                >
                  {dates}
                </span>
              ) : null}
            </span>
            <ChevronDown
              aria-hidden
              className="size-4 text-dash-ink-soft transition-transform duration-200 ease-snap group-data-[state=open]:rotate-180"
            />
          </Popover.Trigger>
          <Popover.Portal>
            <Popover.Content
              align="center"
              sideOffset={8}
              collisionPadding={16}
              aria-label="Choose a period"
              onCloseAutoFocus={(event) => {
                if (handOver.current) {
                  handOver.current = false;
                  event.preventDefault();
                }
              }}
              className="dash z-50 w-[min(21rem,calc(100vw-2rem))] origin-(--radix-popover-content-transform-origin) rounded-2xl border border-dash-edge bg-dash-card p-3 text-dash-ink shadow-[0_24px_48px_-16px_rgb(0_0_0/0.3)] outline-none data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 data-[state=closed]:duration-100 data-[state=open]:duration-150"
            >
              {cycle?.onViewChange ? (
                <CountBySwitch value={cycle.view} onChange={chooseView} className="mb-2" />
              ) : null}

              <div className="flex items-center justify-between">
                <RoundButton
                  label="Previous year"
                  disabled={viewYear <= MIN_YEAR}
                  onClick={() => setViewYear((y) => y - 1)}
                >
                  <ChevronLeft className="size-4" />
                </RoundButton>
                <span
                  className="font-display text-lg font-semibold tabular-nums"
                  aria-live="polite"
                >
                  {viewYear}
                </span>
                <RoundButton
                  label="Next year"
                  disabled={viewYear >= MAX_YEAR}
                  onClick={() => setViewYear((y) => y + 1)}
                >
                  <ChevronRight className="size-4" />
                </RoundButton>
              </div>

              <button
                type="button"
                aria-pressed={period.month === "all" && period.year === viewYear}
                onClick={() => go({ year: viewYear, month: "all" })}
                className={cn(
                  "mt-2 flex h-11 w-full items-center rounded-xl px-3 text-sm font-semibold outline-none transition-colors duration-150 focus-visible:ring-3 focus-visible:ring-ring/50",
                  period.month === "all" && period.year === viewYear
                    ? "bg-dash-ink text-dash-card"
                    : "bg-dash-well text-dash-ink hover:bg-dash-edge",
                )}
              >
                Whole year {viewYear}
              </button>

              <div className="mt-2 grid grid-cols-4 gap-1.5">
                {MONTH_NAMES.map((name, i) => {
                  const month = i + 1;
                  const selected = period.year === viewYear && period.month === month;
                  const current = fallback.year === viewYear && fallback.month === month;
                  return (
                    <button
                      key={name}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => go({ year: viewYear, month })}
                      className={cn(
                        "relative h-12 rounded-xl border text-sm outline-none transition-[transform,background-color,color] duration-150 ease-snap focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-95",
                        selected
                          ? "border-dash-ink bg-dash-well font-semibold text-dash-ink"
                          : "border-dash-edge text-dash-ink hover:bg-dash-well",
                      )}
                    >
                      <span aria-hidden>{name.slice(0, 3)}</span>
                      <span className="sr-only">
                        {name} {viewYear}
                        {current ? (cycleRule ? " (this cycle)" : " (this month)") : ""}
                      </span>
                      {current ? (
                        <span
                          aria-hidden
                          className={cn(
                            "absolute bottom-1.5 left-1/2 size-1 -translate-x-1/2 rounded-full",
                            "bg-dash-accent",
                          )}
                        />
                      ) : null}
                    </button>
                  );
                })}
              </div>

              {cycle ? (
                // The line's room is always kept, so the popover never changes height.
                <p
                  aria-live="polite"
                  className={cn(
                    "mt-2 flex h-5 items-center justify-center font-mono text-[12px] font-medium text-dash-ink-soft transition-opacity duration-150",
                    datesLine ? "opacity-100" : "opacity-0",
                  )}
                >
                  {datesLine}
                </p>
              ) : null}

              <button
                type="button"
                disabled={isThisMonth}
                onClick={() => go(fallback)}
                className="mt-2 h-11 w-full rounded-full text-sm font-semibold text-dash-ink outline-none transition-colors duration-150 hover:bg-dash-well focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-45"
              >
                {cycleRule ? "Back to this cycle" : "Back to this month"}
              </button>
            </Popover.Content>
          </Popover.Portal>
        </Popover.Root>
      )}
      {/* Blur the page behind the open picker, like the transaction sheet (O, 2026-12-01). The
          picker sits above it; tapping the blur closes the picker as any outside tap does. */}
      {open && !yearOnly && typeof document !== "undefined"
        ? createPortal(
            <div
              aria-hidden
              className="fixed inset-0 z-40 bg-black/15 backdrop-blur-[6px] animate-in fade-in-0 duration-200 dark:bg-black/35"
            />,
            document.body,
          )
        : null}

      {compact ? null : (
        <RoundButton
          label={`Next ${stepLabel}`}
          disabled={
            period.year >= MAX_YEAR && (yearOnly || period.month === "all" || period.month === 12)
          }
          onClick={() =>
            go(yearOnly ? { year: period.year + 1, month: "all" } : shiftPeriod(period, 1))
          }
        >
          <ChevronRight className="size-4" />
        </RoundButton>
      )}

      <p className="sr-only" role="status" aria-live="polite">
        Showing {label}
      </p>
    </div>
  );
}
