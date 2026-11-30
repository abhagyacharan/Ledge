import { ChevronLeft, ChevronRight, Diamond } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { daysBetween, formatDate, formatRowDay, todayIn } from "@/lib/dates";
import { loadDateContext } from "@/modules/todos/date-context";
import { ListMenu } from "@/modules/todos/components/list-header";
import { TaskDrawerHost } from "@/modules/todos/components/task-drawer-host";
import { getPlanAiUsage } from "@/server/data/ai-usage";
import { countCutTasks, getDoneRounds } from "@/server/data/plan-page";
import { getPlanTasks, type PlanRecord } from "@/server/data/plans";
import { getUserSettings } from "@/server/data/settings";
import type { List } from "@/server/db/schema";
import { getListTasks, type TaskRow } from "@/server/data/tasks";
import { plannerAvailable } from "@/server/planner";
import { parseEstimateLine } from "../../estimate";
import {
  applyListView,
  finishLine,
  inDaysWords,
  nextStepsSuggestion,
  phaseEndsWith,
  phaseState,
  shortRange,
  weekBounds,
  type ListView,
} from "../../plan-page";
import {
  doneRoundDates,
  healthWords,
  overdueTasks,
  overWords,
  practiceStreak,
  previewReschedule,
  previewWords,
  summarizePlan,
  timelineModel,
  upNextWords,
  minutesWords,
  weekWords,
  type StatusTask,
} from "../../plan-status";
import { phasePrefix } from "../../phase-label";
import {
  daysLeftText,
  lengthWords,
  planAiLine,
  progressLine,
  timeWords,
  toldRows,
} from "../../plan-view";
import { PlanTimeline } from "../shared/plan-timeline";
import { StatusPill } from "../shared/status-pill";
import { BehindBanner } from "./behind-banner";
import {
  AddMoreRow,
  AddMoreSuggestion,
  ArchivedNote,
  FinishCard,
  MarkDoneCard,
} from "./plan-cards";
import { PlanMenu } from "./plan-menu";
import { PlanResources } from "./plan-resources";
import { PlanTasks, type PhaseInfo } from "./plan-tasks";
import { PlanWhy } from "./plan-told";
import { PlanViewMenu } from "./plan-view-menu";
import { ProgressRing } from "./progress-ring";
import { UpNextCard } from "./up-next";

const crumb =
  "inline-flex h-11 items-center rounded-full px-1.5 text-[13px] font-medium text-dash-ink-soft outline-none transition-colors duration-150 hover:text-dash-ink focus-visible:ring-3 focus-visible:ring-ring/50";

/**
 * A plan's page (docs/specs/plans-redesign.md §6, screens 10l, 10m, 10n, 10o, 10r, 10v). One page
 * for two addresses: `/plans/[id]` and the plan's own list `/lists/[id]` (`variant`). From top to
 * bottom: the header with the status in words and the why line, the timeline, Up next today (or
 * the finish card), the behind banner, the phases, Add more tasks and the resources. From 1200px
 * `/plans/[id]` adds a sticky summary column; opening a task docks the detail where that column is.
 * The page's own list also has the View button (state in the URL, read here).
 */
