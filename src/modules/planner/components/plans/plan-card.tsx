import { ChevronRight, CornerDownRight } from "lucide-react";
import Link from "next/link";
import { formatDate } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { healthFromCounts } from "@/modules/home/health-hint";
import type { PlanListItem } from "@/server/data/plans";
import { minutesWords, planWeek, timelineModel, weekWords } from "../../plan-status";
import { progressLine } from "../../plan-view";
import { PlanTimeline } from "../shared/plan-timeline";
import { StatusPill } from "../shared/status-pill";

const focusRing =
  "outline-none focus-visible:shadow-[0_0_0_2px_var(--background),0_0_0_4px_var(--dash-ink)]";

/**
 * One plan on Plans home (screens 10a, 10b): the title with its status in words, "6 of 18 · 17
 * days left" and (with a mouse) "Week 2 of 4", a thin timeline with the you-are-here tick, and the
 * next task with its estimate. The whole card opens the plan.
 */
export function PlanCard({
  plan,
  today,
  locale,
}: {
  plan: PlanListItem;
  today: string;
  locale: string;
}) {
  const { done, total } = plan.progress;
  const active = plan.status === "active";
  const finished = plan.status === "done" || plan.status === "archived";
  const line = progressLine(done, total, plan.daysLeft, { finished });
  const health = active
    ? healthFromCounts({ overdue: plan.overdue, endDate: plan.endDate, today })
    : null;
  const week = active ? planWeek(plan.startDate, plan.endDate, today) : null;
  const model =
    plan.startDate && plan.endDate && plan.phases.length > 0
      ? timelineModel({
          phases: plan.phases,
          startDate: plan.startDate,
          endDate: plan.endDate,
          today,
          milestones: [],
          formatDate: (iso) => formatDate(iso, locale),
        })
      : null;
  const next = active ? plan.nextTask : null;

  return (
    <Link
      href={`/plans/${plan.id}`}
      className={cn(
        "group flex flex-col gap-3 rounded-2xl border border-dash-edge bg-dash-card p-4 shadow-(--dash-card-shadow) transition-[transform,background-color] duration-150 ease-snap hover:bg-dash-well/40 md:min-h-[168px] md:rounded-3xl md:p-6 md:hover:-translate-y-0.5 motion-reduce:transition-none motion-reduce:md:hover:translate-y-0",
        focusRing,
      )}
    >
      <span className="flex items-start gap-3">
        <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2.5 gap-y-1.5">
          <span className="text-base font-semibold break-words md:text-lg">{plan.title}</span>
          <StatusPill status={plan.status} health={health} size="sm" />
        </span>
        <ChevronRight aria-hidden className="mt-1 size-4 shrink-0 text-dash-ink-soft md:hidden" />
      </span>

      <span className="flex items-baseline justify-between gap-3 font-mono text-xs font-medium text-dash-ink-soft">
        <span>{line}</span>
        {week ? <span className="hidden md:inline">{weekWords(week)}</span> : null}
      </span>

      {active && model ? <PlanTimeline model={model} thin /> : null}

      {next ? (
        <span className="mt-auto flex items-start gap-1.5 text-[13px] text-dash-ink-soft">
          <CornerDownRight aria-hidden className="mt-0.5 size-3.5 shrink-0" />
          <span className="min-w-0">
            Next: <span className="font-medium text-dash-ink">{next.title}</span>
            {next.minutes !== null ? (
              <span className="font-mono text-xs">
                {" "}
                <span aria-hidden>·</span> about {minutesWords(next.minutes)}
              </span>
            ) : null}
          </span>
        </span>
      ) : null}
    </Link>
  );
}
