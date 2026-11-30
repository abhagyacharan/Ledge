"use client";

import Link from "next/link";
import { AnimatePresence } from "motion/react";
import { cn } from "@/lib/utils";
import { TaskRow } from "@/modules/todos/components/task-row";
import type { DateContext } from "@/modules/todos/components/types";
import { useTaskLinks } from "@/modules/todos/components/use-task-links";
import type { TaskRow as TaskRowData } from "@/server/data/tasks";

/**
 * "Up next today" (docs/design/screens/plans-redesign 10l, 10v): this plan's tasks for today and the overdue
 * ones as the app's real task rows, with the time line under the heading. The 4px orange edge is
 * the screen's one orange. With no estimates it says Ledge cannot check today against the time,
 * and "Add estimates" opens the first task that has none. Nothing due says so and names the next.
 */
export function UpNextCard({
  tasks,
  all,
  timeLine,
  noEstimates,
  firstUnestimatedId,
  nextTask,
  ctx,
  asideMinutes,
}: {
  tasks: TaskRowData[];
  all: TaskRowData[];
  /** "60 of 30 min today · over by 30 min", or null. */
  timeLine: string | null;
  noEstimates: boolean;
  firstUnestimatedId: string | null;
  /** The next open task after today, for the empty card. */
  nextTask: { title: string; when: string } | null;
  ctx: DateContext;
  /** The short "60 of 30 min" shown beside the heading on desktop. */
  asideMinutes: string | null;
}) {
  const { hrefFor } = useTaskLinks();
  return (
    <section
      aria-labelledby="up-next-heading"
      className="min-w-0 rounded-2xl border border-l-4 border-dash-edge border-l-dash-accent bg-dash-card px-4 pt-3.5 pb-2 text-dash-ink shadow-(--dash-card-shadow) md:px-5"
    >
      <div className="flex min-h-6 flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
        <h2 id="up-next-heading" className="text-[15px] font-semibold">
          Up next today
        </h2>
        {asideMinutes && !timeLine ? (
          <span className="hidden font-mono text-xs font-medium text-dash-ink-soft md:inline">
            {asideMinutes}
          </span>
        ) : null}
      </div>
      {tasks.length === 0 ? (
        <p className="pt-1 pb-2.5 text-[13px] leading-relaxed text-dash-ink-soft">
          Nothing due today.
          {nextTask ? ` Next: ${nextTask.title}, ${nextTask.when}.` : " Everything is ticked off."}
        </p>
      ) : (
        <>
          {timeLine ? (
            <p
              className={cn(
                "mt-0.5 text-[13px] leading-snug",
                noEstimates ? "text-dash-ink-soft" : "font-mono text-xs font-medium text-dash-ink",
              )}
            >
              {timeLine}
              {noEstimates && firstUnestimatedId ? (
                <>
                  {" "}
                  <Link
                    href={hrefFor(firstUnestimatedId)}
                    scroll={false}
                    className="inline-flex min-h-11 items-center font-semibold text-dash-ink underline underline-offset-4 outline-none focus-visible:ring-3 focus-visible:ring-ring/50 md:min-h-8"
                  >
                    Add estimates
                  </Link>
                </>
              ) : null}
            </p>
          ) : null}
          <ul className="mt-1">
            <AnimatePresence initial={false}>
              {tasks.map((task) => (
                <TaskRow
                  key={task.id}
                  task={task}
                  subtasks={all.filter((t) => t.parentId === task.id)}
                  ctx={ctx}
                />
              ))}
            </AnimatePresence>
          </ul>
        </>
      )}
    </section>
  );
}
