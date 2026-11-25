"use client";

import { PencilLine } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { ConfirmDialog } from "@/modules/todos/components/confirm-dialog";
import { run } from "@/modules/todos/components/run-action";
import { deleteDraftAction } from "../../actions";

/**
 * One draft as a quiet row (screens 10a, 10b): "Run a 5k · question 3 of 5 · 2 days ago", with
 * Continue and Discard. `lead` puts the count first when it is the only draft ("1 draft · …").
 *
 * Discard asks first. A draft has no tasks, but it holds the goal and every answer, and there is
 * no Trash for it, so the calmer choice is one small confirmation instead of an Undo that could
 * not bring the answers back.
 */
export function DraftCard({
  planId,
  title,
  stepText,
  ago,
  lead,
  className,
}: {
  planId: string;
  title: string;
  /** Where it stopped: "question 3 of 5". */
  stepText: string;
  /** "2 days ago". */
  ago: string;
  lead?: string;
  className?: string;
}) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [pending, startTransition] = useTransition();

  function discard() {
    setConfirming(false);
    startTransition(async () => {
      const result = await run(deleteDraftAction({ planId }));
      if (!result.ok) return;
      toast.success(`Discarded "${title}"`);
      router.refresh();
    });
  }

  return (
    <div
      className={cn(
        "flex flex-wrap items-center gap-x-3 gap-y-1 transition-opacity duration-150",
        pending && "opacity-60",
        className,
      )}
    >
      <PencilLine aria-hidden className="size-4 shrink-0 text-dash-ink-soft" strokeWidth={1.75} />
      <p className="min-w-0 flex-1 basis-48 text-[13px] text-dash-ink-soft">
        {lead ? <span className="font-semibold text-dash-ink">{lead} · </span> : null}
        <span className="font-medium text-dash-ink">{title}</span>
        {" · "}
        {stepText}
        <span className="hidden md:inline"> · {ago}</span>
      </p>
      <span className="flex shrink-0 items-center">
        <Link
          href={`/plans/${planId}/setup`}
          className="inline-flex h-11 items-center rounded-full px-3 text-[13px] font-semibold text-dash-ink outline-none transition-colors duration-150 hover:bg-dash-well focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          Continue
          <span className="sr-only"> {title}</span>
        </Link>
        <button
          type="button"
          disabled={pending}
          onClick={() => setConfirming(true)}
          aria-label={`Discard ${title}`}
          className="inline-flex h-11 items-center rounded-full px-3 text-[13px] font-medium text-dash-ink-soft outline-none transition-colors duration-150 hover:bg-dash-well hover:text-dash-ink focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          Discard
        </button>
      </span>
      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title={`Discard "${title}"?`}
        description="Your goal and answers are erased. A draft has no tasks, and this can't be undone."
        confirmLabel="Discard draft"
        onConfirm={discard}
      />
    </div>
  );
}
