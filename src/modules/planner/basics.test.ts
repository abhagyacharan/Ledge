import { describe, expect, it } from "vitest";
import { isoWeekday } from "@/lib/dates";
import { fakePlan, fakeQuestions, fakeTitle } from "./fake";
import { buildPlanMessage, buildQuestionsMessage } from "./prompt";
import { moveOffWeekend, resolveDraftTitle, resolvePlan } from "./resolve";
import {
  basicsSchema,
  describeBasics,
  isWeekdaysOnly,
  modelPlan,
  modelQuestionsWithTitle,
  planDaysPerWeek,
  planEndDate,
  planStartDate,
  startDateAllowed,
  weeklyBudgetMinutes,
  type ModelPlan,
  type ModelPlanTask,
  type PlanBasics,
} from "./schema";

/** Start date, Weekdays only and the draft's short title (docs/specs/plans-redesign.md §3, §4). */

const today = "2026-11-22"; // a Sunday
const context = { today, weekday: "Sunday", timeZone: "Asia/Kolkata", lists: [] };

describe("basics: start date and weekdays only", () => {
  it("reads rows saved before the new fields existed", () => {
    expect(basicsSchema.parse({ length: "1m", minutesPerDay: 30 })).toEqual({
      length: "1m",
      minutesPerDay: 30,
    });
    expect(
      basicsSchema.parse({
        length: "1m",
        minutesPerDay: 30,
        startDate: "2026-11-30",
        weekdaysOnly: true,
      }),
    ).toMatchObject({ startDate: "2026-11-30", weekdaysOnly: true });
    expect(
      basicsSchema.safeParse({ length: "1m", minutesPerDay: 30, startDate: "soon" }).success,
    ).toBe(false);
  });

  it("allows a start from today up to 60 days ahead", () => {
    expect(startDateAllowed(today, today)).toBe(true);
    expect(startDateAllowed("2027-01-21", today)).toBe(true); // 60 days
    expect(startDateAllowed("2027-01-22", today)).toBe(false);
    expect(startDateAllowed("2026-11-21", today)).toBe(false);
  });

  it("starts the plan on the chosen day, or today when it has passed", () => {
    const basics: PlanBasics = { length: "1m", minutesPerDay: 30, startDate: "2026-11-23" };
    expect(planStartDate(basics, today)).toBe("2026-11-23");
    expect(planEndDate(basics, today)).toBe("2026-12-22");
    expect(planStartDate({ ...basics, startDate: "2026-11-01" }, today)).toBe(today);
    expect(planStartDate({ length: "1m", minutesPerDay: 30 }, today)).toBe(today);
    expect(planEndDate({ length: "1m", minutesPerDay: 30 }, today)).toBe("2026-12-21");
  });

  it("needs a custom end after the first day", () => {
    const basics: PlanBasics = {
      length: { date: "2026-11-30" },
      minutesPerDay: 30,
      startDate: "2026-12-01",
    };
    expect(planEndDate(basics, today)).toBeNull();
    expect(planEndDate({ ...basics, length: { date: "2026-12-20" } }, today)).toBe("2026-12-20");
  });

  it("says weekdays in the time, and counts the budget from the plan's days", () => {
    const weekdays: PlanBasics = { length: "1m", minutesPerDay: 30, weekdaysOnly: true };
    expect(describeBasics(weekdays).time).toBe("30 minutes a day, weekdays");
    expect(describeBasics({ length: "1m", minutesPerDay: 60 }).time).toBe("1 hour a day");
    expect(planDaysPerWeek(weekdays)).toBe(5);
    expect(weeklyBudgetMinutes(weekdays)).toBe(150);
    expect(weeklyBudgetMinutes({ minutesPerDay: 30 })).toBe(210);
    // Weekends only wins over a stray Weekdays only.
    const weekends: PlanBasics = { length: "1m", minutesPerDay: "weekends", weekdaysOnly: true };
    expect(isWeekdaysOnly(weekends)).toBe(false);
    expect(describeBasics(weekends).time).toBe("weekends only");
    expect(weeklyBudgetMinutes(weekends)).toBe(120);
  });

  it("tells the model the first day and weekdays only", () => {
    const basics: PlanBasics = {
      length: "1m",
      minutesPerDay: 30,
      startDate: "2026-11-30",
      weekdaysOnly: true,
    };
    const end = planEndDate(basics, today);
    const message = buildQuestionsMessage(context, "Start freelancing", basics, end);
    expect(message).toContain("Plan length: 1 month (first day 2026-11-30, last day 2026-12-29)");
    expect(message).toContain("Time they can give: 30 minutes a day, weekdays");
    expect(message).toContain("Monday to Friday only");
    const plain = buildPlanMessage(context, "Goal", { length: "1m", minutesPerDay: 30 }, "x", []);
    expect(plain).not.toContain("first day");
    expect(plain).not.toContain("Monday to Friday");
  });
});

const task = (over: Partial<ModelPlanTask> = {}): ModelPlanTask => ({
  title: "Write the offer",
  notes: null,
  phaseId: "p1",
  dueDate: "2026-11-25",
  priority: "none",
  repeat: "none",
  repeatUntil: null,
  estimateMinutes: 30,
  milestone: false,
  subtasks: [],
  ...over,
});

