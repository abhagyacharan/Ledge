import { addDaysIso, daysBetween, isoWeekday } from "@/lib/dates";
import { parseRule, upcomingOccurrences, WEEKDAYS, type Rule } from "@/lib/recurrence";
import { parseEstimateLine } from "./estimate";
import { phasePrefix } from "./phase-label";
import { makeDateMapper, newEndDate, type Schedule } from "./reschedule";
import { ruleForRepeat } from "./resolve";
import {
  isWeekdaysOnly,
  minutesPerPlanDay,
  type DraftPlan,
  type PlanBasics,
  type PlanPhase,
} from "./schema";

/**
 * A plan's state in words and numbers (docs/specs/plans-redesign.md §2): Behind by n, Ends today or
 * On track; week n of m; the current phase; where today sits on the timeline; Up next with its
 * minutes against the time a day; this week's load against the weekly budget; the streak of a
 * finished plan's practice; and what a reschedule would do. Pure, no AI, no server code: the
 * pages pass in the plan's tasks as `getPlanTasks` returns them (top-level and subtasks).
 */

/** The task fields the maths reads. Structural, so plain task rows fit. */
export type StatusTask = {
  id: string;
  title: string;
  parentId: string | null;
  status: "open" | "done";
  dueDate: string | null;
  dueTime?: string | null;
  priority?: number;
  notes: string | null;
  planPhase: string | null;
  recurrenceRule: string | null;
  recurrenceUntil?: string | null;
  recurrenceMode?: "fixed" | "after_completion";
  /** Set on the finished copy a repeat leaves behind each round. */
  recurrenceOriginId: string | null;
};

/** The basics fields the maths reads. */
type BasicsLike = Pick<PlanBasics, "minutesPerDay" | "weekdaysOnly">;

/** Top-level tasks that are the plan's own work: subtasks and a repeat's finished copies left out. */
const ownTasks = <T extends StatusTask>(tasks: T[]): T[] =>
  tasks.filter((t) => t.parentId === null && t.recurrenceOriginId === null);

/** Open own tasks dated before today: a repeating task counts once (its open original). */
export function overdueTasks<T extends StatusTask>(tasks: T[], today: string): T[] {
  return ownTasks(tasks).filter(
    (t) => t.status === "open" && t.dueDate !== null && t.dueDate < today,
  );
}

// ---------------------------------------------------------------------------------------------
// Status

export type PlanHealth =
  { kind: "behind"; overdue: number } | { kind: "ends_today" } | { kind: "on_track" };

/** Behind by n (n overdue), else Ends today (the last day is today), else On track. */
export function planHealth(input: {
  endDate: string | null;
  tasks: StatusTask[];
  today: string;
}): PlanHealth {
  const overdue = overdueTasks(input.tasks, input.today).length;
  if (overdue > 0) return { kind: "behind", overdue };
  if (input.endDate === input.today) return { kind: "ends_today" };
  return { kind: "on_track" };
}

/** "Behind by 3", "Ends today", "On track". */
export function healthWords(health: PlanHealth): string {
  switch (health.kind) {
    case "behind":
      return `Behind by ${health.overdue}`;
    case "ends_today":
      return "Ends today";
    case "on_track":
      return "On track";
  }
}

// ---------------------------------------------------------------------------------------------
// Time: week n of m, you are here, the current phase

/**
 * Week n of m. Weeks are 7 days from the first day, and a short tail joins the last week, the same
 * way the phase labels count ("Week 4" for days 22 to 30 of a 30-day plan). Before the plan starts
 * it is week 1; after it ends, the last week. Null without dates.
 */
export function planWeek(
  startDate: string | null,
  endDate: string | null,
  today: string,
): { week: number; weeks: number } | null {
  if (!startDate || !endDate || endDate < startDate) return null;
  const weeks = weekCount(startDate, endDate);
  const offset = Math.max(0, daysBetween(startDate, today));
  return { week: Math.min(weeks, Math.floor(offset / 7) + 1), weeks };
}

