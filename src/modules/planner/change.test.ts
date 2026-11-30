import { describe, expect, it } from "vitest";
import {
  buildChangeMessage,
  CHANGE_JSON_SCHEMA,
  CHANGE_KINDS,
  CHANGE_SYSTEM_PROMPT,
  modelChange,
  resolveChange,
  splitKey,
  type ModelChangeTask,
} from "./change";
import { fakeChange } from "./fake";
import type { DraftTask } from "./schema";

/** "Ask Ledge to change this": the reply's caps and what is sent (docs/specs/plans-redesign.md §5, §7). */

const start = "2026-11-23";
const end = "2026-12-20";

const original: DraftTask = {
  key: "t4",
  title: "Build two sample sites",
  notes: "One for a café, one for a gym.",
  phaseId: "p2",
  dueDate: "2026-12-01",
  priority: 2,
  repeat: "none",
  repeatUntil: null,
  estimateMinutes: 90,
  milestone: false,
  subtasks: ["Design a café landing page", "Design a gym landing page", "Export both"],
  check: null,
};

const part = (over: Partial<ModelChangeTask> = {}): ModelChangeTask => ({
  title: "Build the café sample site",
  notes: "Keep it to one page.",
  dueDate: "2026-12-01",
  estimateMinutes: 45,
  subtasks: ["Design it", "Export it"],
  ...over,
});

const resolve = (
  tasks: ModelChangeTask[],
  kind: (typeof CHANGE_KINDS)[number],
  over: Partial<DraftTask> = {},
) => resolveChange({ tasks }, { kind, original: { ...original, ...over }, start, end });

describe("resolveChange caps", () => {
  it("makes exactly two tasks for a split, in date order, keeping phase and priority", () => {
    const out = resolve(
      [
        part(),
        part({ title: "Build the gym sample site", dueDate: "2026-11-30" }),
        part({ title: "A third one" }),
      ],
      "split",
    );
    expect(out).toHaveLength(2);
    expect(out?.map((t) => t.key)).toEqual(["t4", "t4s2"]);
    expect(out?.every((t) => t.phaseId === "p2" && t.priority === 2)).toBe(true);
    // The second part is never before the first.
    expect(out?.[1]?.dueDate).toBe("2026-12-01");
  });

  it("refuses a split that is not two tasks", () => {
    expect(resolve([part()], "split")).toBeNull();
    expect(resolve([part(), part({ title: "   " })], "split")).toBeNull();
  });

  it("gives one task for the other kinds", () => {
    for (const kind of ["easier", "harder", "shorter"] as const) {
      const out = resolve([part(), part({ title: "Extra" })], kind);
      expect(out).toHaveLength(1);
      expect(out?.[0]?.key).toBe("t4");
    }
    expect(resolve([], "easier")).toBeNull();
  });

  it("keeps dates inside the plan, else the task's own date", () => {
    expect(resolve([part({ dueDate: "2027-02-01" })], "easier")?.[0]?.dueDate).toBe("2026-12-01");
    expect(resolve([part({ dueDate: "2026-11-01" })], "easier")?.[0]?.dueDate).toBe("2026-12-01");
    expect(resolve([part({ dueDate: "soon" })], "easier")?.[0]?.dueDate).toBe("2026-12-01");
    expect(resolve([part({ dueDate: "2026-12-05" })], "harder")?.[0]?.dueDate).toBe("2026-12-05");
  });

  it("holds the estimate to 5 to 240 minutes, and Shorter to less than before", () => {
    expect(resolve([part({ estimateMinutes: 900 })], "harder")?.[0]?.estimateMinutes).toBe(240);
    expect(resolve([part({ estimateMinutes: 1 })], "easier")?.[0]?.estimateMinutes).toBe(5);
    expect(resolve([part({ estimateMinutes: 120 })], "shorter")?.[0]?.estimateMinutes).toBe(45);
    expect(resolve([part({ estimateMinutes: null })], "easier")?.[0]?.estimateMinutes).toBe(90);
    expect(
      resolve([part({ estimateMinutes: null }), part({ estimateMinutes: null })], "split")?.map(
        (t) => t.estimateMinutes,
      ),
    ).toEqual([45, 45]);
  });

  it("caps subtasks at 5 and titles at 200 characters, and cleans them", () => {
    const out = resolve(
      [
        part({
          title: `  ${"x".repeat(600)}  `,
          subtasks: ["a", " ", "b", "c", "d", "e", "f", "g"],
          notes: "n".repeat(900),
        }),
      ],
      "harder",
    );
    expect(out?.[0]?.title.length).toBe(200);
    expect(out?.[0]?.subtasks).toEqual(["a", "b", "c", "d", "e"]);
    expect(out?.[0]?.notes.length).toBe(400);
  });

  it("keeps a repeat's date and rule and drops its subtasks; a repeat can't be split", () => {
    const repeat: Partial<DraftTask> = {
      repeat: "weekdays",
      repeatUntil: end,
      subtasks: [],
      dueDate: "2026-11-24",
    };
    const out = resolve([part({ dueDate: "2026-12-10" })], "easier", repeat);
    expect(out?.[0]).toMatchObject({
      repeat: "weekdays",
      repeatUntil: end,
      dueDate: "2026-11-24",
      subtasks: [],
    });
    expect(resolve([part(), part()], "split", repeat)).toBeNull();
  });

  it("keeps a milestone on the last part only", () => {
    const out = resolve([part(), part({ dueDate: "2026-12-02" })], "split", { milestone: true });
    expect(out?.map((t) => t.milestone)).toEqual([false, true]);
  });

  it("moves new dates off the weekend with Weekdays only", () => {
    const out = resolveChange(
      { tasks: [part({ dueDate: "2026-12-05" })] },
      { kind: "easier", original, start, end, weekdaysOnly: true },
    );
    expect(out?.[0]?.dueDate).toBe("2026-12-07");
  });

  it("gives the second part a key nobody uses", () => {
    expect(splitKey("t4")).toBe("t4s2");
    expect(splitKey("t4", ["t4s2"])).toBe("t4s3");
    expect(splitKey("x".repeat(20)).length).toBe(20);
  });
});

