import "server-only";
import { and, eq, getTableColumns, inArray, isNull } from "drizzle-orm";
import { todayIn } from "@/lib/dates";
import { hasActiveReminder } from "@/modules/todos/reminders";
import { db } from "@/server/db/client";
import { plans, taskReminders, tasks, type Task } from "@/server/db/schema";
import { getPushConfig } from "@/server/env";
import { phasePrefix } from "@/modules/planner/phase-label";
import { planPhaseSchema } from "@/modules/planner/schema";
import { z } from "zod";
import { getReminderSettings } from "../reminders";
import { getUserSettings } from "../settings";

/** Task rows as the screens show them: plan tags and reminder bells added to plain rows. */

/** A task without its full-text index column, which only the database reads. */
export type TaskData = Omit<Task, "search">;

// eslint-disable-next-line @typescript-eslint/no-unused-vars -- taken out, so it never reaches a page
const { search, ...withoutSearch } = getTableColumns(tasks);

/** The columns screens get: everything but `search`, which would be sent to the browser for nothing. */
export const taskColumns = withoutSearch;

/**
 * A task as the screens show it. `hasReminder` is set by the list and view queries (the bell).
 * The plan tag (docs/specs/plans-redesign.md §1, "Start freelancing · Week 2") comes from
 * `withPlanTags`: `planTitle` is set only when the task's plan is active or done and not in Trash
 * (the task's own `planId` and `planPhase` columns say which plan and phase id).
 */
export type TaskRow = TaskData & {
  hasReminder?: boolean;
  /** The plan's title, or null when the task has no live plan. */
  planTitle?: string | null;
  /** "Week 2" or "Days 3–5": the phase's place in the plan; null without a phase. */
  planPhaseLabel?: string | null;
  /** The phase's own name ("Portfolio"); null without a phase. */
  planPhaseName?: string | null;
};

export type PlanTag = {
  planTitle: string | null;
  planPhaseLabel: string | null;
  planPhaseName: string | null;
};

const NO_PLAN_TAG: PlanTag = { planTitle: null, planPhaseLabel: null, planPhaseName: null };

/**
 * Adds the plan tag fields to rows. One query for the plans the rows point at (none when no row
 * has a plan), never one per task. Drafts, archived plans and plans in Trash give no tag.
 */
export async function withPlanTags<T extends TaskData>(
  userId: string,
  rows: T[],
): Promise<(T & PlanTag)[]> {
  const ids = [...new Set(rows.map((r) => r.planId).filter((id): id is string => Boolean(id)))];
  if (ids.length === 0) return rows.map((r) => ({ ...r, ...NO_PLAN_TAG }));
  const found = await db
    .select({
      id: plans.id,
      title: plans.title,
      phases: plans.phases,
      startDate: plans.startDate,
      endDate: plans.endDate,
    })
    .from(plans)
    .where(
      and(
        eq(plans.userId, userId),
        inArray(plans.id, ids),
        isNull(plans.deletedAt),
        inArray(plans.status, ["active", "done"]),
      ),
    );
  const byId = new Map(found.map((p) => [p.id, p]));
  return rows.map((r) => {
    const plan = r.planId ? byId.get(r.planId) : undefined;
    if (!plan) return { ...r, ...NO_PLAN_TAG };
    const parsed = z.array(planPhaseSchema).safeParse(plan.phases);
    const phase = parsed.success ? parsed.data.find((p) => p.id === r.planPhase) : undefined;
    const label =
      phase && plan.startDate && plan.endDate
        ? phasePrefix(phase, plan.startDate, plan.endDate)
        : null;
    return {
      ...r,
      planTitle: plan.title,
      planPhaseLabel: label,
      planPhaseName: phase?.name ?? null,
    };
  });
}

/**
 * Adds `hasReminder` to rows: an open task with a reminder (its own, or the Settings default for
 * a task with a time created after the default last changed) for a date that has not passed.
 * Always false when push is not set up. One query for the user's reminder rows, none per task.
 */
export async function withReminderFlags<T extends TaskData>(
  userId: string,
  rows: T[],
): Promise<(T & { hasReminder: boolean })[]> {
  if (rows.length === 0 || !getPushConfig()) {
    return rows.map((r) => ({ ...r, hasReminder: false }));
  }
  const [reminders, reminderSettings, settings] = await Promise.all([
    db
      .select()
      .from(taskReminders)
      .where(
        and(
          eq(taskReminders.userId, userId),
          inArray(
            taskReminders.taskId,
            rows.map((r) => r.id),
          ),
        ),
      ),
    getReminderSettings(userId),
    getUserSettings(userId),
  ]);
  const byTask = new Map(reminders.map((r) => [r.taskId, r]));
  const defaults = {
    reminderDefault: reminderSettings?.reminderDefault ?? "none",
    reminderDefaultSince: reminderSettings?.reminderDefaultSince ?? null,
  };
  const today = todayIn(settings.timezone);
  return rows.map((r) => ({
    ...r,
    hasReminder: hasActiveReminder(r, byTask.get(r.id) ?? null, defaults, today),
  }));
}

/** Just the plan tag fields of a tagged row. */
export function planTagOf(row: PlanTag): PlanTag {
  return {
    planTitle: row.planTitle,
    planPhaseLabel: row.planPhaseLabel,
    planPhaseName: row.planPhaseName,
  };
}
