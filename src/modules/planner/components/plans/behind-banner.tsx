"use client";

import { ClockAlert } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { dashButton } from "@/components/dash/dash-button";
import { Sheet } from "@/components/dash/sheet";
import { cn } from "@/lib/utils";
import { run } from "@/modules/todos/components/run-action";
import type { DateContext } from "@/modules/todos/components/types";
import { reschedulePlanAction } from "../../actions";
import { bannerStaysHidden, bannerWords, overdueSignature } from "../../plan-page";
import type { StatusTask } from "../../plan-status";
import { RescheduleSheet, type MenuPlan, type OpenTask } from "./plan-menu";
import { useDismissedText } from "./use-dismissed";

/**
 * The behind banner (docs/design/screens/plans-redesign 10l, 10m): only for a plan that is behind. A plain
 * question and a preview in words; Move runs the existing reschedule by the suggested days, Not
 * now hides it until a new task becomes overdue (remembered per plan in this browser), and Other
 * ways opens the Reschedule sheet. Calm: the well colour, told by words and an icon.
 */
export function BehindBanner({
  plan,
  overdueIds,
  days,
  previewLine,
  moveCount,
  openTasks,
  tasks,
  milestoneTaskIds,
  ctx,
  className,
}: {
  plan: MenuPlan;
  overdueIds: string[];
  days: number;
  previewLine: string;
  moveCount: number;
  openTasks: OpenTask[];
  tasks: StatusTask[];
  milestoneTaskIds: string[];
  ctx: DateContext;
  className?: string;
}) {
  const router = useRouter();
  const { dismissed, dismiss } = useDismissedText(`ledge:plan-banner:${plan.id}`);
  const [other, setOther] = useState(false);
  const [pending, startTransition] = useTransition();

  // Hidden until a task that was not overdue when "Not now" was pressed becomes overdue.
  if (bannerStaysHidden(dismissed, overdueIds)) return null;

  function move() {
    startTransition(async () => {
      const result = await run(
        reschedulePlanAction({ planId: plan.id, schedule: { mode: "shift", days } }),
      );
      if (!result.ok) return;
      toast.success(`Moved ${result.data.moved} ${result.data.moved === 1 ? "task" : "tasks"}`);
      router.refresh();
    });
  }

  return (
    <section
      aria-label="Behind schedule"
      className={cn("rounded-2xl bg-dash-well px-4 py-3.5 text-dash-ink md:px-5", className)}
    >
      <p className="flex items-start gap-2 text-[14px] leading-snug font-semibold">
        <ClockAlert aria-hidden className="mt-0.5 size-4 shrink-0" strokeWidth={2.25} />
        {bannerWords(overdueIds.length, days)}
      </p>
      <p className="mt-1 pl-6 text-[13px] leading-relaxed text-dash-ink-soft">{previewLine}</p>
      <div className="mt-3 flex flex-wrap gap-2 pl-6">
        <button
          type="button"
          disabled={pending || moveCount === 0}
          onClick={move}
          className={cn(dashButton(), "h-11 px-5 text-[13px] md:h-10")}
        >
          Move {moveCount} {moveCount === 1 ? "task" : "tasks"}
        </button>
        <button
          type="button"
          onClick={() => dismiss(overdueSignature(overdueIds))}
          className={cn(dashButton({ variant: "ghost" }), "h-11 px-4 text-[13px] md:h-10")}
        >
          Not now
        </button>
        <button
          type="button"
          onClick={() => setOther(true)}
          className={cn(dashButton({ variant: "ghost" }), "h-11 px-4 text-[13px] md:h-10")}
        >
          Other ways
        </button>
      </div>
      <Sheet open={other} onOpenChange={setOther}>
        {other ? (
          <RescheduleSheet
            plan={plan}
            openTasks={openTasks}
            tasks={tasks}
            milestoneTaskIds={milestoneTaskIds}
            ctx={ctx}
            onDone={() => setOther(false)}
          />
        ) : null}
      </Sheet>
    </section>
  );
}
