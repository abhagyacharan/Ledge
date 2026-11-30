import { Diamond } from "lucide-react";
import { cn } from "@/lib/utils";
import type { TimelineModel } from "../../plan-status";

/** Labels near an edge are pinned to it instead of centred, so they never spill out. */
const shift = (at: number) => (at > 85 ? "-100%" : at < 15 ? "0" : "-50%");

/**
 * A plan's timeline (the LedgePlanTimeline component on O's canvas, docs/design/screens/plans-redesign): one
 * segment per phase, filled up to today, the "you are here" tick, and in full mode the phase
 * labels, the milestone diamonds (filled once passed) with their names and dates, and the here
 * label ("Today · Thu 3 Dec"). Thin mode is the plan cards' 4px bar with the tick only.
 * Build the `model` with `timelineModel` (plan-status.ts); it carries the text equivalent that
 * screen readers get, since the drawing itself is `role="img"`.
 */
export function PlanTimeline({
  model,
  thin = false,
  hereLabel = "Today",
  className,
}: {
  model: TimelineModel;
  thin?: boolean;
  hereLabel?: string;
  className?: string;
}) {
  const full = !thin;
  const { segments, here, milestones } = model;
  const labelled = milestones.find((m) => !m.passed) ?? milestones.at(-1);
  return (
    <div
      role="img"
      aria-label={model.description}
      className={cn("w-full text-dash-ink", className)}
    >
      {full ? (
        <div aria-hidden className="mb-1.5 flex gap-[3px] font-mono text-[11px] font-medium">
          {segments.map((s, i) => (
            <span
              key={i}
              style={{ flex: `${s.weight} 1 0` }}
              className={cn(
                "min-w-0 truncate",
                s.current ? "font-semibold text-dash-ink" : "text-dash-ink-soft",
              )}
            >
              {s.label}
            </span>
          ))}
        </div>
      ) : null}
      <div aria-hidden className={cn("relative", full ? "h-2" : "h-1")}>
        <div className="flex h-full gap-[3px]">
          {segments.map((s, i) => (
            <span
              key={i}
              style={{ flex: `${s.weight} 1 0` }}
              className="relative h-full overflow-hidden rounded-[4px] bg-dash-track"
            >
              <span
                style={{ width: `${s.fill}%` }}
                className="absolute inset-y-0 left-0 bg-dash-ink"
              />
            </span>
          ))}
        </div>
        <span
          style={{ left: `${here}%` }}
          className={cn(
            "absolute -ml-px w-0.5 rounded-[1px] bg-dash-ink shadow-[0_0_0_2px_var(--dash-card)]",
            full ? "-top-[5px] h-[18px]" : "-top-1 h-3",
          )}
        />
        {full
          ? milestones.map((m, i) => (
              <span
                key={i}
                style={{ left: `${m.at}%` }}
                className={cn(
                  "absolute -top-[3px] -ml-1.5 size-3 rotate-45 rounded-[2px] border-2 border-dash-ink",
                  m.passed ? "bg-dash-ink" : "bg-dash-card",
                )}
              />
            ))
          : null}
      </div>
      {full ? (
        <div aria-hidden className="relative mt-1.5 h-[34px]">
          <span
            style={{ left: `${here}%`, transform: `translateX(${shift(here)})` }}
            className="absolute font-mono text-[11px] font-semibold whitespace-nowrap"
          >
            {hereLabel}
          </span>
          {labelled ? (
            // Only the next milestone is named under the bar (the last one once all have passed):
            // several long names side by side would run into each other. The rest are in the
            // description and in the plan's milestones list.
            <span
              style={{ left: `${labelled.at}%`, transform: `translateX(${shift(labelled.at)})` }}
              className="absolute top-4 inline-flex max-w-[60%] items-center gap-1 text-[11px] whitespace-nowrap text-dash-ink-soft"
            >
              <Diamond aria-hidden className="size-[11px] shrink-0" strokeWidth={2} />
              <span className="min-w-0 truncate">{labelled.name}</span>
              <span className="shrink-0 font-mono">{labelled.date}</span>
            </span>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
