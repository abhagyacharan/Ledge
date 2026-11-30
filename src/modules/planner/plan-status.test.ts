import { describe, expect, it } from "vitest";
import { ruleForRepeat } from "./resolve";
import {
  currentPhaseId,
  doneRoundDates,
  draftWeeklyLoad,
  healthWords,
  herePercent,
  minutesWords,
  overWords,
  planHealth,
  planWeek,
  practiceStreak,
  previewReschedule,
  previewWords,
  suggestedShiftDays,
  summarizePlan,
  thisWeekLoad,
  timelineModel,
  upNext,
  upNextWords,
  weeklyLoad,
  weekWords,
  type StatusTask,
} from "./plan-status";
import type { DraftPlan, DraftTask, PlanPhase } from "./schema";

/** Plan status maths (docs/specs/plans-redesign.md §2). */

const start = "2026-11-23"; // a Monday
const end = "2026-12-20"; // a Sunday: 28 days, 4 weeks
const today = "2026-12-03"; // Thursday of week 2

let n = 0;
const task = (over: Partial<StatusTask> = {}): StatusTask => ({
  id: `t${++n}`,
  title: "A task",
  parentId: null,
  status: "open",
  dueDate: today,
  dueTime: null,
  priority: 0,
  notes: null,
  planPhase: "p2",
  recurrenceRule: null,
  recurrenceUntil: null,
  recurrenceMode: "fixed",
  recurrenceOriginId: null,
  ...over,
});
const est = (minutes: number) => `About ${minutes} min`;

const phases: PlanPhase[] = [
  { id: "p1", name: "Your offer", startDate: start, endDate: "2026-11-29" },
  { id: "p2", name: "Portfolio", startDate: "2026-11-30", endDate: "2026-12-06" },
  { id: "p3", name: "Outreach", startDate: "2026-12-07", endDate: end },
];

describe("status in words", () => {
  it("is Behind by the number of overdue top-level open tasks", () => {
    const tasks = [
      task({ dueDate: "2026-12-01" }),
      task({ dueDate: "2026-12-02" }),
      task({ dueDate: "2026-12-02", status: "done" }), // done: not overdue
      task({ dueDate: "2026-12-01", parentId: "t1" }), // a subtask: not counted
      task({ dueDate: today }), // today: not overdue
    ];
    const health = planHealth({ endDate: end, tasks, today });
    expect(health).toEqual({ kind: "behind", overdue: 2 });
    expect(healthWords(health)).toBe("Behind by 2");
  });

  it("counts a repeating task once: its open original, never its finished copies", () => {
    const practice = task({ dueDate: "2026-11-30", recurrenceRule: "FREQ=DAILY" });
    const tasks = [
      practice,
      task({ dueDate: "2026-11-28", status: "done", recurrenceOriginId: practice.id }),
      task({ dueDate: "2026-11-29", status: "done", recurrenceOriginId: practice.id }),
    ];
    expect(planHealth({ endDate: end, tasks, today })).toEqual({ kind: "behind", overdue: 1 });
  });

  it("is Ends today on the last day with nothing overdue, else On track", () => {
    expect(planHealth({ endDate: today, tasks: [task()], today })).toEqual({ kind: "ends_today" });
    expect(healthWords({ kind: "ends_today" })).toBe("Ends today");
    expect(planHealth({ endDate: end, tasks: [task()], today })).toEqual({ kind: "on_track" });
    expect(healthWords({ kind: "on_track" })).toBe("On track");
    // Behind wins over Ends today.
    expect(
      planHealth({ endDate: today, tasks: [task({ dueDate: "2026-12-01" })], today }).kind,
    ).toBe("behind");
  });
});

