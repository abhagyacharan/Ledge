"use client";

import { Archive, Check, ListPlus, RotateCcw, Sparkles } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { dashButton } from "@/components/dash/dash-button";
import { cn } from "@/lib/utils";
import { run, undoToast } from "@/modules/todos/components/run-action";
import { planWhatsNextAction, setPlanStatusAction } from "../../actions";
import type { Streak } from "../../plan-status";
import { useDismissed } from "./use-dismissed";

const card =
  "rounded-2xl border border-dash-edge bg-dash-card p-4 text-dash-ink shadow-(--dash-card-shadow)";

/**
 * "Add more tasks" (docs/design/screens/plans-redesign 10l): one row at the end of the phases. Suggest goes to
 * `/plans/[id]/more`, which reviews the new tasks like a new plan. With no AI key the row is off
 * and says so.
 */
export function AddMoreRow({ planId, available }: { planId: string; available: boolean }) {
  const body = (
    <>
      <span
        aria-hidden
        className="grid size-10 shrink-0 place-items-center rounded-full bg-dash-well"
      >
        <ListPlus className="size-[18px]" strokeWidth={1.75} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-semibold">Add more tasks</span>
        <span className="mt-0.5 block text-[13px] leading-snug text-dash-ink-soft">
          {available
            ? "Next steps from what you've done."
            : "Off for now: this Ledge server has no AI key."}
        </span>
      </span>
    </>
  );
  if (!available) {
    return (
      <div
        aria-disabled
        className={cn(card, "flex min-h-[72px] items-center gap-3 py-3 opacity-70")}
      >
        {body}
      </div>
    );
  }
  return (
    <Link
      href={`/plans/${planId}/more`}
      className={cn(
        card,
        "flex min-h-[72px] items-center gap-3 py-3 outline-none transition-colors duration-150 hover:bg-dash-well/60 focus-visible:ring-3 focus-visible:ring-ring/50",
      )}
    >
      {body}
    </Link>
  );
}

/**
 * "Week 2 is almost done. Get next steps?" (10v): shown when the current phase has one task left
 * and the next phase is short. Suggest tasks opens Add more tasks; Not now hides it for this phase
 * (remembered per plan in this browser).
 */
export function AddMoreSuggestion({
  planId,
  phaseId,
  line,
}: {
  planId: string;
  phaseId: string;
  line: string;
}) {
  const { dismissedAt, dismiss } = useDismissed(`ledge:plan-more:${planId}:${phaseId}`);
  if (dismissedAt !== null) return null;
  return (
    <section
      aria-label="Suggestion"
      className="flex flex-col gap-3 rounded-2xl bg-dash-well px-4 py-3.5 md:flex-row md:items-center md:px-5"
    >
      <p className="flex min-w-0 flex-1 items-start gap-2 text-[14px] leading-snug font-semibold">
        <Sparkles aria-hidden className="mt-0.5 size-4 shrink-0" strokeWidth={2} />
        {line}
      </p>
      <div className="flex gap-2 pl-6 md:pl-0">
        <Link
          href={`/plans/${planId}/more`}
          className={cn(dashButton(), "h-11 px-5 text-[13px] md:h-10")}
        >
          Suggest tasks
        </Link>
        <button
          type="button"
          onClick={() => dismiss(1)}
          className={cn(dashButton({ variant: "ghost" }), "h-11 px-4 text-[13px] md:h-10")}
        >
          Not now
        </button>
      </div>
    </section>
  );
}

/** Changes the plan's status with an Undo that puts the old one back. */
function useStatus(planId: string, before: "active" | "done" | "archived") {
  const [pending, startTransition] = useTransition();
  function set(next: "active" | "done" | "archived", message: string) {
    startTransition(async () => {
      const result = await run(setPlanStatusAction({ planId, status: next }));
      if (!result.ok) return;
      undoToast(message, () => void run(setPlanStatusAction({ planId, status: before })));
    });
  }
  return { pending, set };
}

/**
 * Every task is done but the plan is still active: a quiet prompt to mark it done (spec 2e). It
 * never changes the status by itself.
 */
