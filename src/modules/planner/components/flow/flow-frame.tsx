"use client";

import { Check, X } from "lucide-react";
import { useState, type ComponentProps, type ReactNode } from "react";
import { dashButton } from "@/components/dash/dash-button";
import { Sheet, SheetBody, SheetHeader } from "@/components/dash/sheet";
import { cn } from "@/lib/utils";
import type { Stage } from "./progress";
import { SoFarList, type SoFarData } from "./so-far";

/**
 * The frame every step of making a plan sits in (screens 8c to 8g): a thin progress bar, a header
 * with Close and an optional action, the stage bar (or a mono eyebrow), then the step and its
 * buttons. One centred column; with `soFar`, desktop gets "Your plan so far" as a right-hand panel
 * and a phone opens the same list from the stage bar as a bottom sheet.
 */
export function FlowFrame({
  progress,
  progressLabel = "New plan progress",
  eyebrow,
  stages,
  soFar,
  onClose,
  closeLabel = "Close",
  right,
  children,
  footer,
  busy,
}: {
  /** 0 to 100; null hides the bar. */
  progress: number | null;
  progressLabel?: string;
  /** Shown when there is no stage bar. */
  eyebrow?: string;
  stages?: Stage[];
  soFar?: SoFarData;
  onClose: () => void;
  closeLabel?: string;
  right?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  busy?: boolean;
}) {
  const [sheetOpen, setSheetOpen] = useState(false);
  return (
    <div
      className={cn(
        "dash mx-auto flex w-full gap-10",
        soFar ? "max-w-xl md:max-w-[58rem]" : "max-w-xl",
      )}
    >
      <div
        aria-busy={busy || undefined}
        className="flex min-h-[calc(100dvh-9rem)] w-full max-w-xl min-w-0 flex-1 flex-col gap-3.5 md:min-h-[calc(100dvh-8rem)]"
      >
        {progress !== null ? (
          <div
            role="progressbar"
            aria-label={progressLabel}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progress}
            className="h-1 w-full overflow-hidden rounded-full bg-dash-track"
          >
            <div
              className="h-full rounded-full bg-dash-accent transition-[width] duration-300 ease-snap motion-reduce:transition-none"
              style={{ width: `${progress}%` }}
            />
          </div>
        ) : null}
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            aria-label={closeLabel}
            onClick={onClose}
            className="grid size-11 shrink-0 place-items-center rounded-full border border-dash-edge bg-dash-card text-dash-ink outline-none transition-colors hover:bg-dash-well focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <X aria-hidden className="size-[18px]" />
          </button>
          {stages ? null : (
            <span className="font-mono text-xs font-medium text-dash-ink-soft">{eyebrow}</span>
          )}
          <div className="flex min-w-11 flex-1 justify-end">{right}</div>
        </div>
        {stages ? (
          <StageBar stages={stages} onOpen={soFar ? () => setSheetOpen(true) : undefined} />
        ) : null}
        <div className="flex flex-1 flex-col gap-3.5">{children}</div>
        {footer ? <div className="mt-auto flex gap-2 pt-6">{footer}</div> : null}
      </div>
      {soFar ? (
        <>
          <aside
            aria-label="Your plan so far"
            className="sticky top-6 mt-[4.25rem] hidden h-fit w-72 shrink-0 flex-col gap-2 rounded-3xl bg-dash-card p-3 shadow-(--dash-card-shadow) ring-1 ring-dash-edge md:flex"
          >
            <h2 className="px-3 pt-2 text-[15px] font-semibold text-dash-ink">Your plan so far</h2>
            <SoFarList lines={soFar.lines} onJump={soFar.onJump} />
          </aside>
          <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
            <SheetHeader title="Your plan so far" />
            <SheetBody>
              <SoFarList
                lines={soFar.lines}
                onJump={(target) => {
                  setSheetOpen(false);
                  soFar.onJump(target);
                }}
              />
            </SheetBody>
          </Sheet>
        </>
      ) : null}
    </div>
  );
}

/**
 * The stage bar: every stage by name. The one you are on is bold and underlined, finished ones
 * have a tick, so state is never colour alone. On a phone, with "Your plan so far" available, the
 * whole bar is one 44px button that opens it.
 */
function StageBar({ stages, onOpen }: { stages: Stage[]; onOpen?: () => void }) {
  const list = (
    <ol aria-label="Stages of making a plan" className="flex w-full items-start gap-3">
      {stages.map((stage, i) => (
        <li
          key={i}
          aria-current={stage.state === "current" ? "step" : undefined}
          className={cn(
            "flex min-w-0 items-center gap-1 border-b-2 pb-1 text-left text-[12px] leading-tight",
            i === stages.length - 1 ? "shrink-0" : "flex-1",
            stage.state === "current"
              ? "border-dash-ink font-semibold text-dash-ink"
              : stage.state === "done"
                ? "border-dash-edge font-medium text-dash-ink"
                : "border-dash-edge font-medium text-dash-ink-soft",
          )}
        >
          {stage.state === "done" ? (
            <Check aria-hidden className="size-3 shrink-0" strokeWidth={3} />
          ) : null}
          <span>{stage.label}</span>
          {stage.state === "done" ? <span className="sr-only">, done</span> : null}
        </li>
      ))}
    </ol>
  );
  if (!onOpen) return list;
  return (
    <>
      <button
        type="button"
        onClick={onOpen}
        className="-my-1 flex min-h-11 w-full items-center rounded-xl text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50 md:hidden"
      >
        {list}
        <span className="sr-only">Opens your plan so far</span>
      </button>
      <div className="hidden md:block">{list}</div>
    </>
  );
}

/** The big question or step title. */
export function StepTitle({ children, id }: { children: ReactNode; id?: string }) {
  return (
    <h1
      id={id}
      className="mt-3 font-display text-[28px] leading-[1.15] font-semibold text-dash-ink md:text-[34px]"
    >
      {children}
    </h1>
  );
}

export function StepHint({ children }: { children: ReactNode }) {
  return <p className="text-[15px] leading-normal text-dash-ink-soft">{children}</p>;
}

/** A pill choice (screen 8d). On: ink fill with a tick, so it is never colour alone. */
export function Chip({
  on,
  children,
  className,
  ...props
}: { on?: boolean } & Omit<ComponentProps<"button">, "children"> & { children: ReactNode }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={on ?? false}
      className={cn(
        "inline-flex h-11 shrink-0 items-center gap-1.5 rounded-full px-4 text-sm font-medium whitespace-nowrap outline-none transition-[background-color,color,transform] duration-150 ease-snap focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.97] motion-reduce:transition-none",
        on
          ? "bg-dash-ink font-semibold text-dash-card"
          : "bg-dash-well text-dash-ink hover:bg-dash-edge",
        className,
      )}
      {...props}
    >
      {on ? <Check aria-hidden className="size-3.5" strokeWidth={2.75} /> : null}
      {children}
    </button>
  );
}

/** The large pill buttons of the steps: Next, Back, Add plan. */
export const flowButton = (variant: "primary" | "secondary" | "well" | "ghost" = "primary") =>
  cn(dashButton({ variant }), "h-12 px-6 text-[15px] font-semibold md:h-12");
