"use client";

import {
  ChevronDown,
  CircleAlert,
  ListChecks,
  MoreHorizontal,
  Plus,
  Repeat,
  Scissors,
  Undo2,
  Milestone,
} from "lucide-react";
import { useState } from "react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { formatRowDay } from "@/lib/dates";
import { cn } from "@/lib/utils";
import type { DraftTask, PlanPhase } from "../../schema";
import type { FlowDates } from "../flow/types";
import { isCut, phaseLabel, phaseStats, realCheck, rowMeta } from "./review-logic";

export const phaseAnchor = (phaseId: string) => `plan-phase-${phaseId}`;

export type PhaseAction = "keep" | "cut" | "later";

/**
 * The outline (screens 10i, 10j): one group per phase, collapsible, with its dates, what it
 * holds and a ... menu (Keep all, Cut phase, Move later by a week). A task row shows its whole
 * title (it wraps), then date and estimate in mono and icons for subtasks, repeat and milestone.
 * A cut row stays in place, struck through, with Undo. The same markup is the phone's skim.
 */
export function Outline({
  tasks,
  phases,
  planStart,
  planEnd,
  dates,
  problems,
  selectedKey,
  canAdd,
  canMoveLater,
  onOpen,
  onCut,
  onBringBack,
  onAddTask,
  onPhaseAction,
}: {
  tasks: DraftTask[];
  phases: PlanPhase[];
  planStart: string;
  planEnd: string;
  dates: FlowDates;
  problems: Record<string, string>;
  selectedKey: string | null;
  canAdd: boolean;
  canMoveLater: boolean;
  onOpen: (key: string) => void;
  onCut: (key: string) => void;
  onBringBack: (key: string) => void;
  onAddTask: (phaseId: string) => void;
  onPhaseAction: (phaseId: string, action: PhaseAction) => void;
}) {
  const [folded, setFolded] = useState<Record<string, boolean>>({});
  return (
    <div className="flex flex-col gap-3">
      {phases.map((phase) => {
        const inPhase = tasks.filter((t) => t.phaseId === phase.id);
        const open = !folded[phase.id];
        const label = phaseLabel(phase, planStart, planEnd);
        const bodyId = `${phaseAnchor(phase.id)}-body`;
        return (
          <section
            key={phase.id}
            id={phaseAnchor(phase.id)}
            aria-labelledby={`${phaseAnchor(phase.id)}-h`}
            className="scroll-mt-28 rounded-2xl border border-dash-edge bg-dash-card p-1.5 shadow-(--dash-card-shadow)"
          >
            <div className="flex items-start gap-1">
              <button
                type="button"
                aria-expanded={open}
                aria-controls={bodyId}
                onClick={() => setFolded((f) => ({ ...f, [phase.id]: open }))}
                className="flex min-h-11 min-w-0 flex-1 items-start gap-2 rounded-xl px-2.5 py-2 text-left outline-none hover:bg-dash-well focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <ChevronDown
                  aria-hidden
                  className={cn(
                    "mt-0.5 size-4 shrink-0 text-dash-ink-soft transition-transform duration-150 motion-reduce:transition-none",
                    !open && "-rotate-90",
                  )}
                />
                <span className="min-w-0 flex-1">
                  <span
                    id={`${phaseAnchor(phase.id)}-h`}
                    className="block text-[15px] leading-snug font-semibold text-dash-ink"
                  >
                    {label}
                  </span>
                  <span className="mt-0.5 block font-mono text-xs font-medium text-dash-ink-soft">
                    {formatRowDay(phase.startDate, dates.today, dates.locale)} –{" "}
                    {formatRowDay(phase.endDate, dates.today, dates.locale)} · {phaseStats(inPhase)}
                  </span>
                </span>
              </button>
              <DropdownMenu>
                <DropdownMenuTrigger
                  aria-label={`${label}: actions`}
                  className="grid size-11 shrink-0 place-items-center rounded-full text-dash-ink-soft outline-none hover:bg-dash-well hover:text-dash-ink focus-visible:ring-3 focus-visible:ring-ring/50 md:size-9"
                >
                  <MoreHorizontal aria-hidden className="size-4" />
                </DropdownMenuTrigger>
                <DropdownMenuContent
                  align="end"
                  className="dash w-52 rounded-2xl border border-dash-edge bg-dash-card p-1 text-dash-ink ring-0"
                >
                  <DropdownMenuItem
                    className="min-h-11 rounded-xl px-3 text-sm focus:bg-dash-well focus:text-dash-ink md:min-h-9"
                    onSelect={() => onPhaseAction(phase.id, "keep")}
                  >
                    Keep all
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    className="min-h-11 rounded-xl px-3 text-sm focus:bg-dash-well focus:text-dash-ink md:min-h-9"
                    onSelect={() => onPhaseAction(phase.id, "cut")}
                  >
                    Cut phase
                  </DropdownMenuItem>
                  {canMoveLater ? (
                    <DropdownMenuItem
                      className="min-h-11 rounded-xl px-3 text-sm focus:bg-dash-well focus:text-dash-ink md:min-h-9"
                      onSelect={() => onPhaseAction(phase.id, "later")}
                    >
                      Move later by a week
                    </DropdownMenuItem>
                  ) : null}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
            {open ? (
              <div id={bodyId}>
                <ul className="flex flex-col">
                  {inPhase.map((task) => (
                    <Row
                      key={task.key}
                      task={task}
                      dates={dates}
                      problem={problems[task.key]}
                      selected={selectedKey === task.key}
                      onOpen={() => onOpen(task.key)}
                      onCut={() => onCut(task.key)}
                      onBringBack={() => onBringBack(task.key)}
                    />
                  ))}
                  {inPhase.length === 0 ? (
                    <li className="px-3 py-3 text-sm text-dash-ink-soft">
                      No tasks in this phase.
                    </li>
                  ) : null}
                </ul>
                {canAdd ? (
                  <button
                    type="button"
                    onClick={() => onAddTask(phase.id)}
                    className="mt-0.5 flex min-h-11 w-full items-center gap-2.5 rounded-b-xl border-t border-dash-edge px-3 text-sm font-medium text-dash-ink-soft outline-none transition-colors hover:bg-dash-well hover:text-dash-ink focus-visible:ring-3 focus-visible:ring-ring/50"
                  >
                    <Plus aria-hidden className="size-4" />
                    Add a task
                  </button>
                ) : null}
              </div>
            ) : null}
          </section>
        );
      })}
    </div>
  );
}

