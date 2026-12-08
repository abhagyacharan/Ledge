import "server-only";

/**
 * Settings › Send feedback: at most this many messages per person per day, so a stuck button or a
 * script can't flood the owner's inbox. In memory, like the voice limit (one server process).
 */
export const FEEDBACK_PER_DAY = 5;

const counts = new Map<string, { day: string; count: number }>();

export function takeFeedback(userId: string, now: Date = new Date()): boolean {
  const day = now.toISOString().slice(0, 10);
  const entry = counts.get(userId);
  const count = entry && entry.day === day ? entry.count : 0;
  if (count >= FEEDBACK_PER_DAY) return false;
  counts.set(userId, { day, count: count + 1 });
  return true;
}

/** Tests only. */
export function resetFeedbackLimits() {
  counts.clear();
}
