import { addDaysIso } from "@/lib/dates";
import { moveOffWeekend } from "./resolve";
import { GOAL_MAX, TITLE_MAX, type DraftPlan, type DraftTask, type PlanPhase } from "./schema";

/**
 * Edits to a draft in the review, and the prefilled goal of "Plan what's next"
 * (docs/specs/plans-redesign.md §5, §6). Pure, so they are unit tested.
 */

export type MoveResult = {
  /** The draft's tasks after the move (the other phases' tasks untouched). */
  tasks: DraftTask[];
  /** Tasks moved a full week. */
  moved: number;
  /** Tasks that stopped at the plan's last day instead of a full week. */
  stopped: number;
  /** What happened, in words, for the toast. */
  message: string;
};

/**
 * Move later by a week: every kept (not cut), dated task of one phase moves 7 days later, never
 * past the plan's last day (a task that would pass it lands on that day; with Weekdays only, on
 * the last weekday before it). A repeat's end moves with it, also held to the last day. Tasks with
 * no date stay as they are. With the phases given, the weekend nudge of a date still inside its
 * phase never pushes it past the phase's last day (it goes to the Friday before instead).
 */
export function moveLaterByWeek(
  draft: Pick<DraftPlan, "tasks" | "startDate" | "endDate"> & { phases?: PlanPhase[] },
  phaseId: string,
  options: { weekdaysOnly?: boolean } = {},
): MoveResult {
  const end = draft.endDate;
  let moved = 0;
  let stopped = 0;
  let inPhase = 0;
  const tasks = draft.tasks.map((t): DraftTask => {
    if (t.phaseId !== phaseId || t.cut || !t.dueDate) return t;
    inPhase += 1;
    if (t.dueDate >= end) {
      stopped += 1;
      return t;
    }
    const wanted = addDaysIso(t.dueDate, 7);
    let dueDate = wanted > end ? end : wanted;
    if (options.weekdaysOnly && t.repeat === "none") {
      const phaseEnd = draft.phases?.find((p) => p.id === phaseId)?.endDate ?? null;
      dueDate = moveOffWeekend(dueDate, draft.startDate, end, phaseEnd);
    }
    if (wanted > end) stopped += 1;
    else moved += 1;
    let repeatUntil = t.repeatUntil;
    if (t.repeat !== "none" && repeatUntil) {
      const later = addDaysIso(repeatUntil, 7);
      repeatUntil = later > end ? end : later;
      if (repeatUntil < dueDate) repeatUntil = dueDate;
    }
    return { ...t, dueDate, repeatUntil };
  });
  return { tasks, moved, stopped, message: moveMessage(inPhase, moved, stopped) };
}

function moveMessage(inPhase: number, moved: number, stopped: number): string {
  if (inPhase === 0) return "Nothing in this phase has a date to move.";
  const tasks = (n: number) => `${n} ${n === 1 ? "task" : "tasks"}`;
  if (moved === 0) return "These tasks are already at the plan's last day, so they stay there.";
  if (stopped === 0) return `Moved ${tasks(moved)} a week later.`;
  return `Moved ${tasks(moved)} a week later. ${stopped === 1 ? "One stops" : `${stopped} stop`} at the plan's last day.`;
}

// ---------------------------------------------------------------------------------------------
// Plan what's next

/** "Finished 14 of 16 tasks" */
export function resultLine(counts: { done: number; total: number }): string {
  return `Finished ${counts.done} of ${counts.total} ${counts.total === 1 ? "task" : "tasks"}`;
}

/**
 * The goal of the next plan: this plan's goal, then a line on how it went, within the goal's 1000
 * characters (the old goal is shortened, never the result line).
 */
export function whatsNextGoal(goal: string, counts: { done: number; total: number }): string {
  const tail = `\n\nLast time: ${resultLine(counts)}. What comes next?`;
  const room = GOAL_MAX - tail.length;
  const trimmed = goal.trim();
  const head = trimmed.length > room ? `${trimmed.slice(0, room - 1).trimEnd()}…` : trimmed;
  return `${head}${tail}`;
}

/** The new draft's title until the questions name it: "Next: Start freelancing". */
export function nextPlanTitle(title: string): string {
  return `Next: ${title}`.slice(0, TITLE_MAX).trim();
}
