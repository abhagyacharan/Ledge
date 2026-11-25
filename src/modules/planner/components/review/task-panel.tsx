"use client";

import { Scissors, Undo2 } from "lucide-react";
import { DashButton } from "@/components/dash/dash-button";
import type { DraftTask, PlanPhase } from "../../schema";
import type { FlowDates } from "../flow/types";
import { CardEditor } from "./card-editor";
import { ChangeAsk } from "./change-ask";
import { isCut, phaseLabel } from "./review-logic";

/**
 * One task's detail, every field editable in place (screens 10i, 10j): the desktop's right-hand
 * pane and the phone's sheet body. Edits apply at once. Under the fields: Ask Ledge to change
 * this, and Cut this task (or Bring back). `version` changes when something outside the editor
 * changed the task (Move later by a week, Undo, Use these), so the fields start again from it.
 */
export function TaskPanel({
  task,
  position,
  version,
  phases,
  planStart,
  planEnd,
  dates,
  problem,
  planId,
  takenKeys,
  aiAvailable,
  showHeading,
  onChange,
  onUseSuggestion,
  onCut,
  onBringBack,
}: {
  task: DraftTask;
  /** "8 of 18" */
  position: string;
  version: number;
  phases: PlanPhase[];
  planStart: string;
  planEnd: string;
  dates: FlowDates;
  problem?: string;
  planId: string;
  takenKeys: string[];
  aiAvailable: boolean;
  showHeading: boolean;
  onChange: (next: DraftTask) => void;
  onUseSuggestion: (replacements: DraftTask[]) => void;
  onCut: () => void;
  onBringBack: () => void;
}) {
  const phase = phases.find((p) => p.id === task.phaseId);
  const cut = isCut(task);
  return (
    <div className="flex flex-col gap-5">
      {showHeading ? (
        <div className="flex items-baseline justify-between gap-3 font-mono text-xs font-medium text-dash-ink-soft">
          <span>{phase ? phaseLabel(phase, planStart, planEnd) : ""}</span>
          <span>{position}</span>
        </div>
      ) : null}
      <CardEditor
        key={`${task.key}:${version}`}
        task={task}
        phases={phases}
        planStart={planStart}
        planEnd={planEnd}
        dates={dates}
        problem={problem}
        onChange={onChange}
        onDone={onChange}
        onCancel={() => undefined}
        compact
      />
      <ChangeAsk
        key={task.key}
        planId={planId}
        task={task}
        takenKeys={takenKeys}
        dates={dates}
        aiAvailable={aiAvailable}
        onUse={onUseSuggestion}
      />
      {cut ? (
        <DashButton variant="well" className="self-start" onClick={onBringBack}>
          <Undo2 aria-hidden />
          Bring back
        </DashButton>
      ) : (
        <DashButton variant="well" className="self-start" aria-keyshortcuts="X" onClick={onCut}>
          <Scissors aria-hidden />
          Cut this task
        </DashButton>
      )}
    </div>
  );
}
