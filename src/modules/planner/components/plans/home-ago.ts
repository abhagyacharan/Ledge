/**
 * "just now", "3 hours ago", "2 days ago", "3 weeks ago": how long since a draft was touched
 * (Plans home draft row, screen 10b). Pure; `now` is passed in so it can be tested.
 */
export function agoWords(then: Date, now: Date): string {
  const minutes = Math.max(0, Math.round((now.getTime() - then.getTime()) / 60_000));
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} ${minutes === 1 ? "minute" : "minutes"} ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} ${hours === 1 ? "hour" : "hours"} ago`;
  const days = Math.floor(hours / 24);
  if (days < 14) return `${days} ${days === 1 ? "day" : "days"} ago`;
  const weeks = Math.floor(days / 7);
  if (days < 60) return `${weeks} weeks ago`;
  const months = Math.floor(days / 30);
  return `${months} months ago`;
}

/** "Draft · question 3 of 5" to "question 3 of 5": the draft row already says "draft". */
export function draftStepShort(stepText: string): string {
  return stepText.replace(/^Draft\s*·\s*/, "");
}

/** The three example goals (Plans home empty state and the goal step), as `/plans/new?goal=…` links. */
export const EXAMPLE_GOALS = ["Run a 5k in 8 weeks", "Cook 10 new dinners", "Learn basic Spanish"];

export const exampleHref = (goal: string) => `/plans/new?goal=${encodeURIComponent(goal)}`;
