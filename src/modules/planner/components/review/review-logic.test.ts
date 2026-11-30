import { describe, expect, it } from "vitest";
import type { DraftTask, PlanPhase } from "../../schema";
import {
  applySuggestion,
  blankTask,
  countsLine,
  cutPhase,
  firstProblemKey,
  keepAll,
  moreTitle,
  overBudgetNote,
  phaseStats,
  problemsLine,
  rowMeta,
  suggestionHeading,
  suggestionNote,
  estimateWording,
  headline,
  insertInPhase,
  isCut,
  keptTasks,
  orderedTasks,
  phaseCountWording,
  phaseLabel,
  realCheck,
  setCut,
  shortTitle,
  summarize,
  swipeCommit,
  swipeLean,
  taskProblems,
} from "./review-logic";

const today = "2026-11-23";
const phases: PlanPhase[] = [
  { id: "p1", name: "Your offer", startDate: "2026-11-23", endDate: "2026-11-29" },
  { id: "p2", name: "Portfolio", startDate: "2026-11-30", endDate: "2026-12-06" },
  { id: "p3", name: "Outreach", startDate: "2026-12-07", endDate: "2026-12-21" },
];

const task = (key: string, over: Partial<DraftTask> = {}): DraftTask => ({
  key,
  title: `Task ${key}`,
  notes: "",
  phaseId: "p1",
  dueDate: "2026-11-24",
  priority: 0,
  repeat: "none",
  repeatUntil: null,
  estimateMinutes: null,
  milestone: false,
  subtasks: [],
  check: null,
  ...over,
});

describe("cut mark", () => {
  it("cuts and brings back, keeping the code's own note", () => {
    const t = task("a", { check: "Moved to the last day" });
    const cut = setCut(t, true);
    expect(isCut(cut)).toBe(true);
    expect(cut.check).toBe("Moved to the last day");
    expect(realCheck(cut)).toBe("Moved to the last day");
    const back = setCut(cut, false);
    expect(isCut(back)).toBe(false);
    expect(back.check).toBe("Moved to the last day");
  });
  it("round-trips a card with no note", () => {
    const cut = setCut(task("a"), true);
    expect(realCheck(cut)).toBeNull();
    expect(setCut(cut, false).check).toBeNull();
  });
  it("filters kept tasks", () => {
    const list = [task("a"), setCut(task("b"), true), task("c")];
    expect(keptTasks(list).map((t) => t.key)).toEqual(["a", "c"]);
  });
});

describe("order and phases", () => {
  it("groups tasks by phase in phase order", () => {
    const list = [task("a", { phaseId: "p2" }), task("b"), task("c", { phaseId: "p3" }), task("d")];
    expect(orderedTasks(list, phases).map((t) => t.key)).toEqual(["b", "d", "a", "c"]);
  });
  it("labels phases in weeks", () => {
    expect(phaseLabel(phases[0], "2026-11-23", "2026-12-21")).toBe("Week 1 · Your offer");
    expect(phaseLabel(phases[2], "2026-11-23", "2026-12-21")).toBe("Weeks 3–4 · Outreach");
  });
  it("labels phases in days for a short plan", () => {
    const short: PlanPhase = {
      id: "p",
      name: "Start",
      startDate: "2026-11-23",
      endDate: "2026-11-25",
    };
    expect(phaseLabel(short, "2026-11-23", "2026-11-29")).toBe("Days 1–3 · Start");
  });
  it("inserts a task at the end of its phase, and into an empty one in order", () => {
    const list = [task("a"), task("b"), task("c", { phaseId: "p3" })];
    const added = insertInPhase(list, task("n", { phaseId: "p1" }), phases);
    expect(added.map((t) => t.key)).toEqual(["a", "b", "n", "c"]);
    const intoEmpty = insertInPhase(list, task("m", { phaseId: "p2" }), phases);
    expect(intoEmpty.map((t) => t.key)).toEqual(["a", "b", "m", "c"]);
  });
  it("makes a valid blank card", () => {
    const blank = blankTask([task("a")], "p1", today);
    expect(blank.phaseId).toBe("p1");
    expect(blank.key).not.toBe("a");
    expect(taskProblems([blank], today)).toEqual({});
  });
});

