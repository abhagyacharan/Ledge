"use client";

import { useState } from "react";
import { Sheet, SheetBody, SheetHeader } from "@/components/dash/sheet";
import { cn } from "@/lib/utils";
import type { ToldRow } from "../../plan-view";

/**
 * The plan's "why" line and "See what you told Ledge" (docs/design/screens/plans-redesign 10l, 10v). The line
 * is a short read of the goal; the button opens a sheet with the full goal in your words, the plan
 * length and time, and every question with its answer, follow-ups too ("Skipped" for a skip).
 * Read-only, because an active plan changes through "Add more tasks". It replaces the old fold.
 */
export function PlanWhy({
  line,
  goal,
  rows,
  className,
}: {
  line: string;
  goal: string;
  rows: ToldRow[];
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className={className}>
      <p className="text-[14px] leading-relaxed break-words text-dash-ink-soft md:text-[15px]">
        {line}{" "}
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex min-h-11 items-center font-semibold text-dash-ink underline underline-offset-4 outline-none focus-visible:ring-3 focus-visible:ring-ring/50 md:min-h-8"
        >
          See what you told Ledge
        </button>
      </p>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetHeader
          title="What you told Ledge"
          description={`${goal.length.toLocaleString("en-US")} / 1,000`}
        />
        <SheetBody className="flex flex-col gap-4 pb-4">
          <blockquote className="rounded-2xl bg-dash-well px-4 py-3.5 text-[15px] leading-relaxed break-words whitespace-pre-line text-dash-ink">
            &ldquo;{goal}&rdquo;
          </blockquote>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2.5 text-[13px] leading-snug">
            {rows.map((row, i) => (
              <div key={`${row.label}-${i}`} className="contents">
                <dt className="text-dash-ink-soft">{row.label}</dt>
                <dd
                  className={cn(
                    "text-right font-medium break-words",
                    row.mono && "font-mono",
                    row.text === "Skipped" && "font-normal text-dash-ink-soft",
                  )}
                >
                  {row.text}
                </dd>
              </div>
            ))}
          </dl>
        </SheetBody>
      </Sheet>
    </div>
  );
}
