"use client";

import { ChevronDown, Eye, EyeOff, Milestone } from "lucide-react";
import { AnimatePresence } from "motion/react";
import { useId, useState } from "react";
import { cn } from "@/lib/utils";
import { InlineAdd } from "@/modules/todos/components/inline-add";
import { ManualBoard } from "@/modules/todos/components/manual-board";
import { TaskRow } from "@/modules/todos/components/task-row";
import type { DateContext } from "@/modules/todos/components/types";
import { subtaskLookup } from "@/modules/todos/subtasks";
import type { TaskRow as TaskRowData } from "@/server/data/tasks";
import { inDaysWords, type ListGroup, type PhaseState } from "../../plan-page";
import { groupByPhase, visibleTasks, type PhaseGroup } from "../../plan-view";

/** What a phase card needs besides its tasks (worked out on the server, see plan-page.tsx). */
export type PhaseInfo = {
  id: string;
  /** "Week 2" and "Portfolio": the label is both, the card prints "Week 2 · Portfolio". */
  prefix: string;
  name: string;
  /** "7 – 20 Dec" */
  range: string;
  state: PhaseState;
  endsWith: string | null;
};

const foldButton =
  "flex min-h-11 w-full items-center gap-3 rounded-xl px-1 text-[13px] font-medium text-dash-ink-soft outline-none transition-colors duration-150 hover:bg-dash-well/70 hover:text-dash-ink focus-visible:ring-3 focus-visible:ring-ring/50 md:min-h-10";

const card =
  "min-w-0 rounded-2xl border border-dash-edge bg-dash-card text-dash-ink shadow-(--dash-card-shadow)";

/**
 * A plan's phases as cards of the app's real task rows (docs/design/screens/plans-redesign 10l, 10m, 10v): the
 * same rows as Today and Upcoming, so ticking, Undo and the detail drawer work exactly as there.
 * Only the current phase starts open ("Now 2 of 5", with "Show 2 done" for the ticked ones); a
 * finished phase folds to "done 4 of 4" and a later one to its dates, its count and what it ends
 * with. A finished or archived plan is a record and starts with every phase folded. Another
 * grouping (By due date, Manual order, from the View button of the plan's list) is one card.
 */
export function PlanTasks({
  phases,
  tasks,
  milestoneIds,
  ctx,
  folding,
  mode = "phase",
  showDone = false,
  listId,
  listName,
}: {
  phases: PhaseInfo[];
  /** The plan's tasks with their subtasks, as `getPlanTasks` returns them. */
  tasks: TaskRowData[];
  milestoneIds: string[];
  ctx: DateContext;
  /** False for a finished or archived plan: every phase starts folded and shows everything. */
  folding: boolean;
  mode?: ListGroup;
  /** Show every ticked task (the View menu's "Show done tasks"). */
  showDone?: boolean;
  /**
   * Set on the plan's own list: an inline add at the bottom (the new task belongs to the list), and
   * "Manual order" is the list's drag board.
   */
  listId?: string;
  listName?: string;
}) {
  const milestones = new Set(milestoneIds);
  const subtasksOf = subtaskLookup(tasks);

  const inlineAdd = listId ? (
    <div className="mt-1 border-t border-dash-edge">
      <InlineAdd listId={listId} label={`Add to ${listName ?? "this list"}`} />
    </div>
  ) : null;

  if (mode !== "phase") {
    const top = tasks.filter((t) => t.parentId === null);
    // The drag board remounts with fresh state whenever the saved order changes.
    const boardKey = top.map((t) => `${t.id}:${t.position}:${t.status}`).join(",");
    return (
      <section aria-label="Tasks" className={cn(card, "px-4 py-2 md:px-5")}>
        {top.length === 0 ? (
          <p className="py-3 text-[13px] text-dash-ink-soft">Nothing to show with these choices.</p>
        ) : mode === "manual" && listId ? (
          <ManualBoard
            key={boardKey}
            listId={listId}
            tasks={top}
            subtasksOf={subtasksOf}
            ctx={ctx}
          />
        ) : (
          <ul>
            <AnimatePresence initial={false}>
              {top.map((task) => (
                <TaskRow
                  key={task.id}
                  task={task}
                  subtasks={subtasksOf(task.id)}
                  ctx={ctx}
                  marker={
                    milestones.has(task.id) ? (
                      <MilestoneMark
                        when={task.dueDate ? inDaysWords(task.dueDate, ctx.today) : null}
                      />
                    ) : undefined
                  }
                />
              ))}
            </AnimatePresence>
          </ul>
        )}
        {inlineAdd}
      </section>
    );
  }

  const groups = groupByPhase(phases, tasks);
  const byId = new Map(phases.map((p) => [p.id, p]));
  return (
    <div className="flex flex-col gap-3 md:gap-4">
      {groups.map((group) => (
        <PhaseCard
          key={group.id}
          group={group}
          info={byId.get(group.id) ?? null}
          all={tasks}
          milestones={milestones}
          ctx={ctx}
          folding={folding}
          showDone={showDone}
        />
      ))}
      {listId ? (
        <section aria-label="Add a task" className={cn(card, "px-4 py-1 md:px-5")}>
          <InlineAdd listId={listId} label={`Add to ${listName ?? "this list"}`} />
        </section>
      ) : null}
    </div>
  );
}

