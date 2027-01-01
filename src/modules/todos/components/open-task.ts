import type { MouseEvent } from "react";
import type { TaskRow } from "@/server/data/tasks";
import type { TaskDetailData } from "./task-drawer";

/**
 * Opening a task at once. A row already holds the whole task, so its link hands it to the page's
 * task drawer, which opens with it straight away and fills in the rest (every subtask, the
 * reminder, Ask Ledge) when the server answers. A window event, like quick add and voice.
 */
export const OPEN_TASK_EVENT = "ledge:open-task";

export type OpenTaskRequest = { detail: TaskDetailData; href: string };

/** What a row knows about its task, as the drawer shows it until the full details arrive. */
export function detailFromRow(
  task: TaskRow,
  subtasks: TaskRow[],
  parentTitle: string | null,
): TaskDetailData | null {
  // A plan that gives no tag (archived, in Trash) still decides how the notes are read, and the
  // row does not know it: wait for the server.
  if (task.planId && !task.planTitle) return null;
  return {
    task,
    subtasks,
    parentTitle,
    plan:
      task.planId && task.planTitle
        ? {
            planId: task.planId,
            title: task.planTitle,
            phase: task.planPhaseLabel ?? task.planPhaseName ?? null,
            askLedge: "none",
          }
        : null,
    reminder: null,
    partial: true,
  };
}

/**
 * For a task link's onClick. Does nothing (so the link works as usual) for a click that opens a
 * new tab, a task the row does not know enough about, or a page with no drawer to answer.
 */
export function openTaskNow(
  event: MouseEvent<HTMLAnchorElement>,
  href: string,
  detail: TaskDetailData | null,
) {
  if (!detail || event.defaultPrevented || event.button !== 0) return;
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const request = new CustomEvent<OpenTaskRequest>(OPEN_TASK_EVENT, {
    detail: { detail, href },
    cancelable: true,
  });
  // The drawer calls preventDefault on the event to say it has taken over.
  if (!window.dispatchEvent(request)) event.preventDefault();
}
