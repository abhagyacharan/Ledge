import { createHmac } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/billing/webhook/route";
import { cancelPremium, confirmUpgrade, startUpgrade } from "@/modules/billing/actions";
import { endPremiumNow } from "@/modules/billing/admin-actions";
import { createPendingSubscription, getSubscription, premiumState } from "@/server/data/billing";
import { db } from "@/server/db/client";
import { billingEvents } from "@/server/db/schema";
import { createUser, resetAuthData, type TestUser } from "../helpers/fast-users";
import { testAuth } from "../helpers/action-session";

vi.mock("@/server/session", async () => (await import("../helpers/action-session")).sessionModule);
vi.mock("next/headers", async () => (await import("../helpers/action-session")).headersModule);
vi.mock("next/cache", () => ({ revalidatePath: () => undefined }));

/** Razorpay billing: webhook and actions (docs/specs/going-public.md §3). No network: fetch is mocked. */

const ENV = {
  RAZORPAY_KEY_ID: "rzp_test_key",
  RAZORPAY_KEY_SECRET: "keysecret",
  RAZORPAY_WEBHOOK_SECRET: "whsec",
  RAZORPAY_PLAN_ID: "plan_test",
  RAZORPAY_PLAN_ID_YEARLY: "plan_year",
};
const hmac = (payload: string, secret: string) =>
  createHmac("sha256", secret).update(payload).digest("hex");
const future = Math.floor(Date.now() / 1000) + 30 * 86400;

let a: TestUser;
let b: TestUser;
let razorpay: Map<string, Record<string, unknown>>;
let fetchMock: ReturnType<typeof vi.fn>;

function webhook(
  entity: Record<string, unknown>,
  eventId: string,
  secret = ENV.RAZORPAY_WEBHOOK_SECRET,
) {
  // The webhook refetches the subscription, so Razorpay's (mocked) current state follows the event.
  razorpay.set(String(entity.id), entity);
  return deliver(entity, eventId, secret);
}

/** Sends a signed event without changing what the mocked Razorpay reports. */
function deliver(
  entity: Record<string, unknown>,
  eventId: string,
  secret = ENV.RAZORPAY_WEBHOOK_SECRET,
) {
  const body = JSON.stringify({
    event: `subscription.${String(entity.status)}`,
    payload: { subscription: { entity } },
  });
  return POST(
    new Request("http://localhost/api/billing/webhook", {
      method: "POST",
      body,
      headers: { "x-razorpay-signature": hmac(body, secret), "x-razorpay-event-id": eventId },
    }),
  );
}

beforeEach(async () => {
  await resetAuthData();
  await db.delete(billingEvents);
  Object.assign(process.env, ENV);
  a = await createUser("a@example.com", "A");
  b = await createUser("b@example.com", "B");
  testAuth.reset(a.id);
  razorpay = new Map();
  let n = 0;
  fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    const path = new URL(url).pathname;
    if (path === "/v1/subscriptions" && init?.method === "POST") {
      const sub = { id: `sub_new${++n}`, status: "created", plan_id: ENV.RAZORPAY_PLAN_ID };
      razorpay.set(sub.id, sub);
      return Response.json(sub);
    }
    const id = path.split("/")[3];
    const sub = razorpay.get(id);
    if (!sub) return new Response("{}", { status: 404 });
    if (path.endsWith("/cancel")) {
      // Cancelled at once; Razorpay may clear current_end, the worst case for keeping Premium.
      const cancelled = { ...sub, status: "cancelled", current_end: null };
      razorpay.set(id, cancelled);
      return Response.json(cancelled);
    }
    return Response.json(sub);
  });
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
  for (const k of Object.keys(ENV)) delete process.env[k];
});