function Row({
  task,
  dates,
  problem,
  selected,
  onOpen,
  onCut,
  onBringBack,
}: {
  task: DraftTask;
  dates: FlowDates;
  problem?: string;
  selected: boolean;
  onOpen: () => void;
  onCut: () => void;
  onBringBack: () => void;
}) {
  const cut = isCut(task);
  const note = realCheck(task);
  const meta = rowMeta(task, dates.today, dates.locale);
  return (
    <li
      data-task-key={task.key}
      data-selected={selected || undefined}
      className={cn(
        "group relative my-px flex items-start gap-1 rounded-xl transition-colors",
        selected
          ? "bg-dash-well shadow-[inset_0_0_0_1px_var(--dash-ink-soft)]"
          : "hover:bg-dash-well",
      )}
    >
      <button
        type="button"
        onClick={onOpen}
        aria-current={selected || undefined}
        aria-label={
          cut
            ? `${task.title || "Untitled task"}, cut`
            : `${task.title || "Untitled task"}. Open.${problem ? ` ${problem}.` : ""}`
        }
        className={cn(
          "flex min-h-12 min-w-0 flex-1 flex-col gap-1 rounded-xl px-3 py-2.5 lg:flex-row lg:gap-3 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
          cut && "text-dash-ink-soft",
        )}
      >
        <span className="min-w-0 flex-1">
          <span
            className={cn(
              "block text-sm leading-snug font-medium wrap-break-word",
              cut && "line-through",
              !task.title.trim() && "text-dash-ink-soft italic",
            )}
          >
            {task.title.trim() || "No title yet"}
          </span>
          {problem && !cut ? (
            <span className="mt-1 flex items-center gap-1 text-xs font-medium text-dash-bad">
              <CircleAlert aria-hidden className="size-3 shrink-0" />
              {problem}
            </span>
          ) : null}
        </span>
        {cut ? (
          <span className="inline-flex h-[22px] w-fit shrink-0 lg:mt-0.5 items-center gap-1 rounded-full bg-dash-well px-2.5 text-[11px] font-semibold text-dash-ink-soft">
            <Scissors aria-hidden className="size-[11px]" />
            Cut
          </span>
        ) : (
          <span className="flex shrink-0 flex-wrap items-center gap-x-2.5 gap-y-1 text-dash-ink-soft lg:mt-0.5 lg:flex-nowrap">
            {task.subtasks.length > 0 ? (
              <span className="inline-flex items-center gap-0.5 text-xs">
                <ListChecks aria-hidden className="size-3.5" />
                <span className="sr-only">{task.subtasks.length} subtasks</span>
                <span aria-hidden>{task.subtasks.length}</span>
              </span>
            ) : null}
            {task.repeat !== "none" ? (
              <span className="inline-flex items-center">
                <Repeat aria-hidden className="size-3.5" />
                <span className="sr-only">Repeats</span>
              </span>
            ) : null}
            {task.milestone ? (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-dash-ink">
                <Milestone aria-hidden className="size-3.5" />
                Milestone
              </span>
            ) : null}
            {note ? (
              <span className="inline-flex items-center text-dash-warn">
                <CircleAlert aria-hidden className="size-3.5" />
                <span className="sr-only">Check this task</span>
              </span>
            ) : null}
            {meta ? (
              <span className="font-mono text-xs font-medium whitespace-nowrap">{meta}</span>
            ) : null}
          </span>
        )}
      </button>
      {cut ? (
        <button
          type="button"
          onClick={onBringBack}
          className="mt-0.5 mr-1.5 inline-flex h-11 shrink-0 items-center gap-1.5 rounded-full px-3 text-xs font-semibold text-dash-ink outline-none hover:bg-dash-card focus-visible:ring-3 focus-visible:ring-ring/50 md:h-9"
        >
          <Undo2 aria-hidden className="size-[13px]" />
          Undo
        </button>
      ) : (
        <button
          type="button"
          aria-label={`Cut ${task.title || "this task"}`}
          aria-keyshortcuts="X"
          onClick={onCut}
          className={cn(
            "mt-0.5 mr-1.5 grid size-11 shrink-0 place-items-center rounded-full text-dash-ink-soft outline-none transition-opacity hover:bg-dash-card hover:text-dash-ink focus-visible:opacity-100 focus-visible:ring-3 focus-visible:ring-ring/50 md:size-9",
            selected
              ? "opacity-100"
              : "opacity-100 md:opacity-0 md:group-hover:opacity-100 pointer-coarse:opacity-100",
          )}
        >
          <Scissors aria-hidden className="size-[15px]" />
        </button>
      )}
    </li>
  );
}
