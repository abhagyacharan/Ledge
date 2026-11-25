import { Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { dashButton } from "@/components/dash/dash-button";
import { PageTitle } from "@/components/dash/page-title";
import { EmptyState } from "@/components/shell/empty-state";
import { cn } from "@/lib/utils";
import { agoWords, draftStepShort } from "@/modules/planner/components/plans/home-ago";
import { HomeDrafts } from "@/modules/planner/components/plans/home-drafts";
import { HomeEmpty, PLANNER_OFF } from "@/modules/planner/components/plans/home-empty";
import { HomeTodayCard } from "@/modules/planner/components/plans/home-today-card";
import { NewPlanShortcut } from "@/modules/planner/components/plans/new-plan-shortcut";
import { PlanCard } from "@/modules/planner/components/plans/plan-card";
import { PlansFilter, toHomeFilter } from "@/modules/planner/components/plans/plans-filter";
import { draftStepText, FILTER_LABELS, parseFilter } from "@/modules/planner/plan-view";
import { TaskDrawerHost } from "@/modules/todos/components/task-drawer-host";
import { loadDateContext } from "@/modules/todos/date-context";
import { getTodayAcrossPlans, listPlans } from "@/server/data/plans";
import { plannerAvailable } from "@/server/planner";
import { requireUser } from "@/server/session";

export const metadata: Metadata = { title: "Plans" };

const EMPTY = {
  done: "A plan you finish moves here.",
  archived: "Archived plans keep their history here.",
} as const;

/**
 * Plans home (screens 10a, 10b, 10c): today's tasks from every plan first, then a card per plan
 * with its status in words and a thin timeline, drafts folded into one quiet row, and the
 * Active, Done and Archived chips. The filter lives in the URL (`?status=`). Plans lives inside
 * Tasks, so the phone back link goes to Tasks.
 */
export default async function PlansPage({ searchParams }: PageProps<"/plans">) {
  const { userId } = await requireUser();
  const [{ status, task }, { ctx }, plans, across] = await Promise.all([
    searchParams,
    loadDateContext(userId),
    listPlans(userId),
    getTodayAcrossPlans(userId),
  ]);
  const filter = toHomeFilter(parseFilter(status));
  const available = plannerAvailable();
  const now = new Date();

  const drafts = plans.filter((p) => p.status === "draft");
  const counts = {
    active: plans.filter((p) => p.status === "active").length,
    done: plans.filter((p) => p.status === "done").length,
    archived: plans.filter((p) => p.status === "archived").length,
  };
  const shown = plans.filter((p) => p.status === filter);
  const none = plans.length === 0;

  return (
    <div className="dash mx-auto max-w-[880px]">
      <NewPlanShortcut enabled={available} />
      <PageTitle
        back={{ href: "/tasks", label: "Tasks" }}
        title="Plans"
        action={
          available ? (
            <Link
              href="/plans/new"
              aria-keyshortcuts="n"
              className={cn(dashButton(), "h-11 gap-2 px-4 md:h-11 md:px-[18px]")}
            >
              <Plus aria-hidden />
              New plan
              <kbd
                aria-hidden
                className="hidden rounded-[5px] px-1.5 py-0.5 font-mono text-[11px] font-medium opacity-80 shadow-[inset_0_0_0_1px_currentColor] md:inline"
              >
                N
              </kbd>
            </Link>
          ) : (
            <span
              aria-disabled="true"
              className={cn(dashButton(), "h-11 gap-2 px-4 opacity-50 md:h-11")}
            >
              <Plus aria-hidden />
              New plan
            </span>
          )
        }
      />
      <p className="-mt-3 mb-5 hidden text-sm text-dash-ink-soft md:block">
        Goals turned into tasks. Their tasks also show in Today and Upcoming.
      </p>

      {!available && !none ? (
        <div role="note" className="mb-4 flex flex-col gap-1 text-[13px] text-dash-ink-soft">
          <p>{PLANNER_OFF} Your plans and their tasks still work.</p>
          <p>
            Add more tasks and Ask Ledge to change this are off too. Reschedule, Mark done and
            editing tasks by hand all still work.
          </p>
        </div>
      ) : null}

      {none ? (
        <HomeEmpty available={available} />
      ) : (
        <div className="flex flex-col gap-4">
          {filter === "active" && counts.active > 0 ? (
            <HomeTodayCard today={across} ctx={ctx} />
          ) : null}
          {filter === "active" && drafts.length > 0 ? (
            <HomeDrafts
              drafts={drafts.map((d) => ({
                id: d.id,
                title: d.title,
                stepText: draftStepShort(draftStepText(d)),
                ago: agoWords(d.updatedAt, now),
              }))}
            />
          ) : null}
          <PlansFilter current={filter} counts={counts} />
          {/* grid-cols-1 is minmax(0, 1fr): a long word in a card wraps instead of widening it. */}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 md:gap-4">
            {shown.map((p) => (
              <PlanCard key={p.id} plan={p} today={ctx.today} locale={ctx.locale} />
            ))}
            {filter === "active" && available && counts.active > 0 ? (
              <Link
                href="/plans/new"
                className="hidden min-h-[168px] flex-col items-center justify-center gap-2.5 rounded-3xl border border-dashed border-dash-edge text-sm font-medium text-dash-ink-soft outline-none transition-colors duration-150 hover:bg-dash-well/60 focus-visible:shadow-[0_0_0_2px_var(--background),0_0_0_4px_var(--dash-ink)] md:flex"
              >
                <span
                  aria-hidden
                  className="grid size-11 place-items-center rounded-full bg-dash-well text-dash-ink"
                >
                  <Plus className="size-[18px]" />
                </span>
                Plan another goal
              </Link>
            ) : null}
          </div>
          {shown.length === 0 ? (
            <div className="rounded-2xl border border-dash-edge bg-dash-card shadow-(--dash-card-shadow)">
              <EmptyState
                title={`Nothing in ${FILTER_LABELS[filter]}`}
                hint={filter === "active" ? "Plan a goal and it shows up here." : EMPTY[filter]}
              />
            </div>
          ) : null}
        </div>
      )}

      <TaskDrawerHost
        userId={userId}
        taskParam={typeof task === "string" ? task : undefined}
        ctx={ctx}
      />
    </div>
  );
}
