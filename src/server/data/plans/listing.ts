import "server-only";
import { and, asc, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import { daysBetween, todayIn } from "@/lib/dates";
import { db } from "@/server/db/client";
import { lists, plans, tasks, type PlanStatus, type Task } from "@/server/db/schema";
import { labelPhases } from "@/modules/planner/phase-label";
import { getUserSettings } from "../settings";
import { subtaskLookup } from "@/modules/todos/subtasks";
import { parseEstimateLine } from "@/modules/planner/estimate";
import { type PlanRecord, getPlan, toPlanRecord } from "./records";

/** Listing plans with their progress, and a plan's tasks. */

export type PlanListItem = PlanRecord & {
  progress: { total: number; done: number };
  /** The earliest open dated task, for "next: ..." */
  nextTask: { id: string; title: string; dueDate: string; minutes: number | null } | null;
  /** Open top-level tasks dated before today ("Behind by n"; a repeat counts once). */
  overdue: number;
  /** Days from today to the end date: 0 on the last day, negative once it has passed. Null with no end. */
  daysLeft: number | null;
  /** Done and total top-level tasks per phase, in phase order (the desktop card's lines). */
  phaseProgress: { id: string; name: string; done: number; total: number }[];
  /** When the plan or any of its tasks last changed: "most recently touched" on Plans and Home. */
  touchedAt: Date;
};

const STATUS_ORDER: Record<PlanStatus, number> = { draft: 0, active: 1, done: 2, archived: 3 };

/**
 * The one rule for which tasks of a plan count, shared by Plans and Home (`listPlans`), the
 * sidebar and Lists rings (`listActivePlanLinks`) and the plan page (`getPlanTasks`), so their
 * numbers agree: this user's top-level tasks of the plans, not in Trash, not the finished copies a
 * repeat leaves behind, and in a list that is not in Trash.
 */
export function countedPlanTasks(userId: string, planIds: string[]) {
  return and(
    eq(tasks.userId, userId),
    inArray(tasks.planId, planIds),
    isNull(tasks.deletedAt),
    isNull(tasks.parentId),
    isNull(tasks.recurrenceOriginId),
    sql`exists (select 1 from ${lists} where ${lists.id} = ${tasks.listId} and ${lists.userId} = ${userId} and ${lists.deletedAt} is null)`,
  );
}

/**
 * The user's plans (not in Trash), drafts first, then active, done and archived, newest first
 * within each. Progress counts top-level tasks; a repeating task counts once and is done only when
 * it has finished its run (the finished copies a repeat leaves behind are not counted).
 */
export async function listPlans(
  userId: string,
  options: { status?: PlanStatus } = {},
): Promise<PlanListItem[]> {
  const rows = await db
    .select()
    .from(plans)
    .where(
      and(
        eq(plans.userId, userId),
        isNull(plans.deletedAt),
        options.status ? eq(plans.status, options.status) : undefined,
      ),
    )
    .orderBy(desc(plans.updatedAt));
  if (rows.length === 0) return [];

  const settings = await getUserSettings(userId);
  const today = todayIn(settings.timezone);
  const taskRows = await db
    .select({
      id: tasks.id,
      planId: tasks.planId,
      title: tasks.title,
      notes: tasks.notes,
      planPhase: tasks.planPhase,
      status: tasks.status,
      dueDate: tasks.dueDate,
      position: tasks.position,
      updatedAt: tasks.updatedAt,
    })
    .from(tasks)
    .where(
      countedPlanTasks(
        userId,
        rows.map((r) => r.id),
      ),
    )
    .orderBy(asc(tasks.dueDate), asc(tasks.position));

  const items = rows.map((row): PlanListItem => {
    const record = toPlanRecord(row);
    const mine = taskRows.filter((t) => t.planId === row.id);
    const next = mine.find((t) => t.status === "open" && t.dueDate !== null);
    return {
      ...record,
      progress: { total: mine.length, done: mine.filter((t) => t.status === "done").length },
      nextTask: next?.dueDate
        ? {
            id: next.id,
            title: next.title,
            dueDate: next.dueDate,
            minutes: parseEstimateLine(next.notes).minutes,
          }
        : null,
      overdue: mine.filter((t) => t.status === "open" && t.dueDate !== null && t.dueDate < today)
        .length,
      daysLeft: record.endDate ? daysBetween(today, record.endDate) : null,
      phaseProgress: labelPhases(record.phases, record.startDate, record.endDate).map((phase) => {
        const inPhase = mine.filter((t) => t.planPhase === phase.id);
        return {
          id: phase.id,
          name: phase.name,
          done: inPhase.filter((t) => t.status === "done").length,
          total: inPhase.length,
        };
      }),
      touchedAt: mine.reduce(
        (latest, t) => (t.updatedAt > latest ? t.updatedAt : latest),
        record.updatedAt,
      ),
    };
  });
  return items.sort(
    (a, b) =>
      STATUS_ORDER[a.status] - STATUS_ORDER[b.status] ||
      b.updatedAt.getTime() - a.updatedAt.getTime(),
  );
}

/**
 * The plan's tasks: top-level tasks of the plan in phase order, then due date (undated last), then
 * list position, each followed by its subtasks. Tasks in Trash are not included.
 */
export async function getPlanTasks(userId: string, planId: string): Promise<Task[]> {
  const plan = await getPlan(userId, planId);
  if (!plan) return [];
  const topTasks = await db
    .select()
    .from(tasks)
    .where(countedPlanTasks(userId, [planId]));
  if (topTasks.length === 0) return [];
  const phaseIndex = new Map(plan.phases.map((p, i) => [p.id, i]));
  const rank = (t: Task) => (t.planPhase ? (phaseIndex.get(t.planPhase) ?? 999) : 999);
  topTasks.sort(
    (a, b) =>
      rank(a) - rank(b) ||
      (a.dueDate ?? "9999-12-31").localeCompare(b.dueDate ?? "9999-12-31") ||
      (a.position < b.position ? -1 : a.position > b.position ? 1 : 0),
  );
  const subs = await db
    .select()
    .from(tasks)
    .where(
      and(
        eq(tasks.userId, userId),
        inArray(
          tasks.parentId,
          topTasks.map((t) => t.id),
        ),
        isNull(tasks.deletedAt),
      ),
    )
    .orderBy(asc(tasks.position));
  const subtasksOf = subtaskLookup(subs);
  return topTasks.flatMap((t) => [t, ...subtasksOf(t.id)]);
}