describe("webhook", () => {
  it("answers 400 to a bad signature and changes nothing", async () => {
    await createPendingSubscription(a.id, "sub_a", "plan_test");
    const res = await webhook(
      { id: "sub_a", status: "active", current_end: future },
      "e1",
      "wrong",
    );
    expect(res.status).toBe(400);
    expect((await getSubscription(a.id))?.status).toBe("created");
  });

  it("stores the status and handles one event id once", async () => {
    await createPendingSubscription(a.id, "sub_a", "plan_test");
    expect(
      (await webhook({ id: "sub_a", status: "active", current_end: future }, "e1")).status,
    ).toBe(200);
    expect((await getSubscription(a.id))?.status).toBe("active");
    // A redelivery of the same event id with different content does nothing.
    expect((await deliver({ id: "sub_a", status: "halted" }, "e1")).status).toBe(200);
    expect((await getSubscription(a.id))?.status).toBe("active");
    expect((await webhook({ id: "sub_a", status: "halted" }, "e2")).status).toBe(200);
    expect((await getSubscription(a.id))?.status).toBe("halted");
  });

  it("a failed save answers 500 and Razorpay's retry of the same event is handled", async () => {
    await createPendingSubscription(a.id, "sub_a", "plan_test");
    fetchMock.mockImplementationOnce(async () => new Response("{}", { status: 503 }));
    const entity = { id: "sub_a", status: "active", current_end: future };
    expect((await webhook(entity, "e1")).status).toBe(500);
    expect((await getSubscription(a.id))?.status).toBe("created");
    expect((await deliver(entity, "e1")).status).toBe(200);
    expect((await getSubscription(a.id))?.status).toBe("active");
  });

  it("a late event can't undo a cancellation: Razorpay's current state wins", async () => {
    await createPendingSubscription(a.id, "sub_a", "plan_test");
    await webhook({ id: "sub_a", status: "cancelled" }, "e1");
    await deliver({ id: "sub_a", status: "active", current_end: future }, "e2");
    expect((await getSubscription(a.id))?.status).toBe("cancelled");
  });

  it("acknowledges and ignores unknown subscription ids", async () => {
    await createPendingSubscription(a.id, "sub_a", "plan_test");
    const res = await webhook({ id: "sub_unknown", status: "active" }, "e3");
    expect(res.status).toBe(200);
    expect((await getSubscription(a.id))?.status).toBe("created");
  });
});