export async function PlanPageView({
  userId,
  plan,
  taskParam,
  variant,
  view,
  list,
}: {
  userId: string;
  plan: PlanRecord;
  taskParam: string | undefined;
  variant: "plans" | "list";
  view: ListView;
  /** The plan's own list (variant "list"): gives the page the list's menu and inline add. */
  list?: List;
}) {
  const [{ ctx }, settings, planTasks, usage] = await Promise.all([
    loadDateContext(userId),
    getUserSettings(userId),
    getPlanTasks(userId, plan.id),
    getPlanAiUsage(userId, plan.id),
  ]);
  const { today } = ctx;
  const tasks = planTasks as TaskRow[];
  const status = plan.status as "active" | "done" | "archived";
  const active = status === "active";
  const available = plannerAvailable();
  const fmt = (iso: string) => formatRowDay(iso, today, ctx.locale);

  // Tasks someone added to the plan's own list by hand are shown too, in an "Other" group.
  let shownTasks = tasks;
  if (variant === "list" && plan.listId) {
    const own = new Set(tasks.map((t) => t.id));
    const inList = await getListTasks(userId, plan.listId);
    const extraTop = inList.filter((t) => !t.planId && t.parentId === null && !own.has(t.id));
    const extraIds = new Set(extraTop.map((t) => t.id));
    shownTasks = [
      ...tasks,
      ...extraTop,
      ...inList.filter((t) => t.parentId !== null && extraIds.has(t.parentId)),
    ];
  }
  const filtered = view.group !== "phase" || view.onlyThisWeek;
  const viewTasks =
    variant === "list" && filtered
      ? applyListView(shownTasks, view, weekBounds(today, ctx.weekStartsOn))
      : shownTasks;

  const top = tasks.filter((t) => t.parentId === null);
  const done = top.filter((t) => t.status === "done").length;
  const total = top.length;
  const open = top.filter((t) => t.status === "open");
  const daysLeft = plan.endDate ? daysBetween(today, plan.endDate) : null;
  const summary = summarizePlan({
    startDate: plan.startDate,
    endDate: plan.endDate,
    phases: plan.phases,
    basics: plan.basics,
    tasks,
    today,
  });
  const health = active ? summary.health : null;
  const percent = total > 0 ? Math.round((done / total) * 100) : 0;
  const finishedOn = plan.completedAt
    ? formatDate(todayIn(settings.timezone, plan.completedAt), ctx.locale)
    : null;
  const menuPlan = {
    id: plan.id,
    title: plan.title,
    status,
    endDate: plan.endDate,
    taskCount: total,
    doneCount: done,
    aboutLine: [
      `Made ${fmt(todayIn(settings.timezone, plan.createdAt))}`,
      usage.requests > 0 ? planAiLine(usage, settings.usdToInr) : "No AI requests",
    ].join(" · "),
  };
  const openTasks = open.map((t) => ({
    id: t.id,
    title: t.title,
    dueDate: t.dueDate,
    recurrenceUntil: t.recurrenceUntil,
  }));
  const told = toldRows(
    plan.basics ? { length: lengthWords(plan.basics, fmt), time: timeWords(plan.basics) } : null,
    plan.answers,
  );
  const whyLine = plan.summary.trim() || shorten(plan.goal, 140);
  const minutesLine = plan.basics ? timeWords(plan.basics) : null;
  const range =
    plan.startDate && plan.endDate ? `${fmt(plan.startDate)} – ${fmt(plan.endDate)}` : null;

  // Phases.
  const currentId = summary.currentPhaseId;
  const phaseInfos: PhaseInfo[] = plan.phases.map((p) => {
    const mine = tasks.filter((t) => t.planPhase === p.id);
    return {
      id: p.id,
      prefix:
        plan.startDate && plan.endDate ? phasePrefix(p, plan.startDate, plan.endDate) : "Phase",
      name: p.name,
      range: shortRange(p.startDate, p.endDate, ctx.locale),
      state: phaseState(p, mine, currentId, today),
      endsWith: phaseEndsWith(mine, plan.milestoneTaskIds),
    };
  });

  // The timeline (active plans).
  const milestones = tasks
    .filter((t) => plan.milestoneTaskIds.includes(t.id))
    .map((t) => ({ title: t.title, dueDate: t.dueDate, done: t.status === "done" }));
  const timeline =
    active && plan.startDate && plan.endDate && plan.phases.length > 0
      ? timelineModel({
          phases: plan.phases,
          startDate: plan.startDate,
          endDate: plan.endDate,
          today,
          milestones,
          formatDate: fmt,
        })
      : null;

  // Up next.
  const up = summary.upNext;
  const dueAfter = open
    .filter((t) => t.dueDate && t.dueDate > today)
    .sort((a, b) => (a.dueDate ?? "").localeCompare(b.dueDate ?? ""))[0];
  const firstUnestimated = up.tasks.find((t) => parseEstimateLine(t.notes).minutes === null);
  const asideMinutes =
    up.tasks.length > 0 && up.budget !== null && !up.noEstimates
      ? `${up.minutes} of ${up.budget} min`
      : null;

  // The behind banner.
  const behind = health?.kind === "behind" ? health : null;
  const shiftDays = Math.max(1, summary.suggestedShiftDays);
  const preview = behind
    ? previewReschedule(
        { mode: "shift", days: shiftDays },
        {
          today,
          endDate: plan.endDate,
          tasks,
          milestoneTaskIds: plan.milestoneTaskIds,
        },
      )
    : null;

  const suggestion =
    active && available
      ? nextStepsSuggestion({
          phases: plan.phases,
          tasks,
          currentId,
          startDate: plan.startDate,
          endDate: plan.endDate,
        })
      : null;

  // A finished plan's streak: its repeating practice task, one square a day it was due.
  let streak = null;
  let cut = 0;
  if (status === "done") {
    cut = await countCutTasks(userId, plan.id);
    const practice = top.find((t) => t.recurrenceRule);
    if (practice?.recurrenceRule && plan.startDate && plan.endDate) {
      const rounds = await getDoneRounds(userId, [practice.id]);
      const copies = rounds.map((r): StatusTask => ({
        ...(practice as StatusTask),
        id: `${practice.id}:${r.dueDate}`,
        status: "done",
        dueDate: r.dueDate,
        recurrenceOriginId: practice.id,
      }));
      const finishDay = plan.completedAt
        ? todayIn(settings.timezone, plan.completedAt)
        : plan.endDate;
      streak = practiceStreak({
        rule: practice.recurrenceRule,
        from: plan.startDate,
        to: finishDay < plan.endDate ? finishDay : plan.endDate,
        doneDates: doneRoundDates(practice as StatusTask, copies),
      });
    }
  }

  const taskOpen = typeof taskParam === "string" && taskParam.length > 0;
  const showSide = variant === "plans" && !taskOpen && status !== "archived";
  const week = summary.week;
  const thisWeek = summary.thisWeek;
  const nextMilestones = milestones
    .filter((m) => m.dueDate)
    .sort((a, b) => (a.dueDate ?? "").localeCompare(b.dueDate ?? ""));

  const upNextBlock =
    status === "done" ? (
      <FinishCard
        planId={plan.id}
        title={plan.title}
        finishedOn={finishedOn}
        resultLine={finishLine(done, total, cut)}
        streak={streak}
      />
    ) : active ? (
      total > 0 && done === total ? (
        <MarkDoneCard planId={plan.id} title={plan.title} />
      ) : (
        <UpNextCard
          tasks={up.tasks}
          all={tasks}
          timeLine={upNextWords(up)}
          noEstimates={up.noEstimates}
          firstUnestimatedId={firstUnestimated?.id ?? null}
          nextTask={
            dueAfter?.dueDate
              ? { title: dueAfter.title, when: inDaysWords(dueAfter.dueDate, today) }
              : null
          }
          ctx={ctx}
          asideMinutes={asideMinutes}
        />
      )
    ) : (
      <ArchivedNote
        planId={plan.id}
        line={`${done} of ${total} done · archived ${fmt(todayIn(settings.timezone, plan.updatedAt))} · its tasks are still in your lists`}
      />
    );

  const back =
    variant === "list" ? { href: "/tasks", label: "Tasks" } : { href: "/plans", label: "Plans" };

  return (
    <div className="dash">
      <header className="mb-4 flex flex-col md:mb-5">
        <Link href={back.href} className={cn(crumb, "-ml-2 w-fit gap-1 pr-3 pl-1.5 md:hidden")}>
          <ChevronLeft aria-hidden className="size-4" />
          {back.label}
        </Link>
        <nav aria-label="Breadcrumb" className="-ml-1.5 hidden items-center md:flex">
          <Link href="/tasks" className={crumb}>
            Tasks
          </Link>
          <ChevronRight aria-hidden className="size-3.5 text-dash-ink-soft" />
          <Link href="/plans" className={crumb}>
            Plans
          </Link>
          {variant === "list" ? (
            <>
              <ChevronRight aria-hidden className="size-3.5 text-dash-ink-soft" />
              <span aria-current="page" className="px-1.5 text-[13px] font-medium text-dash-ink">
                {plan.title}
              </span>
            </>
          ) : null}
        </nav>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="font-display text-[32px] leading-[1.1] font-semibold tracking-[-0.015em] break-words text-dash-ink md:text-[40px] md:tracking-[-0.02em]">
              {plan.title}
            </h1>
            <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1.5">
              <StatusPill status={plan.status} health={health} />
              <p className="font-mono text-xs font-medium text-dash-ink-soft">
                <span className={cn(showSide && "min-[1200px]:hidden")}>
                  {progressLine(done, total, daysLeft, { finished: !active })}
                </span>
                {range ? (
                  <span className="hidden md:inline">
                    <span className={cn("hidden", !showSide && "md:inline")}> · </span>
                    {range}
                    {minutesLine && active ? ` · ${minutesLine}` : ""}
                  </span>
                ) : null}
              </p>
            </div>
            {health ? <span className="sr-only">{healthWords(health)}</span> : null}
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {variant === "list" && list ? (
              <ListMenu
                list={list}
                taskCount={shownTasks.filter((t) => t.parentId === null).length}
              />
            ) : null}
            <PlanMenu
              plan={menuPlan}
              openTasks={openTasks}
              tasks={tasks}
              milestoneTaskIds={plan.milestoneTaskIds}
              ctx={ctx}
            />
          </div>
        </div>
        <PlanWhy
          line={whyLine}
          goal={plan.goal}
          rows={told}
          className={cn("mt-3", showSide && "min-[1200px]:hidden")}
        />
      </header>

      <div
        className={cn(
          "grid gap-3 md:gap-4",
          showSide && "min-[1200px]:grid-cols-[minmax(0,1fr)_360px] min-[1200px]:gap-6",
        )}
      >
        <div className="flex min-w-0 flex-col gap-3 md:gap-4">
          {timeline ? (
            <section
              aria-label="Timeline"
              className="rounded-2xl border border-dash-edge bg-dash-card px-4 pt-4 pb-3 shadow-(--dash-card-shadow) md:px-5"
            >
              <PlanTimeline model={timeline} hereLabel={`Today · ${fmt(today)}`} />
            </section>
          ) : null}

          {upNextBlock}

          {behind && preview ? (
            <BehindBanner
              plan={menuPlan}
              overdueIds={overdueTasks(tasks, today).map((t) => t.id)}
              days={shiftDays}
              previewLine={previewWords(preview, fmt)}
              moveCount={preview.moved}
              openTasks={openTasks}
              tasks={tasks}
              milestoneTaskIds={plan.milestoneTaskIds}
              ctx={ctx}
            />
          ) : null}

          {suggestion ? (
            <AddMoreSuggestion
              planId={plan.id}
              phaseId={suggestion.phaseId}
              line={suggestion.line}
            />
          ) : null}

          {variant === "list" ? (
            <div className="flex flex-wrap items-center gap-2">
              <PlanViewMenu view={view} />
            </div>
          ) : null}

          <PlanTasks
            phases={phaseInfos}
            tasks={viewTasks}
            milestoneIds={plan.milestoneTaskIds}
            ctx={ctx}
            folding={active}
            mode={variant === "list" ? view.group : "phase"}
            showDone={variant === "list" && view.showDone}
            listId={variant === "list" ? list?.id : undefined}
            listName={variant === "list" ? list?.name : undefined}
          />

          {active ? <AddMoreRow planId={plan.id} available={available} /> : null}

          <PlanResources
            planId={plan.id}
            resources={plan.resources}
            className={cn(showSide && "min-[1200px]:hidden")}
          />
        </div>

        {showSide ? (
          <aside aria-label="Plan summary" className="hidden min-[1200px]:block">
            <div className="sticky top-6 flex flex-col gap-4">
              <section
                aria-label="Progress"
                className="flex items-center gap-4 rounded-2xl border border-dash-edge bg-dash-card p-4 shadow-(--dash-card-shadow)"
              >
                <ProgressRing percent={percent} accent={active} size="lg" />
                <div className="min-w-0">
                  <p className="font-display text-[26px] leading-none font-semibold text-dash-ink">
                    {done} of {total}
                  </p>
                  <p className="mt-1.5 font-mono text-xs font-medium text-dash-ink-soft">
                    {[
                      active ? daysLeftText(daysLeft) : null,
                      week && active ? weekWords(week).toLowerCase() : null,
                    ]
                      .filter(Boolean)
                      .join(" · ") || "Finished"}
                  </p>
                </div>
              </section>

              {nextMilestones.length > 0 ? (
                <section
                  aria-labelledby="side-milestones"
                  className="rounded-2xl border border-dash-edge bg-dash-card p-4 shadow-(--dash-card-shadow)"
                >
                  <h2 id="side-milestones" className="mb-2 text-[13px] font-semibold">
                    Milestones
                  </h2>
                  <ul className="flex flex-col gap-2">
                    {nextMilestones.map((m) => (
                      <li key={m.title + m.dueDate} className="flex items-start gap-2 text-[13px]">
                        <Diamond
                          aria-hidden
                          className={cn("mt-0.5 size-3.5 shrink-0", m.done && "fill-dash-ink")}
                          strokeWidth={2}
                        />
                        <span className="min-w-0 flex-1 break-words">
                          {m.title}
                          {m.done ? <span className="sr-only"> (done)</span> : null}
                        </span>
                        <span className="shrink-0 font-mono text-xs text-dash-ink-soft">
                          {m.dueDate ? fmt(m.dueDate) : ""}
                        </span>
                      </li>
                    ))}
                  </ul>
                </section>
              ) : null}

              {thisWeek && active ? (
                <section
                  aria-labelledby="side-week"
                  className="rounded-2xl border border-dash-edge bg-dash-card p-4 shadow-(--dash-card-shadow)"
                >
                  <h2 id="side-week" className="mb-1.5 text-[13px] font-semibold">
                    This week
                  </h2>
                  <p className="font-mono text-[13px] font-medium">
                    {minutesWords(thisWeek.minutes)} of {minutesWords(thisWeek.budget)}
                  </p>
                  <div
                    role="img"
                    aria-label={`${thisWeek.minutes} of ${thisWeek.budget} minutes planned this week`}
                    className={cn(
                      "mt-2 h-2 overflow-hidden rounded-[4px] bg-dash-track",
                      thisWeek.over > 0 && "ring-1 ring-dash-ink",
                    )}
                  >
                    <div
                      className="h-full bg-dash-ink"
                      style={{
                        width: `${Math.min(100, thisWeek.budget > 0 ? (thisWeek.minutes / thisWeek.budget) * 100 : 0)}%`,
                      }}
                    />
                  </div>
                  {overWords(thisWeek) ? (
                    <p className="mt-1.5 text-xs font-medium text-dash-ink">
                      {overWords(thisWeek)}
                    </p>
                  ) : null}
                  {thisWeek.unestimated > 0 ? (
                    <p className="mt-1 text-xs text-dash-ink-soft">
                      {thisWeek.unestimated} without an estimate
                    </p>
                  ) : null}
                </section>
              ) : null}

              <PlanResources planId={plan.id} resources={plan.resources} />

              <section
                aria-labelledby="side-why"
                className="rounded-2xl border border-dash-edge bg-dash-card p-4 shadow-(--dash-card-shadow)"
              >
                <h2 id="side-why" className="mb-1.5 text-[13px] font-semibold">
                  Why
                </h2>
                <PlanWhy line={whyLine} goal={plan.goal} rows={told} />
              </section>
            </div>
          </aside>
        ) : null}
      </div>

      <TaskDrawerHost userId={userId} taskParam={taskParam} ctx={ctx} />
    </div>
  );
}

function shorten(text: string, max: number): string {
  const t = text.trim().replace(/\s+/g, " ");
  return t.length > max ? `${t.slice(0, max - 1).trimEnd()}…` : t;
}