describe("week n of m, you are here and the current phase", () => {
  it("counts weeks from the first day", () => {
    expect(planWeek(start, end, start)).toEqual({ week: 1, weeks: 4 });
    expect(planWeek(start, end, "2026-11-29")).toEqual({ week: 1, weeks: 4 });
    expect(planWeek(start, end, "2026-11-30")).toEqual({ week: 2, weeks: 4 });
    expect(weekWords(planWeek(start, end, today) as { week: number; weeks: number })).toBe(
      "Week 2 of 4",
    );
    expect(planWeek(start, end, "2027-01-10")).toEqual({ week: 4, weeks: 4 });
    expect(planWeek(start, end, "2026-11-01")).toEqual({ week: 1, weeks: 4 });
    expect(planWeek(null, end, today)).toBeNull();
  });

  it("joins a short tail to the last week, as the phase labels do", () => {
    // 30 days: weeks 1 to 4, days 29 and 30 still week 4.
    expect(planWeek("2026-11-22", "2026-12-21", "2026-12-21")).toEqual({ week: 4, weeks: 4 });
  });

  it("puts today along the plan", () => {
    expect(herePercent(start, end, today)).toBeCloseTo(((10 + 0.5) / 28) * 100, 0);
    expect(herePercent(start, end, "2026-11-01")).toBe(0);
    expect(herePercent(start, end, "2027-01-01")).toBe(100);
    expect(herePercent(start, end, start)).toBeGreaterThan(0);
    expect(herePercent(start, end, end)).toBeLessThan(100);
  });

  it("finds the phase that holds today, else the first with open tasks", () => {
    expect(currentPhaseId(phases, [], today)).toBe("p2");
    const before = [task({ planPhase: "p1", status: "done" }), task({ planPhase: "p3" })];
    expect(currentPhaseId(phases, before, "2027-01-05")).toBe("p3");
    expect(currentPhaseId(phases, [task({ planPhase: "p1", status: "done" })], "2027-01-05")).toBe(
      "p3",
    );
    expect(currentPhaseId([], [], today)).toBeNull();
  });
});

