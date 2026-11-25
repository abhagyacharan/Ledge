"use client";

import { Check, CircleAlert, Clock, Loader2, RotateCcw } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Result } from "@/lib/result";
import { cn } from "@/lib/utils";
import { BUSY_SECONDS, isBusyReason } from "./flow-logic";
import { FlowFrame, flowButton } from "./flow-frame";
import { stageBar, stepProgress } from "./progress";

/** After this long without an answer the screen gives up and offers Try again. */
export const MAKE_TIMEOUT_MS = 30_000;
const TIMEOUT_REASON = "The planner didn't answer in time. This usually clears up in a minute.";

export type MakeStatus = "making" | "busy" | "error";

/**
 * Runs `run` once on mount (and again on Try again), with a 30 second limit. Calls `onDone` with
 * the data when it works; otherwise gives the reason. A late answer after the limit is ignored.
 * When the AI is rate limited ("Ledge is busy") the status is `busy` for `BUSY_SECONDS`, counting
 * down in `seconds`, then it tries once more by itself; `tryNow` skips the wait.
 */
export function useMake<T>(run: () => Promise<Result<T>>, onDone: (data: T) => void) {
  const [status, setStatus] = useState<MakeStatus>("making");
  const [reason, setReason] = useState("");
  const [seconds, setSeconds] = useState(BUSY_SECONDS);
  const started = useRef(false);
  const token = useRef(0);
  /** The one automatic retry after a busy answer has been used. */
  const retried = useRef(false);
  const latest = useRef({ run, onDone });
  useEffect(() => {
    latest.current = { run, onDone };
  });

  const start = useCallback(() => {
    const mine = ++token.current;
    setStatus("making");
    const fail = (why: string) => {
      if (isBusyReason(why) && !retried.current) {
        setSeconds(BUSY_SECONDS);
        setStatus("busy");
      } else {
        setReason(why);
        setStatus("error");
      }
    };
    const timeout = new Promise<"timeout">((resolve) =>
      window.setTimeout(() => resolve("timeout"), MAKE_TIMEOUT_MS),
    );
    Promise.race([latest.current.run(), timeout])
      .then((outcome) => {
        if (mine !== token.current) return;
        if (outcome === "timeout") {
          token.current += 1;
          fail(TIMEOUT_REASON);
        } else if (outcome.ok) {
          latest.current.onDone(outcome.data);
        } else {
          fail(outcome.error);
        }
      })
      .catch(() => {
        if (mine !== token.current) return;
        fail("Couldn't reach the server. Check your connection and try again.");
      });
  }, []);

  useEffect(() => {
    // React runs effects twice in development; one request is enough.
    if (started.current) return;
    started.current = true;
    start();
  }, [start]);

  // The busy countdown: one tick a second, then the one retry.
  useEffect(() => {
    if (status !== "busy") return;
    const timer = window.setTimeout(() => {
      if (seconds <= 1) {
        retried.current = true;
        start();
      } else setSeconds(seconds - 1);
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [status, seconds, start]);

  return {
    status,
    reason,
    seconds,
    /** Try again from an error: a fresh go, with its own automatic retry if busy. */
    retry: () => {
      retried.current = false;
      start();
    },
    /** Skip the busy wait; this counts as the automatic retry. */
    tryNow: () => {
      retried.current = true;
      start();
    },
  };
}

const sk = "dash-skeleton";

/** Placeholder at the review's real sizes (screen 8g), so nothing jumps when the plan lands. */
export function ReviewSkeleton({ className }: { className?: string }) {
  return (
    <div aria-hidden className={cn("flex flex-1 flex-col gap-3", className)}>
      <span className={cn(sk, "mt-1 h-[30px] w-3/5")} />
      <span className={cn(sk, "h-3.5 w-11/12")} />
      <div className="flex gap-1.5">
        <span className={cn(sk, "h-11 w-36 rounded-full")} />
        <span className={cn(sk, "h-11 w-32 rounded-full")} />
        <span className={cn(sk, "h-11 w-16 rounded-full")} />
      </div>
      <div className="flex min-h-[300px] flex-1 flex-col gap-3 rounded-3xl border border-dash-edge bg-dash-card p-5">
        <span className={cn(sk, "h-3 w-2/5")} />
        <span className={cn(sk, "h-[26px] w-4/5")} />
        <span className={cn(sk, "h-[26px] w-1/2")} />
        <div className="flex gap-2.5">
          <span className={cn(sk, "h-3.5 w-20")} />
          <span className={cn(sk, "h-3.5 w-12")} />
          <span className={cn(sk, "h-3.5 w-24")} />
        </div>
        <span className={cn(sk, "h-3 w-full")} />
        <span className={cn(sk, "h-3 w-11/12")} />
        <span className={cn(sk, "h-3 w-3/5")} />
        <span className={cn(sk, "mt-2 h-4 w-3/4")} />
        <span className={cn(sk, "h-4 w-2/3")} />
      </div>
      <span className={cn(sk, "h-3 w-32 self-center")} />
      <div className="grid grid-cols-[1fr_1fr_1.3fr] gap-2">
        <span className={cn(sk, "h-12 rounded-full")} />
        <span className={cn(sk, "h-12 rounded-full")} />
        <span className={cn(sk, "h-12 rounded-full")} />
      </div>
    </div>
  );
}

/** The phone review's skim layout (phase chips, stacked phase cards) as a placeholder. */
function SkimSkeleton() {
  return (
    <div aria-hidden className="mt-2 flex flex-col gap-2.5">
      <span className={cn(sk, "h-[26px] w-3/5")} />
      <span className={cn(sk, "h-3 w-4/5")} />
      <div className="flex gap-1.5">
        <span className={cn(sk, "h-9 w-30 rounded-full")} />
        <span className={cn(sk, "h-9 w-28 rounded-full")} />
        <span className={cn(sk, "h-9 w-22 rounded-full")} />
      </div>
      <div className="flex flex-col gap-3 rounded-3xl border border-dash-edge bg-dash-card p-3.5">
        <span className={cn(sk, "h-3.5 w-[45%]")} />
        <span className={cn(sk, "h-3.5 w-[85%]")} />
        <span className={cn(sk, "h-3.5 w-[70%]")} />
        <span className={cn(sk, "h-3.5 w-[78%]")} />
      </div>
    </div>
  );
}

/**
 * Making your plan (screens 8g, 10h). While it works, Ledge reads back what it is using as checked
 * lines (`lines`), then "Writing phases and tasks" and a skeleton. When it fails or takes over 30
 * seconds the error keeps the answers with Try again and Save as draft. When the AI is rate
 * limited it counts down and tries once more by itself, with Try now.
 */
export function MakingStep({
  status,
  reason,
  seconds = BUSY_SECONDS,
  heading,
  lines,
  note = "Usually under 20 seconds. You can leave; it waits in Drafts.",
  eyebrow = "Making your plan",
  errorHeading = "Ledge couldn't make a plan right now. Your answers are kept.",
  onRetry,
  onTryNow,
  onSaveDraft,
  saveDraftLabel = "Save as draft",
  onClose,
}: {
  status: MakeStatus;
  reason: string;
  /** Seconds left of the busy wait. */
  seconds?: number;
  heading: string;
  /** The read-back lines; without them the screen shows the note and the old skeleton. */
  lines?: string[];
  note?: string;
  eyebrow?: string;
  errorHeading?: string;
  onRetry: () => void;
  onTryNow?: () => void;
  onSaveDraft: () => void;
  saveDraftLabel?: string;
  onClose: () => void;
}) {
  const stages = lines ? stageBar({ name: "making" }) : undefined;
  if (status === "busy") {
    return (
      <FlowFrame
        progress={null}
        eyebrow={eyebrow}
        stages={stages}
        onClose={onClose}
        closeLabel="Close, your answers are kept in Drafts"
      >
        <div
          role="status"
          className="my-auto flex flex-col items-center gap-2.5 rounded-3xl bg-dash-card px-6 py-7 text-center shadow-(--dash-card-shadow) ring-1 ring-dash-edge"
        >
          <span className="grid size-14 place-items-center rounded-full bg-dash-well text-dash-ink">
            <Clock aria-hidden className="size-6" />
          </span>
          {/* Read once; the counting number is for the eyes only. */}
          <span className="sr-only">Ledge is busy. Trying again in {BUSY_SECONDS} seconds.</span>
          <div
            aria-hidden
            className="mt-1.5 font-display text-xl leading-snug font-semibold text-dash-ink"
          >
            Ledge is busy. Trying again in <span className="font-mono">{seconds}</span> seconds.
          </div>
          <div
            role="progressbar"
            aria-label="Time until Ledge tries again"
            aria-valuemin={0}
            aria-valuemax={BUSY_SECONDS}
            aria-valuenow={BUSY_SECONDS - seconds}
            className="h-1 w-full overflow-hidden rounded-full bg-dash-track"
          >
            <div
              className="h-full bg-dash-accent transition-[width] duration-1000 ease-linear motion-reduce:transition-none"
              style={{ width: `${((BUSY_SECONDS - seconds) / BUSY_SECONDS) * 100}%` }}
            />
          </div>
          <div className="text-[13px] text-dash-ink-soft">
            Your answers are kept. You can leave; it waits in Drafts.
          </div>
          <button
            type="button"
            onClick={onTryNow ?? onRetry}
            className={cn(flowButton("secondary"), "mt-1.5 h-11 w-full text-sm md:h-11")}
          >
            Try now
          </button>
        </div>
      </FlowFrame>
    );
  }
  if (status === "error") {
    return (
      <FlowFrame
        progress={null}
        eyebrow={eyebrow}
        stages={stages}
        onClose={onClose}
        closeLabel="Close, your answers are kept"
      >
        <div
          role="alert"
          className="my-auto flex flex-col items-center gap-2.5 rounded-3xl bg-dash-card px-6 py-7 text-center shadow-(--dash-card-shadow) ring-1 ring-dash-edge"
        >
          <span className="grid size-14 place-items-center rounded-full bg-dash-bad-bg text-dash-bad">
            <CircleAlert aria-hidden className="size-6" />
          </span>
          <div className="mt-1.5 font-display text-xl leading-snug font-semibold text-dash-ink">
            {errorHeading}
          </div>
          <div className="text-sm leading-normal text-dash-ink-soft">{reason}</div>
          <button type="button" onClick={onRetry} className={cn(flowButton(), "mt-2.5 w-full")}>
            <RotateCcw aria-hidden className="size-[17px]" />
            Try again
          </button>
          <button
            type="button"
            onClick={onSaveDraft}
            className={cn(flowButton("secondary"), "h-11 w-full text-sm md:h-11")}
          >
            {saveDraftLabel}
          </button>
        </div>
      </FlowFrame>
    );
  }
  return (
    <FlowFrame
      progress={stepProgress({ name: "making" })}
      eyebrow={eyebrow}
      stages={stages}
      onClose={onClose}
      closeLabel="Close, the plan keeps making in Drafts"
      busy
    >
      <p
        role="status"
        aria-live="polite"
        className="mt-3 font-display text-2xl leading-tight font-semibold text-dash-ink md:text-[28px]"
      >
        {heading}
      </p>
      {lines ? (
        <>
          <ul className="flex flex-col gap-0.5 text-[15px] font-medium text-dash-ink">
            {lines.map((line) => (
              <li key={line} className="flex min-h-9 items-center gap-2.5">
                <Check aria-hidden className="size-4 shrink-0" strokeWidth={2.5} />
                {line}
              </li>
            ))}
            <li className="flex min-h-9 items-center gap-2.5 text-dash-ink-soft">
              <Loader2
                aria-hidden
                className="size-4 shrink-0 animate-spin motion-reduce:animate-none"
              />
              Writing phases and tasks
            </li>
          </ul>
          <SkimSkeleton />
        </>
      ) : (
        <>
          <p className="text-sm leading-normal text-dash-ink-soft">{note}</p>
          <ReviewSkeleton />
        </>
      )}
    </FlowFrame>
  );
}
