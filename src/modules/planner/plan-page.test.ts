import { describe, expect, it } from "vitest";
import {
  applyListView,
  bannerStaysHidden,
  bannerWords,
  finishLine,
  inDaysWords,
  listViewParams,
  nextStepsSuggestion,
  overdueSignature,
  parseListView,
  phaseEndsWith,
  phaseState,
  rescheduleSentences,
  shortRange,
  weekBounds,
  type ListView,
} from "./plan-page";
import type { StatusTask } from "./plan-status";

const task = (
  over: Partial<StatusTask & { position: string }>,
): StatusTask & { position: string } => ({
  id: "t",
  title: "Task",
  parentId: null,
  status: "open",
  dueDate: null,
  notes: null,
  planPhase: "p1",
  recurrenceRule: null,
  recurrenceOriginId: null,
  position: "a0",
  ...over,
});

const phases = [
  { id: "p1", name: "Offer", startDate: "2026-11-23", endDate: "2026-11-29" },
  { id: "p2", name: "Portfolio", startDate: "2026-11-30", endDate: "2026-12-06" },
  { id: "p3", name: "Outreach", startDate: "2026-12-07", endDate: "2026-12-20" },
];

describe("sentences", () => {
  it("words the banner question", () => {
    expect(bannerWords(3, 4)).toBe("3 tasks are overdue. Move open tasks by 4 days?");
    expect(bannerWords(1, 1)).toBe("1 task is overdue. Move open tasks by 1 day?");
  });

  it("says when a date is", () => {
    expect(inDaysWords("2026-12-06", "2026-12-03")).toBe("in 3 days");
    expect(inDaysWords("2026-12-03", "2026-12-03")).toBe("today");
    expect(inDaysWords("2026-12-04", "2026-12-03")).toBe("tomorrow");
    expect(inDaysWords("2026-12-02", "2026-12-03")).toBe("yesterday");
    expect(inDaysWords("2026-11-30", "2026-12-03")).toBe("3 days ago");
  });

  it("shortens a phase's range", () => {
    expect(shortRange("2026-12-07", "2026-12-20", "en-GB")).toBe("7 – 20 Dec");
    expect(shortRange("2026-11-30", "2026-12-06", "en-GB")).toBe("30 Nov – 6 Dec");
    expect(shortRange("2026-12-07", "2026-12-07", "en-GB")).toBe("7 Dec");
  });

  it("words a finished plan's result", () => {
    expect(finishLine(14, 16, 2)).toBe("14 of 16 done, 2 cut");
    expect(finishLine(6, 6, 0)).toBe("6 of 6 done");
  });

  it("previews a reschedule in words", () => {
    const fmt = (iso: string) => `D${iso.slice(8)}`;
    const lines = rescheduleSentences(
      {
        moved: 12,
        endDate: "2026-12-20",
        newEndDate: "2026-12-24",
        milestone: { id: "m", title: "Portfolio live", from: "2026-12-06", to: "2026-12-10" },
        overdue: 3,
        overdueLandOn: "2026-12-04",
      },
      fmt,
    );
    expect(lines).toEqual([
      "12 open tasks move · ends D24",
      "Portfolio live moves to D10.",
      "The 3 overdue tasks land on D04 or later.",
      "Done tasks don't move.",
    ]);
    expect(
      rescheduleSentences(
        {
          moved: 1,
          endDate: null,
          newEndDate: null,
          milestone: null,
          overdue: 0,
          overdueLandOn: null,
        },
        fmt,
      ),
    ).toEqual(["1 open task moves", "Done tasks don't move."]);
  });
});

describe("phases", () => {
  it("names what a phase ends with: its last milestone, else its last dated task", () => {
    const tasks = [
      task({ id: "a", title: "Draft", dueDate: "2026-12-08" }),
      task({ id: "b", title: "Pitch", dueDate: "2026-12-12" }),
      task({ id: "c", title: "First client", dueDate: "2026-12-18" }),
    ];
    expect(phaseEndsWith(tasks, ["b"])).toBe("Pitch");
    expect(phaseEndsWith(tasks, [])).toBe("First client");
    expect(phaseEndsWith([task({ dueDate: null })], [])).toBeNull();
  });

  it("tells finished, now and later phases", () => {
    const allDone = [task({ status: "done" }), task({ id: "u", status: "done" })];
    expect(phaseState({ id: "p1" }, allDone, "p2")).toBe("done");
    expect(phaseState({ id: "p2" }, [task({})], "p2")).toBe("current");
    expect(phaseState({ id: "p3" }, [task({})], "p2")).toBe("later");
    // An empty phase is not "done".
    expect(phaseState({ id: "p3" }, [], "p2")).toBe("later");
  });

  it("reads a past phase that still has open tasks like the current one", () => {
    const past = { id: "p1", endDate: "2026-12-01" };
    expect(phaseState(past, [task({})], "p2", "2026-12-05")).toBe("current");
    // Not past yet, or nothing open: unchanged.
    expect(phaseState(past, [task({})], "p2", "2026-12-01")).toBe("later");
    expect(phaseState(past, [task({ status: "done" })], "p2", "2026-12-05")).toBe("done");
  });
});

