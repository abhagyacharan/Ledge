"use client";

import { Undo2 } from "lucide-react";
import { DashButton } from "@/components/dash/dash-button";
import { Sheet, SheetBody, SheetFooter, SheetHeader } from "@/components/dash/sheet";
import { cn } from "@/lib/utils";
import { useTodos } from "@/modules/todos/components/todos-provider";
import { MAX_LIST_NAME, type DraftTask, type PlanPhase } from "../../schema";
import { PlanSelect } from "./plan-select";
import { cutTasks, phaseLabel } from "./review-logic";

/** Where the tasks go: a new list named after the plan, or one the person already has. */
export type ListState = { other: boolean; listId: string | null; name: string };

/** Where the tasks go (the header's "Change" popover): "Create a new list?" on, a name; off, a list. */
export function ListOptions({
  state,
  onChange,
  compact,
}: {
  state: ListState;
  onChange: (next: ListState) => void;
  compact?: boolean;
}) {
  const { lists, inboxId } = useTodos();
  const chosen = state.listId ?? inboxId;
  const makeNew = !state.other;
  return (
    <div
      className={cn(
        "flex flex-col gap-3 rounded-2xl bg-dash-card px-4 py-3.5",
        compact
          ? "shadow-[inset_0_0_0_1px_var(--dash-edge)]"
          : "border border-dash-edge shadow-(--dash-card-shadow)",
      )}
    >
      <div className="flex items-center gap-3">
        <label htmlFor="plan-new-list-switch" className="min-w-0 flex-1">
          <span className="block text-[15px] font-medium text-dash-ink">Create a new list?</span>
          <span className="mt-0.5 block text-[13px] leading-snug text-dash-ink-soft">
            {makeNew ? "Name it below." : "The tasks go into the list you pick."}
          </span>
        </label>
        <button
          type="button"
          id="plan-new-list-switch"
          role="switch"
          aria-checked={makeNew}
          onClick={() => onChange({ ...state, other: makeNew })}
          className={cn(
            "flex h-7 w-12 shrink-0 items-center rounded-full p-[3px] outline-none transition-colors duration-150 focus-visible:ring-3 focus-visible:ring-ring/50",
            makeNew
              ? "bg-dash-ink"
              : "bg-dash-well shadow-[inset_0_0_0_1.5px_var(--dash-ink-soft)]",
          )}
        >
          <span
            aria-hidden
            className={cn(
              "size-[22px] rounded-full transition-[transform,background-color] duration-150 ease-snap motion-reduce:transition-none",
              makeNew
                ? "translate-x-5 bg-dash-card shadow-(--dash-lift)"
                : "scale-[0.72] bg-dash-ink-soft",
            )}
          />
        </button>
      </div>
      {makeNew ? (
        <input
          aria-label="New list name"
          value={state.name}
          maxLength={MAX_LIST_NAME}
          placeholder="List name"
          onChange={(e) => onChange({ ...state, name: e.target.value })}
          className="h-11 w-full rounded-xl bg-dash-well px-3 text-sm text-dash-ink outline-none placeholder:text-dash-ink-soft focus-visible:ring-3 focus-visible:ring-ring/50"
        />
      ) : (
        <PlanSelect
          variant="field"
          label="List for the tasks"
          value={chosen}
          options={lists.map((list) => ({ value: list.id, label: list.name }))}
          onChange={(listId) => onChange({ ...state, listId })}
        />
      )}
    </div>
  );
}

/** The name of the list the tasks will land in, for the line under Add plan. */
export function destinationName(
  state: ListState,
  lists: { id: string; name: string }[],
  inboxId: string,
) {
  if (!state.other) return state.name || "a new list";
  return lists.find((l) => l.id === (state.listId ?? inboxId))?.name ?? "your list";
}

/** The Cut tray (screen 8h): every cut card, with Bring back. */
export function CutTray({
  open,
  onOpenChange,
  tasks,
  phases,
  planStart,
  planEnd,
  onBringBack,
  onBringAllBack,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  tasks: DraftTask[];
  phases: PlanPhase[];
  planStart: string;
  planEnd: string;
  onBringBack: (key: string) => void;
  onBringAllBack: () => void;
}) {
  const cut = cutTasks(tasks);
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetHeader
        title={`Cut cards (${cut.length})`}
        description="These won't be added. Bring one back and it goes back into its phase."
      />
      <SheetBody>
        {cut.length === 0 ? (
          <p className="py-6 text-center text-sm text-dash-ink-soft">Nothing is cut.</p>
        ) : (
          <ul className="flex flex-col">
            {cut.map((task) => {
              const phase = phases.find((p) => p.id === task.phaseId);
              return (
                <li
                  key={task.key}
                  className="flex min-h-16 items-center gap-3 border-b border-dash-edge last:border-b-0"
                >
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[15px] font-medium text-dash-ink">
                      {task.title}
                    </div>
                    {phase ? (
                      <div className="mt-0.5 font-mono text-xs text-dash-ink-soft">
                        {phaseLabel(phase, planStart, planEnd)}
                      </div>
                    ) : null}
                  </div>
                  <DashButton variant="well" onClick={() => onBringBack(task.key)}>
                    <Undo2 aria-hidden />
                    Bring back
                  </DashButton>
                </li>
              );
            })}
          </ul>
        )}
      </SheetBody>
      <SheetFooter>
        <DashButton
          variant="secondary"
          className="flex-1"
          disabled={cut.length === 0}
          onClick={onBringAllBack}
        >
          Bring all back
        </DashButton>
        <DashButton className="flex-1" onClick={() => onOpenChange(false)}>
          Done
        </DashButton>
      </SheetFooter>
    </Sheet>
  );
}