const reply = (tasks: ModelPlanTask[]): ModelPlan => ({
  title: "Freelancing",
  listName: "Freelancing",
  summary: "A month.",
  phases: [
    { id: "p1", name: "Offer", startDate: today, endDate: "2026-12-06" },
    { id: "p2", name: "Outreach", startDate: "2026-12-07", endDate: "2026-12-29" },
  ],
  tasks,
  resources: [],
});

describe("the resolver keeps tasks inside the start date and off weekends", () => {
  const start = "2026-11-30"; // a Monday
  const end = "2026-12-29";

  it("starts the plan and its first phase on the start date", () => {
    const plan = resolvePlan(reply([task({ dueDate: "2026-11-24" })]), { today, end, start });
    expect(plan.startDate).toBe(start);
    expect(plan.phases[0]?.startDate).toBe(start);
    expect(plan.phases[plan.phases.length - 1]?.endDate).toBe(end);
    // A date before the start is moved to the first day, and the card says so.
    expect(plan.tasks[0]?.dueDate).toBe(start);
    expect(plan.tasks[0]?.check).toMatch(/outside the plan/);
  });

  it("starts a dateless repeat on the plan's first day", () => {
    const plan = resolvePlan(reply([task({ repeat: "daily", dueDate: null })]), {
      today,
      end,
      start,
    });
    expect(plan.tasks[0]?.dueDate).toBe(start);
    expect(plan.tasks[0]?.check).toMatch(/starts on the plan's first day/);
  });

  it("moves one-off tasks off Saturday and Sunday with Weekdays only", () => {
    const plan = resolvePlan(
      reply([
        task({ dueDate: "2026-12-05" }), // Saturday
        task({ dueDate: "2026-12-06", title: "Sunday task" }), // Sunday
        task({ dueDate: "2026-12-29", title: "Last day" }), // Tuesday
        task({ dueDate: "2026-12-05", title: "Practice", repeat: "daily" }),
      ]),
      { today, end, start, weekdaysOnly: true },
    );
    // Phase p1 ends Sunday 6 Dec: its weekend tasks go back to Friday 4 Dec, so they stay in p1.
    expect(plan.tasks.map((t) => [t.dueDate, t.phaseId])).toEqual([
      ["2026-12-04", "p1"],
      ["2026-12-04", "p1"],
      ["2026-12-29", "p1"],
      ["2026-12-05", "p1"], // a repeat follows its own rule
    ]);
    for (const t of plan.tasks.filter((x) => x.repeat === "none")) {
      expect(isoWeekday(t.dueDate as string)).toBeLessThan(6);
    }
  });

  it("leaves weekends alone without Weekdays only", () => {
    const plan = resolvePlan(reply([task({ dueDate: "2026-12-05" })]), { today, end, start });
    expect(plan.tasks[0]?.dueDate).toBe("2026-12-05");
  });

  it("moves a weekend at the very end back to the Friday", () => {
    expect(moveOffWeekend("2026-12-26", "2026-11-30", "2026-12-27")).toBe("2026-12-25");
    expect(moveOffWeekend("2026-12-26", "2026-11-30", "2026-12-28")).toBe("2026-12-28");
    expect(moveOffWeekend("2026-12-23", "2026-11-30", "2026-12-28")).toBe("2026-12-23");
    // No weekday fits at all: kept.
    expect(moveOffWeekend("2026-12-26", "2026-12-26", "2026-12-27")).toBe("2026-12-26");
  });

  it("works end to end with the fake plan", () => {
    const basics: PlanBasics = {
      length: "1m",
      minutesPerDay: 30,
      startDate: start,
      weekdaysOnly: true,
    };
    const planEnd = planEndDate(basics, today) as string;
    const plan = resolvePlan(modelPlan.parse(fakePlan("Get fitter", basics, today, planEnd)), {
      today,
      end: planEnd,
      start: planStartDate(basics, today),
      weekdaysOnly: true,
    });
    expect(plan.startDate).toBe(start);
    for (const t of plan.tasks) {
      if (t.dueDate) expect(t.dueDate >= start && t.dueDate <= planEnd).toBe(true);
      if (t.repeat === "none" && t.dueDate) expect(isoWeekday(t.dueDate)).toBeLessThan(6);
    }
    expect(plan.tasks.some((t) => t.repeat === "weekdays")).toBe(true);
  });
});

describe("the draft's short title", () => {
  it("takes the reply's title, tidied", () => {
    expect(resolveDraftTitle({ title: "  run a first 5k. " })).toBe("Run a first 5k");
    expect(resolveDraftTitle({ title: null })).toBeNull();
    expect(resolveDraftTitle({})).toBeNull();
    expect(resolveDraftTitle({ title: "   " })).toBeNull();
  });

  it("cuts a long title at a word, within 60 characters", () => {
    const long = "Learn to cook simple healthy dinners for the whole family every weeknight";
    const title = resolveDraftTitle({ title: long }) as string;
    expect(title.length).toBeLessThanOrEqual(60);
    expect(long.startsWith(title)).toBe(true);
    expect(long.charAt(title.length)).toBe(" ");
  });

  it("is in the fake questions reply", () => {
    const parsed = modelQuestionsWithTitle.parse(
      fakeQuestions("I want to start freelancing as a developer"),
    );
    expect(parsed.title).toBe("Start freelancing as a developer");
    expect(fakeTitle("Run a 5k")).toBe("Run a 5k");
    expect(fakeTitle("")).toBe("My plan");
  });
});
