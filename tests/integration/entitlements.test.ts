import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  createPendingSubscription,
  getSubscription,
  getSubscriptionByRazorpayId,
  recordEventOnce,
  upsertSubscriptionFromRazorpay,
} from "@/server/data/billing";
import { db } from "@/server/db/client";
import { aiUsage, billingEvents, plans } from "@/server/db/schema";
import { checkAllowance, getEntitlement } from "@/server/entitlements";
import { createUser, resetAuthData, type TestUser } from "../helpers/fast-users";

/** Free and Premium counting and billing data ownership (docs/specs/going-public.md §2, §3). */

const BILLING_ENV = {
  RAZORPAY_KEY_ID: "rzp_test_key",
  RAZORPAY_KEY_SECRET: "secret",
  RAZORPAY_WEBHOOK_SECRET: "whsec",
  RAZORPAY_PLAN_ID: "plan_test",
};
const now = new Date("2026-12-15T06:00:00Z");

let a: TestUser;
let b: TestUser;

function setBilling(on: boolean) {
  for (const [k, v] of Object.entries(BILLING_ENV)) {
    if (on) process.env[k] = v;
    else delete process.env[k];
  }
}

async function addPlans(userId: string, n: number, createdAt: Date, deleted = false) {
  for (let i = 0; i < n; i++) {
    await db.insert(plans).values({
      userId,
      title: `Plan ${i}`,
      goal: "goal",
      createdAt,
      deletedAt: deleted ? createdAt : null,
    });
  }
}

async function addVoice(userId: string, n: number, createdAt: Date, feature = "voice_understand") {
  for (let i = 0; i < n; i++) {
    await db.insert(aiUsage).values({
      userId,
      feature: feature as "voice_understand",
      model: "m",
      createdAt,
    });
  }
}

beforeEach(async () => {
  await resetAuthData();
  await db.delete(billingEvents);
  setBilling(true);
  delete process.env.OWNER_EMAIL;
  a = await createUser("a@example.com", "A");
  b = await createUser("b@example.com", "B");
});

afterEach(() => {
  setBilling(false);
  delete process.env.OWNER_EMAIL;
});

describe("entitlements", () => {
  it("is unlimited when billing is not configured", async () => {
    setBilling(false);
    await addPlans(a.id, 5, now);
    const e = await getEntitlement(a.id, now);
    expect(e.tier).toBe("unlimited");
    expect(e.plansLimit).toBeNull();
    expect(e.plansUsed).toBe(5);
    expect(await checkAllowance(a.id, "plan", now)).toEqual({ ok: true });
  });

  it("counts soft-deleted plans and stops a Free user at the 4th", async () => {
    await addPlans(a.id, 2, now);
    expect(await checkAllowance(a.id, "plan", now)).toEqual({ ok: true });
    await addPlans(a.id, 1, now, true);
    const e = await getEntitlement(a.id, now);
    expect(e).toMatchObject({ tier: "free", plansUsed: 3, plansLimit: 3 });
    expect(await checkAllowance(a.id, "plan", now)).toEqual({ ok: false, reason: "limit_month" });
  });

  it("ignores other users' rows and last month's rows", async () => {
    await addPlans(b.id, 5, now);
    await addVoice(b.id, 40, now);
    await addPlans(a.id, 5, new Date("2026-11-30T18:29:00Z")); // 23:59 on 30 Nov in India
    await addVoice(a.id, 5, now, "voice_transcribe");
    const e = await getEntitlement(a.id, now);
    expect(e.plansUsed).toBe(0);
    expect(e.voiceUsed).toBe(0);
  });

  it("stops Free voice at 30 voice_understand requests, counted by local month", async () => {
    await addVoice(a.id, 29, new Date("2026-11-30T18:31:00Z")); // 00:01 on 1 Dec in India
    expect(await checkAllowance(a.id, "voice", now)).toEqual({ ok: true });
    await addVoice(a.id, 1, now);
    expect(await checkAllowance(a.id, "voice", now)).toEqual({ ok: false, reason: "limit_month" });
  });

  it("gives the owner and Premium no cap", async () => {
    await addPlans(a.id, 4, now);
    await addPlans(b.id, 4, now);
    process.env.OWNER_EMAIL = "A@Example.com";
    expect((await getEntitlement(a.id, now)).tier).toBe("owner");
    expect(await checkAllowance(a.id, "plan", now)).toEqual({ ok: true });

    await createPendingSubscription(b.id, "sub_b", "plan_test");
    expect((await getEntitlement(b.id, now)).tier).toBe("free");
    await upsertSubscriptionFromRazorpay({
      id: "sub_b",
      status: "active",
      current_start: Math.floor(now.getTime() / 1000),
      current_end: Math.floor(now.getTime() / 1000) + 30 * 86400,
    });
    const e = await getEntitlement(b.id, now);
    expect(e.tier).toBe("premium");
    expect(e.premiumUntil?.getTime()).toBe(now.getTime() + 30 * 86400 * 1000);
    expect(await checkAllowance(b.id, "plan", now)).toEqual({ ok: true });
  });
});

