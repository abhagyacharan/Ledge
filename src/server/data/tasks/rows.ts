import "server-only";
import { and, eq, getTableColumns, inArray, isNull } from "drizzle-orm";
import { cache } from "react";
import { todayIn } from "@/lib/dates";
import { hasActiveReminder } from "@/modules/todos/reminders";
import { db } from "@/server/db/client";
import { plans, taskReminders, tasks, type Task } from "@/server/db/schema";
import { getPushConfig } from "@/server/env";
import { phasePrefix } from "@/modules/planner/phase-label";
import { planPhaseSchema } from "@/modules/planner/schema";
import { z } from "zod";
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
 * What plan tags need from each of the user's active and done plans, by plan id. Read once per
 * request: a page asks for several sets of tasks at the same time, and each one tags its rows.
 */
const livePlans = cache(async (userId: string) => {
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
        isNull(plans.deletedAt),
        inArray(plans.status, ["active", "done"]),
      ),
    );
  return new Map(
    found.map(({ id, title, phases, startDate, endDate }) => {
      const parsed = z.array(planPhaseSchema).safeParse(phases);
      const labelled = (parsed.success ? parsed.data : []).map((phase) => ({
        id: phase.id,
        name: phase.name,
        label: startDate && endDate ? phasePrefix(phase, startDate, endDate) : null,
      }));
      return [id, { title, phases: labelled }] as const;
    }),
  );
});

/**
 * Adds the plan tag fields to rows. No query when no row has a plan, otherwise the one shared by
 * the whole request (`livePlans`). Drafts, archived plans and plans in Trash give no tag.
 */
export async function withPlanTags<T extends TaskData>(
  userId: string,
  rows: T[],
): Promise<(T & PlanTag)[]> {
  if (!rows.some((r) => r.planId)) return rows.map((r) => ({ ...r, ...NO_PLAN_TAG }));
  const byId = await livePlans(userId);
  return rows.map((r) => {
    const plan = r.planId ? byId.get(r.planId) : undefined;
    if (!plan) return { ...r, ...NO_PLAN_TAG };
    const phase = plan.phases.find((p) => p.id === r.planPhase);
    return {
      ...r,
      planTitle: plan.title,
      planPhaseLabel: phase?.label ?? null,
      planPhaseName: phase?.name ?? null,
    };
  });
}

/** The reminder rows of the user's open tasks, by task id. Read once per request, like `livePlans`. */
const openTaskReminders = cache(async (userId: string) => {
  const found = await db
    .select(getTableColumns(taskReminders))
    .from(taskReminders)
    .innerJoin(tasks, and(eq(tasks.id, taskReminders.taskId), eq(tasks.userId, userId)))
    .where(
      and(eq(taskReminders.userId, userId), eq(tasks.status, "open"), isNull(tasks.deletedAt)),
    );
  return new Map(found.map((r) => [r.taskId, r]));
});

/**
 * Adds `hasReminder` to rows: an open task with a reminder (its own, or the Settings default for
 * a task with a time) for a date that has not passed. Always false when push is not set up, and
 * for finished tasks, so rows with no open task need no query.
 */
export async function withReminderFlags<T extends TaskData>(
  userId: string,
  rows: T[],
): Promise<(T & { hasReminder: boolean })[]> {
  if (!getPushConfig() || !rows.some((r) => r.status === "open")) {
    return rows.map((r) => ({ ...r, hasReminder: false }));
  }
  const [byTask, settings] = await Promise.all([
    openTaskReminders(userId),
    getUserSettings(userId),
  ]);
  const today = todayIn(settings.timezone);
  return rows.map((r) => ({
    ...r,
    hasReminder: hasActiveReminder(r, byTask.get(r.id) ?? null, settings, today),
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