describe("the behind banner's Not now", () => {
  it("stays hidden for the same overdue tasks and returns for a new one", () => {
    expect(bannerStaysHidden(null, ["a"])).toBe(false);
    const stored = overdueSignature(["b", "a"]);
    expect(bannerStaysHidden(stored, ["a", "b"])).toBe(true);
    expect(bannerStaysHidden(stored, ["a"])).toBe(true);
    expect(bannerStaysHidden(stored, ["a", "c"])).toBe(false);
  });
});

describe("the next steps suggestion", () => {
  const base = { phases, currentId: "p2", startDate: "2026-11-23", endDate: "2026-12-20" };
  const twoLeft = [
    task({ id: "1", planPhase: "p2", status: "done" }),
    task({ id: "2", planPhase: "p2", status: "open" }),
  ];

  it("shows when the current phase has one task left and the next is short", () => {
    const tasks = [...twoLeft, task({ id: "n1", planPhase: "p3" })];
    expect(nextStepsSuggestion({ ...base, tasks })).toEqual({
      phaseId: "p2",
      line: "Week 2 is almost done. Get next steps?",
    });
  });

  it("stays away with two open tasks, a long next phase, or no current phase", () => {
    const manyOpen = [...twoLeft, task({ id: "3", planPhase: "p2" })];
    expect(nextStepsSuggestion({ ...base, tasks: manyOpen })).toBeNull();
    const longNext = [
      ...twoLeft,
      ...["a", "b", "c", "d"].map((id) => task({ id, planPhase: "p3" })),
    ];
    expect(nextStepsSuggestion({ ...base, tasks: longNext })).toBeNull();
    expect(nextStepsSuggestion({ ...base, tasks: twoLeft, currentId: null })).toBeNull();
  });

  it("counts a repeat once, not its finished copies", () => {
    const tasks = [
      task({ id: "1", planPhase: "p2", status: "open" }),
      task({ id: "c", planPhase: "p2", status: "done", recurrenceOriginId: "1" }),
      task({ id: "d", planPhase: "p2", status: "done" }),
    ];
    expect(nextStepsSuggestion({ ...base, tasks })).not.toBeNull();
  });
});

describe("a plan's list View", () => {
  const param = (query: Record<string, string>) => (key: string) => query[key];

  it("reads the URL and falls back to By phase", () => {
    expect(parseListView(param({}))).toEqual({
      group: "phase",
      showDone: false,
      onlyThisWeek: false,
    });
    expect(parseListView(param({ by: "due", done: "1", week: "1" }))).toEqual({
      group: "due",
      showDone: true,
      onlyThisWeek: true,
    });
    expect(parseListView(param({ by: "nonsense" })).group).toBe("phase");
  });

  it("writes only what differs from the default", () => {
    expect(listViewParams({ group: "phase", showDone: false, onlyThisWeek: false })).toEqual({});
    expect(listViewParams({ group: "manual", showDone: true, onlyThisWeek: false })).toEqual({
      by: "manual",
      done: "1",
    });
  });

  it("finds the calendar week of today", () => {
    // Thu 3 Dec 2026, weeks from Monday.
    expect(weekBounds("2026-12-03", 1)).toEqual({ from: "2026-11-30", to: "2026-12-06" });
    // Weeks from Sunday (7).
    expect(weekBounds("2026-12-03", 7)).toEqual({ from: "2026-11-29", to: "2026-12-05" });
  });

  const tasks = [
    task({ id: "a", dueDate: "2026-12-10", position: "a3" }),
    task({ id: "b", dueDate: "2026-12-01", position: "a2", status: "done" }),
    task({ id: "c", dueDate: "2026-11-25", position: "a1" }),
    task({ id: "d", dueDate: null, position: "a0" }),
    task({ id: "s", parentId: "a", dueDate: null, position: "b0" }),
  ];
  const week = { from: "2026-11-30", to: "2026-12-06" };
  const ids = (list: StatusTask[]) => list.map((t) => t.id);
  const view = (patch: Partial<ListView>): ListView => ({
    group: "due",
    showDone: false,
    onlyThisWeek: false,
    ...patch,
  });

  it("hides done tasks unless asked, sorts by date or manual order, subtasks follow", () => {
    expect(ids(applyListView(tasks, view({}), week))).toEqual(["c", "a", "d", "s"]);
    expect(ids(applyListView(tasks, view({ showDone: true }), week))).toEqual([
      "c",
      "b",
      "a",
      "d",
      "s",
    ]);
    expect(ids(applyListView(tasks, view({ group: "manual" }), week))).toEqual([
      "d",
      "c",
      "a",
      "s",
    ]);
  });

  it("keeps this week's tasks and the overdue open ones for Only this week", () => {
    expect(ids(applyListView(tasks, view({ onlyThisWeek: true }), week))).toEqual(["c"]);
    expect(ids(applyListView(tasks, view({ onlyThisWeek: true, showDone: true }), week))).toEqual([
      "c",
      "b",
    ]);
  });
});
