"use client";

import { Check, CircleAlert, Loader2, X } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { problemsLine } from "./review-logic";
import { TitleField } from "./review-parts";
import { ListOptions, type ListState } from "./summary";

/** A key as a small chip (the footer and the Add plan button). */
export function Kbd({ children, className }: { children: string; className?: string }) {
  return (
    <kbd
      className={cn(
        "inline-flex min-w-5 items-center justify-center rounded-md bg-dash-well px-1.5 py-0.5 font-mono text-[11px] font-medium text-dash-ink shadow-[inset_0_0_0_1px_var(--dash-edge)]",
        className,
      )}
    >
      {children}
    </kbd>
  );
}

/**
 * The one header of the review (screens 10i, 10j, 10k), for both sizes and both modes: close,
 * the plan's name, its summary and counts, where the tasks go (a popover), and Add plan from the
 * first second. With problems Add plan stays visible but off and says what is left. The top row
 * sticks on a phone so Add plan is always in reach.
 */
export function ReviewHeader({
  mode,
  eyebrow,
  title,
  onTitle,
  titleError,
  summary,
  counts,
  overNote,
  listState,
  onListChange,
  destination,
  addLabel,
  adding,
  empty,
  problemCount,
  onShowFirst,
  onAdd,
  onClose,
  closeLabel,
  saveStatus,
  children,
}: {
  mode: "new" | "more";
  eyebrow: string;
  /** New: the editable name. More: the heading, plain text. */
  title: string;
  onTitle?: (next: string) => void;
  titleError?: string;
  summary: string | null;
  counts: string | null;
  /** The phone's line when a week is over its time. */
  overNote: string | null;
  listState: ListState;
  onListChange: (next: ListState) => void;
  destination: string;
  addLabel: string;
  adding: boolean;
  /** Nothing is kept. */
  empty: boolean;
  problemCount: number;
  onShowFirst: () => void;
  onAdd: () => void;
  onClose: () => void;
  closeLabel: string;
  saveStatus: string;
  /** The phone's Skim / One by one switch. */
  children?: React.ReactNode;
}) {
  const blocked = problemCount > 0 || empty;
  return (
    <header className="flex flex-col gap-2.5">
      <div className="sticky top-0 z-20 -mx-4 flex items-center gap-2 bg-background/95 px-4 py-2 backdrop-blur-sm md:static md:mx-0 md:bg-transparent md:px-0 md:py-0 md:backdrop-blur-none">
        <button
          type="button"
          aria-label={closeLabel}
          onClick={onClose}
          className="grid size-11 shrink-0 place-items-center rounded-full border border-dash-edge bg-dash-card text-dash-ink outline-none hover:bg-dash-well focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          {adding ? (
            <Loader2 aria-hidden className="size-[18px] animate-spin motion-reduce:animate-none" />
          ) : (
            <X aria-hidden className="size-[18px]" />
          )}
        </button>
        <span className="min-w-0 flex-1 truncate font-mono text-xs font-medium text-dash-ink-soft">
          {eyebrow}
        </span>
        <span aria-live="polite" className="font-mono text-xs text-dash-ink-soft">
          {saveStatus}
        </span>
        <button
          type="button"
          aria-keyshortcuts="Control+Enter"
          aria-disabled={blocked || adding}
          aria-describedby={blocked ? "review-add-reason" : undefined}
          onClick={() => {
            if (!blocked && !adding) onAdd();
          }}
          className={cn(
            "inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-full bg-dash-ink px-5 text-[15px] font-semibold text-dash-card outline-none transition-[transform,background-color,opacity] duration-150 hover:bg-dash-ink/85 focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.97] motion-reduce:transition-none",
            (blocked || adding) && "opacity-50 hover:bg-dash-ink active:scale-100",
          )}
        >
          <Check aria-hidden className="size-4" />
          {addLabel}
          <Kbd className="hidden bg-transparent text-dash-card shadow-[inset_0_0_0_1px_currentColor] lg:inline-flex">
            Ctrl Enter
          </Kbd>
        </button>
      </div>

      {mode === "new" ? (
        <TitleField value={title} onChange={(v) => onTitle?.(v)} big error={titleError} />
      ) : (
        <h1 className="font-display text-[26px] leading-[1.15] font-semibold tracking-[-0.01em] text-dash-ink md:text-[32px]">
          {title}
        </h1>
      )}
      {summary ? <p className="text-sm leading-snug text-dash-ink-soft">{summary}</p> : null}
      {counts ? (
        <p className="font-mono text-xs leading-snug font-medium text-dash-ink">{counts}</p>
      ) : null}
      {mode === "new" ? (
        <p className="flex flex-wrap items-center gap-x-1 text-[13px] text-dash-ink-soft">
          <span>{listState.other ? "Into a list:" : "Into a new list:"}</span>
          <Popover>
            <span className="font-medium text-dash-ink">
              {listState.other ? destination : listState.name || "a new list"}
            </span>
            <span aria-hidden>·</span>
            <PopoverTrigger className="inline-flex h-11 items-center rounded-full px-2 font-semibold text-dash-ink underline underline-offset-2 outline-none hover:bg-dash-well focus-visible:ring-3 focus-visible:ring-ring/50 md:h-8">
              Change
            </PopoverTrigger>
            <PopoverContent
              align="start"
              className="dash w-[min(22rem,calc(100vw-2rem))] gap-0 rounded-2xl border border-dash-edge bg-dash-card p-2 text-dash-ink shadow-[0_12px_32px_-8px_rgb(0_0_0/0.22)] ring-0"
            >
              <ListOptions compact state={listState} onChange={onListChange} />
            </PopoverContent>
          </Popover>
        </p>
      ) : null}
      {overNote ? (
        <p className="flex items-center gap-1.5 text-[13px] font-medium text-dash-ink lg:hidden">
          <CircleAlert aria-hidden className="size-3.5 shrink-0" />
          {overNote}
        </p>
      ) : null}
      {blocked ? (
        <p
          id="review-add-reason"
          role="status"
          className="flex flex-wrap items-center gap-x-2 gap-y-0.5 rounded-xl bg-dash-bad-bg px-3 py-2 text-[13px] leading-snug font-medium text-dash-bad"
        >
          <CircleAlert aria-hidden className="size-3.5 shrink-0" />
          <span>
            {problemCount > 0 ? problemsLine(problemCount) : "Keep at least one task to add."}
          </span>
          {problemCount > 0 ? (
            <button
              type="button"
              onClick={onShowFirst}
              className="inline-flex h-11 items-center rounded-full px-2 font-semibold underline underline-offset-2 outline-none focus-visible:ring-3 focus-visible:ring-ring/50 md:h-8"
            >
              Show the first
            </button>
          ) : null}
        </p>
      ) : null}
      {children}
    </header>
  );
}