describe("actions", () => {
  it("startUpgrade creates and stores a pending subscription", async () => {
    const result = await startUpgrade({});
    expect(result).toEqual({
      ok: true,
      data: { subscriptionId: "sub_new1", keyId: "rzp_test_key" },
    });
    expect((await getSubscription(a.id))?.status).toBe("created");
    expect(razorpay.size).toBe(1);
  });

  it("a second Upgrade reuses the unpaid subscription instead of making another", async () => {
    const first = await startUpgrade({});
    const second = await startUpgrade({});
    expect(second).toEqual(first);
    expect(razorpay.size).toBe(1);
    // Paying the first tab's checkout still reaches the stored row.
    await webhook({ id: "sub_new1", status: "active", current_end: future }, "e1");
    expect((await getSubscription(a.id))?.status).toBe("active");
  });

  it("yearly uses the yearly plan for 10 cycles, and switching cancels the unpaid monthly one", async () => {
    await startUpgrade({ period: "monthly" });
    const result = await startUpgrade({ period: "yearly" });
    expect(result).toEqual({
      ok: true,
      data: { subscriptionId: "sub_new2", keyId: "rzp_test_key" },
    });
    const calls = fetchMock.mock.calls as [string, RequestInit][];
    const cancel = calls.find(([url]) => url.endsWith("/subscriptions/sub_new1/cancel"));
    expect(JSON.parse(String(cancel?.[1].body))).toEqual({ cancel_at_cycle_end: false });
    const create = calls.filter(
      ([url, init]) => url.endsWith("/subscriptions") && init.method === "POST",
    );
    expect(JSON.parse(String(create.at(-1)?.[1].body))).toMatchObject({
      plan_id: "plan_year",
      total_count: 10,
    });
    expect((await getSubscription(a.id))?.planId).toBe("plan_year");
  });

  it("yearly is refused when no yearly plan is set up", async () => {
    delete process.env.RAZORPAY_PLAN_ID_YEARLY;
    expect((await startUpgrade({ period: "yearly" })).ok).toBe(false);
    expect(razorpay.size).toBe(0);
  });

  it("startUpgrade is refused while a subscription is live", async () => {
    await createPendingSubscription(a.id, "sub_a", "plan_test");
    await webhook({ id: "sub_a", status: "active", current_end: future }, "e1");
    const result = await startUpgrade({});
    expect(result.ok).toBe(false);
    expect(razorpay.size).toBe(1);
  });

  it("confirmUpgrade verifies against the stored id, then stores what Razorpay says", async () => {
    await startUpgrade({});
    razorpay.set("sub_new1", { id: "sub_new1", status: "active", current_end: future });
    const result = await confirmUpgrade({
      razorpay_payment_id: "pay_1",
      razorpay_subscription_id: "sub_new1",
      razorpay_signature: hmac("pay_1|sub_new1", ENV.RAZORPAY_KEY_SECRET),
    });
    expect(result).toEqual({ ok: true, data: { premium: true } });
    expect((await getSubscription(a.id))?.status).toBe("active");
  });

  it("confirmUpgrade refuses a bad signature", async () => {
    await startUpgrade({});
    razorpay.set("sub_new1", { id: "sub_new1", status: "active", current_end: future });
    const result = await confirmUpgrade({
      razorpay_payment_id: "pay_1",
      razorpay_subscription_id: "sub_new1",
      razorpay_signature: hmac("pay_1|sub_new1", "wrong"),
    });
    expect(result.ok).toBe(false);
    expect((await getSubscription(a.id))?.status).toBe("created");
  });

  it("someone else's subscription id cannot be used from confirmUpgrade", async () => {
    // B has a genuinely paid subscription; A holds a validly signed response for it.
    await createPendingSubscription(b.id, "sub_b", "plan_test");
    razorpay.set("sub_b", { id: "sub_b", status: "active", current_end: future });
    await createPendingSubscription(a.id, "sub_a", "plan_test");
    const result = await confirmUpgrade({
      razorpay_payment_id: "pay_b",
      razorpay_subscription_id: "sub_b",
      razorpay_signature: hmac("pay_b|sub_b", ENV.RAZORPAY_KEY_SECRET),
    });
    expect(result.ok).toBe(false);
    expect((await getSubscription(a.id))?.status).toBe("created");
    expect((await getSubscription(a.id))?.razorpaySubscriptionId).toBe("sub_a");
    expect((await getSubscription(b.id))?.status).toBe("created");
  });

  it("a webhook carrying another person's subscription id changes only that row", async () => {
    await createPendingSubscription(a.id, "sub_a", "plan_test");
    await createPendingSubscription(b.id, "sub_b", "plan_test");
    await webhook(
      { id: "sub_b", status: "active", current_end: future, notes: { userId: a.id } },
      "e9",
    );
    expect((await getSubscription(a.id))?.status).toBe("created");
    expect((await getSubscription(b.id))?.status).toBe("active");
  });

  it("cancelPremium cancels in Razorpay at once and keeps Premium until the paid time ends", async () => {
    await createPendingSubscription(a.id, "sub_a", "plan_test");
    await webhook({ id: "sub_a", status: "active", current_end: future }, "e1");
    const result = await cancelPremium({});
    expect(result.ok).toBe(true);
    const [url, init] = fetchMock.mock.calls.at(-1) as [string, RequestInit];
    expect(url).toMatch(/\/subscriptions\/sub_a\/cancel$/);
    expect(JSON.parse(String(init.body))).toEqual({ cancel_at_cycle_end: false });
    const row = await getSubscription(a.id);
    expect(row?.status).toBe("cancelled");
    expect(row?.paidUntil?.getTime()).toBe(future * 1000);
    const state = premiumState(row ?? null, new Date());
    expect(state).toMatchObject({ premium: true, renewing: false });
    expect(state.until?.getTime()).toBe(future * 1000);
    // Razorpay's later "cancelled" webhook does not shorten it.
    await webhook({ id: "sub_a", status: "cancelled", current_end: null }, "e2");
    expect(premiumState(await getSubscription(a.id), new Date()).premium).toBe(true);
    // A second cancel is a no-op.
    const calls = fetchMock.mock.calls.length;
    expect((await cancelPremium({})).ok).toBe(true);
    expect(fetchMock.mock.calls.length).toBe(calls);
  });

  it("resuming after a cancel starts the new subscription when the paid time ends", async () => {
    await createPendingSubscription(a.id, "sub_a", "plan_test");
    await webhook({ id: "sub_a", status: "active", current_end: future }, "e1");
    await cancelPremium({});
    const result = await startUpgrade({ period: "monthly" });
    expect(result.ok).toBe(true);
    const calls = fetchMock.mock.calls as [string, RequestInit][];
    const create = calls.filter(([u, i]) => u.endsWith("/subscriptions") && i.method === "POST");
    expect(JSON.parse(String(create.at(-1)?.[1].body))).toMatchObject({
      plan_id: "plan_test",
      start_at: future,
    });
    // Unpaid so far: still Premium on the carried time, and not renewing yet.
    let row = await getSubscription(a.id);
    expect(row?.status).toBe("created");
    expect(premiumState(row, new Date())).toMatchObject({ premium: true, renewing: false });
    // Approved in Checkout: Razorpay reports it authenticated (it starts later).
    await webhook({ id: "sub_new1", status: "authenticated" }, "e3");
    row = await getSubscription(a.id);
    const state = premiumState(row, new Date());
    expect(state).toMatchObject({ premium: true, renewing: true });
    expect(state.until?.getTime()).toBe(future * 1000);
    // Now it renews, so another Upgrade is refused.
    expect((await startUpgrade({})).ok).toBe(false);
  });

  it("resuming as yearly uses the yearly plan from the same date", async () => {
    await createPendingSubscription(a.id, "sub_a", "plan_test");
    await webhook({ id: "sub_a", status: "active", current_end: future }, "e1");
    await cancelPremium({});
    expect((await startUpgrade({ period: "yearly" })).ok).toBe(true);
    const calls = fetchMock.mock.calls as [string, RequestInit][];
    const create = calls.filter(([u, i]) => u.endsWith("/subscriptions") && i.method === "POST");
    expect(JSON.parse(String(create.at(-1)?.[1].body))).toMatchObject({
      plan_id: "plan_year",
      total_count: 10,
      start_at: future,
    });
    expect((await getSubscription(a.id))?.paidUntil?.getTime()).toBe(future * 1000);
  });

  it("a fresh Upgrade on Free starts at once (no start_at)", async () => {
    await startUpgrade({});
    const calls = fetchMock.mock.calls as [string, RequestInit][];
    expect(JSON.parse(String(calls.at(-1)?.[1].body))).not.toHaveProperty("start_at");
  });

  it("the owner can end someone's Premium now; a late webhook can't bring it back", async () => {
    process.env.OWNER_EMAIL = "a@example.com";
    await createPendingSubscription(b.id, "sub_b", "plan_test");
    await webhook({ id: "sub_b", status: "active", current_end: future }, "e1");
    expect((await endPremiumNow({ userId: b.id })).ok).toBe(true);
    const cancelCall = (fetchMock.mock.calls as [string, RequestInit][]).find(([u]) =>
      u.endsWith("/subscriptions/sub_b/cancel"),
    );
    expect(JSON.parse(String(cancelCall?.[1].body))).toEqual({ cancel_at_cycle_end: false });
    expect(premiumState(await getSubscription(b.id), new Date()).premium).toBe(false);
    // Razorpay later reports the old paid-up date: still Free.
    await webhook({ id: "sub_b", status: "cancelled", current_end: future }, "e2");
    expect(premiumState(await getSubscription(b.id), new Date()).premium).toBe(false);
    // Upgrading again later starts a fresh subscription at once and is Premium once paid.
    testAuth.reset(b.id);
    expect((await startUpgrade({})).ok).toBe(true);
    const created = (fetchMock.mock.calls as [string, RequestInit][]).filter(
      ([u, i]) => u.endsWith("/subscriptions") && i.method === "POST",
    );
    expect(JSON.parse(String(created.at(-1)?.[1].body))).not.toHaveProperty("start_at");
    await webhook({ id: "sub_new1", status: "active", current_end: future }, "e3");
    expect(premiumState(await getSubscription(b.id), new Date()).premium).toBe(true);
    delete process.env.OWNER_EMAIL;
  });

  it("only the owner can end Premium, and only for a Premium account", async () => {
    await createPendingSubscription(b.id, "sub_b", "plan_test");
    await webhook({ id: "sub_b", status: "active", current_end: future }, "e1");
    // No OWNER_EMAIL, then someone else's account as owner: refused, nothing changes.
    expect((await endPremiumNow({ userId: b.id })).ok).toBe(false);
    process.env.OWNER_EMAIL = "someone@else.com";
    expect((await endPremiumNow({ userId: b.id })).ok).toBe(false);
    expect(premiumState(await getSubscription(b.id), new Date()).premium).toBe(true);
    process.env.OWNER_EMAIL = "a@example.com";
    expect((await endPremiumNow({ userId: a.id })).ok).toBe(false);
    delete process.env.OWNER_EMAIL;
  });

  it("refuses everything when billing is off", async () => {
    for (const k of Object.keys(ENV)) delete process.env[k];
    expect((await startUpgrade({})).ok).toBe(false);
    expect((await cancelPremium({})).ok).toBe(false);
  });
});
