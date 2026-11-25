"use client";

import { ArrowLeft, RotateCcw } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Result } from "@/lib/result";
import { cn } from "@/lib/utils";
import {
  askFollowupsAction,
  askQuestionsAction,
  makePlanAction,
  saveAnswersAction,
  saveBasicsAction,
  saveFollowupAnswersAction,
  saveGoalAction,
} from "../../actions";
import type { DraftPlan, PlanAnswer, PlanBasics, PlanQuestion } from "../../schema";
import { ReviewScreen } from "../review/review-screen";
import { BasicsStep } from "./basics-step";
import { call, problemOf } from "./call";
import { buildSoFar, BUSY_SECONDS, makingLines, sameTarget, type SoFarTarget } from "./flow-logic";
import { FlowFrame, flowButton } from "./flow-frame";
import { GoalStep } from "./goal-step";
import { MakingStep, useMake } from "./making-step";
import { askingStages, stepProgress, type Stage } from "./progress";
import { QuestionStep } from "./question-step";
import type { FlowDates, SetupPlan } from "./types";

type Screen = "goal" | "basics" | "askQ" | "questions" | "askF" | "followups" | "making" | "review";

function firstScreen(plan: SetupPlan): Screen {
  switch (plan.step) {
    case "goal":
      return "goal";
    case "basics":
      return "basics";
    case "questions":
      return plan.questions && plan.questions.length > 0 ? "questions" : "askQ";
    case "followups":
      return plan.followups && plan.followups.length > 0 ? "followups" : "making";
    case "making":
      return "making";
    case "review":
      return plan.draft ? "review" : "making";
    default:
      return plan.draft ? "review" : "basics";
  }
}

/**
 * `/plans/[id]/setup`: the steps of a draft, resumed where it was left. Every step saves as it
 * goes (the actions store the answers on the draft), so closing the page loses nothing.
 */
