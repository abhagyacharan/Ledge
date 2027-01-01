"use client";

import { Plus, SlidersHorizontal } from "lucide-react";
import { useOptimistic, useRef, useState, useTransition, type FormEvent } from "react";
import { toast } from "sonner";
import { createTaskAction } from "../actions/tasks";
import { QUICK_ADD_EVENT, type QuickAddPrefill } from "./quick-add-button";
import { run } from "./run-action";

/**
 * Inline "Add a task" row at the bottom of a list or view (CLAUDE.md §6.2). Enter adds the task
 * and empties the field at once, so several can be typed in a row without waiting: each shows
 * above the field until the list has it. The sliders button opens the full form with what
 * is typed so far.
 */
export function InlineAdd({
  listId,
  parentId = null,
  dueDate = null,
  label = "Add a task",
}: {
  listId: string;
  /** Set to add a subtask under this task. */
  parentId?: string | null;
  /** Give new tasks this due date (used by Today and Upcoming). */
  dueDate?: string | null;
  label?: string;
}) {
  const [title, setTitle] = useState("");
  const [, startTransition] = useTransition();
  const [adding, addRow] = useOptimistic<string[], string>([], (rows, next) => [...rows, next]);
  const inputRef = useRef<HTMLInputElement>(null);

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    const value = title.trim();
    if (!value) return;
    setTitle("");
    startTransition(async () => {
      addRow(value);
      const result = await run(createTaskAction({ listId, parentId, dueDate, title: value }));
      if (result.ok) return;
      // Give the words back, unless the next task is already being typed over them.
      if (inputRef.current?.value === "") setTitle(value);
      else toast.error(`"${value}" was not added.`);
    });
  }

  function openFullForm() {
    const detail: QuickAddPrefill = { title, listId, dueDate, expanded: true };
    window.dispatchEvent(new CustomEvent(QUICK_ADD_EVENT, { detail }));
    setTitle("");
  }

  const form = (
    <form
      onSubmit={onSubmit}
      className="group/add -mx-2 mt-1 flex items-center gap-0.5 rounded-xl px-1 transition-colors duration-150 focus-within:bg-dash-well/70"
    >
      <span className="grid size-11 shrink-0 place-items-center text-dash-ink-soft md:size-9">
        <Plus className="size-4" aria-hidden strokeWidth={2} />
      </span>
      <input
        ref={inputRef}
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder={label}
        aria-label={label}
        maxLength={500}
        enterKeyHint="enter"
        className="h-11 min-w-0 flex-1 rounded-lg bg-transparent px-1 text-base text-dash-ink outline-none placeholder:text-dash-ink-soft focus-visible:ring-3 focus-visible:ring-ring/50 md:h-9 md:text-sm"
      />
      {parentId ? null : (
        <button
          type="button"
          aria-label="More options: open the full form"
          title="More options"
          onClick={openFullForm}
          className="grid size-11 shrink-0 place-items-center rounded-full text-dash-ink-soft outline-none transition-colors duration-150 hover:bg-dash-raised hover:text-dash-ink focus-visible:ring-3 focus-visible:ring-ring/50 md:size-9"
        >
          <SlidersHorizontal aria-hidden className="size-4" />
        </button>
      )}
    </form>
  );

  return (
    <>
      {adding.length > 0 ? (
        // A glimpse of what is on its way in; screen readers get the real rows a moment later.
        <ul aria-hidden>
          {adding.map((row, i) => (
            <li key={i} className="-mx-2 flex items-start gap-0.5 px-1">
              <span className="grid size-11 shrink-0 place-items-center md:size-9">
                <span className="size-5 rounded-full border-[1.5px] border-dash-ink-soft/50" />
              </span>
              <span className="min-w-0 flex-1 py-3 text-[15px] leading-snug break-words text-dash-ink-soft md:py-2 md:text-sm">
                {row}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
      {form}
    </>
  );
}
