import { describe, expect, it } from "vitest";
import { healthFromCounts, plansHealthHint } from "./health-hint";

const behind = (n: number) => ({ kind: "behind" as const, overdue: n });
const ok = { kind: "on_track" as const };

describe("plansHealthHint", () => {
  it("invites when there are no plans", () => {
    expect(plansHealthHint([]).figure).toBe("No plans yet");
  });
  it("words one plan with its status and next task", () => {
    const hint = plansHealthHint([
      { title: "Freelancing", health: behind(3), next: "Write a case study" },
    ]);
    expect(hint.line).toBe("Freelancing · behind by 3 · next: Write a case study");
    expect(hint.figure).toBe("Behind by 3");
  });
  it("leaves out next when there is none", () => {
    expect(plansHealthHint([{ title: "Run", health: ok, next: null }]).line).toBe("Run · on track");
  });
  it("leads with the plan furthest behind and counts the late ones", () => {
    const hint = plansHealthHint([
      { title: "A", health: ok, next: "a1" },
      { title: "B", health: behind(2), next: "b1" },
      { title: "C", health: behind(1), next: "c1" },
    ]);
    expect(hint.line).toBe("3 plans · 2 behind · next: b1");
  });
});

describe("healthFromCounts", () => {
  it("is behind, ends today or on track", () => {
    expect(healthFromCounts({ overdue: 2, endDate: "2026-12-01", today: "2026-12-01" })).toEqual(
      behind(2),
    );
    expect(healthFromCounts({ overdue: 0, endDate: "2026-12-01", today: "2026-12-01" }).kind).toBe(
      "ends_today",
    );
    expect(healthFromCounts({ overdue: 0, endDate: "2026-12-05", today: "2026-12-01" }).kind).toBe(
      "on_track",
    );
  });
});
