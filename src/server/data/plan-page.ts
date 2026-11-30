import "server-only";
import { and, count, eq, inArray, isNotNull, isNull } from "drizzle-orm";
import { db } from "@/server/db/client";
import { plans, tasks } from "@/server/db/schema";
import { getPlan, type PlanRecord } from "./plans";

/**
 * Reads for a plan's page that the plan data functions do not cover (docs/specs/plans-redesign.md
 * §1, §6). Every function takes the authenticated `userId` and filters by it (CLAUDE.md §5).
 */

/**
 * The plan that made this list: the page of a plan's own list is the plan page (10r). Only a plan
 * that created the list (`list_created`), is not in Trash and is still active counts; a plan whose
 * tasks went into an existing list leaves that list a normal one.
 */
export async function getPlanForList(userId: string, listId: string): Promise<PlanRecord | null> {
  const [row] = await db
    .select({ id: plans.id })
    .from(plans)
    .where(
      and(
        eq(plans.userId, userId),
        eq(plans.listId, listId),
        eq(plans.listCreated, true),
        isNull(plans.deletedAt),
      ),
    )
    .limit(1);
  if (!row) return null;
  const plan = await getPlan(userId, row.id);
  // A finished or archived plan leaves a normal list behind (its tasks stay in your lists).
  return plan && plan.status === "active" ? plan : null;
}

/**
 * The finished rounds of a plan's repeating tasks (the copies a repeat leaves behind, which
 * `getPlanTasks` leaves out): the origin task and the day each round was due.
 */
export async function getDoneRounds(
  userId: string,
  originIds: string[],
): Promise<{ originId: string; dueDate: string }[]> {
  if (originIds.length === 0) return [];
  const rows = await db
    .select({ originId: tasks.recurrenceOriginId, dueDate: tasks.dueDate })
    .from(tasks)
    .where(
      and(
        eq(tasks.userId, userId),
        inArray(tasks.recurrenceOriginId, originIds),
        eq(tasks.status, "done"),
        isNull(tasks.deletedAt),
        isNotNull(tasks.dueDate),
      ),
    );
  return rows.flatMap((r) =>
    r.originId && r.dueDate ? [{ originId: r.originId, dueDate: r.dueDate }] : [],
  );
}

/** Top-level tasks of the plan that were deleted since (the "2 cut" of a finished plan). */
export async function countCutTasks(userId: string, planId: string): Promise<number> {
  const [row] = await db
    .select({ n: count() })
    .from(tasks)
    .where(
      and(
        eq(tasks.userId, userId),
        eq(tasks.planId, planId),
        isNotNull(tasks.deletedAt),
        isNull(tasks.parentId),
        isNull(tasks.recurrenceOriginId),
      ),
    );
  return row?.n ?? 0;
}
