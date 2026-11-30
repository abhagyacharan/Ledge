import "server-only";
import { getPlanTasks } from "./listing";

/** Plan what's next: done and total counts (docs/specs/plans-redesign.md §6). */

/** Done and total top-level tasks of a plan (finished copies of repeats not counted). */
export async function getPlanCounts(
  userId: string,
  planId: string,
): Promise<{ done: number; total: number }> {
  const rows = (await getPlanTasks(userId, planId)).filter((t) => t.parentId === null);
  return { done: rows.filter((t) => t.status === "done").length, total: rows.length };
}
