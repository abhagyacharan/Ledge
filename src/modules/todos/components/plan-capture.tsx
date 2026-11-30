"use client";

import { Loader2, Mic } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { DashButton } from "@/components/dash/dash-button";
import { Sheet, SheetBody, SheetFooter, SheetHeader } from "@/components/dash/sheet";
import { cn } from "@/lib/utils";
import { useGoalVoice } from "@/modules/planner/components/flow/use-goal-voice";
import { useVoiceAvailable } from "@/modules/voice/components/voice-events";
import { GOAL_MAX } from "@/modules/planner/schema";
import { CaptureTypeRow, PLAN_CAPTURE_EVENT, type CaptureType } from "./capture-type-row";
import { QUICK_ADD_EVENT } from "./quick-add-button";
import { LOG_TRANSACTION_EVENT } from "@/modules/expenses/components/transaction-launcher";

/** Next turns on from this many characters, as on the goal step. */
const GOAL_NEXT_MIN = 10;

/** Where the goal goes: the new-plan flow opens at its goal step with the words filled in. */
export const planHref = (goal: string) => `/plans/new?goal=${encodeURIComponent(goal.trim())}`;

/**
 * The Plan type of the capture sheet (screen 10t): the goal box, "Speak your goal", the count
 * and the line that says what comes next. Next continues full screen at the goal step of the
 * new-plan flow with the words typed. Mounted once in the app (inside QuickAdd); the type rows of
 * the task and transaction sheets open it with PLAN_CAPTURE_EVENT.
 */
export function PlanCapture() {
  const [open, setOpen] = useState(false);
  const [count, setCount] = useState(0);
  const [prefill, setPrefill] = useState("");

  useEffect(() => {
    const show = (event: Event) => {
      const detail = (event as CustomEvent<string | undefined>).detail;
      setPrefill(typeof detail === "string" ? detail : "");
      setCount((n) => n + 1);
      setOpen(true);
    };
    window.addEventListener(PLAN_CAPTURE_EVENT, show);
    return () => window.removeEventListener(PLAN_CAPTURE_EVENT, show);
  }, []);

  const boxRef = useRef<HTMLTextAreaElement>(null);
  return (
    <Sheet open={open} onOpenChange={setOpen} initialFocus={boxRef}>
      <PlanCaptureForm
        key={count}
        initial={prefill}
        boxRef={boxRef}
        onClose={() => setOpen(false)}
      />
    </Sheet>
  );
}

function PlanCaptureForm({
  initial,
  boxRef,
  onClose,
}: {
  initial: string;
  boxRef: React.RefObject<HTMLTextAreaElement | null>;
  onClose: () => void;
}) {
  const router = useRouter();
  const voice = useVoiceAvailable();
  const [goal, setGoal] = useState(initial);
  const speak = useGoalVoice(
    useCallback(
      (text: string) =>
        setGoal((current) =>
          `${current.trim() ? `${current.trim()} ` : ""}${text}`.slice(0, GOAL_MAX),
        ),
      [],
    ),
  );
  const ready = goal.trim().length >= GOAL_NEXT_MIN;

  function pick(type: CaptureType) {
    onClose();
    if (type === "task") window.dispatchEvent(new Event(QUICK_ADD_EVENT));
    if (type === "transaction") {
      window.dispatchEvent(new CustomEvent(LOG_TRANSACTION_EVENT, { detail: "expense" }));
    }
  }

  function next(event?: FormEvent) {
    event?.preventDefault();
    if (!ready) return;
    onClose();
    router.push(planHref(goal));
  }

  return (
    <form onSubmit={next} className="flex min-h-0 flex-1 flex-col">
      <SheetHeader title="Add a plan" />
      <SheetBody>
        <div className="flex flex-col gap-4">
          <CaptureTypeRow current="plan" onPick={pick} />
          <label htmlFor="plan-capture-goal" className="sr-only">
            What do you want to do?
          </label>
          <textarea
            id="plan-capture-goal"
            ref={boxRef}
            value={goal}
            maxLength={GOAL_MAX}
            onChange={(e) => setGoal(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) next();
            }}
            placeholder="What do you want to do?"
            aria-describedby="plan-capture-count"
            className="block min-h-[150px] w-full resize-none rounded-2xl bg-dash-well p-4 text-lg leading-snug font-medium text-dash-ink caret-dash-accent outline-none placeholder:text-dash-ink-soft/70 focus-visible:ring-3 focus-visible:ring-ring/40"
          />
          <div className="flex items-center justify-between gap-3">
            {voice ? (
              <button
                type="button"
                onClick={() => void speak.toggle()}
                aria-pressed={speak.state === "listening"}
                disabled={speak.state === "working"}
                className={cn(
                  "inline-flex h-11 items-center gap-2 rounded-full px-4 text-[13px] font-medium outline-none transition-colors duration-150 focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-60",
                  speak.state === "listening"
                    ? "bg-dash-ink text-dash-card"
                    : "bg-dash-well text-dash-ink hover:bg-dash-edge",
                )}
              >
                {speak.state === "working" ? (
                  <Loader2 aria-hidden className="size-4 animate-spin motion-reduce:animate-none" />
                ) : (
                  <Mic aria-hidden className="size-4" />
                )}
                {speak.state === "listening"
                  ? "Listening. Tap to stop"
                  : speak.state === "working"
                    ? "Listening back…"
                    : "Speak your goal"}
              </button>
            ) : (
              <span />
            )}
            <span
              id="plan-capture-count"
              className="font-mono text-xs font-medium text-dash-ink-soft"
            >
              {goal.length.toLocaleString("en")} / {GOAL_MAX.toLocaleString("en")}
            </span>
          </div>
          {speak.message || speak.tooLong ? (
            <p role="status" className="text-[13px] text-dash-ink-soft">
              {speak.message ??
                "That was the longest clip Ledge can take, so it stopped listening."}
            </p>
          ) : null}
        </div>
      </SheetBody>
      <SheetFooter>
        <p className="min-w-0 flex-1 text-[13px] text-dash-ink-soft max-md:hidden">
          Next: 2 basics and about 5 questions. Takes 2 minutes.
        </p>
        <div className="flex flex-1 flex-col gap-1.5 md:flex-none">
          <p className="text-[13px] text-dash-ink-soft md:hidden">
            Next: 2 basics and about 5 questions. Takes 2 minutes.
          </p>
          <DashButton type="submit" disabled={!ready} className="h-12! font-semibold md:h-10!">
            Next
          </DashButton>
        </div>
      </SheetFooter>
    </form>
  );
}