describe("after Premium ends mid-month", () => {
  it("Free counts start when Premium ended, not on the 1st", async () => {
    setBilling(true);
    // Used a lot while on Premium early in December, then Premium ended on 10 Dec.
    await addPlans(a.id, 5, new Date("2026-12-03T06:00:00Z"));
    await addVoice(a.id, 40, new Date("2026-12-05T06:00:00Z"));
    await createPendingSubscription(a.id, "sub_a", "plan_test", new Date("2026-12-10T06:00:00Z"));
    await upsertSubscriptionFromRazorpay({ id: "sub_a", status: "cancelled" });
    await addPlans(a.id, 1, new Date("2026-12-12T06:00:00Z"));
    const e = await getEntitlement(a.id, now);
    expect(e.tier).toBe("free");
    expect(e.plansUsed).toBe(1);
    expect(e.voiceUsed).toBe(0);
    expect(e.countedSince?.toISOString()).toBe("2026-12-10T06:00:00.000Z");
    expect(await checkAllowance(a.id, "plan", now)).toEqual({ ok: true });
  });

  it("a cancelled Premium still running is Premium, ending on the paid date", async () => {
    setBilling(true);
    const jan8 = new Date("2027-01-08T07:40:00Z");
    await createPendingSubscription(a.id, "sub_a", "plan_test", jan8);
    await upsertSubscriptionFromRazorpay({ id: "sub_a", status: "cancelled" });
    const e = await getEntitlement(a.id, now);
    expect(e.tier).toBe("premium");
    expect(e.premiumRenews).toBe(false);
    expect(e.premiumUntil?.getTime()).toBe(jan8.getTime());
  });
});

describe("billing data", () => {
  it("keeps each person's subscription to themselves", async () => {
    await createPendingSubscription(a.id, "sub_a", "plan_test");
    expect(await getSubscription(b.id)).toBeNull();
    expect((await getSubscription(a.id))?.razorpaySubscriptionId).toBe("sub_a");
    expect((await getSubscriptionByRazorpayId("sub_a"))?.userId).toBe(a.id);
  });

  it("updates only by subscription id, refuses another user's row, ignores unknown ids", async () => {
    await createPendingSubscription(a.id, "sub_a", "plan_test");
    expect(
      await upsertSubscriptionFromRazorpay({ id: "sub_a", status: "active" }, b.id),
    ).toBeNull();
    expect((await getSubscription(a.id))?.status).toBe("created");
    expect(await getSubscription(b.id)).toBeNull();

    expect(
      await upsertSubscriptionFromRazorpay({ id: "sub_missing", status: "active" }),
    ).toBeNull();

    const row = await upsertSubscriptionFromRazorpay(
      { id: "sub_a", status: "cancelled", current_end: 1_800_000_000 },
      a.id,
    );
    expect(row?.status).toBe("cancelled");
    expect(row?.currentEnd?.getTime()).toBe(1_800_000_000_000);
  });

  it("replaces an older subscription row for the same person", async () => {
    await createPendingSubscription(a.id, "sub_old", "plan_test");
    await createPendingSubscription(a.id, "sub_new", "plan_test");
    expect((await getSubscription(a.id))?.razorpaySubscriptionId).toBe("sub_new");
    expect(await getSubscriptionByRazorpayId("sub_old")).toBeNull();
  });

  it("records each webhook event once", async () => {
    expect(await recordEventOnce("evt_1")).toBe(true);
    expect(await recordEventOnce("evt_1")).toBe(false);
    expect(await recordEventOnce("evt_2")).toBe(true);
    const rows = await db.select().from(billingEvents).where(eq(billingEvents.eventId, "evt_1"));
    expect(rows).toHaveLength(1);
  });
});
