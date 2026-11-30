import "server-only";
import { and, count, eq, inArray, isNotNull, isNull } from "drizzle-orm";
import { db } from "@/server/db/client";
import { lists, plans, tasks } from "@/server/db/schema";
import { getList } from "../lists";
import { restoreTaskVisibly, trashTask } from "../tasks";
import { deleteTrashedListForever, deleteTrashedTaskForever } from "../trash";
import { type PlanRecord, getPlan, getPlanAnywhere, live, owned, toPlanRecord } from "./records";

/** Plans in Trash: trash, restore, delete forever and removing a plan's work. */

export type TrashPlanResult = { trashedTaskIds: string[]; listTrashed: boolean };

/**
 * Moves a plan to Trash (soft delete). With `withTasks`:
 *  - if the plan made its own list and that list holds only this plan's tasks, the list goes to
 *    Trash too (its tasks go with it, with the same timestamp, so restoring undoes exactly that);
 *  - otherwise each of the plan's tasks is trashed and its id kept in `trashed_task_ids`.
 * Without it the tasks stay where they are. The link stays until the plan is erased for good,
 * which is when the database clears it. Drafts have no Trash (see `deleteDraft`). Null when there
 * is no such plan.
 */
export async function trashPlan(
  userId: string,
  planId: string,
  options: { withTasks: boolean },
): Promise<TrashPlanResult | null> {
  const plan = await getPlan(userId, planId);
  if (!plan || plan.status === "draft") return null;
  const now = new Date();
  let listTrashed = false;
  const trashedTaskIds: string[] = [];

  if (options.withTasks) {
    if (plan.listCreated && plan.listId) {
      const list = await getList(userId, plan.listId);
      if (list && !list.isInbox) {
        const inList = await db
          .select({ planId: tasks.planId })
          .from(tasks)
          .where(
            and(
              eq(tasks.userId, userId),
              eq(tasks.listId, list.id),
              isNull(tasks.deletedAt),
              isNull(tasks.parentId),
            ),
          );
        if (inList.every((t) => t.planId === plan.id)) {
          await db
            .update(lists)
            .set({ deletedAt: now })
            .where(and(eq(lists.userId, userId), eq(lists.id, list.id), isNull(lists.deletedAt)));
          listTrashed = true;
        }
      }
    }
    if (!listTrashed) {
      const mine = await db
        .select({ id: tasks.id })
        .from(tasks)
        .where(
          and(
            eq(tasks.userId, userId),
            eq(tasks.planId, planId),
            isNull(tasks.deletedAt),
            isNull(tasks.parentId),
          ),
        );
      for (const t of mine) if (await trashTask(userId, t.id)) trashedTaskIds.push(t.id);
    }
  }
  await db.update(plans).set({ deletedAt: now, trashedTaskIds }).where(live(userId, planId));
  return { trashedTaskIds, listTrashed };
}

/** Whether the plan's list was trashed together with it (same timestamp). */
async function listTrashedWith(userId: string, plan: PlanRecord): Promise<boolean> {
  if (!plan.listId || !plan.deletedAt) return false;
  const list = await getList(userId, plan.listId, { includeTrashed: true });
  return Boolean(list?.deletedAt && list.deletedAt.getTime() === plan.deletedAt.getTime());
}

/** Takes a plan out of Trash and brings back exactly what went in with it. Null if not in Trash. */
export async function restorePlan(userId: string, planId: string): Promise<PlanRecord | null> {
  const plan = await getPlanAnywhere(userId, planId);
  if (!plan?.deletedAt) return null;
  if (await listTrashedWith(userId, plan)) {
    await db
      .update(lists)
      .set({ deletedAt: null })
      .where(and(eq(lists.userId, userId), eq(lists.id, plan.listId ?? "")));
  }
  for (const id of plan.trashedTaskIds) await restoreTaskVisibly(userId, id);
  const [row] = await db
    .update(plans)
    .set({ deletedAt: null, trashedTaskIds: [] })
    .where(and(owned(userId, planId), isNotNull(plans.deletedAt)))
    .returning();
  return row ? toPlanRecord(row) : null;
}

/**
 * Erases a plan that is in Trash. What was trashed with it (its tasks, or its list with them) goes
 * too; tasks that were left in place keep existing and lose only the link. Null/false when the
 * plan is not in Trash.
 */
export async function deletePlanForever(userId: string, planId: string): Promise<boolean> {
  const plan = await getPlanAnywhere(userId, planId);
  if (!plan?.deletedAt) return false;
  if (plan.listId && (await listTrashedWith(userId, plan))) {
    await deleteTrashedListForever(userId, plan.listId);
  }
  for (const id of plan.trashedTaskIds) await deleteTrashedTaskForever(userId, id);
  const rows = await db
    .delete(plans)
    .where(and(owned(userId, planId), isNotNull(plans.deletedAt)))
    .returning({ id: plans.id });
  return rows.length > 0;
}

/**
 * Takes back what a plan made: deletes the given tasks (and their subtasks) for good, but only
 * those that really carry this plan's id, and, when asked, the plan's list if nothing else is left
 * in it. Used by Undo and by the all-or-nothing rollback. Returns how many tasks were removed.
 */
export async function removePlanWork(
  userId: string,
  planId: string,
  options: { taskIds: string[]; listId?: string | null; deleteListIfEmpty?: boolean },
): Promise<number> {
  let removed = 0;
  if (options.taskIds.length > 0) {
    const rows = await db
      .delete(tasks)
      .where(
        and(eq(tasks.userId, userId), eq(tasks.planId, planId), inArray(tasks.id, options.taskIds)),
      )
      .returning({ id: tasks.id });
    removed = rows.length;
    // Milestones that no longer exist are forgotten (a no-op once the plan reverted to a draft).
    const gone = new Set(rows.map((r) => r.id));
    const plan = await getPlanAnywhere(userId, planId);
    if (plan && plan.milestoneTaskIds.some((id) => gone.has(id))) {
      await db
        .update(plans)
        .set({ milestoneTaskIds: plan.milestoneTaskIds.filter((id) => !gone.has(id)) })
        .where(owned(userId, planId));
    }
  }
  if (options.deleteListIfEmpty && options.listId) {
    const [left] = await db
      .select({ n: count() })
      .from(tasks)
      .where(and(eq(tasks.userId, userId), eq(tasks.listId, options.listId)));
    if (left.n === 0) {
      await db.delete(lists).where(and(eq(lists.userId, userId), eq(lists.id, options.listId)));
    }
  }
  return removed;
}