describe("summary", () => {
  const tasks = [
    task("a", { dueDate: "2026-11-24" }),
    task("b", { dueDate: "2026-11-25", repeat: "daily" }),
    setCut(task("c"), true),
    task("d", { phaseId: "p3", dueDate: "2026-12-21", milestone: true }),
  ];
  const s = summarize({
    tasks,
    phases,
    startDate: "2026-11-23",
    endDate: "2026-12-21",
    today,
    locale: "en-GB",
  });
  it("counts and words it", () => {
    expect(s.kept).toBe(3);
    expect(s.cut).toBe(1);
    expect(s.repeating).toBe(1);
    expect(s.milestones).toBe(1);
    expect(s.headline).toBe("3 tasks over 4 weeks, 1 repeating");
    expect(s.firstLine).toBe("First task Tue 24 Nov. The milestone is Mon 21 Dec.");
    expect(s.firstDate).toBe("2026-11-24");
    expect(s.lastDate).toBe("2026-12-21");
  });
  it("counts per phase", () => {
    expect(s.perPhase.map((p) => [p.tasks, p.milestones, p.cut])).toEqual([
      [2, 0, 1],
      [0, 0, 0],
      [1, 1, 0],
    ]);
    expect(phaseCountWording(s.perPhase[0])).toBe("2 tasks");
    expect(phaseCountWording(s.perPhase[1])).toBe("No tasks");
    expect(phaseCountWording(s.perPhase[2])).toBe("1 task · 1 milestone");
  });
  it("handles singular and short plans", () => {
    expect(headline(1, 0, "2026-11-23", "2026-11-25")).toBe("1 task over 3 days");
    expect(headline(2, 0, "2026-11-23", "2026-11-29")).toBe("2 tasks over 1 week");
  });
});

describe("swipe", () => {
  it("shows the word from 40px", () => {
    expect(swipeLean(-39)).toBeNull();
    expect(swipeLean(-40)).toBe("cut");
    expect(swipeLean(60)).toBe("keep");
  });
  it("commits past a third of the width", () => {
    expect(swipeCommit(-100, 390)).toBeNull();
    expect(swipeCommit(-130, 390)).toBe("cut");
    expect(swipeCommit(130, 390)).toBe("keep");
    expect(swipeCommit(500, 0)).toBeNull();
  });
});

describe("taskProblems", () => {
  it("flags dates that have passed or are too far away", () => {
    const out = taskProblems(
      [
        task("a", { dueDate: "2026-11-01" }),
        task("b", { dueDate: "2027-12-01" }),
        task("c"),
        task("d", { title: "  " }),
        task("e", { repeat: "daily", dueDate: null }),
        task("f", { repeat: "daily", dueDate: "2026-11-30", repeatUntil: "2026-11-25" }),
      ],
      today,
    );
    expect(Object.keys(out).sort()).toEqual(["a", "b", "d", "e", "f"]);
    expect(out.a).toMatch(/passed/);
    expect(out.b).toMatch(/six months/);
    expect(out.e).toMatch(/needs a date/);
  });
});

describe("wording", () => {
  it("shortens titles", () => {
    expect(shortTitle("Pick one offer you can sell to someone", 24)).toBe(
      "Pick one offer you can…",
    );
    expect(shortTitle("Short")).toBe("Short");
  });
  it("words estimates", () => {
    expect(estimateWording(45)).toBe("about 45 min");
    expect(estimateWording(60)).toBe("about 1 hr");
    expect(estimateWording(90)).toBe("about 1 hr 30 min");
  });
});

describe("kept by default", () => {
  const all = [
    task("a"),
    task("b", { cut: true }),
    task("c", { phaseId: "p2", cut: true }),
    task("d", { phaseId: "p2" }),
  ];
  it("keeps everything unless cut", () => {
    expect(keptTasks(all).map((t) => t.key)).toEqual(["a", "d"]);
  });
  it("brings all back, or only one phase's", () => {
    expect(keepAll(all).every((t) => !isCut(t))).toBe(true);
    const one = keepAll(all, "p2");
    expect(one.find((t) => t.key === "c")).toMatchObject({ cut: false });
    expect(isCut(one.find((t) => t.key === "b") as DraftTask)).toBe(true);
  });
  it("cuts a whole phase", () => {
    const next = cutPhase(all, "p2");
    expect(next.filter((t) => t.phaseId === "p2").every(isCut)).toBe(true);
    expect(isCut(next.find((t) => t.key === "a") as DraftTask)).toBe(false);
  });
  it("words what a phase holds", () => {
    expect(
      phaseStats([
        task("a", { repeat: "daily" }),
        task("b", { milestone: true }),
        task("c", { cut: true }),
      ]),
    ).toBe("2 tasks · 1 repeating · 1 milestone · 1 cut");
    expect(phaseStats([])).toBe("0 tasks");
  });
});

