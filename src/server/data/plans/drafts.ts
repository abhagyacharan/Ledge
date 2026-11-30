import "server-only";
import { and, count, eq, isNull } from "drizzle-orm";
import type {
  DraftPlan,
  PlanAnswer,
  PlanBasics,
  PlanPhase,
  PlanQuestion,
  PlanResource,
} from "@/modules/planner/schema";
import { db } from "@/server/db/client";
import { plans, type PlanStep } from "@/server/db/schema";
import { DRAFT_LIMIT, type PlanRecord, getPlan, live, owned, toPlanRecord } from "./records";

/** Drafts: create, update, delete, Add plan (activate) and its Undo. */

/** Starts a draft at the basics step. Null when the user already has too many drafts. */
export async function createDraft(
  userId: string,
  input: { goal: string; title: string },
): Promise<PlanRecord | null> {
  const [{ n }] = await db
    .select({ n: count() })
    .from(plans)
    .where(and(eq(plans.userId, userId), eq(plans.status, "draft"), isNull(plans.deletedAt)));
  if (n >= DRAFT_LIMIT) return null;
  const [row] = await db
    .insert(plans)
    .values({ userId, goal: input.goal, title: input.title, status: "draft", step: "basics" })
    .returning();
  return toPlanRecord(row);
}

export type DraftPatch = Partial<{
  title: string;
  goal: string;
  step: PlanStep | null;
  basics: PlanBasics | null;
  questions: PlanQuestion[] | null;
  answers: PlanAnswer[] | null;
  followups: PlanQuestion[] | null;
  draft: DraftPlan | null;
  startDate: string | null;
  endDate: string | null;
}>;

/** Changes a draft (only a draft that is not in Trash). Null when there is no such draft. */
export async function updateDraft(
  userId: string,
  planId: string,
  patch: DraftPatch,
): Promise<PlanRecord | null> {
  if (Object.keys(patch).length === 0) return getPlan(userId, planId);
  const [row] = await db
    .update(plans)
    .set(patch)
    .where(and(live(userId, planId), eq(plans.status, "draft")))
    .returning();
  return row ? toPlanRecord(row) : null;
}

/** Deletes a draft for good at once: it has no tasks, so there is nothing to put in Trash. */
export async function deleteDraft(userId: string, planId: string): Promise<boolean> {
  const rows = await db
    .delete(plans)
    .where(and(owned(userId, planId), eq(plans.status, "draft")))
    .returning({ id: plans.id });
  return rows.length > 0;
}

/** Turns a draft into an active plan (Add plan). Null when it is not the user's draft. */
export async function activatePlan(
  userId: string,
  planId: string,
  input: {
    title: string;
    summary: string;
    startDate: string;
    endDate: string;
    phases: PlanPhase[];
    resources: PlanResource[];
    listId: string;
    listCreated: boolean;
    /** Ids of the tasks made from milestone cards. */
    milestoneTaskIds?: string[];
  },
): Promise<PlanRecord | null> {
  const [row] = await db
    .update(plans)
    .set({
      status: "active",
      step: null,
      draft: null,
      completedAt: null,
      title: input.title,
      summary: input.summary,
      startDate: input.startDate,
      endDate: input.endDate,
      phases: input.phases,
      resources: input.resources,
      listId: input.listId,
      listCreated: input.listCreated,
      milestoneTaskIds: input.milestoneTaskIds ?? [],
    })
    .where(and(live(userId, planId), eq(plans.status, "draft")))
    .returning();
  return row ? toPlanRecord(row) : null;
}

/** Undo of Add plan: back to a draft at review with its draft restored. */
export async function revertToDraft(
  userId: string,
  planId: string,
  draft: DraftPlan,
): Promise<PlanRecord | null> {
  const [row] = await db
    .update(plans)
    .set({
      status: "draft",
      step: "review",
      draft,
      title: draft.title,
      summary: null,
      phases: null,
      resources: null,
      startDate: null,
      endDate: null,
      listId: null,
      listCreated: false,
      milestoneTaskIds: [],
      completedAt: null,
    })
    .where(and(live(userId, planId), eq(plans.status, "active")))
    .returning();
  return row ? toPlanRecord(row) : null;
}
