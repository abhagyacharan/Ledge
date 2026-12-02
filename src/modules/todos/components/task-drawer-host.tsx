import { listLists } from "@/server/data/lists";
import { phasePrefix } from "@/modules/planner/phase-label";
import { getPlan } from "@/server/data/plans";
import { plannerAvailable } from "@/server/planner";
import { getReminderSettings, getTaskReminder } from "@/server/data/reminders";
import { pushConfigured } from "@/server/push";
import { defaultChoiceFor, ownChoiceOf } from "../reminders";
import { getTask, getTaskDetail } from "@/server/data/tasks";
import { id as uuid } from "../schema";
import { TaskDrawer, type TaskDetailData } from "./task-drawer";
import type { DateContext } from "./types";

/**
 * Loads the task named by `?task=<id>` (scoped to `userId`; an id that is not the user's opens
 * nothing) and renders the detail drawer. Every screen that lists tasks includes this.
 */
export async function TaskDrawerHost({
  userId,
  taskParam,
  ctx,
}: {
  userId: string;
  taskParam: string | undefined;
  ctx: DateContext;
}) {
  const taskId = uuid.safeParse(taskParam);
  const [lists, raw] = await Promise.all([
    listLists(userId),
    taskId.success ? getTaskDetail(userId, taskId.data) : Promise.resolve(null),
  ]);

  let detail: TaskDetailData | null = null;
  if (raw) {
    const { task, subtasks } = raw;
    const parent = task.parentId ? await getTask(userId, task.parentId) : null;
    // A task from a plan names it (and its phase) in a chip that links back to the plan.
    const planRow = task.planId ? await getPlan(userId, task.planId) : null;
    const phase = planRow?.phases.find((p) => p.id === task.planPhase) ?? null;
    const plan: TaskDetailData["plan"] =
      planRow && planRow.status !== "draft"
        ? {
            planId: planRow.id,
            title: planRow.title,
            phase:
              phase && planRow.startDate && planRow.endDate
                ? phasePrefix(phase, planRow.startDate, planRow.endDate)
                : (phase?.name ?? null),
            // Only an open top-level task of an active plan can be changed in place.
            askLedge:
              planRow.status !== "active" || task.status !== "open" || task.parentId !== null
                ? "none"
                : plannerAvailable()
                  ? "on"
                  : "off",
          }
        : null;
    // The reminder row and the Settings default, when push is set up (else the field is hidden).
    // The default is passed whether or not the task has a time yet; the drawer applies it the
    // moment one is set.
    let reminder: TaskDetailData["reminder"] = null;
    if (pushConfigured()) {
      const [row, reminderSettings] = await Promise.all([
        getTaskReminder(userId, task.id),
        getReminderSettings(userId),
      ]);
      reminder = {
        // A row made for a default reminder is not the task's own: the drawer says "From your default".
        choice: ownChoiceOf(row),
        defaultChoice: reminderSettings
          ? defaultChoiceFor({ dueTime: "00:00" }, reminderSettings)
          : null,
      };
    }
    detail = { task, subtasks, parentTitle: parent?.title ?? null, plan, reminder };
  }

  return <TaskDrawer detail={detail} lists={lists} ctx={ctx} />;
}