describe("Up next", () => {
  const basics = { minutesPerDay: 30 as const, weekdaysOnly: true };

  it("lists today's and overdue open tasks, overdue first, with their minutes", () => {
    const tasks = [
      task({ id: "today", notes: est(20) }),
      task({ id: "late", dueDate: "2026-12-01", notes: `${est(40)}\n\nHow to do it` }),
      task({ id: "later", dueDate: "2026-12-04", notes: est(60) }),
      task({ id: "done", status: "done", notes: est(60) }),
    ];
    const next = upNext(tasks, today, basics);
    expect(next.tasks.map((t) => t.id)).toEqual(["late", "today"]);
    expect(next).toMatchObject({ minutes: 60, budget: 30, over: 30, estimated: 2 });
    expect(upNextWords(next)).toBe("60 of 30 min today · over by 30 min");
  });

  it("says within the time without an over part", () => {
    const next = upNext([task({ notes: est(20) })], today, basics);
    expect(upNextWords(next)).toBe("20 of 30 min today");
  });

  it("says it can't check when nothing has an estimate (10v)", () => {
    const next = upNext([task(), task()], today, basics);
    expect(next.noEstimates).toBe(true);
    expect(upNextWords(next)).toMatch(/no estimates, so Ledge can't check today/);
    expect(upNextWords(upNext([], today, basics))).toBeNull();
  });

  it("counts a partly estimated day by the estimated ones", () => {
    const next = upNext([task({ notes: est(45) }), task()], today, basics);
    expect(next).toMatchObject({ minutes: 45, estimated: 1, unestimated: 1, noEstimates: false });
  });
});

describe("weekly load", () => {
  const weekdays = { minutesPerDay: 30 as const, weekdaysOnly: true };

  it("sums each plan week against minutes a day times its plan days", () => {
    const items = [
      { dueDate: "2026-11-24", minutes: 40, rule: null, until: null },
      { dueDate: "2026-12-01", minutes: 90, rule: null, until: null },
      { dueDate: "2026-12-02", minutes: 90, rule: null, until: null },
      { dueDate: "2026-12-03", minutes: null, rule: null, until: null },
    ];
    const weeks = weeklyLoad(items, start, end, weekdays);
    expect(weeks.map((w) => [w.week, w.minutes, w.budget])).toEqual([
      [1, 40, 150],
      [2, 180, 150],
      [3, 0, 150],
      [4, 0, 150],
    ]);
    expect(weeks[1]).toMatchObject({ over: 30, unestimated: 1 });
    expect(overWords(weeks[1])).toBe("Over by 30 min");
    expect(overWords(weeks[0])).toBeNull();
  });

  it("counts a repeat on each of its days", () => {
    const rule = ruleForRepeat("weekdays", start);
    const weeks = weeklyLoad(
      [{ dueDate: start, minutes: 20, rule, until: "2026-12-06" }],
      start,
      end,
      weekdays,
    );
    expect(weeks.map((w) => w.minutes)).toEqual([100, 100, 0, 0]);
  });

  it("budgets by every day, or by weekend days", () => {
    expect(weeklyLoad([], start, end, { minutesPerDay: 30 })[0]?.budget).toBe(210);
    expect(weeklyLoad([], start, end, { minutesPerDay: "weekends" })[0]?.budget).toBe(120);
  });

  it("gives a draft's load strip from its kept tasks", () => {
    const card = (over: Partial<DraftTask>): DraftTask => ({
      key: "t1",
      title: "Task",
      notes: "",
      phaseId: "p1",
      dueDate: "2026-11-24",
      priority: 0,
      repeat: "none",
      repeatUntil: null,
      estimateMinutes: 60,
      milestone: false,
      subtasks: [],
      check: null,
      ...over,
    });
    const draft: Pick<DraftPlan, "tasks" | "startDate" | "endDate"> = {
      startDate: start,
      endDate: end,
      tasks: [
        card({}),
        card({ key: "t2", cut: true }),
        card({
          key: "t3",
          dueDate: start,
          repeat: "daily",
          repeatUntil: null,
          estimateMinutes: 10,
        }),
      ],
    };
    const weeks = draftWeeklyLoad(draft, { minutesPerDay: 30 });
    expect(weeks.map((w) => w.minutes)).toEqual([60 + 70, 70, 70, 70]);
  });

  it("finds this week's load on a saved plan", () => {
    const tasks = [
      task({ dueDate: "2026-12-01", notes: est(30), status: "done" }),
      task({ dueDate: "2026-12-04", notes: est(40) }),
      task({ dueDate: "2026-12-08", notes: est(40) }),
    ];
    const week = thisWeekLoad(tasks, start, end, today, weekdays);
    expect(week).toMatchObject({ week: 2, minutes: 70, budget: 150, over: 0 });
    expect(thisWeekLoad(tasks, start, end, "2027-01-01", weekdays)).toBeNull();
    expect(thisWeekLoad(tasks, start, end, today, null)).toBeNull();
  });
});

describe("the streak", () => {
  it("marks each due weekday, filled when a round was done", () => {
    const rule = ruleForRepeat("weekdays", start) as string;
    const practice = task({ recurrenceRule: rule, status: "done", dueDate: "2026-12-04" });
    const all = [
      practice,
      task({ recurrenceOriginId: practice.id, status: "done", dueDate: "2026-11-23" }),
      task({ recurrenceOriginId: practice.id, status: "done", dueDate: "2026-11-24" }),
      task({ recurrenceOriginId: practice.id, status: "done", dueDate: "2026-11-26" }),
      task({ recurrenceOriginId: "someone-else", status: "done", dueDate: "2026-11-25" }),
    ];
    const streak = practiceStreak({
      rule,
      from: start,
      to: "2026-12-04",
      doneDates: doneRoundDates(practice, all),
    });
    expect(streak?.due).toBe(10);
    expect(streak?.done).toBe(4);
    expect(streak?.words).toBe("Practised on 4 of 10 weekdays");
    expect(streak?.days[0]).toEqual({ date: start, done: true });
    expect(streak?.days[2]).toEqual({ date: "2026-11-25", done: false });
  });

  it("speaks of days for a daily task and weeks for a weekly one", () => {
    expect(
      practiceStreak({ rule: "FREQ=DAILY", from: start, to: "2026-11-29", doneDates: [start] })
        ?.words,
    ).toBe("Practised on 1 of 7 days");
    const weekly = ruleForRepeat("weekly", start) as string;
    expect(practiceStreak({ rule: weekly, from: start, to: end, doneDates: [] })?.words).toBe(
      "Practised in 0 of 4 weeks",
    );
    expect(practiceStreak({ rule: "nonsense", from: start, to: end, doneDates: [] })).toBeNull();
  });
});

describe("rescheduling", () => {
  it("suggests the days that move the oldest overdue task to today", () => {
    const tasks = [task({ dueDate: "2026-11-29" }), task({ dueDate: "2026-12-01" })];
    expect(suggestedShiftDays(tasks, today)).toBe(4);
    expect(suggestedShiftDays([task()], today)).toBe(0);
    expect(suggestedShiftDays([task({ dueDate: "2026-11-20", status: "done" })], today)).toBe(0);
  });

  it("previews where the next milestone and the end land", () => {
    const milestone = task({ id: "m1", title: "Portfolio live", dueDate: "2026-12-06" });
    const tasks = [
      task({ dueDate: "2026-11-29" }),
      task({ dueDate: "2026-12-01" }),
      milestone,
      task({ id: "m2", title: "First client", dueDate: end }),
      task({ dueDate: "2026-11-28", status: "done" }),
    ];
    const preview = previewReschedule(
      { mode: "shift", days: 4 },
      { today, endDate: end, tasks, milestoneTaskIds: ["m1", "m2"] },
    );
    expect(preview).toMatchObject({
      moved: 4,
      endDate: end,
      newEndDate: "2026-12-24",
      milestone: { id: "m1", title: "Portfolio live", from: "2026-12-06", to: "2026-12-10" },
      overdue: 2,
      overdueLandOn: "2026-12-03",
    });
    expect(previewWords(preview, (d) => d)).toBe(
      "Portfolio live moves to 2026-12-10, and the plan ends 2026-12-24.",
    );
  });
});

describe("the timeline", () => {
  it("fills phases up to today, places milestones and describes it in words", () => {
    const model = timelineModel({
      phases,
      startDate: start,
      endDate: end,
      today,
      milestones: [
        { title: "First client", dueDate: end },
        { title: "Portfolio live", dueDate: "2026-12-06" },
        { title: "No date", dueDate: null },
      ],
      formatDate: (d) => d,
    });
    expect(model.segments.map((s) => [s.label, s.weight, s.current])).toEqual([
      ["Week 1", 7, false],
      ["Week 2", 7, true],
      ["Weeks 3–4", 14, false],
    ]);
    expect(model.segments[0]?.fill).toBe(100);
    expect(model.segments[1]?.fill).toBeGreaterThan(0);
    expect(model.segments[1]?.fill).toBeLessThan(100);
    expect(model.segments[2]?.fill).toBe(0);
    expect(model.milestones.map((m) => [m.name, m.at, m.passed])).toEqual([
      ["Portfolio live", 48.2, false],
      ["First client", 98.2, false],
    ]);
    expect(model.description).toBe(
      "Week 2 of 4, today 2026-12-03. Week 1 done. Next milestone: Portfolio live, 2026-12-06. Last: First client, 2026-12-20.",
    );
  });
});

describe("the timeline's day scale", () => {
  it("puts a milestone due today at the here tick", () => {
    const model = timelineModel({
      phases,
      startDate: start,
      endDate: end,
      today,
      milestones: [{ title: "Today's checkpoint", dueDate: today }],
      formatDate: (d) => d,
    });
    expect(model.milestones[0]?.at).toBe(model.here);
    const first = timelineModel({
      phases,
      startDate: start,
      endDate: end,
      today: start,
      milestones: [{ title: "Day one", dueDate: start }],
      formatDate: (d) => d,
    });
    expect(first.milestones[0]?.at).toBe(first.here);
  });
});

describe("minutes in words and the summary", () => {
  it("writes minutes the way the screens do", () => {
    expect(minutesWords(40)).toBe("40 min");
    expect(minutesWords(60)).toBe("1 h");
    expect(minutesWords(165)).toBe("2 h 45");
  });

  it("puts it all together", () => {
    const summary = summarizePlan({
      startDate: start,
      endDate: end,
      phases,
      basics: { minutesPerDay: 30 },
      tasks: [task({ dueDate: "2026-12-01", notes: est(40) })],
      today,
    });
    expect(summary).toMatchObject({
      health: { kind: "behind", overdue: 1 },
      week: { week: 2, weeks: 4 },
      currentPhaseId: "p2",
      suggestedShiftDays: 2,
    });
    expect(summary.upNext.minutes).toBe(40);
  });
});
