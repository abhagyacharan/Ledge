"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Deferred } from "@/components/load-when-idle";
import { useLoaded } from "@/hooks/use-loaded";
import type { ReminderChoice } from "@/modules/reminders/schema";
import type { TaskRow } from "@/server/data/tasks";
import type { List } from "@/server/db/schema";
import { OPEN_TASK_EVENT, type OpenTaskRequest } from "./open-task";
import type { DateContext } from "./types";
import { useTaskLinks } from "./use-task-links";

const loadBody = () => import("./task-drawer-body").then((m) => m.DrawerBody);

export type TaskDetailData = {
  task: TaskRow;
  subtasks: TaskRow[];
  /** Title of the parent when this task is a subtask. */
  parentTitle: string | null;
  /** The plan this task belongs to, and its phase, for the chip under the title. */
  plan?: {
    planId: string;
    title: string;
    /** The phase's place in the plan ("Week 2"), else its name. */
    phase: string | null;
    /**
     * "Ask Ledge to change this" for this task: "on", "off" when the server has no AI key, or
     * "none" when the plan is not active (a saved change only applies to an active plan).
     */
    askLedge: "on" | "off" | "none";
  } | null;
  /** The task's reminder choice (null: none set) and the Settings default that may apply to it. Null when push is not set up. */
  reminder?: { choice: ReminderChoice | null; defaultChoice: ReminderChoice | null } | null;
  /** Only what the row knew (open-task.ts): the full details are on their way. */
  partial?: boolean;
};

type Props = {
  detail: TaskDetailData | null;
  lists: List[];
  ctx: DateContext;
};

/**
 * Task detail drawer: right side on desktop, full screen on a phone. Every field saves on its
 * own (text on blur, pickers immediately); there is no Save button. The open task is in the URL
 * as `?task=<id>`, so reload and the back button work (CLAUDE.md §6.2).
 *
 * It never waits for the server to open or close: a row hands over what it knows (open-task.ts),
 * and the page with the full details replaces that when it arrives.
 */
export function TaskDrawer({ detail, lists, ctx }: Props) {
  const router = useRouter();
  const { closeHref } = useTaskLinks();
  const [fromRow, setFromRow] = useState<TaskDetailData | null>(null);
  const [opening, startOpening] = useTransition();
  const [closing, startClosing] = useTransition();
  // Fetched before the first tap. The Deferred below cannot do it: a closed sheet has no content.
  useLoaded(loadBody, false);

  useEffect(() => {
    function onOpen(event: Event) {
      event.preventDefault();
      const { detail: next, href } = (event as CustomEvent<OpenTaskRequest>).detail;
      setFromRow(next);
      // The address changes now, so Back closes the task even before the server has answered.
      window.history.pushState(null, "", href);
      startOpening(() => router.replace(href, { scroll: false }));
    }
    window.addEventListener(OPEN_TASK_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_TASK_EVENT, onOpen);
  }, [router]);

  // The row's copy only stands in until the page for that task is here.
  // (`closing`: the same task tapped again while the page is still on its way out of it.)
  const early =
    opening && fromRow && (closing || fromRow.task.id !== detail?.task.id) ? fromRow : null;
  const shown = early ?? detail;
  const open = early !== null || (detail !== null && !closing);
  // The sheet keeps its content while it slides out, even if the page without it comes first.
  const [last, setLast] = useState(shown);
  if (shown && shown !== last) setLast(shown);
  const body = shown ?? last;

  // The detail is always a sheet over the page, like the + sheet (O, 2026-12-02): it slides in
  // from the right and the page behind blurs without moving. (It used to dock beside the list
  // from 1200px, which squeezed the page.)
  function close() {
    // Leaving a field saves it, and the sheet may be gone before the browser moves the focus.
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    setFromRow(null);
    startClosing(() => router.replace(closeHref, { scroll: false }));
  }

  return (
    <Sheet open={open} onOpenChange={(next) => !next && close()}>
      <SheetContent
        side="right"
        showCloseButton={false}
        className="dash gap-0 bg-background data-[side=right]:w-full data-[side=right]:sm:max-w-[440px] md:bg-dash-card md:data-open:slide-in-from-right-full! md:data-closed:slide-out-to-right-full! md:data-open:fade-in-100! md:data-closed:fade-out-100! md:duration-300! md:ease-sheet!"
        aria-describedby={undefined}
      >
        <SheetHeader>
          <SheetTitle className="sr-only">Task details</SheetTitle>
          <SheetDescription className="sr-only">
            Edit this task. Changes are saved automatically.
          </SheetDescription>
        </SheetHeader>
        {body ? (
          <Deferred
            key={body.task.id}
            load={loadBody}
            now={open}
            props={{ detail: body, lists, ctx, close }}
          />
        ) : null}
      </SheetContent>
    </Sheet>
  );
}
