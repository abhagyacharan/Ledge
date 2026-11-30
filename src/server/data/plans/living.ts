import "server-only";
import { and, eq, isNotNull, isNull, sql } from "drizzle-orm";
import { addDaysIso, todayIn } from "@/lib/dates";
import { PLAN_WINDOW_DAYS, type PlanResource } from "@/modules/planner/schema";
import {
  makeDateMapper,
  newEndDate,
  rescheduleTasks,
  type Schedule,
} from "@/modules/planner/reschedule";
import { db } from "@/server/db/client";
import { lists, plans, tasks, type PlanStatus } from "@/server/db/schema";
import { getUserSettings } from "../settings";
import { type PlanRecord, getPlan, live, toPlanRecord } from "./records";

/** Living plans: milestones, rename, status, resources and reschedule. */

/** Adds task ids to a plan's milestones ("Add more tasks"). Null when it is not the user's plan. */
export async function addPlanMilestones(
  userId: string,
  planId: string,
  taskIds: string[],
): Promise<PlanRecord | null> {
  const plan = await getPlan(userId, planId);
  if (!plan) return null;
  if (taskIds.length === 0) return plan;
  const next = [
    ...plan.milestoneTaskIds,
    ...taskIds.filter((id) => !plan.milestoneTaskIds.includes(id)),
  ];
  const [row] = await db
    .update(plans)
    .set({ milestoneTaskIds: next })
    .where(live(userId, planId))
    .returning();
  return row ? toPlanRecord(row) : null;
}

export async function renamePlan(
  userId: string,
  planId: string,
  title: string,
): Promise<PlanRecord | null> {
  const [row] = await db.update(plans).set({ title }).where(live(userId, planId)).returning();
  return row ? toPlanRecord(row) : null;
}

/** Active, done or archived. Done sets `completed_at`; going back clears it. Drafts have no status to set. */
export async function setPlanStatus(
  userId: string,
  planId: string,
  status: Exclude<PlanStatus, "draft">,
): Promise<PlanRecord | null> {
  const [row] = await db
    .update(plans)
    .set({ status, completedAt: status === "done" ? new Date() : null })
    .where(and(live(userId, planId), sql`${plans.status} <> 'draft'`))
    .returning();
  return row ? toPlanRecord(row) : null;
}

export async function updatePlanResources(
  userId: string,
  planId: string,
  resources: PlanResource[],
): Promise<PlanRecord | null> {
  const [row] = await db
    .update(plans)
    .set({ resources })
    .where(and(live(userId, planId), sql`${plans.status} <> 'draft'`))
    .returning();
  return row ? toPlanRecord(row) : null;
}

export type RescheduleResult =
  | { ok: true; plan: PlanRecord; moved: number }
  | { ok: false; reason: "not_found" | "bad_end_date" };

/**
 * Reschedules a plan with code only (no AI): shift every open task's due date and repeat end by n
 * days, or spread the open dated tasks onto a new end date. Nothing lands before today. Moves the
 * phases and the plan's own list target date with them.
 */
export async function reschedulePlan(
  userId: string,
  planId: string,
  schedule: Schedule,
): Promise<RescheduleResult> {
  const plan = await getPlan(userId, planId);
  if (!plan || plan.status === "draft") return { ok: false, reason: "not_found" };
  const settings = await getUserSettings(userId);
  const today = todayIn(settings.timezone);
  if (schedule.mode === "spread") {
    const max = addDaysIso(today, PLAN_WINDOW_DAYS);
    if (schedule.endDate <= today || schedule.endDate > max) {
      return { ok: false, reason: "bad_end_date" };
    }
  }
  const map = makeDateMapper(schedule, today, plan.endDate);
  const open = await db
    .select({ id: tasks.id, dueDate: tasks.dueDate, recurrenceUntil: tasks.recurrenceUntil })
    .from(tasks)
    .where(
      and(
        eq(tasks.userId, userId),
        eq(tasks.planId, planId),
        eq(tasks.status, "open"),
        isNull(tasks.deletedAt),
        isNull(tasks.parentId),
        isNotNull(tasks.dueDate),
      ),
    );
  const patches = rescheduleTasks(open, map);
  const endDate = newEndDate(schedule, today, plan.endDate);
  const phases = plan.phases.map((p) => ({
    ...p,
    startDate: map(p.startDate),
    endDate: map(p.endDate),
  }));

  const updated = await db.transaction(async (tx) => {
    for (const p of patches) {
      await tx
        .update(tasks)
        .set({ dueDate: p.dueDate, recurrenceUntil: p.recurrenceUntil })
        .where(and(eq(tasks.userId, userId), eq(tasks.id, p.id)));
    }
    if (plan.listCreated && plan.listId && endDate) {
      await tx
        .update(lists)
        .set({ targetDate: endDate })
        .where(and(eq(lists.userId, userId), eq(lists.id, plan.listId)));
    }
    const [row] = await tx
      .update(plans)
      .set({ endDate, phases })
      .where(live(userId, planId))
      .returning();
    return row;
  });
  return { ok: true, plan: toPlanRecord(updated), moved: patches.length };
}