describe("the fake answers every kind", () => {
  it.each(CHANGE_KINDS)("%s", (kind) => {
    const reply = modelChange.parse(fakeChange(kind, original));
    const out = resolveChange(reply, { kind, original, start, end });
    expect(out).not.toBeNull();
    expect(out).toHaveLength(kind === "split" ? 2 : 1);
  });
});

describe("what is sent", () => {
  it("is only the task, the goal, the basics and the plan's dates", () => {
    const message = buildChangeMessage(
      { today: "2026-11-26", weekday: "Thursday", timeZone: "Asia/Kolkata" },
      {
        kind: "split",
        goal: "Start freelancing",
        basics: { length: "1m", minutesPerDay: 30, weekdaysOnly: true },
        start,
        end,
        phaseName: "Portfolio",
        task: original,
      },
    );
    expect(message).toContain('"""Start freelancing"""');
    expect(message).toContain("Plan: first day 2026-11-23, last day 2026-12-20");
    expect(message).toContain("Time they can give: 30 minutes a day, weekdays");
    expect(message).toContain("Change asked: split");
    expect(message).toContain('"title":"Build two sample sites"');
    expect(message).toContain('"phase":"Portfolio"');
    expect(message).not.toContain("existingLists");
    expect(message).not.toContain("t4");
  });

  it("has a fixed system prompt and a strict schema matching the Zod one", () => {
    expect(CHANGE_SYSTEM_PROMPT).not.toMatch(/2026-/);
    expect(CHANGE_SYSTEM_PROMPT).toContain("exactly two tasks");
    expect(CHANGE_JSON_SCHEMA.required).toEqual(["tasks"]);
    const item = CHANGE_JSON_SCHEMA.properties.tasks.items;
    expect(item.additionalProperties).toBe(false);
    expect([...item.required].sort()).toEqual(Object.keys(item.properties).sort());
    expect(Object.keys(item.properties)).toEqual(
      Object.keys(modelChange.shape.tasks.element.shape),
    );
  });
});
