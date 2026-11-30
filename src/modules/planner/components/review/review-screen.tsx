"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { DashButton } from "@/components/dash/dash-button";
import { Sheet, SheetBody, SheetFooter, SheetHeader } from "@/components/dash/sheet";
import { run, UNDO_MS } from "@/modules/todos/components/run-action";
import { useTodos } from "@/modules/todos/components/todos-provider";
import {
  addMoreTasksAction,
  addPlanAction,
  saveReviewAction,
  undoAddMoreTasksAction,
  undoAddPlanAction,
} from "../../actions";
import { moveLaterByWeek } from "../../plan-edit";
import { draftWeeklyLoad } from "../../plan-status";
import {
  draftPlanSchema,
  isWeekdaysOnly,
  MAX_MORE_TASKS,
  MAX_TASKS,
  weeklyBudgetMinutes,
  type DraftPlan,
  type DraftTask,
  type ListChoice,
  type PlanBasics,
} from "../../schema";
import { ReviewSkeleton } from "../flow/making-step";
import type { FlowDates } from "../flow/types";
import { CardsView, type CardsHandle } from "./cards-view";
import { ChangeAsk } from "./change-ask";
import { LoadStrip } from "./load-strip";
import { Outline, phaseAnchor, type PhaseAction } from "./outline";
import { Kbd, ReviewHeader } from "./review-header";
import { PhaseStrip, ViewToggle } from "./review-parts";
import {
  applySuggestion,
  blankTask,
  countsLine,
  cutPhase,
  firstProblemKey,
  insertInPhase,
  isCut,
  keepAll,
  keptTasks,
  moreTitle,
  orderedTasks,
  overBudgetNote,
  phasePrefix,
  setCut,
  shortTitle,
  summarize,
  taskProblems,
} from "./review-logic";
import { CardEditor } from "./card-editor";
import { CutTray, destinationName, type ListState } from "./summary";
import { TaskPanel } from "./task-panel";
import {
  clearPosition,
  readPosition,
  useIsDesktop,
  useMounted,
  useReviewView,
  writePosition,
} from "./use-review-prefs";

export type ReviewScreenProps = {
  /** "new": the plan being made (draft). "more": suggestions for an active plan. */
  mode: "new" | "more";
  planId: string;
  /** The tasks and the plan around them. For "more", only title, phases, dates and tasks matter. */
  draft: DraftPlan;
  basics: PlanBasics | null;
  dates: FlowDates;
  /** False when the server has no AI key: the Ask Ledge chips are shown off. Default true. */
  aiAvailable?: boolean;
};

/** The review waits for the browser: it reads where you were and which view you like. */
export function ReviewScreen(props: ReviewScreenProps) {
  const mounted = useMounted();
  if (!mounted) {
    return (
      <div className="dash mx-auto flex min-h-[calc(100dvh-9rem)] w-full max-w-xl flex-col gap-3">
        <ReviewSkeleton />
      </div>
    );
  }
  return <ReviewInner {...props} />;
}

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName));
const isPressable = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  target.closest("button, a, [role=radio], [role=checkbox], [role=tab]") !== null;

function focusDetailTitle(select = false) {
  const input = document
    .getElementById("review-detail")
    ?.querySelector<HTMLInputElement>('input[aria-label="Task title"]');
  input?.focus();
  if (select) input?.select();
}

