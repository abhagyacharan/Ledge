"use client";

import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { useTodos } from "./todos-provider";

export type CaptureType = "task" | "transaction" | "plan";

/** Opens the app-wide Plan capture sheet (the type row's Plan). */
export const PLAN_CAPTURE_EVENT = "ledge:plan-capture";

const TYPES: { value: CaptureType; label: string }[] = [
  { value: "task", label: "Task" },
  { value: "transaction", label: "Transaction" },
  { value: "plan", label: "Plan" },
];

/**
 * The type row at the top of the capture sheets (screen 10t): Task, Transaction and Plan. The
 * current one is ticked. Transaction keeps its own second row of kinds inside its sheet. Plan is
 * left out while the planner is off (the server has no AI key).
 */
export function CaptureTypeRow({
  current,
  onPick,
}: {
  current: CaptureType;
  onPick: (type: CaptureType) => void;
}) {
  const { planner } = useTodos();
  return (
    <div
      role="radiogroup"
      aria-label="Type"
      className="no-scrollbar -mx-4 -mt-1 flex gap-2 overflow-x-auto px-4 sm:-mx-6 sm:px-6"
    >
      {TYPES.filter((t) => t.value !== "plan" || planner || current === "plan").map((t) => {
        const on = t.value === current;
        return (
          <button
            key={t.value}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => {
              if (!on) onPick(t.value);
            }}
            className={cn(
              "inline-flex h-11 shrink-0 items-center gap-1.5 rounded-full px-4 text-[14px] font-medium whitespace-nowrap outline-none transition-colors duration-150 focus-visible:ring-3 focus-visible:ring-ring/50 md:h-9 md:text-[13px]",
              on
                ? "bg-dash-ink font-semibold text-dash-card"
                : "bg-dash-well text-dash-ink hover:bg-dash-edge",
            )}
          >
            {on ? <Check aria-hidden className="size-3.5" strokeWidth={2.5} /> : null}
            {t.label}
          </button>
        );
      })}
    </div>
  );
}
