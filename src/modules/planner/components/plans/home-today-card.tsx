import { SectionCard } from "@/components/dash/page-title";
import { TaskList } from "@/modules/todos/components/task-groups";
import type { DateContext } from "@/modules/todos/components/types";
import type { TodayAcrossPlans } from "@/server/data/plans";
import { minutesWords } from "../../plan-status";

/**
 * "Today across your plans" (screens 10a, 10b): today's and overdue tasks from every active plan
 * as real task rows (tick them, open the drawer), each with its plan's name. The heading carries
 * the count and the total time of the tasks that have an estimate.
 */
export function HomeTodayCard({ today, ctx }: { today: TodayAcrossPlans; ctx: DateContext }) {
  const count = today.tasks.length;
  const time = today.totalMinutes > 0 ? ` · about ${minutesWords(today.totalMinutes)}` : "";
  return (
    <SectionCard
      id="plans-today"
      heading="Today across your plans"
      aside={
        count > 0 ? (
          <span className="font-mono text-xs font-medium text-dash-ink-soft">
            {count} {count === 1 ? "task" : "tasks"}
            {time}
          </span>
        ) : null
      }
    >
      {count === 0 ? (
        <p className="pb-3 text-[13px] text-dash-ink-soft">Nothing due today in your plans.</p>
      ) : (
        <TaskList tasks={today.tasks} allTasks={[]} ctx={ctx} />
      )}
      {count > 0 && today.withoutEstimate > 0 ? (
        <p className="pb-2 text-xs text-dash-ink-soft">
          {today.withoutEstimate} of them {today.withoutEstimate === 1 ? "has" : "have"} no
          estimate.
        </p>
      ) : null}
    </SectionCard>
  );
}
