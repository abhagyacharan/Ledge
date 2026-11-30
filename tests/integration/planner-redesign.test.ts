import { and, eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { addDaysIso, todayIn } from "@/lib/dates";
import type { SavedChangeReceipt } from "@/modules/planner/change";
import { parseEstimateLine } from "@/modules/planner/estimate";
import type { DraftTask, PlanQuestion } from "@/modules/planner/schema";
import { getListTasks } from "@/server/data/tasks";
import {
  applySavedTaskChange,
  getChangeableTask,
  getPlan,
  getPlanCounts,
  getPlanTasks,
  getTodayAcrossPlans,
  listActivePlanLinks,
  listPlans,
  readSavedChangeUndo,
  savedTaskAsDraft,
} from "@/server/data/plans";
import { getDueByTasks } from "@/server/data/views";
import { db } from "@/server/db/client";
import { aiUsage, lists, plans, tasks } from "@/server/db/schema";
import { resetVoiceLimits } from "@/server/voice-limit";
import { testAuth } from "../helpers/action-session";
import { makeList, makeTask } from "../helpers/data";
import { createUser, resetAuthData, type TestUser } from "../helpers/fast-users";

vi.mock("@/server/session", async () => (await import("../helpers/action-session")).sessionModule);
vi.mock("next/headers", async () => (await import("../helpers/action-session")).headersModule);
vi.mock("next/cache", () => ({ revalidatePath: () => undefined }));

const actions = await import("@/modules/planner/actions");

/**
 * The Plans redesign's engine in fake mode (docs/specs/plans-redesign.md §9): basics with a start
 * date, the short draft title, "Ask Ledge to change this" for a review card and for a saved task
 * with Undo, Today across your plans, Plan what's next, and plan tags on task rows. Every one is
 * checked against another user.
 */

let a: TestUser;
let b: TestUser;
const today = todayIn("Asia/Kolkata");

beforeEach(async () => {
  process.env.ALLOW_SIGNUP = "true";
  process.env.VOICE_FAKE = "1";
  await resetAuthData();
  resetVoiceLimits();
  a = await createUser("a@example.com", "A");
  b = await createUser("b@example.com", "B");
  testAuth.reset(a.id);
});

afterEach(() => {
  delete process.env.VOICE_FAKE;
});

function data<T>(result: { ok: true; data: T } | { ok: false; error: string }): T {
  if (!result.ok) throw new Error(`Expected ok, got: ${result.error}`);
  return result.data;
}

const answersFor = (questions: PlanQuestion[]) =>
  questions.map((q) => ({
    questionId: q.id,
    question: q.text,
    kind: q.kind,
    value: q.kind === "single" ? (q.options[0] ?? null) : null,
    custom: null,
  }));

async function makeDraft(
  basics: Record<string, unknown> = { length: "1m", minutesPerDay: 30 },
  goal = "I want to start freelancing as a developer",
) {
  const { planId } = data(await actions.startPlanAction({ goal }));
  data(await actions.saveBasicsAction({ planId, basics }));
  const { questions } = data(await actions.askQuestionsAction({ planId }));
  data(await actions.saveAnswersAction({ planId, answers: answersFor(questions), done: true }));
  const { followups } = data(await actions.askFollowupsAction({ planId }));
  data(
    await actions.saveFollowupAnswersAction({ planId, answers: answersFor(followups), done: true }),
  );
  const { draft } = data(await actions.makePlanAction({ planId }));
  return { planId, draft };
}

async function addedPlan(name = "Freelancing") {
  const { planId, draft } = await makeDraft();
  const receipt = data(await actions.addPlanAction({ planId, draft, list: { kind: "new", name } }));
  return { planId, draft, receipt };
}

const usage = (userId: string, feature: string) =>
  db
    .select()
    .from(aiUsage)
    .where(and(eq(aiUsage.userId, userId), eq(aiUsage.feature, feature as "plan_change")));

describe("basics with a start date and weekdays only", () => {
  it("starts the plan on the chosen day and refuses a start too far ahead", async () => {
    const { planId } = data(await actions.startPlanAction({ goal: "Learn to cook at home" }));
    const tooFar = await actions.saveBasicsAction({
      planId,
      basics: { length: "1m", minutesPerDay: 30, startDate: addDaysIso(today, 61) },
    });
    expect(tooFar).toMatchObject({ ok: false });
    const past = await actions.saveBasicsAction({
      planId,
      basics: { length: "1m", minutesPerDay: 30, startDate: addDaysIso(today, -1) },
    });
    expect(past).toMatchObject({ ok: false });

    const start = addDaysIso(today, 7);
    const { draft } = await makeDraft(
      { length: "2w", minutesPerDay: 30, startDate: start, weekdaysOnly: true },
      "Learn to cook at home",
    );
    expect(draft.startDate).toBe(start);
    expect(draft.endDate).toBe(addDaysIso(start, 13));
    for (const t of draft.tasks) {
      if (t.dueDate) expect(t.dueDate >= start && t.dueDate <= draft.endDate).toBe(true);
    }
  });
});

describe("the draft's short title", () => {
  it("is stored once the questions arrive", async () => {
    const { planId } = data(
      await actions.startPlanAction({ goal: "I want to run my first 5k this spring" }),
    );
    expect((await getPlan(a.id, planId))?.title).toBe("I want to run my first 5k");
    data(await actions.saveBasicsAction({ planId, basics: { length: "1m", minutesPerDay: 30 } }));
    const asked = data(await actions.askQuestionsAction({ planId }));
    expect(asked.title).toBe("Run my first 5k this");
    expect((await getPlan(a.id, planId))?.title).toBe("Run my first 5k this");
  });
});

describe("Ask Ledge to change this: a review card", () => {
  it("suggests a split without saving, records plan_change, and is private", async () => {
    const { planId, draft } = await makeDraft();
    const card = draft.tasks.find((t) => t.repeat === "none" && t.subtasks.length > 0) as DraftTask;
    const { tasks: parts } = data(
      await actions.suggestTaskChangeAction({ planId, kind: "split", task: card }),
    );
    expect(parts).toHaveLength(2);
    expect(parts[0]?.key).toBe(card.key);
    expect(parts.every((t: DraftTask) => t.phaseId === card.phaseId)).toBe(true);
    for (const t of parts) {
      if (t.dueDate) expect(t.dueDate >= draft.startDate && t.dueDate <= draft.endDate).toBe(true);
    }
    const rows = await usage(a.id, "plan_change");
    expect(rows).toHaveLength(1);
    expect(rows[0]?.planId).toBe(planId);
    // Nothing saved: the stored draft is unchanged.
    expect((await getPlan(a.id, planId))?.draft?.tasks).toEqual(draft.tasks);

    // A repeat can't be split.
    const practice = draft.tasks.find((t) => t.repeat !== "none") as DraftTask;
    expect(
      await actions.suggestTaskChangeAction({ planId, kind: "split", task: practice }),
    ).toMatchObject({ ok: false });

    // Another user's plan looks like no plan, and costs nothing.
    testAuth.reset(b.id);
    expect(
      await actions.suggestTaskChangeAction({ planId, kind: "easier", task: card }),
    ).toMatchObject({ ok: false });
    expect(await usage(b.id, "plan_change")).toHaveLength(0);
  });

  it("is off without the planner", async () => {
    const { planId, draft } = await makeDraft();
    delete process.env.VOICE_FAKE;
    const key = process.env.GROQ_API_KEY;
    delete process.env.GROQ_API_KEY;
    try {
      expect(
        await actions.suggestTaskChangeAction({ planId, kind: "easier", task: draft.tasks[0] }),
      ).toMatchObject({ ok: false });
    } finally {
      if (key !== undefined) process.env.GROQ_API_KEY = key;
    }
  });
});

describe("Ask Ledge to change this: a saved task, with Undo", () => {
  it("splits in place, adds part two after it, and Undo puts it all back", async () => {
    const { planId } = await addedPlan();
    const before = await getPlanTasks(a.id, planId);
    const target = before.find(
      (t) => t.parentId === null && !t.recurrenceRule && before.some((s) => s.parentId === t.id),
    );
    if (!target) throw new Error("no task with subtasks");
    const oldSubs = before.filter((s) => s.parentId === target.id);

    const receipt: SavedChangeReceipt = data(
      await actions.changeSavedTaskAction({ planId, taskId: target.id, kind: "split" }),
    );
    expect(receipt.addedTaskIds).toHaveLength(1);
    const after = await getPlanTasks(a.id, planId);
    const changed = after.find((t) => t.id === target.id);
    expect(changed?.title).toBe(`${target.title}: part one`);
    expect(changed?.planPhase).toBe(target.planPhase);
    const added = after.find((t) => t.id === receipt.addedTaskIds[0]);
    expect(added).toMatchObject({
      title: `${target.title}: part two`,
      planId,
      planPhase: target.planPhase,
      listId: target.listId,
    });
    expect(added && added.position > target.position).toBe(true);
    expect(parseEstimateLine(added?.notes).minutes).not.toBeNull();
    expect(await usage(a.id, "plan_change")).toHaveLength(1);

    // Another user's Undo does nothing.
    testAuth.reset(b.id);
    expect(await actions.undoChangeSavedTaskAction(receipt)).toMatchObject({ ok: false });
    expect(
      await actions.changeSavedTaskAction({ planId, taskId: target.id, kind: "easier" }),
    ).toMatchObject({ ok: false });
    testAuth.reset(a.id);

    data(await actions.undoChangeSavedTaskAction(receipt));
    const restored = await getPlanTasks(a.id, planId);
    const back = restored.find((t) => t.id === target.id);
    expect(back).toMatchObject({
      title: target.title,
      notes: target.notes,
      dueDate: target.dueDate,
    });
    expect(restored.find((t) => t.id === receipt.addedTaskIds[0])).toBeUndefined();
    const subs = restored.filter((s) => s.parentId === target.id);
    expect(subs.map((s) => [s.id, s.title, s.position])).toEqual(
      oldSubs.map((s) => [s.id, s.title, s.position]),
    );
    expect(restored).toHaveLength(before.length);
  });

  it("changes a repeating task's words but keeps its date and rule", async () => {
    const { planId } = await addedPlan();
    const practice = (await getPlanTasks(a.id, planId)).find((t) => t.recurrenceRule);
    if (!practice) throw new Error("no repeating task");
    expect(
      await actions.changeSavedTaskAction({ planId, taskId: practice.id, kind: "split" }),
    ).toMatchObject({ ok: false });
    const receipt = data(
      await actions.changeSavedTaskAction({ planId, taskId: practice.id, kind: "shorter" }),
    );
    const [row] = await db.select().from(tasks).where(eq(tasks.id, practice.id));
    expect(row).toMatchObject({
      title: `${practice.title} (short version)`,
      dueDate: practice.dueDate,
      recurrenceRule: practice.recurrenceRule,
    });
    data(await actions.undoChangeSavedTaskAction(receipt));
    const [undone] = await db.select().from(tasks).where(eq(tasks.id, practice.id));
    expect(undone).toMatchObject({ title: practice.title, notes: practice.notes });
  });

  it("refuses a forged or tampered Undo and changes nothing", async () => {
    const { planId } = await addedPlan();
    const before = await getPlanTasks(a.id, planId);
    const target = before.find((t) => t.parentId === null && !t.recurrenceRule);
    const victim = before.find((t) => t.parentId === null && t.id !== target?.id);
    if (!target || !victim) throw new Error("not enough tasks");
    const receipt = data(
      await actions.changeSavedTaskAction({ planId, taskId: target.id, kind: "split" }),
    );
    const [body, signature] = receipt.token.split(".");
    if (!body || !signature) throw new Error("token has no signature");
    const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as Record<
      string,
      unknown
    >;

    // The same signature over a payload that also deletes another task, and a made-up token.
    const tampered = Buffer.from(
      JSON.stringify({ ...payload, addedTaskIds: [victim.id] }),
    ).toString("base64url");
    const forged = [
      { token: `${tampered}.${signature}` },
      { token: `${body}.${signature.slice(0, -2)}xx` },
      { token: "not-a-token" },
      {
        ...receipt,
        token: `${Buffer.from(JSON.stringify({ ...payload, before: { title: "Pwned", notes: null, dueDate: null } })).toString("base64url")}.${signature}`,
      },
    ];
    for (const input of forged) {
      expect(await actions.undoChangeSavedTaskAction(input)).toMatchObject({
        ok: false,
        error: "This task has changed, so it can't be undone here.",
      });
    }
    // The old receipt shape (ids in the clear) is refused too.
    expect(
      await actions.undoChangeSavedTaskAction({
        planId,
        taskId: target.id,
        addedTaskIds: [victim.id],
      }),
    ).toMatchObject({ ok: false });

    const [victimRow] = await db.select().from(tasks).where(eq(tasks.id, victim.id));
    expect(victimRow).toMatchObject({ title: victim.title, deletedAt: null });
    const [still] = await db.select().from(tasks).where(eq(tasks.id, target.id));
    expect(still?.title).toBe(`${target.title}: part one`);

    // An Undo older than 10 minutes is refused.
    expect(readSavedChangeUndo(receipt.token, a.id)).not.toBeNull();
    expect(readSavedChangeUndo(receipt.token, a.id, Date.now() + 11 * 60 * 1000)).toBeNull();
    expect(readSavedChangeUndo(receipt.token, b.id)).toBeNull();
  });

  it("refuses Undo once the task was edited after the change, and a second Undo", async () => {
    const { planId } = await addedPlan();
    const target = (await getPlanTasks(a.id, planId)).find(
      (t) => t.parentId === null && !t.recurrenceRule,
    );
    if (!target) throw new Error("no task");
    const receipt = data(
      await actions.changeSavedTaskAction({ planId, taskId: target.id, kind: "split" }),
    );
    await db.update(tasks).set({ title: "My own words" }).where(eq(tasks.id, target.id));
    expect(await actions.undoChangeSavedTaskAction(receipt)).toMatchObject({ ok: false });
    const [row] = await db.select().from(tasks).where(eq(tasks.id, target.id));
    expect(row?.title).toBe("My own words");
    const [added] = await db
      .select()
      .from(tasks)
      .where(eq(tasks.id, receipt.addedTaskIds[0] ?? target.id));
    expect(added?.deletedAt).toBeNull();

    // Undo works once, then is refused (the task no longer reads what the change wrote).
    await db
      .update(tasks)
      .set({ title: `${target.title}: part one` })
      .where(eq(tasks.id, target.id));
    data(await actions.undoChangeSavedTaskAction(receipt));
    expect(await actions.undoChangeSavedTaskAction(receipt)).toMatchObject({ ok: false });
  });

  it("refuses to write over an edit made while Ledge was asked", async () => {
    const { planId } = await addedPlan();
    const target = (await getPlanTasks(a.id, planId)).find(
      (t) => t.parentId === null && !t.recurrenceRule,
    );
    if (!target) throw new Error("no task");
    const seen = await getChangeableTask(a.id, planId, target.id);
    if (!seen) throw new Error("not changeable");
    // The edit lands during the model's reply.
    await db.update(tasks).set({ title: "Edited meanwhile" }).where(eq(tasks.id, target.id));
    const draft = savedTaskAsDraft(seen.task, seen.subtasks);
    const outcome = await applySavedTaskChange(a.id, {
      planId,
      taskId: target.id,
      kind: "easier",
      replacement: [{ ...draft, title: "Easier version" }],
      seen,
    });
    expect(outcome).toEqual({ ok: false, reason: "changed" });
    const [row] = await db.select().from(tasks).where(eq(tasks.id, target.id));
    expect(row?.title).toBe("Edited meanwhile");
    // Another user's apply finds nothing.
    expect(
      await applySavedTaskChange(b.id, {
        planId,
        taskId: target.id,
        kind: "easier",
        replacement: [draft],
        seen,
      }),
    ).toEqual({ ok: false, reason: "gone" });
  });

  it("moves a milestone to part two of a split, and Undo moves it back", async () => {
    const { planId } = await addedPlan();
    const target = (await getPlanTasks(a.id, planId)).find(
      (t) => t.parentId === null && !t.recurrenceRule,
    );
    if (!target) throw new Error("no task");
    const plan = await getPlan(a.id, planId);
    const others = (plan?.milestoneTaskIds ?? []).filter((id) => id !== target.id);
    await db
      .update(plans)
      .set({ milestoneTaskIds: [...others, target.id] })
      .where(eq(plans.id, planId));

    const receipt = data(
      await actions.changeSavedTaskAction({ planId, taskId: target.id, kind: "split" }),
    );
    const added = receipt.addedTaskIds[0];
    const split = await getPlan(a.id, planId);
    expect(split?.milestoneTaskIds).toContain(added);
    expect(split?.milestoneTaskIds).not.toContain(target.id);
    expect(split?.milestoneTaskIds).toHaveLength(others.length + 1);

    data(await actions.undoChangeSavedTaskAction(receipt));
    const undone = await getPlan(a.id, planId);
    expect(undone?.milestoneTaskIds).toContain(target.id);
    expect(undone?.milestoneTaskIds).not.toContain(added);
    expect(undone?.milestoneTaskIds).toHaveLength(others.length + 1);
  });

  it("refuses a task that is not this plan's", async () => {
    const { planId } = await addedPlan();
    const list = await makeList(a.id, "Other");
    const plain = await makeTask(a.id, list.id, "Not a plan task");
    expect(
      await actions.changeSavedTaskAction({ planId, taskId: plain.id, kind: "easier" }),
    ).toMatchObject({ ok: false });
  });
});

describe("Today across your plans", () => {
  it("lists today's and overdue tasks of active plans only, with the plan's title", async () => {
    const { planId } = await addedPlan();
    const own = (await getPlanTasks(a.id, planId)).filter((t) => t.parentId === null);
    const later = own.find((t) => t.dueDate && t.dueDate > today && !t.recurrenceRule);
    if (!later) throw new Error("no later task");
    await db
      .update(tasks)
      .set({ dueDate: addDaysIso(today, -2) })
      .where(eq(tasks.id, later.id));

    const result = await getTodayAcrossPlans(a.id);
    expect(result.tasks.length).toBeGreaterThan(1);
    expect(result.tasks[0]?.id).toBe(later.id); // overdue first
    expect(result.tasks.every((t) => t.planId === planId && t.planTitle.length > 0)).toBe(true);
    expect(result.tasks.every((t) => t.parentId === null && t.status === "open")).toBe(true);
    expect(result.tasks.every((t) => (t.dueDate as string) <= today)).toBe(true);
    const minutes = result.tasks.reduce(
      (sum, t) => sum + (parseEstimateLine(t.notes).minutes ?? 0),
      0,
    );
    expect(result.totalMinutes).toBe(minutes);

    // Another user sees nothing of it.
    expect((await getTodayAcrossPlans(b.id)).tasks).toEqual([]);

    // An archived plan drops out.
    data(await actions.setPlanStatusAction({ planId, status: "archived" }));
    expect((await getTodayAcrossPlans(a.id)).tasks).toEqual([]);
  });
});

describe("Plan what's next", () => {
  it("makes a new draft at the goal step with the goal and the result prefilled", async () => {
    const { planId } = await addedPlan();
    expect(await actions.planWhatsNextAction({ planId })).toMatchObject({ ok: false });
    data(await actions.setPlanStatusAction({ planId, status: "done" }));

    const { planId: nextId } = data(await actions.planWhatsNextAction({ planId }));
    expect(nextId).not.toBe(planId);
    const next = await getPlan(a.id, nextId);
    const total = (await getPlanTasks(a.id, planId)).filter((t) => t.parentId === null).length;
    expect(next).toMatchObject({ status: "draft", step: "goal" });
    expect(next?.goal).toContain("I want to start freelancing as a developer");
    expect(next?.goal).toContain(`Finished 0 of ${total} tasks`);
    expect(next?.title).toMatch(/^Next: /);

    testAuth.reset(b.id);
    expect(await actions.planWhatsNextAction({ planId })).toMatchObject({ ok: false });
    const bPlans = await db.select().from(plans).where(eq(plans.userId, b.id));
    expect(bPlans).toHaveLength(0);
  });
});

describe("plan tags on task rows", () => {
  it("tags a live plan's tasks in Today and its list, and nothing else", async () => {
    const { planId, receipt } = await addedPlan();
    const plan = await getPlan(a.id, planId);
    const due = await getDueByTasks(a.id, today);
    const tagged = due.filter((t) => t.planId === planId && t.parentId === null);
    expect(tagged.length).toBeGreaterThan(0);
    for (const t of tagged) {
      expect(t.planTitle).toBe(plan?.title);
      expect(t.planPhaseLabel).toMatch(/^(Week|Weeks|Day|Days) /);
      expect(t.planPhaseName).toBeTruthy();
    }
    const listRows = await getListTasks(a.id, receipt.listId);
    expect(
      listRows.filter((t) => t.parentId === null).every((t) => t.planTitle === plan?.title),
    ).toBe(true);
    // Subtasks carry no plan of their own.
    expect(listRows.filter((t) => t.parentId !== null).every((t) => t.planTitle === null)).toBe(
      true,
    );

    // A plain task has no tag.
    const list = await makeList(a.id, "Home");
    await makeTask(a.id, list.id, "Water the plants", { dueDate: today });
    const plain = (await getDueByTasks(a.id, today)).find((t) => t.title === "Water the plants");
    expect(plain?.planTitle).toBeNull();

    // An archived plan gives no tag.
    data(await actions.setPlanStatusAction({ planId, status: "archived" }));
    const archived = await getListTasks(a.id, receipt.listId);
    expect(archived.every((t) => t.planTitle === null)).toBe(true);

    // Another user's task pointing at A's plan gets no tag (and B can't see A's rows at all).
    data(await actions.setPlanStatusAction({ planId, status: "active" }));
    const bList = await makeList(b.id, "B list");
    await makeTask(b.id, bList.id, "B task", { dueDate: today, planId, planPhase: "p1" });
    const bRows = await getDueByTasks(b.id, today);
    expect(bRows.map((t) => t.title)).toEqual(["B task"]);
    expect(bRows[0]?.planTitle).toBeNull();
  });
});

describe("plan progress counts", () => {
  it("agree on Plans, the sidebar and the plan page, leaving out tasks of a list in Trash", async () => {
    const { planId } = await addedPlan();
    // Two plan tasks in another list, then that list goes to Trash (its task rows stay).
    const elsewhere = await makeList(a.id, "Side list");
    await makeTask(a.id, elsewhere.id, "Side task", { planId, planPhase: "p1" });
    await makeTask(a.id, elsewhere.id, "Side task done", {
      planId,
      planPhase: "p1",
      status: "done",
      completedAt: new Date(),
    });
    await db.update(lists).set({ deletedAt: new Date() }).where(eq(lists.id, elsewhere.id));

    const counts = async () => {
      const listed = (await listPlans(a.id)).find((p) => p.id === planId);
      const link = (await listActivePlanLinks(a.id)).find((p) => p.id === planId);
      const top = (await getPlanTasks(a.id, planId)).filter((t) => t.parentId === null);
      return {
        listPlans: listed?.progress,
        links: link ? { total: link.total, done: link.done } : undefined,
        page: { total: top.length, done: top.filter((t) => t.status === "done").length },
        planCounts: await getPlanCounts(a.id, planId),
      };
    };
    const first = await counts();
    expect(first.page.total).toBeGreaterThan(0);
    expect(first.listPlans).toEqual(first.page);
    expect(first.links).toEqual(first.page);
    expect(first.planCounts).toEqual(first.page);
    expect((await getPlanTasks(a.id, planId)).some((t) => t.title.startsWith("Side task"))).toBe(
      false,
    );

    // Back from Trash, the side tasks count everywhere at once.
    await db.update(lists).set({ deletedAt: null }).where(eq(lists.id, elsewhere.id));
    const second = await counts();
    expect(second.page.total).toBe(first.page.total + 2);
    expect(second.page.done).toBe(first.page.done + 1);
    expect(second.listPlans).toEqual(second.page);
    expect(second.links).toEqual(second.page);

    // Another user sees none of it.
    expect(await listActivePlanLinks(b.id)).toEqual([]);
    expect(await getPlanTasks(b.id, planId)).toEqual([]);
  });
});
