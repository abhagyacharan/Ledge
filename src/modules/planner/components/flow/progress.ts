/** The screens of the new-plan flow, in order. */
export type FlowScreen =
  | { name: "goal" }
  | { name: "basics" }
  | { name: "questions"; index: number; total: number }
  | { name: "followups"; index: number; total: number }
  | { name: "making" }
  | { name: "review" };

/** How full the thin bar at the top is (0 to 100). */
export function stepProgress(screen: FlowScreen): number {
  switch (screen.name) {
    case "goal":
      return 10;
    case "basics":
      return 25;
    case "questions":
      return 30 + Math.round((45 * (screen.index + 1)) / Math.max(1, screen.total));
    case "followups":
      return 78;
    case "making":
      return 92;
    case "review":
      return 100;
  }
}

export type Stage = { label: string; state: "done" | "current" | "todo" };

/** The stage bar while Ledge is thinking up the questions or the follow-ups. */
export function askingStages(round: "questions" | "followups"): Stage[] {
  return [
    { label: "Goal", state: "done" },
    { label: "Basics", state: "done" },
    {
      label: round === "questions" ? "Questions, about 5" : "Last questions",
      state: "current",
    },
    { label: "Your plan", state: "todo" },
  ];
}

/** Questions are not known until Ledge has asked them; the stage says "about 5" until then. */
export const EXPECTED_QUESTIONS = 5;

/**
 * The stage bar (docs/specs/plans-redesign.md §4) names every stage: Goal, Basics, Questions and
 * Your plan. It never switches from "Step 1 of 4" to "Question 2 of 5": the Questions stage says
 * "about 5" at first, then "2 of 5", and follow-ups count as the end of it ("Last questions, 1 of 2").
 */
export function stageBar(screen: FlowScreen): Stage[] {
  const order = { goal: 0, basics: 1, questions: 2, followups: 2, making: 3, review: 3 }[
    screen.name
  ];
  const state = (i: number): Stage["state"] =>
    i < order ? "done" : i === order ? "current" : "todo";
  let questions = `Questions, about ${EXPECTED_QUESTIONS}`;
  if (screen.name === "questions") questions = `Questions ${screen.index + 1} of ${screen.total}`;
  else if (screen.name === "followups")
    questions = `Last questions, ${screen.index + 1} of ${screen.total}`;
  else if (order > 2) questions = "Questions";
  return [
    { label: "Goal", state: state(0) },
    { label: "Basics", state: state(1) },
    { label: questions, state: state(2) },
    { label: "Your plan", state: state(3) },
  ];
}
