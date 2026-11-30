"use client";

import { ArrowDown, ArrowUp, Loader2, Scissors, Timer, type LucideIcon } from "lucide-react";
import { useId, useState } from "react";
import { cn } from "@/lib/utils";
import { CHANGE_KINDS, CHANGE_LABELS, NO_SPLIT_REPEAT, type ChangeKind } from "../../change";

const ICONS: Record<ChangeKind, LucideIcon> = {
  easier: ArrowDown,
  harder: ArrowUp,
  split: Scissors,
  shorter: Timer,
};

/** What "off" says when the server has no AI key (spec §3, "No AI key"). */
export const ASK_LEDGE_OFF = "Ask Ledge is off for now: this Ledge server has no AI key.";

/**
 * "Ask Ledge to change this" (docs/specs/plans-redesign.md §5): the four chips Easier, Harder,
 * Split in two and Shorter. A tap calls `onAsk(kind)`; while it runs that chip spins and all four
 * wait. `onAsk` decides what to do with the reply (show "Ledge suggests", or apply with Undo) and
 * may return an error message to show under the chips. With `disabled` the chips are off and
 * `disabledReason` says why; a repeating task cannot be split (`repeating`).
 */
export function AskLedgeChips({
  onAsk,
  disabled = false,
  disabledReason = ASK_LEDGE_OFF,
  repeating = false,
  heading = "Ask Ledge to change this",
  className,
}: {
  onAsk: (kind: ChangeKind) => Promise<string | null | void>;
  disabled?: boolean;
  disabledReason?: string;
  repeating?: boolean;
  heading?: string | null;
  className?: string;
}) {
  const [pending, setPending] = useState<ChangeKind | null>(null);
  const [error, setError] = useState<string | null>(null);
  const id = useId();
  const reasonId = disabled ? `${id}-off` : undefined;

  async function ask(kind: ChangeKind) {
    if (disabled || pending) return;
    setPending(kind);
    setError(null);
    try {
      const problem = await onAsk(kind);
      if (typeof problem === "string" && problem) setError(problem);
    } catch {
      setError("Ledge couldn't change this right now. Try again.");
    } finally {
      setPending(null);
    }
  }

  return (
    <div className={cn("flex flex-col gap-2", className)}>
      {heading ? (
        <p className="text-xs font-semibold tracking-wide text-dash-ink-soft">{heading}</p>
      ) : null}
      <div
        role="group"
        aria-label={heading ?? "Ask Ledge to change this"}
        className="flex flex-wrap gap-2"
      >
        {CHANGE_KINDS.map((kind) => {
          const Icon = pending === kind ? Loader2 : ICONS[kind];
          const off = disabled || (kind === "split" && repeating);
          return (
            <button
              key={kind}
              type="button"
              disabled={off || pending !== null}
              aria-busy={pending === kind}
              aria-describedby={disabled ? reasonId : undefined}
              title={kind === "split" && repeating && !disabled ? NO_SPLIT_REPEAT : undefined}
              onClick={() => void ask(kind)}
              className={cn(
                "inline-flex h-11 shrink-0 items-center gap-1.5 rounded-full bg-dash-well px-4 text-sm font-medium whitespace-nowrap text-dash-ink outline-none transition-[background-color,transform] duration-150 ease-snap hover:bg-dash-edge focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-dash-well motion-reduce:transition-none",
              )}
            >
              <Icon
                aria-hidden
                className={cn(
                  "size-3.5",
                  pending === kind && "animate-spin motion-reduce:animate-none",
                )}
                strokeWidth={2.25}
              />
              {CHANGE_LABELS[kind]}
            </button>
          );
        })}
      </div>
      {disabled ? (
        <p id={reasonId} className="text-xs text-dash-ink-soft">
          {disabledReason}
        </p>
      ) : null}
      {pending ? (
        <p role="status" className="text-xs text-dash-ink-soft">
          Asking Ledge…
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="text-xs text-dash-bad">
          {error}
        </p>
      ) : null}
    </div>
  );
}