/** "Week 2 of 4" */
export function weekWords(week: { week: number; weeks: number }): string {
  return `Week ${week.week} of ${week.weeks}`;
}

function weekCount(startDate: string, endDate: string): number {
  return Math.max(1, Math.round((daysBetween(startDate, endDate) + 1) / 7));
}

/**
 * Where today sits along the plan, 0 to 100 (the timeline's "you are here" tick): the middle of
 * today's day, so the first day is just past 0 and the last just short of 100. 0 before the plan,
 * 100 after it.
 */
export function herePercent(startDate: string, endDate: string, today: string): number {
  if (today < startDate) return 0;
  if (today > endDate) return 100;
  const days = daysBetween(startDate, endDate) + 1;
  const raw = ((daysBetween(startDate, today) + 0.5) / days) * 100;
  return Math.round(raw * 10) / 10;
}

/**
 * The phase now: the one whose dates hold today, otherwise the first with open tasks, otherwise
 * the last one (everything is done). Null with no phases.
 */
export function currentPhaseId(
  phases: PlanPhase[],
  tasks: StatusTask[],
  today: string,
): string | null {
  if (phases.length === 0) return null;
  const holding = phases.find((p) => today >= p.startDate && today <= p.endDate);
  if (holding) return holding.id;
  const open = ownTasks(tasks).filter((t) => t.status === "open");
  const withOpen = phases.find((p) => open.some((t) => t.planPhase === p.id));
  return (withOpen ?? phases[phases.length - 1]).id;
}

// ---------------------------------------------------------------------------------------------
// Minutes

/** "40 min", "1 h", "2 h 45". */
export function minutesWords(minutes: number): string {
  const m = Math.max(0, Math.round(minutes));
  if (m < 60) return `${m} min`;
  const hours = Math.floor(m / 60);
  const rest = m % 60;
  return rest === 0 ? `${hours} h` : `${hours} h ${rest}`;
}

const estimateOf = (task: Pick<StatusTask, "notes">) => parseEstimateLine(task.notes).minutes;

// ---------------------------------------------------------------------------------------------
// Up next

export type UpNext<T> = {
  /** Today's and overdue open tasks of the plan: overdue first, then by time and priority. */
  tasks: T[];
  /** Minutes of the tasks that have an estimate. */
  minutes: number;
  /** How many have an estimate, and how many do not. */
  estimated: number;
  unestimated: number;
  /** The time a day from the basics, or null without basics. */
  budget: number | null;
  /** Minutes over the day's time (0 when within it or unknown). */
  over: number;
  /** True when there are tasks but none has an estimate: today can't be checked (10v). */
  noEstimates: boolean;
};

export function upNext<T extends StatusTask>(
  tasks: T[],
  today: string,
  basics: BasicsLike | null,
): UpNext<T> {
  const due = ownTasks(tasks)
    .filter((t) => t.status === "open" && t.dueDate !== null && t.dueDate <= today)
    .sort(
      (a, b) =>
        (a.dueDate ?? "").localeCompare(b.dueDate ?? "") ||
        (a.dueTime ?? "99:99").localeCompare(b.dueTime ?? "99:99") ||
        (b.priority ?? 0) - (a.priority ?? 0),
    );
  let minutes = 0;
  let estimated = 0;
  for (const t of due) {
    const m = estimateOf(t);
    if (m !== null) {
      minutes += m;
      estimated += 1;
    }
  }
  const budget = basics ? minutesPerPlanDay(basics) : null;
  return {
    tasks: due,
    minutes,
    estimated,
    unestimated: due.length - estimated,
    budget,
    over: budget !== null ? Math.max(0, minutes - budget) : 0,
    noEstimates: due.length > 0 && estimated === 0,
  };
}

/**
 * Up next's time line: "60 of 30 min today · over by 30 min", "20 of 30 min today", the no
 * estimates sentence (10v), or null when there is nothing due or no time to compare with.
 */
