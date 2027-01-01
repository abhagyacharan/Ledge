import "server-only";

/**
 * Data functions for tasks. Every function takes the authenticated `userId` and filters by it
 * (CLAUDE.md §5). Someone else's task looks exactly like a task that does not exist.
 *
 * "Active" means: not in Trash itself, and its list is not in Trash either. Reads only return
 * active tasks. Trashing a task also trashes its subtasks, with the same timestamp, so that
 * restoring brings back exactly the rows that were trashed together.
 */

export {
  withPlanTags,
  withReminderFlags,
  planTagOf,
  taskColumns,
  type TaskData,
  type TaskRow,
  type PlanTag,
} from "./rows";
export { listTasksInList, getListTasks, getTask, getTaskDetail } from "./reads";
export {
  createTask,
  updateTask,
  setTaskDone,
  moveTaskToList,
  reorderTask,
  updateTaskTitle,
  duplicateTask,
  type TaskPatch,
  type NewTaskInput,
} from "./writes";
export {
  RecurringRoundTaken,
  completeRecurringTask,
  undoRecurringCompletion,
  reopenRecurringCopy,
  type RecurringCompletion,
} from "./recurring";
export {
  trashTask,
  restoreTask,
  deleteTaskForever,
  trashListKeepingTasks,
  restoreTaskVisibly,
} from "./trash";
