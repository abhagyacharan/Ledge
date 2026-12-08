import { createHmac } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  cancelNow,
  createSubscription,
  verifyPaymentSignature,
  verifyWebhookSignature,
} from "./razorpay";

const sign = (payload: string, secret: string) =>
  createHmac("sha256", secret).update(payload).digest("hex");

describe("verifyPaymentSignature", () => {
  const sig = sign("pay_1|sub_1", "key-secret");
  it("accepts a valid signature", () => {
    expect(verifyPaymentSignature("pay_1", "sub_1", sig, "key-secret")).toBe(true);
  });
  it("refuses a different subscription id", () => {
    expect(verifyPaymentSignature("pay_1", "sub_2", sig, "key-secret")).toBe(false);
  });
  it("refuses the wrong secret", () => {
    expect(verifyPaymentSignature("pay_1", "sub_1", sig, "other")).toBe(false);
  });
  it("refuses garbage of any length", () => {
    expect(verifyPaymentSignature("pay_1", "sub_1", "abc", "key-secret")).toBe(false);
  });
});

describe("verifyWebhookSignature", () => {
  const body = '{"event":"subscription.activated"}';
  const sig = sign(body, "whsec");
  it("accepts a valid signature", () => {
    expect(verifyWebhookSignature(body, sig, "whsec")).toBe(true);
  });
  it("refuses a tampered body", () => {
    expect(verifyWebhookSignature(`${body} `, sig, "whsec")).toBe(false);
  });
  it("refuses the wrong secret", () => {
    expect(verifyWebhookSignature(body, sig, "nope")).toBe(false);
  });
});

describe("Razorpay calls", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    for (const k of [
      "RAZORPAY_KEY_ID",
      "RAZORPAY_KEY_SECRET",
      "RAZORPAY_WEBHOOK_SECRET",
      "RAZORPAY_PLAN_ID",
    ]) {
      delete process.env[k];
    }
  });

  function setup(answer: unknown) {
    process.env.RAZORPAY_KEY_ID = "rzp_test";
    process.env.RAZORPAY_KEY_SECRET = "sec";
    process.env.RAZORPAY_WEBHOOK_SECRET = "wh";
    process.env.RAZORPAY_PLAN_ID = "plan_1";
    const fetchMock = vi.fn(async () => new Response(JSON.stringify(answer), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    return fetchMock;
  }

  it("creates a subscription with Basic auth, 120 cycles and notes.userId", async () => {
    const fetchMock = setup({ id: "sub_9", status: "created" });
    await expect(createSubscription("plan_1", "user-1")).resolves.toMatchObject({ id: "sub_9" });
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.razorpay.com/v1/subscriptions");
    expect((init.headers as Record<string, string>).Authorization).toBe(
      `Basic ${Buffer.from("rzp_test:sec").toString("base64")}`,
    );
    expect(JSON.parse(String(init.body))).toEqual({
      plan_id: "plan_1",
      total_count: 120,
      customer_notify: true,
      notes: { userId: "user-1" },
    });
  });

  it("starts a subscription later with start_at in Unix seconds", async () => {
    const fetchMock = setup({ id: "sub_2", status: "created" });
    await createSubscription("plan_1", "user-1", 10, new Date("2027-01-08T07:40:13.500Z"));
    const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(JSON.parse(String(init.body))).toMatchObject({
      total_count: 10,
      start_at: Math.floor(Date.parse("2027-01-08T07:40:13Z") / 1000),
    });
  });

  it("cancels at once", async () => {
    const fetchMock = setup({ id: "sub_9", status: "cancelled" });
    await cancelNow("sub_9");
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.razorpay.com/v1/subscriptions/sub_9/cancel");
    expect(JSON.parse(String(init.body))).toEqual({ cancel_at_cycle_end: false });
  });

  it("throws on an error answer", async () => {
    setup({});
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("{}", { status: 500 })),
    );
    await expect(createSubscription("plan_1", "u")).rejects.toThrow();
  });
});