export function upNextWords(next: UpNext<unknown>): string | null {
  if (next.tasks.length === 0) return null;
  if (next.noEstimates) {
    return "These tasks have no estimates, so Ledge can't check today against your time.";
  }
  if (next.budget === null) return `About ${minutesWords(next.minutes)} today`;
  const line = `${next.minutes} of ${next.budget} min today`;
  return next.over > 0 ? `${line} · over by ${minutesWords(next.over)}` : line;
}

// ---------------------------------------------------------------------------------------------
// Load: minutes per plan week against the weekly budget

/** One thing that takes time: a dated task, its estimate, and its repeat rule (stored text). */
export type LoadItem = {
  dueDate: string | null;
  minutes: number | null;
  rule: string | null;
  until: string | null;
};

/** A saved task as a load item: a repeat's finished copy counts as a one-off on its round's day. */
export function loadItemOf(task: StatusTask): LoadItem {
  const repeats =
    task.recurrenceRule !== null &&
    task.recurrenceOriginId === null &&
    task.status === "open" &&
    (task.recurrenceMode ?? "fixed") === "fixed";
  return {
    dueDate: task.dueDate,
    minutes: estimateOf(task),
    rule: repeats ? task.recurrenceRule : null,
    until: repeats ? (task.recurrenceUntil ?? null) : null,
  };
}

/** The days an item falls on from `from` to `to`: its date, then its repeat's next dates. */
function itemDates(item: LoadItem, from: string, to: string): string[] {
  if (!item.dueDate) return [];
  const dates = item.dueDate >= from && item.dueDate <= to ? [item.dueDate] : [];
  const rule = item.rule ? parseRule(item.rule) : null;
  if (rule) {
    dates.push(
      ...upcomingOccurrences({
        rule,
        mode: "fixed",
        dueDate: item.dueDate,
        until: item.until,
        from,
        to,
      }),
    );
  }
  return dates;
}

/** Whether a day is one the plan uses (weekdays only, weekends only, or every day). */
export function isPlanDay(date: string, basics: BasicsLike): boolean {
  const day = isoWeekday(date);
  if (basics.minutesPerDay === "weekends") return day >= 6;
  if (isWeekdaysOnly(basics)) return day <= 5;
  return true;
}

export type WeekLoad = {
  /** 1-based plan week. */
  week: number;
  from: string;
  to: string;
  /** Planned minutes (tasks with an estimate, a repeat counted on each of its days). */
  minutes: number;
  /** Dated work in the week with no estimate. */
  unestimated: number;
  /** Minutes a day times the plan days in this week. */
  budget: number;
  /** Minutes over the budget (0 when within it). */
  over: number;
};

/**
 * Minutes per plan week against the budget (the review's load strip, and "this week" on a plan's
 * page). Weeks run 7 days from the first day, with a short tail joined to the last week, as the
 * phase labels count; each week's budget counts its own plan days.
 */
export function weeklyLoad(
  items: LoadItem[],
  startDate: string,
  endDate: string,
  basics: BasicsLike,
): WeekLoad[] {
  if (endDate < startDate) return [];
  const weeks = weekCount(startDate, endDate);
  const perDay = minutesPerPlanDay(basics);
  const out: WeekLoad[] = [];
  for (let w = 1; w <= weeks; w++) {
    const from = addDaysIso(startDate, (w - 1) * 7);
    const to = w === weeks ? endDate : addDaysIso(from, 6);
    let planDays = 0;
    for (let d = from; d <= to; d = addDaysIso(d, 1)) if (isPlanDay(d, basics)) planDays += 1;
    let minutes = 0;
    let unestimated = 0;
    for (const item of items) {
      const count = itemDates(item, from, to).length;
      if (count === 0) continue;
      if (item.minutes === null) unestimated += count;
      else minutes += item.minutes * count;
    }
    const budget = planDays * perDay;
    out.push({
      week: w,
      from,
      to,
      minutes,
      unestimated,
      budget,
      over: Math.max(0, minutes - budget),
    });
  }
  return out;
}

