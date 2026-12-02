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
  aiLine,
  className,
}: {
  line: string;
  goal: string;
  rows: ToldRow[];
  /** "4 requests · 9,800 tokens · about ₹0.34 ($0.004)": what the AI used for this plan. */
  aiLine?: string;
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
        {/* Roomier (O, 2026-12-02): each question gets its own row, its answer under it, with a
            line between, the way the task sheet lays out its details. */}
        <SheetBody className="flex flex-col gap-6 pb-6">
          <section aria-labelledby="told-goal">
            <h3
              id="told-goal"
              className="mb-2 font-mono text-[11px] font-medium tracking-wide text-dash-ink-soft uppercase"
            >
              Your goal
            </h3>
            <blockquote className="rounded-2xl bg-dash-well px-4 py-4 text-[15px] leading-relaxed break-words whitespace-pre-line text-dash-ink">
              &ldquo;{goal}&rdquo;
            </blockquote>
          </section>
          {rows.length > 0 ? (
            <section aria-labelledby="told-answers">
              <h3
                id="told-answers"
                className="mb-2 font-mono text-[11px] font-medium tracking-wide text-dash-ink-soft uppercase"
              >
                Your answers
              </h3>
              <dl className="rounded-2xl border border-dash-edge px-4">
                {rows.map((row, i) => (
                  <div
                    key={`${row.label}-${i}`}
                    className="border-t border-dash-edge py-3.5 first:border-t-0"
                  >
                    <dt className="text-[13px] leading-snug text-dash-ink-soft">{row.label}</dt>
                    <dd
                      className={cn(
                        "mt-1 text-[15px] leading-relaxed font-medium break-words text-dash-ink",
                        row.mono && "font-mono text-[14px]",
                        row.text === "Skipped" && "font-normal text-dash-ink-soft italic",
                      )}
                    >
                      {row.text}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          ) : null}
          {aiLine ? (
            // A short line on what making and changing this plan used (O, 2026-12-02).
            <section aria-labelledby="told-ai">
              <h3
                id="told-ai"
                className="mb-2 font-mono text-[11px] font-medium tracking-wide text-dash-ink-soft uppercase"
              >
                AI used for this plan
              </h3>
              <p className="rounded-2xl bg-dash-well px-4 py-3 font-mono text-[13px] text-dash-ink">
                {aiLine}
              </p>
              <p className="mt-1.5 text-xs text-dash-ink-soft">
                An estimate at Groq&apos;s paid prices; nothing is charged on the free plan.
              </p>
            </section>
          ) : null}
        </SheetBody>
      </Sheet>
    </div>
  );
}