function PhaseCard({
  group,
  info,
  all,
  milestones,
  ctx,
  folding,
  showDone: showAllDone,
}: {
  group: PhaseGroup<TaskRowData>;
  info: PhaseInfo | null;
  all: TaskRowData[];
  milestones: Set<string>;
  ctx: DateContext;
  folding: boolean;
  showDone: boolean;
}) {
  const state: PhaseState = info?.state ?? "later";
  // The "Other" group (tasks added by hand, no phase) has no dates to fold behind: it starts open.
  const [open, setOpen] = useState(folding && (state === "current" || info === null));
  const [showDone, setShowDone] = useState(false);
  const panelId = useId();
  const subtasksOf = subtaskLookup(all);
  const { shown, hiddenDone } = visibleTasks(group.tasks, {
    desktop: true,
    showDone: showDone || showAllDone,
    expanded: true,
    // A finished phase shows its ticked tasks when opened: they are all there is.
    folding: folding && state !== "done",
  });
  const canHideDone =
    folding && showDone && !showAllDone && group.done > 0 && group.done < group.total;
  const title = info ? `${info.prefix} · ${info.name}` : group.name;
  const count = `${group.done} of ${group.total}`;

  let aside: string;
  if (!folding || state === "done" || !info) aside = state === "done" ? `done ${count}` : count;
  else if (state === "current") aside = `Now ${count}`;
  else {
    aside = [
      info?.range,
      `${group.total} ${group.total === 1 ? "task" : "tasks"}`,
      info?.endsWith ? `ends with ${info.endsWith}` : null,
    ]
      .filter(Boolean)
      .join(" · ");
  }

  return (
    <section aria-labelledby={`${panelId}-title`} className={card}>
      <h2 id={`${panelId}-title`}>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => setOpen((o) => !o)}
          className="flex min-h-[56px] w-full items-center gap-3 rounded-2xl px-4 py-2.5 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50 md:px-5"
        >
          <span className="min-w-0 flex-1">
            <span className="block text-[15px] font-semibold break-words">{title}</span>
            <span className="mt-0.5 block font-mono text-xs leading-snug font-medium break-words text-dash-ink-soft">
              {aside}
              {open && state === "current" && info ? ` · ${info.range}` : ""}
            </span>
          </span>
          <ChevronDown
            aria-hidden
            className={cn(
              "size-4 shrink-0 text-dash-ink-soft transition-transform duration-200 ease-snap motion-reduce:transition-none",
              open && "rotate-180",
            )}
          />
        </button>
      </h2>
      {open ? (
        <div id={panelId} className="px-4 pb-2 md:px-5">
          {group.total === 0 ? (
            <p className="py-3 text-[13px] text-dash-ink-soft">No tasks in this phase yet.</p>
          ) : (
            <ul className="border-t border-dash-edge">
              <AnimatePresence initial={false}>
                {shown.map((task) => (
                  <TaskRow
                    key={task.id}
                    task={task}
                    subtasks={subtasksOf(task.id)}
                    ctx={ctx}
                    marker={
                      milestones.has(task.id) ? (
                        <MilestoneMark
                          when={
                            task.status === "open" && task.dueDate
                              ? inDaysWords(task.dueDate, ctx.today)
                              : null
                          }
                        />
                      ) : undefined
                    }
                  />
                ))}
              </AnimatePresence>
            </ul>
          )}
          {hiddenDone > 0 ? (
            <button type="button" onClick={() => setShowDone(true)} className={foldButton}>
              <Eye aria-hidden className="size-4" />
              Show {hiddenDone} done
            </button>
          ) : null}
          {canHideDone ? (
            <button type="button" onClick={() => setShowDone(false)} className={foldButton}>
              <EyeOff aria-hidden className="size-4" />
              Hide {group.done} done
            </button>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}

/** "Milestone · in 3 days" with its icon, in a row's details line: words and an icon, not colour alone. */
function MilestoneMark({ when }: { when: string | null }) {
  return (
    <span className="inline-flex items-center gap-1 font-semibold text-dash-ink">
      <Milestone aria-hidden className="size-3.5" />
      Milestone{when ? ` · ${when}` : ""}
    </span>
  );
}
