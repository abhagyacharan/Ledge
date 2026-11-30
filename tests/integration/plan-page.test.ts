import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { PlanQuestion } from "@/modules/planner/schema";
import { countCutTasks, getDoneRounds, getPlanForList } from "@/server/data/plan-page";
import { getPlan, getPlanTasks } from "@/server/data/plans";
import { completeRecurringTask, trashTask } from "@/server/data/tasks";
import { resetVoiceLimits } from "@/server/voice-limit";
import { testAuth } from "../helpers/action-session";
import { makeList } from "../helpers/data";
import { createUser, resetAuthData, type TestUser } from "../helpers/fast-users";

vi.mock("@/server/session", async () => (await import("../helpers/action-session")).sessionModule);
vi.mock("next/headers", async () => (await import("../helpers/action-session")).headersModule);
vi.mock("next/cache", () => ({ revalidatePath: () => undefined }));

const actions = await import("@/modules/planner/actions");

/**
 * What a plan's page reads (docs/specs/plans-redesign.md §1, §6, §9): the list route shows the plan
 * page only for a list a plan made for itself, for its owner; the finished-plan reads are scoped.
 */

let a: TestUser;
let b: TestUser;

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

async function makeDraft(goal = "I want to start freelancing as a developer") {
  const { planId } = data(await actions.startPlanAction({ goal }));
  data(await actions.saveBasicsAction({ planId, basics: { length: "1m", minutesPerDay: 30 } }));
  const { questions } = data(await actions.askQuestionsAction({ planId }));
  data(
    await actions.saveAnswersAction({
      planId,
      answers: questions.map((q: PlanQuestion) => ({
        questionId: q.id,
        question: q.text,
        kind: q.kind,
        value: q.kind === "single" ? (q.options[0] ?? null) : null,
        custom: null,
      })),
      done: true,
    }),
  );
  const { followups } = data(await actions.askFollowupsAction({ planId }));
  data(
    await actions.saveFollowupAnswersAction({
      planId,
      answers: followups.map((q: PlanQuestion) => ({
        questionId: q.id,
        question: q.text,
        kind: q.kind,
        value: q.options[0] ?? null,
        custom: null,
      })),
      done: true,
    }),
  );
  const { draft } = data(await actions.makePlanAction({ planId }));
  return { planId, draft };
}

describe("a plan's own list is the plan page", () => {
  it("is the plan for a list the plan made, and only for its owner", async () => {
    const { planId, draft } = await makeDraft();
    const receipt = data(
      await actions.addPlanAction({ planId, draft, list: { kind: "new", name: "Freelancing" } }),
    );
    const found = await getPlanForList(a.id, receipt.listId);
    expect(found?.id).toBe(planId);
    expect(found?.status).toBe("active");
    // Someone else's list looks like any list that is no plan's.
    expect(await getPlanForList(b.id, receipt.listId)).toBeNull();
  });

  it("stays a normal list when the plan only put its tasks into an existing list", async () => {
    const own = await makeList(a.id, "Work");
    const { planId, draft } = await makeDraft();
    data(
      await actions.addPlanAction({ planId, draft, list: { kind: "existing", listId: own.id } }),
    );
    expect(await getPlanForList(a.id, own.id)).toBeNull();
    expect((await getPlan(a.id, planId))?.listCreated).toBe(false);
  });

  it("is no plan's page for the General list or a list that is no plan's", async () => {
    const plain = await makeList(a.id, "Errands");
    expect(await getPlanForList(a.id, plain.id)).toBeNull();
  });

  it("stops being the plan page once the plan is deleted", async () => {
    const { planId, draft } = await makeDraft();
    const receipt = data(
      await actions.addPlanAction({ planId, draft, list: { kind: "new", name: "Freelancing" } }),
    );
    expect(await getPlanForList(a.id, receipt.listId)).not.toBeNull();
    data(await actions.deletePlanAction({ planId, withTasks: false }));
    expect(await getPlanForList(a.id, receipt.listId)).toBeNull();
  });
});

describe("a plan that is no longer active", () => {
  it("leaves a normal list when archived or finished, and comes back when active again", async () => {
    const { planId, draft } = await makeDraft();
    const receipt = data(
      await actions.addPlanAction({ planId, draft, list: { kind: "new", name: "Freelancing" } }),
    );
    data(await actions.setPlanStatusAction({ planId, status: "archived" }));
    expect(await getPlanForList(a.id, receipt.listId)).toBeNull();
    data(await actions.setPlanStatusAction({ planId, status: "active" }));
    expect(await getPlanForList(a.id, receipt.listId)).not.toBeNull();
    data(await actions.setPlanStatusAction({ planId, status: "done" }));
    expect(await getPlanForList(a.id, receipt.listId)).toBeNull();
  });
});

describe("a finished plan's reads", () => {
  it("counts the tasks that were deleted since, for the plan's owner only", async () => {
    const { planId, draft } = await makeDraft();
    data(
      await actions.addPlanAction({ planId, draft, list: { kind: "new", name: "Freelancing" } }),
    );
    const [first] = (await getPlanTasks(a.id, planId)).filter((t) => t.parentId === null);
    expect(await countCutTasks(a.id, planId)).toBe(0);
    expect(await trashTask(a.id, first.id)).toBe(true);
    expect(await countCutTasks(a.id, planId)).toBe(1);
    expect(await countCutTasks(b.id, planId)).toBe(0);
  });

  it("returns the finished rounds of a repeating task, not another user's", async () => {
    const { planId, draft } = await makeDraft();
    data(
      await actions.addPlanAction({ planId, draft, list: { kind: "new", name: "Freelancing" } }),
    );
    const practice = (await getPlanTasks(a.id, planId)).find((t) => t.recurrenceRule);
    if (!practice) throw new Error("the fake plan has a repeating task");
    expect(await getDoneRounds(a.id, [practice.id])).toEqual([]);
    await completeRecurringTask(a.id, practice.id, practice.dueDate ?? "2026-01-01");
    const rounds = await getDoneRounds(a.id, [practice.id]);
    expect(rounds.length).toBeGreaterThan(0);
    expect(rounds.every((r) => r.originId === practice.id)).toBe(true);
    expect(await getDoneRounds(b.id, [practice.id])).toEqual([]);
    expect(await getDoneRounds(a.id, [])).toEqual([]);
  });
});
