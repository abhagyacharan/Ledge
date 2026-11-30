import "server-only";
import { and, desc, eq, isNull, sql } from "drizzle-orm";
import { todayIn } from "@/lib/dates";
import { db } from "@/server/db/client";
import { plans, tasks } from "@/server/db/schema";
import { getUserSettings } from "../settings";
import { getPlansDueByTasks, type ViewTask } from "../views";
import { parseEstimateLine } from "@/modules/planner/estimate";
import { countedPlanTasks } from "./listing";
import { getPlan } from "./records";

/** Small reads for the shell, the palette and the task detail, and today's tasks across plans (docs/specs/plans-redesign.md §3). */

/** An active plan for the shell: the sidebar, the Lists menu and the command palette. */
export type ActivePlanLink = {
  id: string;
  title: string;
  /** The plan's own list, when the plan made one (`list_created`); else null. */
  listId: string | null;
  done: number;
  total: number;
};

/**
 * Active plans, most recently changed first, with progress (top-level tasks; a repeat counts once):
 * the sidebar count and plan lists, the Lists menu and the command palette.
 */
export async function listActivePlanLinks(userId: string): Promise<ActivePlanLink[]> {
  const rows = await db
    .select({
      id: plans.id,
      title: plans.title,
      listId: plans.listId,
      listCreated: plans.listCreated,
    })
    .from(plans)
    .where(and(eq(plans.userId, userId), eq(plans.status, "active"), isNull(plans.deletedAt)))
    .orderBy(desc(plans.updatedAt));
  if (rows.length === 0) return [];
  const counts = await db
    .select({
      planId: tasks.planId,
      total: sql<number>`count(*)::int`,
      done: sql<number>`count(*) filter (where ${tasks.status} = 'done')::int`,
    })
    .from(tasks)
    .where(
      countedPlanTasks(
        userId,
        rows.map((r) => r.id),
      ),
    )
    .groupBy(tasks.planId);
  const byPlan = new Map(counts.map((c) => [c.planId, c]));
  return rows.map((r) => ({
    id: r.id,
    title: r.title,
    listId: r.listCreated ? r.listId : null,
    done: byPlan.get(r.id)?.done ?? 0,
    total: byPlan.get(r.id)?.total ?? 0,
  }));
}

/**
 * The chip on a task's detail ("Start freelancing · Week 1"): the plan's title and the phase's
 * name. Null when the task has no plan or the plan is not the user's or is in Trash.
 */
export async function getTaskPlanChip(
  userId: string,
  task: { planId: string | null; planPhase: string | null },
): Promise<{ planId: string; title: string; phase: string | null } | null> {
  if (!task.planId) return null;
  const plan = await getPlan(userId, task.planId);
  if (!plan || plan.status === "draft") return null;
  const phase = plan.phases.find((p) => p.id === task.planPhase)?.name ?? null;
  return { planId: plan.id, title: plan.title, phase };
}

export type PlanTodayTask = ViewTask & { planId: string; planTitle: string };

export type TodayAcrossPlans = {
  /** Open top-level tasks of active plans due today or overdue: overdue first, then by time and priority. */
  tasks: PlanTodayTask[];
  /** The minutes of the tasks that have an estimate (the first line of their notes). */
  totalMinutes: number;
  /** How many of the tasks have no estimate. */
  withoutEstimate: number;
};

/** Today's and overdue tasks from every active plan of the user, with each plan's title. */
export async function getTodayAcrossPlans(userId: string): Promise<TodayAcrossPlans> {
  const active = await db
    .select({ id: plans.id, title: plans.title })
    .from(plans)
    .where(and(eq(plans.userId, userId), eq(plans.status, "active"), isNull(plans.deletedAt)));
  if (active.length === 0) return { tasks: [], totalMinutes: 0, withoutEstimate: 0 };
  const settings = await getUserSettings(userId);
  const today = todayIn(settings.timezone);
  const titles = new Map(active.map((p) => [p.id, p.title]));
  const rows = await getPlansDueByTasks(
    userId,
    active.map((p) => p.id),
    today,
  );
  const out: PlanTodayTask[] = [];
  let totalMinutes = 0;
  let withoutEstimate = 0;
  for (const row of rows) {
    const title = row.planId ? titles.get(row.planId) : undefined;
    if (!row.planId || title === undefined) continue;
    const minutes = parseEstimateLine(row.notes).minutes;
    if (minutes === null) withoutEstimate += 1;
    else totalMinutes += minutes;
    out.push({ ...row, planId: row.planId, planTitle: title });
  }
  return { tasks: out, totalMinutes, withoutEstimate };
}