export function SetupFlow({
  plan,
  dates,
  voice,
}: {
  plan: SetupPlan;
  dates: FlowDates;
  voice: boolean;
}) {
  const router = useRouter();
  const planId = plan.id;
  const [screen, setScreen] = useState<Screen>(() => firstScreen(plan));
  const [goal, setGoal] = useState(plan.goal);
  const [basics, setBasics] = useState<PlanBasics | null>(plan.basics);
  const [questions, setQuestions] = useState<PlanQuestion[] | null>(plan.questions);
  const [followups, setFollowups] = useState<PlanQuestion[] | null>(plan.followups);
  const [answers, setAnswers] = useState<PlanAnswer[]>(plan.answers);
  const [draft, setDraft] = useState<DraftPlan | null>(plan.draft);
  const [startIndex, setStartIndex] = useState(0);
  const [followStart, setFollowStart] = useState(0);
  /** Where Next returns to after a jump from "Your plan so far"; null when not jumped. */
  const [backTo, setBackTo] = useState<{ screen: Screen; index: number } | null>(null);
  /** A new value remounts the question steps so a jump lands on its question. */
  const [jumpKey, setJumpKey] = useState(0);

  const leave = () => router.push("/plans");

  function show(screenName: Screen, index: number) {
    if (screenName === "questions") setStartIndex(index);
    if (screenName === "followups") setFollowStart(index);
    setJumpKey((k) => k + 1);
    setScreen(screenName);
  }
  function jump(to: SoFarTarget, from: SoFarTarget) {
    if (sameTarget(from, to)) return;
    setBackTo(
      (prev) =>
        prev ??
        (from.kind === "goal"
          ? { screen: "goal", index: 0 }
          : from.kind === "basics"
            ? { screen: "basics", index: 0 }
            : {
                screen: from.round === "main" ? "questions" : "followups",
                index: from.index,
              }),
    );
    if (to.kind === "goal") show("goal", 0);
    else if (to.kind === "basics") show("basics", 0);
    else show(to.round === "main" ? "questions" : "followups", to.index);
  }
  /** Back to where the jump started. Returns false when there was no jump. */
  function returnFromJump(): boolean {
    if (!backTo) return false;
    const target = backTo;
    setBackTo(null);
    show(target.screen, target.index);
    return true;
  }
  const linesFor = (here: SoFarTarget) =>
    buildSoFar({
      goal,
      basics,
      questions,
      followups,
      answers,
      today: dates.today,
      locale: dates.locale,
      here,
    });
  const soFarFor = (here: SoFarTarget) => ({
    lines: linesFor(here),
    onJump: (to: SoFarTarget) => jump(to, here),
  });
  const hasLater = Boolean(questions?.length) || answers.length > 0 || draft !== null;

  const idsOf = (list: PlanQuestion[] | null) => new Set((list ?? []).map((q) => q.id));
  const roundAnswers = (list: PlanQuestion[] | null) => {
    const ids = idsOf(list);
    return answers.filter((a) => ids.has(a.questionId));
  };
  const mergeRound = (list: PlanQuestion[] | null, next: PlanAnswer[]) => {
    const ids = idsOf(list);
    setAnswers((prev) => [...prev.filter((a) => !ids.has(a.questionId)), ...next]);
  };

  switch (screen) {
    case "goal":
      return (
        <GoalStep
          key={`goal-${jumpKey}`}
          initial={goal}
          warnOnChange={hasLater}
          voice={voice}
          soFar={soFarFor({ kind: "goal" })}
          onClose={leave}
          onSubmit={async (next) => {
            if (next !== goal.trim()) {
              const result = await call(saveGoalAction({ planId, goal: next }));
              if (!result.ok) return problemOf(result);
              setGoal(next);
              setQuestions(null);
              setFollowups(null);
              setAnswers([]);
              setDraft(null);
              // The later answers are gone, so there is nothing to return to.
              setBackTo(null);
              setScreen("basics");
              return null;
            }
            if (!returnFromJump()) setScreen("basics");
            return null;
          }}
        />
      );

    case "basics":
      return (
        <BasicsStep
          key={`basics-${jumpKey}`}
          initial={basics}
          dates={dates}
          soFar={soFarFor({ kind: "basics" })}
          onClose={leave}
          onBack={() => {
            if (!returnFromJump()) setScreen("goal");
          }}
          onSubmit={async (next) => {
            const result = await call(saveBasicsAction({ planId, basics: next }));
            if (!result.ok) return problemOf(result);
            setBasics(next);
            if (!returnFromJump()) {
              setScreen(questions && questions.length > 0 ? "questions" : "askQ");
            }
            return null;
          }}
        />
      );

    case "askQ":
      return (
        <AskScreen
          key="askQ"
          heading="Thinking up questions for your goal"
          stages={askingStages("questions")}
          progress={stepProgress({ name: "questions", index: 0, total: 5 })}
          run={() => askQuestionsAction({ planId })}
          onDone={(data: { questions: PlanQuestion[] }) => {
            setQuestions(data.questions);
            setStartIndex(0);
            setScreen("questions");
          }}
          onBack={() => setScreen("basics")}
          onClose={leave}
        />
      );

    case "questions":
      return (
        <QuestionStep
          key={`q-${startIndex}-${jumpKey}`}
          round="main"
          voice={voice}
          questions={questions ?? []}
          initialAnswers={roundAnswers(questions)}
          startIndex={startIndex}
          soFar={{ lines: linesFor, onJump: jump }}
          returning={backTo !== null}
          onReturn={returnFromJump}
          onClose={leave}
          onBack={() => setScreen("basics")}
          onSave={async (next, done) => {
            const result = await call(saveAnswersAction({ planId, answers: next, done }));
            if (result.ok) mergeRound(questions, next);
            return problemOf(result);
          }}
          onFinished={() =>
            setScreen(followups !== null ? (followups.length > 0 ? "followups" : "making") : "askF")
          }
        />
      );

    case "askF":
      return (
        <AskScreen
          key="askF"
          heading="Checking if anything needs a follow-up"
          stages={askingStages("followups")}
          progress={stepProgress({ name: "followups", index: 0, total: 1 })}
          run={() => askFollowupsAction({ planId })}
          onDone={(data: { followups: PlanQuestion[] }) => {
            setFollowups(data.followups);
            setStartIndex(0);
            setScreen(data.followups.length > 0 ? "followups" : "making");
          }}
          onBack={() => {
            setStartIndex(Math.max(0, (questions?.length ?? 1) - 1));
            setScreen("questions");
          }}
          skipLabel="Skip follow-ups"
          onSkip={() => setScreen("making")}
          onClose={leave}
        />
      );

    case "followups":
      return (
        <QuestionStep
          key={`f-${followStart}-${jumpKey}`}
          round="followup"
          voice={voice}
          questions={followups ?? []}
          initialAnswers={roundAnswers(followups)}
          startIndex={followStart}
          soFar={{ lines: linesFor, onJump: jump }}
          returning={backTo !== null}
          onReturn={returnFromJump}
          onClose={leave}
          onBack={() => {
            setStartIndex(Math.max(0, (questions?.length ?? 1) - 1));
            setScreen("questions");
          }}
          onSave={async (next, done) => {
            const result = await call(saveFollowupAnswersAction({ planId, answers: next, done }));
            if (result.ok) mergeRound(followups, next);
            return problemOf(result);
          }}
          onFinished={() => setScreen("making")}
        />
      );

    case "making":
      return (
        <MakingRun
          key="making"
          heading="Making your plan"
          lines={makingLines({
            basics,
            questions,
            followups,
            answers,
            today: dates.today,
            locale: dates.locale,
          })}
          run={() => makePlanAction({ planId })}
          onDone={(data: { draft: DraftPlan }) => {
            setDraft(data.draft);
            setScreen("review");
          }}
          onClose={leave}
          onSaveDraft={leave}
        />
      );

    case "review":
      return draft ? (
        <ReviewScreen mode="new" planId={planId} draft={draft} basics={basics} dates={dates} />
      ) : null;
  }
}

