"use client";

import { Plus } from "lucide-react";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Deferred, LoadWhenIdle } from "@/components/load-when-idle";
import { FAB_CLASS, FAB_ICON_CLASS, FabVoiceHint, noFabOnRoute } from "@/components/shell/fab";
import { useOpenOnArrival } from "@/hooks/use-open-on-arrival";
import { dialogIsOpen } from "@/lib/open-dialog";
import { cn } from "@/lib/utils";
import { useHoldToTalk, useVoiceAvailable } from "@/modules/voice/components/voice-events";
import { PLAN_CAPTURE_EVENT } from "./capture-type-row";
import { QUICK_ADD_EVENT, type QuickAddPrefill } from "./quick-add-button";
import { useTodos } from "./todos-provider";

// The forms are most of this feature's code: they come when the page is quiet, or on the first tap.
const loadQuickAdd = () => import("./quick-add-form").then((m) => m.QuickAddSheet);
const loadPlanCapture = () => import("./plan-capture").then((m) => m.PlanCapture);

/**
 * Pages where the round button adds a task on phones only: there it completes the tab bar
 * (docs/design/new-design.md §3: one + on every screen), but with a mouse these pages keep their
 * calm, button-free look (O, 2026-11-12).
 */
const PHONE_ONLY_ADD_BUTTON = ["/journal", "/search", "/trash"];

/**
 * Pages with no round button at all: Settings has no tab bar on a phone either (O, 2026-11-23),
 * and with a mouse it stays button-free like the pages above. q still opens quick add.
 */
const NO_ADD_BUTTON = ["/expenses", "/settings"];

function under(pathname: string, route: string): boolean {
  return pathname === route || pathname.startsWith(`${route}/`);
}

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return (
    target.isContentEditable ||
    ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName) ||
    target.getAttribute("role") === "combobox"
  );
}

/**
 * Quick add (CLAUDE.md §6.2): a button that is always reachable, and the `q` key.
 * Enter adds the task and the field stays open for the next one. The form has every field a task
 * has (due date and time, priority, list, notes, repeat), and understands a typed sentence.
 */
export function QuickAdd() {
  const { lists, inboxId, planner } = useTodos();
  const pathname = usePathname();
  const noButton = NO_ADD_BUTTON.some((p) => under(pathname, p)) || noFabOnRoute(pathname);
  const [open, setOpen] = useState(false);
  const [prefill, setPrefill] = useState<QuickAddPrefill>({});
  // A new key starts the form fresh each time it is opened.
  const [openCount, setOpenCount] = useState(0);
  // Hold the + to speak instead (docs/specs/voice.md §3).
  const voice = useVoiceAvailable();
  const hold = useHoldToTalk(voice);

  // Default to the list being viewed, otherwise General (the default list).
  const viewed = /^\/lists\/([0-9a-f-]{36})/.exec(pathname)?.[1];
  const defaultListId = lists.some((l) => l.id === viewed) ? (viewed as string) : inboxId;

  function show(next: QuickAddPrefill = {}) {
    setPrefill(next);
    setOpenCount((n) => n + 1);
    setOpen(true);
  }

  // The welcome page's "Add a task" button arrives with ?add=task.
  useOpenOnArrival("task", () => show());

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== "q" || event.metaKey || event.ctrlKey || event.altKey) return;
      if (isTypingTarget(event.target) || dialogIsOpen()) return;
      event.preventDefault();
      show();
    }
    const openFromButton = (event: Event) => show((event as CustomEvent<QuickAddPrefill>).detail);
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener(QUICK_ADD_EVENT, openFromButton);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener(QUICK_ADD_EVENT, openFromButton);
    };
  }, []);

  return (
    <>
      {/* On Expense Tracker pages the round button logs a transaction instead; Settings has
          none. q still adds a task everywhere. */}
      {noButton ? null : (
        <button
          type="button"
          aria-label={
            voice ? "Quick add task (shortcut: q). Hold to speak" : "Quick add task (shortcut: q)"
          }
          title={voice ? "Add a task (q) · hold to speak" : "Add a task (q)"}
          data-fab
          {...hold.handlers}
          onClick={() => {
            if (!hold.consumeHold()) show();
          }}
          className={cn(
            FAB_CLASS,
            PHONE_ONLY_ADD_BUTTON.some((p) => under(pathname, p)) && "md:hidden",
          )}
        >
          <Plus aria-hidden className={cn(FAB_ICON_CLASS, open && "rotate-45")} />
        </button>
      )}
      {voice && !noButton && !PHONE_ONLY_ADD_BUTTON.some((p) => under(pathname, p)) ? (
        <FabVoiceHint />
      ) : null}
      {/* The same sheet as Log a transaction (O, 2026-11-12): from the right with a mouse, from
          the bottom on a phone. It stays mounted while it slides out; a new key starts it fresh. */}
      <Deferred
        load={loadQuickAdd}
        now={open}
        props={{ open, onOpenChange: setOpen, formKey: openCount, prefill, defaultListId }}
      />
      {planner ? (
        <LoadWhenIdle load={loadPlanCapture} event={PLAN_CAPTURE_EVENT} props={{}} />
      ) : null}
    </>
  );
}
