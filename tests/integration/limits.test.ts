import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getAdminOverview } from "@/server/data/admin";
import { createPendingSubscription, upsertSubscriptionFromRazorpay } from "@/server/data/billing";
import { db } from "@/server/db/client";
import { aiUsage, billingEvents, plans } from "@/server/db/schema";
import { resetVoiceLimits } from "@/server/voice-limit";
import { testAuth } from "../helpers/action-session";
import { createUser, resetAuthData, type TestUser } from "../helpers/fast-users";

vi.mock("@/server/session", async () => (await import("../helpers/action-session")).sessionModule);
vi.mock("next/headers", async () => (await import("../helpers/action-session")).headersModule);
vi.mock("next/cache", () => ({ revalidatePath: () => undefined }));

const actions = await import("@/modules/planner/actions");
const { understandForUser } = await import("@/server/voice");

/** Monthly Free limits at the Groq doors, and the owner view (docs/specs/going-public.md §2, §6). */

const BILLING_ENV = {
  RAZORPAY_KEY_ID: "rzp_test_key",
  RAZORPAY_KEY_SECRET: "secret",
  RAZORPAY_WEBHOOK_SECRET: "whsec",
  RAZORPAY_PLAN_ID: "plan_test",
};

let a: TestUser;
let b: TestUser;

function setBilling(on: boolean) {
  for (const [k, v] of Object.entries(BILLING_ENV)) {
    if (on) process.env[k] = v;
    else delete process.env[k];
  }
}

async function addVoice(userId: string, n: number) {
  await db.insert(aiUsage).values(
    Array.from({ length: n }, () => ({
      userId,
      feature: "voice_understand" as const,
      model: "fake",
    })),
  );
}

async function addPlans(userId: string, n: number) {
  await db
    .insert(plans)
    .values(Array.from({ length: n }, (_, i) => ({ userId, title: `P${i}`, goal: "goal" })));
}

beforeEach(async () => {
  process.env.ALLOW_SIGNUP = "true";
  process.env.VOICE_FAKE = "1";
  await resetAuthData();
  await db.delete(billingEvents);
  resetVoiceLimits();
  setBilling(true);
  delete process.env.OWNER_EMAIL;
  a = await createUser("a@example.com", "A");
  b = await createUser("b@example.com", "B");
  testAuth.reset(a.id);
});

afterEach(() => {
  setBilling(false);
  delete process.env.OWNER_EMAIL;
  delete process.env.VOICE_FAKE;
});

const say = (userId: string) => understandForUser(userId, "buy milk", null);

describe("monthly voice limit", () => {
  it("stops a Free user at the 31st capture", async () => {
    await addVoice(a.id, 29);
    expect((await say(a.id)).ok).toBe(true); // the 30th
    const stopped = await say(a.id); // the 31st
    expect(stopped).toEqual({ ok: false, failure: "limit_month" });
  });

  it("does not stop Premium, Owner or Unlimited", async () => {
    await addVoice(a.id, 40);
    await createPendingSubscription(a.id, "sub_1", "plan_test");
    await upsertSubscriptionFromRazorpay({ id: "sub_1", status: "active" });
    expect((await say(a.id)).ok).toBe(true);

    process.env.OWNER_EMAIL = "b@example.com";
    await addVoice(b.id, 40);
    expect((await say(b.id)).ok).toBe(true);

    setBilling(false);
    const c = await createUser("c@example.com", "C");
    await addVoice(c.id, 40);
    expect((await say(c.id)).ok).toBe(true);
  });

  it("leaves the daily guard in place", async () => {
    process.env.VOICE_DAILY_LIMIT = "2";
    try {
      expect((await say(a.id)).ok).toBe(true);
      expect((await say(a.id)).ok).toBe(true);
      const third = await say(a.id);
      expect(third.ok).toBe(false);
      if (!third.ok) expect(["limit_day", "limit_minute"]).toContain(third.failure);
    } finally {
      delete process.env.VOICE_DAILY_LIMIT;
    }
  });
});

describe("monthly plan limit", () => {
  it("stops a Free user starting the 4th plan, with an upgrade link", async () => {
    await addPlans(a.id, 2);
    const third = await actions.startPlanAction({ goal: "Run a 5k in eight weeks" });
    expect(third.ok).toBe(true);
    const fourth = await actions.startPlanAction({ goal: "Learn basic Spanish well" });
    expect(fourth.ok).toBe(false);
    if (!fourth.ok) {
      expect(fourth.error).toBe("You've made 3 plans this month.");
      expect(fourth.fieldErrors?.upgrade).toBe("/settings/billing");
    }
  });

  it("offers no upgrade link when billing is not configured, and does not limit", async () => {
    setBilling(false);
    await addPlans(a.id, 3);
    const result = await actions.startPlanAction({ goal: "Run a 5k in eight weeks" });
    expect(result.ok).toBe(true);
  });

  it("does not stop Premium or Owner", async () => {
    await addPlans(a.id, 5);
    await createPendingSubscription(a.id, "sub_2", "plan_test");
    await upsertSubscriptionFromRazorpay({ id: "sub_2", status: "active" });
    expect((await actions.startPlanAction({ goal: "Run a 5k in eight weeks" })).ok).toBe(true);

    process.env.OWNER_EMAIL = "b@example.com";
    testAuth.reset(b.id);
    await addPlans(b.id, 5);
    expect((await actions.startPlanAction({ goal: "Run a 5k in eight weeks" })).ok).toBe(true);
  });
});

describe("owner view", () => {
  it("is null for everyone but the owner, and counts for the owner", async () => {
    process.env.OWNER_EMAIL = "a@example.com";
    expect(await getAdminOverview(b.id)).toBeNull();
    await addVoice(b.id, 2);
    const overview = await getAdminOverview(a.id);
    expect(overview).not.toBeNull();
    expect(overview?.accounts).toBe(2);
    expect(overview?.signUpsLast30Days).toBe(2);
    expect(overview?.free).toBe(1);
    const row = overview?.rows.find((r) => r.email === "b@example.com");
    expect(row?.aiRequests).toBe(2);
    expect(row?.tier).toBe("free");
    expect(overview?.rows.find((r) => r.email === "a@example.com")?.tier).toBe("owner");
  });

  it("is null for everyone when no owner is set", async () => {
    expect(await getAdminOverview(a.id)).toBeNull();
  });
});
