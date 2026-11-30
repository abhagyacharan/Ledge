import { healthWords, type PlanHealth } from "@/modules/planner/plan-status";
import type { PlansHint } from "@/modules/planner/plan-view";

export type HealthHintPlan = {
  title: string;
  health: PlanHealth;
  /** Title of the earliest open dated task, or null. */
  next: string | null;
};

/** The status from a plan's overdue count and end date (the same rule as `planHealth`). */
export function healthFromCounts(input: {
  overdue: number;
  endDate: string | null;
  today: string;
}): PlanHealth {
  if (input.overdue > 0) return { kind: "behind", overdue: input.overdue };
  if (input.endDate === input.today) return { kind: "ends_today" };
  return { kind: "on_track" };
}

const behindBy = (p: HealthHintPlan) => (p.health.kind === "behind" ? p.health.overdue : 0);

/**
 * Plans' row on Home (docs/specs/plans-redesign.md §1, screen 10p), worded with each plan's status:
 * "Start freelancing · behind by 3 · next: Write a case study". The plans arrive most recently
 * touched first; with several, the one furthest behind leads (the first of equals).
 */
export function plansHealthHint(plans: HealthHintPlan[]): PlansHint {
  if (plans.length === 0) {
    return {
      line: "Plan a goal and turn it into tasks",
      figure: "No plans yet",
      sub: "plan a goal",
    };
  }
  const lead = plans.reduce((best, p) => (behindBy(p) > behindBy(best) ? p : best));
  const next = lead.next ? ` · next: ${lead.next}` : "";
  if (plans.length > 1) {
    const behind = plans.filter((p) => behindBy(p) > 0).length;
    return {
      line: `${plans.length} plans${behind > 0 ? ` · ${behind} behind` : ""}${next}`,
      figure: `${plans.length} plans`,
      sub: behind > 0 ? `${behind} behind${next}` : lead.next ? `next: ${lead.next}` : "on track",
    };
  }
  const words = healthWords(lead.health);
  return {
    line: `${lead.title} · ${words.toLowerCase()}${next}`,
    figure: words,
    sub: `${lead.title}${next}`,
  };
}