/** The load strip of a draft: its kept tasks (not cut), repeats on each of their days. */
export function draftWeeklyLoad(
  draft: Pick<DraftPlan, "tasks" | "startDate" | "endDate">,
  basics: BasicsLike,
): WeekLoad[] {
  const items: LoadItem[] = draft.tasks
    .filter((t) => !t.cut)
    .map((t) => ({
      dueDate: t.dueDate,
      minutes: t.estimateMinutes,
      rule: t.dueDate ? ruleForRepeat(t.repeat, t.dueDate) : null,
      until: t.repeat === "none" ? null : (t.repeatUntil ?? draft.endDate),
    }));
  return weeklyLoad(items, draft.startDate, draft.endDate, basics);
}

/** This week's load on a saved plan: the plan week that holds today, or null outside the plan. */
export function thisWeekLoad(
  tasks: StatusTask[],
  startDate: string | null,
  endDate: string | null,
  today: string,
  basics: BasicsLike | null,
): WeekLoad | null {
  if (!startDate || !endDate || !basics || today < startDate || today > endDate) return null;
  const items = tasks.filter((t) => t.parentId === null).map(loadItemOf);
  return (
    weeklyLoad(items, startDate, endDate, basics).find((w) => today >= w.from && today <= w.to) ??
    null
  );
}

/** "Over by 40 min" for a week over its budget, else null. */
export function overWords(week: Pick<WeekLoad, "over">): string | null {
  return week.over > 0 ? `Over by ${minutesWords(week.over)}` : null;
}

// ---------------------------------------------------------------------------------------------
// The streak (a finished plan's practice task)

export type Streak = {
  /** One square per day it was due, in order; `done` when a round was finished on it. */
  days: { date: string; done: boolean }[];
  done: number;
  due: number;
  /** "weekdays", "days", "weeks" or "times" (the words' last word). */
  unit: string;
  /** "Practised on 15 of 20 weekdays" */
  words: string;
};

const MAX_STREAK_DAYS = 400;

function streakUnit(rule: Rule): string {
  if (rule.freq === "daily") return rule.interval === 1 ? "days" : "times";
  if (rule.freq === "weekly") {
    const weekdays = WEEKDAYS.slice(0, 5);
    if (
      rule.interval === 1 &&
      rule.byDay.length === 5 &&
      weekdays.every((d) => rule.byDay.includes(d))
    ) {
      return "weekdays";
    }
    if (rule.byDay.length <= 1) return "weeks";
  }
  return "times";
}

function matchesRule(rule: Rule, date: string): boolean {
  if (rule.freq === "daily") return true;
  if (rule.freq === "weekly") {
    return rule.byDay.length === 0 || rule.byDay.includes(WEEKDAYS[isoWeekday(date) - 1]);
  }
  return false;
}

/**
 * The practice streak: the days the repeating task was due from `from` to `to` (its rule, from the
 * plan's first day to its last or the day it finished), each marked done when a finished copy of
 * it (`recurrence_origin_id`) is on that day. `doneDates` are those copies' due dates (and the
 * task's own date when its last round finished it). Null when the rule is not understood.
 */
export function practiceStreak(input: {
  rule: string;
  from: string;
  to: string;
  doneDates: string[];
}): Streak | null {
  const rule = parseRule(input.rule);
  if (!rule || input.to < input.from) return null;
  const dates = matchesRule(rule, input.from) ? [input.from] : [];
  dates.push(
    ...upcomingOccurrences({
      rule,
      mode: "fixed",
      dueDate: input.from,
      until: input.to,
      from: input.from,
      to: input.to,
    }),
  );
  const doneSet = new Set(input.doneDates);
  const days = dates.slice(0, MAX_STREAK_DAYS).map((date) => ({ date, done: doneSet.has(date) }));
  const done = days.filter((d) => d.done).length;
  const unit = streakUnit(rule);
  const verb = unit === "weeks" ? "in" : "on";
  return {
    days,
    done,
    due: days.length,
    unit,
    words: `Practised ${verb} ${done} of ${days.length} ${unit}`,
  };
}