export function MarkDoneCard({ planId, title }: { planId: string; title: string }) {
  const { pending, set } = useStatus(planId, "active");
  return (
    <div className={cn(card, "flex flex-col gap-2.5")}>
      <p className="text-[15px] font-semibold">Everything is ticked off.</p>
      <p className="text-sm leading-relaxed text-dash-ink-soft">
        Mark the plan done to keep it as a record of a finished goal. Its tasks stay where they are.
      </p>
      <div>
        <button
          type="button"
          disabled={pending}
          onClick={() => set("done", `Marked "${title}" done`)}
          className={cn(dashButton({ variant: "secondary" }), "h-11 gap-2 px-5 md:h-11")}
        >
          <Check aria-hidden />
          Mark done
        </button>
      </div>
    </div>
  );
}

/**
 * A finished plan (docs/design/screens/plans-redesign 10o): the finish card that replaces Up next. "Finished 2
 * Nov", the result in words, the streak of the repeating practice task, Plan what's next (a new
 * draft with this goal and result filled in, opened at its goal step) and Archive.
 */
export function FinishCard({
  planId,
  title,
  finishedOn,
  resultLine,
  streak,
}: {
  planId: string;
  title: string;
  finishedOn: string | null;
  resultLine: string;
  streak: Streak | null;
}) {
  const router = useRouter();
  const { pending, set } = useStatus(planId, "done");
  const [next, startNext] = useTransition();

  function planNext() {
    startNext(async () => {
      const result = await run(planWhatsNextAction({ planId }));
      if (result.ok) router.push(`/plans/${result.data.planId}/setup`);
    });
  }

  return (
    <section
      aria-labelledby="finish-heading"
      className={cn(card, "flex flex-col gap-3 md:px-5 md:py-5")}
    >
      <div>
        <h2 id="finish-heading" className="text-[15px] font-semibold">
          {finishedOn ? `Finished ${finishedOn}` : "Finished"}
        </h2>
        <p className="mt-0.5 font-mono text-xs font-medium text-dash-ink-soft">{resultLine}</p>
      </div>
      {streak ? <StreakStrip streak={streak} /> : null}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={next}
          onClick={planNext}
          className={cn(
            dashButton({ variant: "primary" }),
            "h-11 flex-1 text-sm md:flex-none md:px-5",
          )}
        >
          Plan what&apos;s next
        </button>
        <button
          type="button"
          disabled={pending}
          onClick={() => set("archived", `Archived "${title}"`)}
          className={cn(dashButton({ variant: "well" }), "h-11 gap-1.5 px-4 md:h-11")}
        >
          <Archive aria-hidden />
          Archive
        </button>
      </div>
      <p className="text-xs leading-relaxed text-dash-ink-soft">
        Plan what&apos;s next starts a new plan with this goal and these results already filled in.
      </p>
    </section>
  );
}

/** One square a day the practice was due: filled when done, an outline when not, with the count in words. */
function StreakStrip({ streak }: { streak: Streak }) {
  return (
    <div>
      <div role="img" aria-label={streak.words} className="flex flex-wrap gap-[3px]">
        {streak.days.map((d) => (
          <span
            key={d.date}
            className={cn(
              "size-3 rounded-[3px]",
              d.done ? "bg-dash-ink" : "border border-dash-ink-soft/60 bg-transparent",
            )}
          />
        ))}
      </div>
      <p className="mt-1.5 text-[13px] text-dash-ink">{streak.words}</p>
    </div>
  );
}

/**
 * An archived plan's note (10v): "8 of 12 done · archived Mon 30 Nov · its tasks are still in your
 * lists", and Make active again.
 */
export function ArchivedNote({ planId, line }: { planId: string; line: string }) {
  const { pending, set } = useStatus(planId, "archived");
  return (
    <section
      aria-label="Archived"
      className={cn(card, "flex flex-col gap-3 md:flex-row md:items-center")}
    >
      <p className="min-w-0 flex-1 text-[13px] leading-relaxed text-dash-ink-soft">{line}</p>
      <div>
        <button
          type="button"
          disabled={pending}
          onClick={() => set("active", "Plan is active again")}
          className={cn(dashButton({ variant: "secondary" }), "h-11 gap-2 px-5 md:h-11")}
        >
          <RotateCcw aria-hidden />
          Make active again
        </button>
      </div>
    </section>
  );
}