function ReviewInner({
  mode,
  planId,
  draft: base,
  basics,
  dates,
  aiAvailable: aiProp,
}: ReviewScreenProps) {
  const router = useRouter();
  const { lists, inboxId, planner } = useTodos();
  const aiAvailable = aiProp ?? planner;
  const [view, setView] = useReviewView();
  const desktop = useIsDesktop();
  const isNew = mode === "new";
  const maxTasks = isNew ? MAX_TASKS : MAX_MORE_TASKS;
  // A wide screen always shows the outline beside the detail; One by one is a phone choice.
  const outlineMode = desktop || view === "list";

  const [tasks, setTasks] = useState<DraftTask[]>(() => orderedTasks(base.tasks, base.phases));
  const [title, setTitle] = useState(base.title);
  const [listState, setListState] = useState<ListState>({
    other: false,
    listId: null,
    name: base.listName,
  });
  const [index, setIndex] = useState(() =>
    Math.min(readPosition(planId), Math.max(0, base.tasks.length - 1)),
  );
  const [selectedKey, setSelectedKey] = useState<string | null>(base.tasks[0]?.key ?? null);
  const [sheetKey, setSheetKey] = useState<string | null>(null);
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [freshKey, setFreshKey] = useState<string | null>(null);
  const [trayOpen, setTrayOpen] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);
  const [titleError, setTitleError] = useState<string | undefined>();
  const [adding, setAdding] = useState(false);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [focusToken, setFocusToken] = useState(0);
  /** Bumps when something outside the editor changed a task, so the editor starts from it. */
  const [version, setVersion] = useState(0);
  const cards = useRef<CardsHandle>(null);

  const phases = base.phases;
  const planStart = base.startDate;
  const planEnd = base.endDate;
  const total = tasks.length;
  const summary = useMemo(
    () =>
      summarize({
        tasks,
        phases,
        startDate: planStart,
        endDate: planEnd,
        today: dates.today,
        locale: dates.locale,
      }),
    [tasks, phases, planStart, planEnd, dates.today, dates.locale],
  );
  const problems = useMemo(
    () =>
      taskProblems(
        keptTasks(tasks),
        dates.today,
        isNew ? { start: planStart, end: planEnd } : undefined,
      ),
    [tasks, dates.today, isNew, planStart, planEnd],
  );
  const problemCount = Object.keys(problems).length;
  const weeks = useMemo(
    () =>
      isNew && basics
        ? draftWeeklyLoad({ tasks, startDate: planStart, endDate: planEnd }, basics)
        : [],
    [isNew, basics, tasks, planStart, planEnd],
  );
  const selected = tasks.find((t) => t.key === selectedKey) ?? tasks[0];
  const current = tasks[index];
  const stripPhase = outlineMode ? (selected?.phaseId ?? null) : (current?.phaseId ?? null);

  // ---- remembering where you were (One by one)
  useEffect(() => {
    writePosition(planId, index);
  }, [planId, index]);

  // ---- autosave of the draft (new plans only)
  const draftNow: DraftPlan = useMemo(
    () => ({
      title: title.trim() || "Untitled plan",
      listName: listState.name.trim() || title.trim() || "My plan",
      summary: base.summary,
      startDate: base.startDate,
      endDate: base.endDate,
      phases: base.phases,
      tasks,
      resources: base.resources,
    }),
    [title, listState.name, tasks, base],
  );
  const lastSaved = useRef(JSON.stringify(base));
  const saveNow = useCallback(async (): Promise<boolean> => {
    const json = JSON.stringify(draftNow);
    if (json === lastSaved.current) return true;
    const parsed = draftPlanSchema.safeParse(draftNow);
    if (!parsed.success) return false;
    setSaveState("saving");
    const result = await saveReviewAction({ planId, draft: parsed.data });
    if (result.ok) {
      lastSaved.current = json;
      setSaveState("saved");
      return true;
    }
    setSaveState("error");
    return false;
  }, [draftNow, planId]);
  useEffect(() => {
    if (!isNew) return;
    if (JSON.stringify(draftNow) === lastSaved.current) return;
    const timer = window.setTimeout(() => void saveNow(), 800);
    return () => window.clearTimeout(timer);
  }, [isNew, draftNow, saveNow]);

  // ---- changing tasks
  const updateTask = useCallback((key: string, next: DraftTask) => {
    setTasks((all) => all.map((t) => (t.key === key ? next : t)));
  }, []);
  /** An edit from the detail: applied at once, and the task moves if its phase changed. */
  const editTask = useCallback(
    (key: string, next: DraftTask) => {
      setTasks((all) =>
        orderedTasks(
          all.map((t) => (t.key === key ? next : t)),
          phases,
        ),
      );
    },
    [phases],
  );

  function offerUndo(message: string, undo: () => void) {
    toast(message, {
      id: "plan-review",
      duration: UNDO_MS,
      action: { label: "Undo", onClick: undo },
    });
  }

  function restore(snapshot: DraftTask[]) {
    setTasks(snapshot);
    setVersion((v) => v + 1);
  }

  function cutRow(key: string) {
    const task = tasks.find((t) => t.key === key);
    if (!task || isCut(task)) return;
    updateTask(key, setCut(task, true));
    setVersion((v) => v + 1);
    offerUndo(`Cut “${shortTitle(task.title)}”`, () => {
      updateTask(key, task);
      setVersion((v) => v + 1);
    });
  }

  function bringBack(key: string) {
    const task = tasks.find((t) => t.key === key);
    if (!task || !isCut(task)) return;
    updateTask(key, setCut(task, false));
    setVersion((v) => v + 1);
  }

  function bringAllBack() {
    setTasks((all) => keepAll(all));
    setVersion((v) => v + 1);
  }

  function phaseAction(phaseId: string, action: PhaseAction) {
    const snapshot = tasks;
    const prefix = (() => {
      const phase = phases.find((p) => p.id === phaseId);
      return phase ? phasePrefix(phase, planStart, planEnd) : "the phase";
    })();
    if (action === "keep") {
      setTasks(keepAll(tasks, phaseId));
      setVersion((v) => v + 1);
      return;
    }
    if (action === "cut") {
      const next = cutPhase(tasks, phaseId);
      const n = next.filter(isCut).length - tasks.filter(isCut).length;
      if (n === 0) return;
      restoreAfter(next, `Cut ${n} ${n === 1 ? "task" : "tasks"} in ${prefix}`, snapshot);
      return;
    }
    const result = moveLaterByWeek(
      { tasks, startDate: planStart, endDate: planEnd, phases },
      phaseId,
      {
        weekdaysOnly: basics ? isWeekdaysOnly(basics) : false,
      },
    );
    if (result.moved === 0 && result.stopped === 0) {
      toast(result.message, { id: "plan-review", duration: UNDO_MS });
      return;
    }
    restoreAfter(result.tasks, result.message, snapshot);
  }

  function restoreAfter(next: DraftTask[], message: string, snapshot: DraftTask[]) {
    setTasks(next);
    setVersion((v) => v + 1);
    offerUndo(message, () => restore(snapshot));
  }

  function applyReply(key: string, replacements: DraftTask[]) {
    const before = tasks;
    const old = before.find((t) => t.key === key);
    const next = applySuggestion(before, key, replacements, phases);
    if (next === before) return;
    const oldKeys = new Set(before.map((t) => t.key));
    const first = next.find((t) => !oldKeys.has(t.key));
    setTasks(next);
    setVersion((v) => v + 1);
    if (first) {
      setSelectedKey(first.key);
      setSheetKey((open) => (open === key ? first.key : open));
      const at = next.findIndex((t) => t.key === first.key);
      if (at >= 0) setIndex(at);
    }
    offerUndo(`Changed “${shortTitle(old?.title ?? "task")}”`, () => {
      restore(before);
      setSelectedKey(key);
      const at = before.findIndex((t) => t.key === key);
      if (at >= 0) setIndex(at);
    });
  }

  function openTask(key: string) {
    setSelectedKey(key);
    if (!desktop) setSheetKey(key);
  }

  function openSelected(key: string) {
    setSelectedKey(key);
    if (desktop) requestAnimationFrame(() => focusDetailTitle());
    else setSheetKey(key);
  }

  function addTask(phaseId: string) {
    if (tasks.length >= maxTasks) return;
    const phase = phases.find((p) => p.id === phaseId);
    const date = phase ? (phase.startDate > dates.today ? phase.startDate : dates.today) : null;
    const blank = blankTask(tasks, phaseId, date);
    const next = insertInPhase(tasks, blank, phases);
    setTasks(next);
    setSelectedKey(blank.key);
    const at = next.findIndex((t) => t.key === blank.key);
    if (at >= 0) setIndex(at);
    if (outlineMode) {
      if (desktop) requestAnimationFrame(() => focusDetailTitle(true));
      else setSheetKey(blank.key);
    } else {
      setFreshKey(blank.key);
      setEditingKey(blank.key);
    }
  }

  // ---- One by one: decide, edit
  function decide(direction: "cut" | "keep") {
    const task = tasks[index];
    if (!task) return;
    const was = index;
    const nextTask =
      direction === "cut" ? setCut(task, true) : isCut(task) ? setCut(task, false) : task;
    if (nextTask !== task) updateTask(task.key, nextTask);
    if (index >= tasks.length - 1) {
      // The last one: everything is decided, so show the whole plan to add.
      setSelectedKey(task.key);
      setView("list");
    } else {
      setIndex(index + 1);
    }
    setFocusToken((t) => t + 1);
    offerUndo(`${direction === "cut" ? "Cut" : "Kept"} “${shortTitle(task.title)}”`, () => {
      updateTask(task.key, task);
      setIndex(was);
      setFocusToken((t) => t + 1);
    });
  }

  function startEdit(key: string) {
    setEditingKey(key);
    setSelectedKey(key);
    const at = tasks.findIndex((t) => t.key === key);
    if (!outlineMode && at >= 0) setIndex(at);
  }

  function finishEdit(key: string, next: DraftTask) {
    updateTask(key, next);
    setEditingKey(null);
    setFreshKey(null);
    // Moving a card to another phase moves it in the order; keep looking at it.
    setTasks((all) => {
      const ordered = orderedTasks(all, phases);
      const at = ordered.findIndex((t) => t.key === key);
      if (at >= 0) setIndex(at);
      return ordered;
    });
    setFocusToken((t) => t + 1);
  }

  function cancelEdit() {
    if (editingKey && editingKey === freshKey) {
      const key = editingKey;
      setTasks((all) => all.filter((t) => t.key !== key));
      setIndex((i) => Math.max(0, Math.min(i, tasks.length - 2)));
      setSelectedKey(tasks.find((t) => t.key !== key)?.key ?? null);
    }
    setEditingKey(null);
    setFreshKey(null);
    setFocusToken((t) => t + 1);
  }

  function showFirstProblem() {
    const key = firstProblemKey(tasks, problems);
    if (!key) return;
    setSelectedKey(key);
    const at = tasks.findIndex((t) => t.key === key);
    if (at >= 0) setIndex(at);
    if (outlineMode) {
      requestAnimationFrame(() =>
        document
          .querySelector(`[data-task-key="${key}"]`)
          ?.scrollIntoView({ behavior: "smooth", block: "center" }),
      );
      if (!desktop) setSheetKey(key);
    }
  }

  function jumpToPhase(phaseId: string) {
    if (!outlineMode) {
      const at = tasks.findIndex((t) => t.phaseId === phaseId);
      if (at >= 0) setIndex(at);
      return;
    }
    const first = tasks.find((t) => t.phaseId === phaseId);
    if (first) setSelectedKey(first.key);
    document
      .getElementById(phaseAnchor(phaseId))
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  // ---- Add plan
  async function addPlan() {
    if (adding) return;
    setAddError(null);
    const kept = keptTasks(tasks);
    if (kept.length === 0) {
      setAddError("Keep at least one task to add the plan.");
      return;
    }
    if (problemCount > 0) {
      showFirstProblem();
      return;
    }
    setAdding(true);
    try {
      if (!isNew) {
        const result = await run(addMoreTasksAction({ planId, tasks: kept }));
        if (!result.ok) return;
        const receipt = result.data;
        clearPosition(planId);
        toast(receipt.summary, {
          duration: UNDO_MS,
          action: {
            label: "Undo",
            onClick: () => void run(undoAddMoreTasksAction(receipt)),
          },
        });
        router.push(`/plans/${planId}`);
        return;
      }
      const parsed = draftPlanSchema.safeParse({ ...draftNow, tasks: kept });
      if (!parsed.success) {
        const issue = parsed.error.issues[0];
        if (issue?.path[0] === "title") setTitleError(issue.message);
        setAddError(issue?.message ?? "Check the plan and try again.");
        return;
      }
      const list: ListChoice = listState.other
        ? { kind: "existing", listId: listState.listId ?? inboxId }
        : { kind: "new", name: parsed.data.listName };
      const result = await run(addPlanAction({ planId, draft: parsed.data, list }));
      if (!result.ok) {
        setAddError(result.error);
        return;
      }
      const receipt = result.data;
      clearPosition(planId);
      toast(receipt.summary, {
        duration: UNDO_MS,
        action: {
          label: "Undo",
          onClick: () =>
            void run(undoAddPlanAction(receipt)).then((undone) => {
              if (undone.ok) router.push(`/plans/${planId}/setup`);
            }),
        },
      });
      router.push(`/plans/${planId}`);
    } finally {
      setAdding(false);
    }
  }

  async function saveDraftAndLeave() {
    const saved = await saveNow();
    if (!saved && isNew) {
      toast.error("Give the plan a name and every task a title first.");
      return;
    }
    router.push("/plans");
  }

  function close() {
    if (isNew) void saveDraftAndLeave();
    else router.push(`/plans/${planId}`);
  }

  // ---- keys
  const latest = useRef({ cutRow, bringBack, startEdit, openSelected, addPlan });
  useEffect(() => {
    latest.current = { cutRow, bringBack, startEdit, openSelected, addPlan };
  });
  const keyState = useRef({ outlineMode, editingKey, index, selectedKey, tasks, sheetKey });
  useEffect(() => {
    keyState.current = { outlineMode, editingKey, index, selectedKey, tasks, sheetKey };
  });
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      const s = keyState.current;
      if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
        if (document.querySelector("[role=dialog]")) return;
        event.preventDefault();
        void latest.current.addPlan();
        return;
      }
      if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
      if (document.querySelector("[role=dialog], [role=listbox], [role=menu]")) return;
      if (s.editingKey || isTyping(event.target)) return;
      const key = event.key;
      const letter = key.length === 1 ? key.toLowerCase() : key;
      if (!s.outlineMode) {
        const task = s.tasks[s.index];
        if (!task) return;
        if (key === "ArrowLeft" || letter === "x") {
          event.preventDefault();
          cards.current?.commit("cut");
        } else if (key === "ArrowRight") {
          event.preventDefault();
          cards.current?.commit("keep");
        } else if (letter === "e") {
          event.preventDefault();
          latest.current.startEdit(task.key);
        } else if (key === "Enter" && !isPressable(event.target)) {
          event.preventDefault();
          setSheetKey(task.key);
        }
        return;
      }
      // The outline
      const at = s.tasks.findIndex((t) => t.key === s.selectedKey);
      const select = (to: number) => {
        const target = s.tasks[Math.max(0, Math.min(s.tasks.length - 1, to))];
        if (!target) return;
        setSelectedKey(target.key);
        requestAnimationFrame(() =>
          document
            .querySelector(`[data-task-key="${target.key}"]`)
            ?.scrollIntoView({ block: "nearest" }),
        );
      };
      const picked = at >= 0 ? s.tasks[at] : undefined;
      if (letter === "j" || key === "ArrowDown") {
        event.preventDefault();
        select(at + 1);
      } else if (letter === "k" || key === "ArrowUp") {
        event.preventDefault();
        select(at <= 0 ? 0 : at - 1);
      } else if (picked && letter === "x") {
        event.preventDefault();
        if (isCut(picked)) latest.current.bringBack(picked.key);
        else latest.current.cutRow(picked.key);
      } else if (picked && (letter === "e" || (key === "Enter" && !isPressable(event.target)))) {
        event.preventDefault();
        latest.current.openSelected(picked.key);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  // ---- pieces
  const addCount = summary.kept;
  const addLabel = isNew ? "Add plan" : `Add ${addCount} ${addCount === 1 ? "task" : "tasks"}`;
  const canAdd = tasks.length < maxTasks;
  const sheetTask = !desktop && sheetKey ? tasks.find((t) => t.key === sheetKey) : undefined;
  const takenKeys = tasks.map((t) => t.key);
  const saveStatus = !isNew
    ? ""
    : saveState === "saving"
      ? "Saving…"
      : saveState === "saved"
        ? "Saved"
        : saveState === "error"
          ? "Not saved"
          : "";
  const firstPhase = phases.find((p) => p.id === tasks[0]?.phaseId);

  const header = (
    <ReviewHeader
      mode={mode}
      eyebrow={isNew ? "Review your plan" : `${base.title} · Add more tasks`}
      title={
        isNew
          ? title
          : moreTitle(total, firstPhase ? phasePrefix(firstPhase, planStart, planEnd) : null)
      }
      onTitle={(v) => {
        setTitle(v);
        setTitleError(undefined);
      }}
      titleError={titleError}
      summary={isNew ? base.summary : `Based on what is done and what is open in ${base.title}.`}
      counts={
        isNew
          ? countsLine({
              kept: summary.kept,
              milestones: summary.milestones,
              startDate: planStart,
              endDate: planEnd,
              weeklyBudget: basics ? weeklyBudgetMinutes(basics) : null,
            })
          : null
      }
      overNote={overBudgetNote(weeks)}
      listState={listState}
      onListChange={setListState}
      destination={destinationName(listState, lists, inboxId)}
      addLabel={addLabel}
      adding={adding}
      empty={summary.kept === 0}
      problemCount={problemCount}
      onShowFirst={showFirstProblem}
      onAdd={() => void addPlan()}
      onClose={close}
      closeLabel={isNew ? "Close, the plan stays in Drafts" : "Close"}
      saveStatus={saveStatus}
    >
      <div className="flex lg:hidden">
        <ViewToggle value={view} onChange={setView} />
      </div>
    </ReviewHeader>
  );

  const errorLine = addError ? (
    <p role="alert" className="text-[13px] font-medium text-dash-bad">
      {addError}
    </p>
  ) : null;

  const cutTray = (
    <CutTray
      open={trayOpen}
      onOpenChange={setTrayOpen}
      tasks={tasks}
      phases={phases}
      planStart={planStart}
      planEnd={planEnd}
      onBringBack={bringBack}
      onBringAllBack={bringAllBack}
    />
  );

  // ------------------------------------------------------------- Skim / outline
  if (outlineMode) {
    return (
      <div className="dash mx-auto flex w-full max-w-6xl flex-col gap-4">
        {header}
        {errorLine}
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:gap-6">
          <div className="flex min-w-0 flex-1 flex-col gap-4">
            {weeks.length > 0 ? (
              <div className="hidden lg:block">
                <LoadStrip weeks={weeks} />
              </div>
            ) : null}
            <PhaseStrip
              className="lg:hidden"
              phases={phases}
              planStart={planStart}
              planEnd={planEnd}
              current={stripPhase}
              onJump={jumpToPhase}
            />
            <Outline
              tasks={tasks}
              phases={phases}
              planStart={planStart}
              planEnd={planEnd}
              dates={dates}
              problems={problems}
              selectedKey={selected?.key ?? null}
              canAdd={canAdd}
              canMoveLater={isNew}
              onOpen={openTask}
              onCut={cutRow}
              onBringBack={bringBack}
              onAddTask={addTask}
              onPhaseAction={phaseAction}
            />
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-dash-ink-soft">
              <span className="hidden items-center gap-1 lg:inline-flex">
                <Kbd>↑</Kbd>
                <Kbd>↓</Kbd> move
              </span>
              <span className="hidden items-center gap-1 lg:inline-flex">
                <Kbd>X</Kbd> cut
              </span>
              <span className="hidden items-center gap-1 lg:inline-flex">
                <Kbd>E</Kbd> edit
              </span>
              <span className="hidden items-center gap-1 lg:inline-flex">
                <Kbd>Enter</Kbd> open
              </span>
              <span className="hidden items-center gap-1 lg:inline-flex">
                <Kbd>Ctrl Enter</Kbd> add plan
              </span>
              <span className="lg:ml-auto">Everything is kept unless you cut it.</span>
            </div>
            <p aria-live="polite" className="sr-only">
              {summary.cut} cut
            </p>
          </div>
          <aside
            id="review-detail"
            aria-label="Task detail"
            className="hidden w-[26rem] shrink-0 rounded-3xl border border-dash-edge bg-dash-card p-5 shadow-(--dash-card-shadow) lg:sticky lg:top-4 lg:block lg:max-h-[calc(100dvh-2rem)] lg:overflow-y-auto"
          >
            {selected ? (
              <TaskPanel
                task={selected}
                position={`${tasks.findIndex((t) => t.key === selected.key) + 1} of ${total}`}
                version={version}
                phases={phases}
                planStart={planStart}
                planEnd={planEnd}
                dates={dates}
                problem={problems[selected.key]}
                planId={planId}
                takenKeys={takenKeys}
                aiAvailable={aiAvailable}
                showHeading
                onChange={(next) => editTask(selected.key, next)}
                onUseSuggestion={(r) => applyReply(selected.key, r)}
                onCut={() => cutRow(selected.key)}
                onBringBack={() => bringBack(selected.key)}
              />
            ) : (
              <p className="text-sm text-dash-ink-soft">Pick a task to see it here.</p>
            )}
          </aside>
        </div>
        {cutTray}
        <Sheet open={sheetTask !== undefined} onOpenChange={(open) => !open && setSheetKey(null)}>
          <SheetHeader
            title={sheetTask ? phaseTitle(sheetTask, phases, planStart, planEnd) : "Task"}
            description={
              sheetTask
                ? `${tasks.findIndex((t) => t.key === sheetTask.key) + 1} of ${total}`
                : undefined
            }
          />
          <SheetBody>
            {sheetTask ? (
              <TaskPanel
                task={sheetTask}
                position=""
                version={version}
                phases={phases}
                planStart={planStart}
                planEnd={planEnd}
                dates={dates}
                problem={problems[sheetTask.key]}
                planId={planId}
                takenKeys={takenKeys}
                aiAvailable={aiAvailable}
                showHeading={false}
                onChange={(next) => editTask(sheetTask.key, next)}
                onUseSuggestion={(r) => applyReply(sheetTask.key, r)}
                onCut={() => {
                  cutRow(sheetTask.key);
                  setSheetKey(null);
                }}
                onBringBack={() => bringBack(sheetTask.key)}
              />
            ) : null}
          </SheetBody>
          <SheetFooter>
            <DashButton className="flex-1" onClick={() => setSheetKey(null)}>
              Done
            </DashButton>
          </SheetFooter>
        </Sheet>
      </div>
    );
  }

  // --------------------------------------------------------------- One by one
  return (
    <div className="dash mx-auto flex min-h-[calc(100dvh-9rem)] w-full max-w-xl flex-col gap-3">
      {header}
      {errorLine}
      <PhaseStrip
        phases={phases}
        planStart={planStart}
        planEnd={planEnd}
        current={stripPhase}
        onJump={jumpToPhase}
      />
      <CardsView
        ref={cards}
        tasks={tasks}
        index={index}
        phases={phases}
        planStart={planStart}
        planEnd={planEnd}
        dates={dates}
        errors={problems}
        editing={editingKey !== null}
        cutCount={summary.cut}
        focusToken={focusToken}
        canAdd={canAdd}
        onDecide={decide}
        onEdit={() => current && startEdit(current.key)}
        onEditDone={(next) => current && finishEdit(current.key, next)}
        onEditCancel={cancelEdit}
        onOpenTray={() => setTrayOpen(true)}
        onAddTask={() => addTask(current?.phaseId ?? phases[0]?.id ?? "")}
        askSlot={
          current ? (
            <div className="mt-auto pt-2">
              <ChangeAsk
                key={`${current.key}:${version}`}
                planId={planId}
                task={current}
                takenKeys={takenKeys}
                dates={dates}
                aiAvailable={aiAvailable}
                onUse={(r) => applyReply(current.key, r)}
              />
            </div>
          ) : null
        }
      />
      {cutTray}
      <Sheet open={sheetKey !== null} onOpenChange={(open) => !open && setSheetKey(null)}>
        <SheetHeader title="Edit task" description="Changes apply as you make them." />
        <SheetBody>
          {sheetKey && tasks.find((t) => t.key === sheetKey) ? (
            <CardEditor
              key={`${sheetKey}:${version}`}
              task={tasks.find((t) => t.key === sheetKey) as DraftTask}
              phases={phases}
              planStart={planStart}
              planEnd={planEnd}
              dates={dates}
              problem={problems[sheetKey]}
              onChange={(next) => editTask(sheetKey, next)}
              onDone={() => setSheetKey(null)}
              onCancel={() => setSheetKey(null)}
            />
          ) : null}
        </SheetBody>
        <SheetFooter>
          <DashButton className="flex-1" onClick={() => setSheetKey(null)}>
            Done
          </DashButton>
        </SheetFooter>
      </Sheet>
    </div>
  );
}

function phaseTitle(task: DraftTask, phases: DraftPlan["phases"], start: string, end: string) {
  const phase = phases.find((p) => p.id === task.phaseId);
  return phase ? `${phasePrefix(phase, start, end)} · ${phase.name}` : "Task";
}
