import { describe, expect, it } from "vitest";
import { moveLaterByWeek, nextPlanTitle, resultLine, whatsNextGoal } from "./plan-edit";
import { GOAL_MAX, type DraftTask } from "./schema";

/** Move later by a week (spec §5) and the goal of Plan what's next (spec §6). */

const start = "2026-11-23";
const end = "2026-12-20"; // a Sunday

const card = (over: Partial<DraftTask>): DraftTask => ({
  key: "t1",
  title: "Task",
  notes: "",
  phaseId: "p2",
  dueDate: "2026-12-01",
  priority: 0,
  repeat: "none",
  repeatUntil: null,
  estimateMinutes: null,
  milestone: false,
  subtasks: [],
  check: null,
  ...over,
});

describe("move later by a week", () => {
  it("moves the phase's dated, kept tasks 7 days and leaves the rest alone", () => {
    const tasks = [
      card({ key: "a" }),
      card({ key: "b", dueDate: "2026-12-03" }),
      card({ key: "other", phaseId: "p1", dueDate: "2026-11-24" }),
      card({ key: "cut", cut: true }),
      card({ key: "undated", dueDate: null }),
    ];
    const result = moveLaterByWeek({ tasks, startDate: start, endDate: end }, "p2");
    expect(result.tasks.map((t) => [t.key, t.dueDate])).toEqual([
      ["a", "2026-12-08"],
      ["b", "2026-12-10"],
      ["other", "2026-11-24"],
      ["cut", "2026-12-01"],
      ["undated", null],
    ]);
    expect(result).toMatchObject({ moved: 2, stopped: 0, message: "Moved 2 tasks a week later." });
    // The input is not changed.
    expect(tasks[0]?.dueDate).toBe("2026-12-01");
  });

  it("never passes the plan's last day, and says so", () => {
    const tasks = [
      card({ key: "a", dueDate: "2026-12-10" }),
      card({ key: "b", dueDate: "2026-12-17" }),
      card({ key: "c", dueDate: end }),
    ];
    const result = moveLaterByWeek({ tasks, startDate: start, endDate: end }, "p2");
    expect(result.tasks.map((t) => t.dueDate)).toEqual(["2026-12-17", end, end]);
    expect(result).toMatchObject({ moved: 1, stopped: 2 });
    expect(result.message).toBe("Moved 1 task a week later. 2 stop at the plan's last day.");
  });

  it("says when nothing can move", () => {
    const atEnd = moveLaterByWeek(
      { tasks: [card({ dueDate: end })], startDate: start, endDate: end },
      "p2",
    );
    expect(atEnd.moved).toBe(0);
    expect(atEnd.message).toMatch(/already at the plan's last day/);
    const none = moveLaterByWeek(
      { tasks: [card({ dueDate: null })], startDate: start, endDate: end },
      "p2",
    );
    expect(none.message).toBe("Nothing in this phase has a date to move.");
  });

  it("moves a repeat's end with it, held to the last day", () => {
    const result = moveLaterByWeek(
      {
        tasks: [card({ repeat: "daily", dueDate: "2026-12-01", repeatUntil: "2026-12-16" })],
        startDate: start,
        endDate: end,
      },
      "p2",
    );
    expect(result.tasks[0]).toMatchObject({ dueDate: "2026-12-08", repeatUntil: end });
  });

  it("keeps Weekdays only plans off the weekend at the edge", () => {
    const result = moveLaterByWeek(
      { tasks: [card({ dueDate: "2026-12-16" })], startDate: start, endDate: end },
      "p2",
      { weekdaysOnly: true },
    );
    // Wed 16 Dec + 7 passes Sun 20 Dec: it stops at the last weekday, Fri 18 Dec.
    expect(result.tasks[0]?.dueDate).toBe("2026-12-18");
  });

  it("keeps the weekend nudge inside the phase when the phases are given", () => {
    const phases = [
      { id: "p1", name: "Start", startDate: start, endDate: "2026-12-06" },
      { id: "p2", name: "Middle", startDate: "2026-12-07", endDate: "2026-12-13" },
      { id: "p3", name: "End", startDate: "2026-12-14", endDate: end },
    ];
    // Sat 5 Dec + 7 = Sat 12 Dec, still in p2 (ends Sun 13 Dec): Monday would leave the phase.
    const result = moveLaterByWeek(
      { tasks: [card({ dueDate: "2026-12-05" })], startDate: start, endDate: end, phases },
      "p2",
      { weekdaysOnly: true },
    );
    expect(result.tasks[0]).toMatchObject({ dueDate: "2026-12-11", phaseId: "p2" });
    // Without the phases it goes to the Monday, as before.
    const plain = moveLaterByWeek(
      { tasks: [card({ dueDate: "2026-12-05" })], startDate: start, endDate: end },
      "p2",
      { weekdaysOnly: true },
    );
    expect(plain.tasks[0]?.dueDate).toBe("2026-12-14");
  });
});

describe("plan what's next", () => {
  it("prefills the goal with the old goal and how it went", () => {
    expect(resultLine({ done: 14, total: 16 })).toBe("Finished 14 of 16 tasks");
    const goal = whatsNextGoal("Start freelancing as a developer", { done: 14, total: 16 });
    expect(goal).toBe(
      "Start freelancing as a developer\n\nLast time: Finished 14 of 16 tasks. What comes next?",
    );
  });

  it("stays within the goal's 1000 characters, shortening the old goal", () => {
    const goal = whatsNextGoal("x".repeat(1000), { done: 1, total: 1 });
    expect(goal.length).toBeLessThanOrEqual(GOAL_MAX);
    expect(goal).toContain("Finished 1 of 1 task.");
  });

  it("names the new draft after the old plan", () => {
    expect(nextPlanTitle("Start freelancing")).toBe("Next: Start freelancing");
    expect(nextPlanTitle("y".repeat(100)).length).toBeLessThanOrEqual(80);
  });
});
