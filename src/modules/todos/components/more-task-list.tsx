"use client";

import { ChevronDown } from "lucide-react";
import { useState } from "react";
import type { ViewTask } from "@/server/data/views";
import { TaskList } from "./task-groups";
import type { DateContext } from "./types";

/**
 * The first few rows of a list, then a "Show N more" button that opens the rest in place (the
 * Tasks overview's Today and overdue card, O 2026-12-02).
 */
export function MoreTaskList({
  tasks,
  ctx,
  limit = 5,
}: {
  tasks: ViewTask[];
  ctx: DateContext;
  limit?: number;
}) {
  const [open, setOpen] = useState(false);
  const shown = open ? tasks : tasks.slice(0, limit);
  const hidden = tasks.length - limit;
  return (
    <>
      <TaskList tasks={shown} allTasks={[]} ctx={ctx} />
      {hidden > 0 ? (
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
          className="mt-1 inline-flex min-h-11 items-center gap-1.5 rounded-full px-1 text-[13px] font-semibold text-dash-ink outline-none transition-colors duration-150 hover:text-dash-ink-soft focus-visible:ring-3 focus-visible:ring-ring/50 md:min-h-9"
        >
          <ChevronDown
            aria-hidden
            className={`size-4 transition-transform duration-200 ${open ? "rotate-180" : ""}`}
          />
          {open ? "Show less" : `Show ${hidden} more`}
        </button>
      ) : null}
    </>
  );
}
