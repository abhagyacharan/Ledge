import "server-only";

/**
 * Data functions for plans (docs/specs/plans-module.md §6). Every function takes the authenticated
 * `userId` and filters by it (CLAUDE.md §5): someone else's plan looks exactly like one that does
 * not exist. The jsonb columns are checked with Zod when read, so a bad row degrades to "empty"
 * instead of crashing a page.
 */

export { DRAFT_LIMIT, toPlanRecord, getPlan, type PlanRecord } from "./records";
export { listPlans, getPlanTasks, type PlanListItem } from "./listing";
export {
  createDraft,
  updateDraft,
  deleteDraft,
  activatePlan,
  revertToDraft,
  type DraftPatch,
} from "./drafts";
export {
  addPlanMilestones,
  renamePlan,
  setPlanStatus,
  updatePlanResources,
  reschedulePlan,
  type RescheduleResult,
} from "./living";
export {
  trashPlan,
  restorePlan,
  deletePlanForever,
  removePlanWork,
  type TrashPlanResult,
} from "./trash";
export {
  listActivePlanLinks,
  getTaskPlanChip,
  getTodayAcrossPlans,
  type ActivePlanLink,
  type PlanTodayTask,
  type TodayAcrossPlans,
} from "./shell";
export {
  getChangeableTask,
  savedTaskAsDraft,
  signSavedChangeUndo,
  readSavedChangeUndo,
  applySavedTaskChange,
  undoSavedTaskChange,
  type SavedChangeOutcome,
} from "./saved-change";
export { getPlanCounts } from "./whats-next";