function MakingRun<T>({
  heading,
  lines,
  run,
  onDone,
  onClose,
  onSaveDraft,
}: {
  heading: string;
  lines: string[];
  run: () => Promise<Result<T>>;
  onDone: (data: T) => void;
  onClose: () => void;
  onSaveDraft: () => void;
}) {
  const make = useMake(() => call(run()), onDone);
  return (
    <MakingStep
      status={make.status}
      reason={make.reason}
      seconds={make.seconds}
      heading={heading}
      lines={lines}
      onRetry={make.retry}
      onTryNow={make.tryNow}
      onSaveDraft={onSaveDraft}
      onClose={onClose}
    />
  );
}

/**
 * A short wait while the AI thinks up the questions (or the follow-ups). If it fails the person
 * can try again, go back, or (for follow-ups) carry on without them. A rate limit counts down and
 * tries once more by itself, the same as the making screen.
 */
function AskScreen<T>({
  heading,
  stages,
  progress,
  run,
  onDone,
  onBack,
  onClose,
  skipLabel,
  onSkip,
}: {
  heading: string;
  stages: Stage[];
  progress: number;
  run: () => Promise<Result<T>>;
  onDone: (data: T) => void;
  onBack: () => void;
  onClose: () => void;
  skipLabel?: string;
  onSkip?: () => void;
}) {
  const make = useMake(() => call(run()), onDone);
  if (make.status === "busy") {
    return (
      <FlowFrame
        progress={progress}
        stages={stages}
        onClose={onClose}
        closeLabel="Close, your answers are saved"
      >
        <div
          role="status"
          className="my-auto flex flex-col items-center gap-2.5 rounded-3xl bg-dash-card px-6 py-7 text-center ring-1 ring-dash-edge"
        >
          <span className="sr-only">Ledge is busy. Trying again in {BUSY_SECONDS} seconds.</span>
          <div aria-hidden className="font-display text-xl font-semibold text-dash-ink">
            Ledge is busy. Trying again in <span className="font-mono">{make.seconds}</span>{" "}
            seconds.
          </div>
          <div className="text-[13px] text-dash-ink-soft">
            Your answers are kept. You can leave; it waits in Drafts.
          </div>
          <button
            type="button"
            onClick={make.tryNow}
            className={cn(flowButton("secondary"), "mt-1.5 h-11 w-full text-sm md:h-11")}
          >
            Try now
          </button>
        </div>
      </FlowFrame>
    );
  }
  if (make.status === "error") {
    return (
      <FlowFrame
        progress={progress}
        stages={stages}
        onClose={onClose}
        closeLabel="Close, your answers are saved"
      >
        <div
          role="alert"
          className="my-auto flex flex-col items-center gap-2.5 rounded-3xl bg-dash-card px-6 py-7 text-center ring-1 ring-dash-edge"
        >
          <div className="font-display text-xl font-semibold text-dash-ink">
            Ledge couldn&apos;t do that right now. Your answers are kept.
          </div>
          <div className="text-sm text-dash-ink-soft">{make.reason}</div>
          <button type="button" onClick={make.retry} className={cn(flowButton(), "mt-2 w-full")}>
            <RotateCcw aria-hidden className="size-[17px]" />
            Try again
          </button>
          {skipLabel && onSkip ? (
            <button
              type="button"
              onClick={onSkip}
              className={cn(flowButton("secondary"), "w-full")}
            >
              {skipLabel}
            </button>
          ) : null}
          <button type="button" onClick={onBack} className={cn(flowButton("ghost"), "w-full")}>
            <ArrowLeft aria-hidden className="size-[17px]" />
            Back
          </button>
        </div>
      </FlowFrame>
    );
  }
  return (
    <FlowFrame progress={progress} stages={stages} onClose={onClose} busy>
      <p
        role="status"
        className="mt-3 font-display text-2xl leading-tight font-semibold text-dash-ink"
      >
        {heading}
      </p>
      <p className="text-sm text-dash-ink-soft">This takes a few seconds.</p>
      <div aria-hidden className="mt-3 flex flex-col gap-2">
        {[88, 72, 80, 64].map((w) => (
          <span key={w} className="dash-skeleton h-14 rounded-[14px]" style={{ width: `${w}%` }} />
        ))}
      </div>
    </FlowFrame>
  );
}
