import "server-only";
import { and, eq, isNull } from "drizzle-orm";
import {
  basicsSchema,
  draftPlanSchema,
  planAnswerSchema,
  planPhaseSchema,
  planQuestionSchema,
  planResourceSchema,
  type DraftPlan,
  type PlanAnswer,
  type PlanBasics,
  type PlanPhase,
  type PlanQuestion,
  type PlanResource,
} from "@/modules/planner/schema";
import { db } from "@/server/db/client";
import { plans, type Plan, type PlanStatus, type PlanStep } from "@/server/db/schema";
import { z } from "zod";

/** Plan rows as records: the shape pages use, reading jsonb columns leniently, and single-plan reads. */

/** A person may keep this many unfinished drafts. */
export const DRAFT_LIMIT = 20;

export type PlanRecord = {
  id: string;
  title: string;
  goal: string;
  status: PlanStatus;
  step: PlanStep | null;
  startDate: string | null;
  endDate: string | null;
  basics: PlanBasics | null;
  /** null: not asked yet. */
  questions: PlanQuestion[] | null;
  /** Answers to both rounds (follow-up ids start with "f"). */
  answers: PlanAnswer[];
  /** null: the follow-up round has not been asked (and may still be); [] means nothing to ask. */
  followups: PlanQuestion[] | null;
  draft: DraftPlan | null;
  summary: string;
  phases: PlanPhase[];
  resources: PlanResource[];
  listId: string | null;
  listCreated: boolean;
  trashedTaskIds: string[];
  /** The plan's milestone tasks (checkpoints), so its page can mark them. */
  milestoneTaskIds: string[];
  completedAt: Date | null;
  deletedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

export const lenient = <T extends z.ZodType>(schema: T, value: unknown): z.infer<T> | null => {
  const parsed = schema.safeParse(value);
  return parsed.success ? parsed.data : null;
};

export function toPlanRecord(row: Plan): PlanRecord {
  return {
    id: row.id,
    title: row.title,
    goal: row.goal,
    status: row.status,
    step: row.step,
    startDate: row.startDate,
    endDate: row.endDate,
    basics: lenient(basicsSchema, row.basics),
    questions: lenient(z.array(planQuestionSchema), row.questions),
    answers: lenient(z.array(planAnswerSchema), row.answers) ?? [],
    followups: lenient(z.array(planQuestionSchema), row.followups),
    draft: lenient(draftPlanSchema, row.draft),
    summary: row.summary ?? "",
    phases: lenient(z.array(planPhaseSchema), row.phases) ?? [],
    resources: lenient(z.array(planResourceSchema), row.resources) ?? [],
    listId: row.listId,
    listCreated: row.listCreated,
    trashedTaskIds: lenient(z.array(z.uuid()), row.trashedTaskIds) ?? [],
    milestoneTaskIds: lenient(z.array(z.uuid()), row.milestoneTaskIds) ?? [],
    completedAt: row.completedAt,
    deletedAt: row.deletedAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export const owned = (userId: string, planId: string) =>
  and(eq(plans.userId, userId), eq(plans.id, planId));
export const live = (userId: string, planId: string) =>
  and(owned(userId, planId), isNull(plans.deletedAt));

/** One plan that is not in Trash. */
export async function getPlan(userId: string, planId: string): Promise<PlanRecord | null> {
  const [row] = await db.select().from(plans).where(live(userId, planId));
  return row ? toPlanRecord(row) : null;
}

/** One plan, trashed or not. */
export async function getPlanAnywhere(userId: string, planId: string): Promise<PlanRecord | null> {
  const [row] = await db.select().from(plans).where(owned(userId, planId));
  return row ? toPlanRecord(row) : null;
}