describe("header wording", () => {
  it("makes the counts line", () => {
    expect(
      countsLine({
        kept: 18,
        milestones: 2,
        startDate: "2026-11-23",
        endDate: "2026-12-20",
        weeklyBudget: 150,
      }),
    ).toBe("18 tasks · 4 weeks · 2 milestones · about 2 h 30 a week");
    expect(
      countsLine({
        kept: 1,
        milestones: 0,
        startDate: "2026-11-23",
        endDate: "2026-11-25",
        weeklyBudget: null,
      }),
    ).toBe("1 task · 3 days");
  });
  it("names the week over budget", () => {
    const week = (n: number, over: number) => ({
      week: n,
      from: "",
      to: "",
      minutes: 0,
      unestimated: 0,
      budget: 0,
      over,
    });
    expect(overBudgetNote([week(1, 0), week(2, 40)])).toBe("Week 2 is over your time by 40 min");
    expect(overBudgetNote([week(1, 0)])).toBeNull();
    expect(overBudgetNote([week(2, 40), week(3, 10)])).toBe(
      "Week 2 is over your time by 40 min, and 1 more",
    );
  });
  it("words the row facts and the more-tasks title", () => {
    expect(rowMeta(task("a", { dueDate: null, estimateMinutes: 20 }), today, "en-IN")).toBe(
      "No date · 20 min",
    );
    expect(rowMeta(task("a", { dueDate: null, milestone: true }), today, "en-IN")).toBe("");
    expect(moreTitle(5, "Week 3")).toBe("5 suggested next steps for Week 3");
    expect(moreTitle(1, null)).toBe("1 suggested next step");
  });
});

describe("problems that block Add plan", () => {
  it("says a missing title in words and finds the first problem", () => {
    const list = [task("a"), task("b", { title: "" }), task("c", { dueDate: "2026-11-01" })];
    const out = taskProblems(list, today);
    expect(out.b).toBe("Needs a title");
    expect(firstProblemKey(list, out)).toBe("b");
    expect(firstProblemKey([setCut(list[1], true), list[0]], out)).toBeNull();
  });
  it("flags dates outside the plan only when given its range", () => {
    const list = [task("a", { dueDate: "2026-12-22" }), task("b", { dueDate: "2026-11-24" })];
    expect(taskProblems(list, today)).toEqual({});
    const out = taskProblems(list, today, { start: "2026-11-23", end: "2026-12-20" });
    expect(out).toEqual({ a: "After the plan ends" });
  });
  it("counts them", () => {
    expect(problemsLine(1)).toBe("1 task needs a fix before adding.");
    expect(problemsLine(2)).toBe("2 tasks need a fix before adding.");
  });
});

describe("using Ledge's suggestion", () => {
  const base = [task("a"), task("b", { estimateMinutes: 90, dueDate: "2026-11-25" }), task("c")];
  it("replaces one task with two in its place and phase", () => {
    const next = applySuggestion(
      base,
      "b",
      [
        task("x", { phaseId: "p3", estimateMinutes: 45, dueDate: "2026-11-25" }),
        task("y", { estimateMinutes: 45, dueDate: "2026-11-26" }),
      ],
      phases,
    );
    expect(next.map((t) => t.key)).toEqual(["a", "x", "y", "c"]);
    expect(next.every((t) => t.phaseId === "p1")).toBe(true);
  });
  it("gives a clashing key a free one and drops the cut mark", () => {
    const next = applySuggestion(base, "b", [task("a", { cut: true })], phases);
    expect(next).toHaveLength(3);
    expect(new Set(next.map((t) => t.key)).size).toBe(3);
    expect(next.some((t) => isCut(t))).toBe(false);
  });
  it("leaves the tasks alone for an unknown key or an empty reply", () => {
    expect(applySuggestion(base, "zzz", [task("x")], phases)).toBe(base);
    expect(applySuggestion(base, "b", [], phases)).toBe(base);
  });
  it("says what was sent and how a split came out", () => {
    const a = task("x", { estimateMinutes: 45, dueDate: "2026-11-25" });
    const b = task("y", { estimateMinutes: 45, dueDate: "2026-11-26" });
    const note = suggestionNote("split", base[1], [a, b]);
    expect(note).toBe("Only this task was sent. Still about 1 h 30 in all, now over two days.");
    expect(suggestionNote("easier", base[1], [a])).toBe("Only this task was sent.");
    expect(suggestionHeading("split")).toBe("Split in two: Ledge suggests");
  });
});