/** The completed rounds of a repeating task among a plan's tasks: the dates for `practiceStreak`. */
export function doneRoundDates(origin: StatusTask, all: StatusTask[]): string[] {
  const dates = all
    .filter((t) => t.recurrenceOriginId === origin.id && t.status === "done" && t.dueDate)
    .map((t) => t.dueDate as string);
  // The last round finishes the task itself (no copy is left for it).
  if (origin.status === "done" && origin.dueDate) dates.push(origin.dueDate);
  return dates;
}

// ---------------------------------------------------------------------------------------------
// Rescheduling: the suggestion and its preview

/**
 * The days the behind banner suggests: the shift that moves the oldest overdue task to today.
 * 0 when nothing is overdue.
 */
export function suggestedShiftDays(tasks: StatusTask[], today: string): number {
  const oldest = overdueTasks(tasks, today).reduce<string | null>(
    (min, t) => (min === null || (t.dueDate as string) < min ? (t.dueDate as string) : min),
    null,
  );
  return oldest ? daysBetween(oldest, today) : 0;
}

export type ReschedulePreview = {
  /** Open, dated top-level tasks that would move. */
  moved: number;
  /** The plan's end before and after. */
  endDate: string | null;
  newEndDate: string | null;
  /** The next open milestone (earliest dated) and where it would land. */
  milestone: { id: string; title: string; from: string; to: string } | null;
  /** Overdue tasks, and the earliest day any of them lands on. */
  overdue: number;
  overdueLandOn: string | null;
};

/**
 * What a reschedule would do, from the same date mapping the real one uses (reschedule.ts): how
 * many tasks move, the new end, where the next milestone lands, and where the overdue ones land.
 * Done tasks never move.
 */
export function previewReschedule(
  schedule: Schedule,
  input: {
    today: string;
    endDate: string | null;
    tasks: StatusTask[];
    milestoneTaskIds: string[];
  },
): ReschedulePreview {
  const { today, endDate } = input;
  const map = makeDateMapper(schedule, today, endDate);
  const open = input.tasks.filter(
    (t) => t.parentId === null && t.status === "open" && t.dueDate !== null,
  );
  const milestones = open
    .filter((t) => input.milestoneTaskIds.includes(t.id))
    .sort((a, b) => (a.dueDate as string).localeCompare(b.dueDate as string));
  const next = milestones[0];
  const overdue = open.filter(
    (t) => t.recurrenceOriginId === null && (t.dueDate as string) < today,
  );
  const landings = overdue.map((t) => map(t.dueDate as string)).sort();
  return {
    moved: open.length,
    endDate,
    newEndDate: newEndDate(schedule, today, endDate),
    milestone: next
      ? {
          id: next.id,
          title: next.title,
          from: next.dueDate as string,
          to: map(next.dueDate as string),
        }
      : null,
    overdue: overdue.length,
    overdueLandOn: landings[0] ?? null,
  };
}

/**
 * The preview in words: "Portfolio live moves to Thu 10 Dec, and the plan ends Thu 24 Dec."
 * `formatDate` makes a date's words (the page passes the locale's short day).
 */
export function previewWords(
  preview: ReschedulePreview,
  formatDate: (iso: string) => string,
): string {
  const end = preview.newEndDate ? `the plan ends ${formatDate(preview.newEndDate)}` : null;
  if (preview.milestone && end) {
    return `${preview.milestone.title} moves to ${formatDate(preview.milestone.to)}, and ${end}.`;
  }
  if (preview.milestone)
    return `${preview.milestone.title} moves to ${formatDate(preview.milestone.to)}.`;
  if (end) return `${end.charAt(0).toUpperCase()}${end.slice(1)}.`;
  return `${preview.moved} open ${preview.moved === 1 ? "task moves" : "tasks move"}.`;
}

// ---------------------------------------------------------------------------------------------
// The timeline (LedgePlanTimeline)

export type TimelineSegment = {
  label: string;
  /** Share of the plan, in days (the flex weight). */
  weight: number;
  /** 0 to 100: how much of the segment lies before today. */
  fill: number;
  current: boolean;
};

export type TimelineMilestone = {
  /** 0 to 100 along the plan. */
  at: number;
  name: string;
  date: string;
  passed: boolean;
};

export type TimelineModel = {
  segments: TimelineSegment[];
  here: number;
  milestones: TimelineMilestone[];
  /** The text equivalent for screen readers. */
  description: string;
};

/**
 * The timeline's numbers from the plan: one segment per phase labelled "Week 1" (or "Weeks 3–4"),
 * filled up to today, the here tick, and the milestones placed at their dates (filled once
 * passed). `formatDate` makes a date's words.
 */
export function timelineModel(input: {
  phases: PlanPhase[];
  startDate: string;
  endDate: string;
  today: string;
  milestones: { title: string; dueDate: string | null; done?: boolean }[];
  formatDate: (iso: string) => string;
}): TimelineModel {
  const { phases, startDate, endDate, today, formatDate } = input;
  const total = Math.max(1, daysBetween(startDate, endDate) + 1);
  const here = herePercent(startDate, endDate, today);
  const segments = phases.map((p): TimelineSegment => {
    const days = Math.max(1, daysBetween(p.startDate, p.endDate) + 1);
    let fill = 0;
    if (today > p.endDate) fill = 100;
    else if (today >= p.startDate) {
      fill = Math.round(((daysBetween(p.startDate, today) + 0.5) / days) * 100);
    }
    return {
      label: phasePrefix(p, startDate, endDate),
      weight: days,
      fill,
      current: today >= p.startDate && today <= p.endDate,
    };
  });
  // The same day scale as the here tick: the middle of the milestone's day, so a milestone due
  // today sits at the tick.
  const at = (date: string) =>
    Math.min(100, Math.max(0, ((daysBetween(startDate, date) + 0.5) / total) * 100));
  const milestones = input.milestones
    .filter((m): m is { title: string; dueDate: string; done?: boolean } => m.dueDate !== null)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
    .map((m) => ({
      at: Math.round(at(m.dueDate) * 10) / 10,
      name: m.title,
      date: formatDate(m.dueDate),
      passed: m.done === true || m.dueDate < today,
    }));

  const week = planWeek(startDate, endDate, today);
  const parts: string[] = [];
  if (week) parts.push(`${weekWords(week)}, today ${formatDate(today)}.`);
  const finished = segments.filter((s) => s.fill === 100).map((s) => s.label);
  if (finished.length > 0) parts.push(`${finished.join(", ")} done.`);
  const upcoming = milestones.find((m) => !m.passed);
  if (upcoming) parts.push(`Next milestone: ${upcoming.name}, ${upcoming.date}.`);
  const last = milestones[milestones.length - 1];
  if (last && last !== upcoming) parts.push(`Last: ${last.name}, ${last.date}.`);
  return { segments, here, milestones, description: parts.join(" ") };
}

// ---------------------------------------------------------------------------------------------
// Everything at once

export type PlanSummary<T> = {
  health: PlanHealth;
  week: { week: number; weeks: number } | null;
  currentPhaseId: string | null;
  here: number | null;
  upNext: UpNext<T>;
  thisWeek: WeekLoad | null;
  suggestedShiftDays: number;
};

/** All of the above for one active plan. */
export function summarizePlan<T extends StatusTask>(input: {
  startDate: string | null;
  endDate: string | null;
  phases: PlanPhase[];
  basics: BasicsLike | null;
  tasks: T[];
  today: string;
}): PlanSummary<T> {
  const { startDate, endDate, phases, basics, tasks, today } = input;
  return {
    health: planHealth({ endDate, tasks, today }),
    week: planWeek(startDate, endDate, today),
    currentPhaseId: currentPhaseId(phases, tasks, today),
    here: startDate && endDate ? herePercent(startDate, endDate, today) : null,
    upNext: upNext(tasks, today, basics),
    thisWeek: thisWeekLoad(tasks, startDate, endDate, today, basics),
    suggestedShiftDays: suggestedShiftDays(tasks, today),
  };
}
