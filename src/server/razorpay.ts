import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import type { RazorpaySubscription } from "@/server/data/billing";
import { billingConfig } from "@/server/env";

/**
 * Razorpay over fetch with HTTP Basic auth, and the two signature checks (docs/specs/going-public.md
 * §3). Only the endpoints listed there are used.
 */

const API = "https://api.razorpay.com/v1";

const subscriptionSchema = z.object({
  id: z.string().min(1),
  status: z.string().min(1),
  plan_id: z.string().nullish(),
  current_start: z.number().nullish(),
  current_end: z.number().nullish(),
});

export class RazorpayError extends Error {}

function requireConfig() {
  const config = billingConfig();
  if (!config) throw new RazorpayError("Billing is not configured.");
  return config;
}

async function call(
  path: string,
  init: { method: "GET" | "POST"; body?: unknown },
): Promise<RazorpaySubscription> {
  const config = requireConfig();
  const auth = Buffer.from(`${config.keyId}:${config.keySecret}`).toString("base64");
  const response = await fetch(`${API}${path}`, {
    method: init.method,
    headers: {
      Authorization: `Basic ${auth}`,
      ...(init.body === undefined ? {} : { "Content-Type": "application/json" }),
    },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
    cache: "no-store",
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) throw new RazorpayError(`Razorpay answered ${response.status}.`);
  const parsed = subscriptionSchema.safeParse(await response.json());
  if (!parsed.success) throw new RazorpayError("Razorpay sent an unexpected answer.");
  return parsed.data;
}

/**
 * A subscription to `planId` for `totalCount` billing cycles (120 monthly or 10 yearly), tied to the
 * person through `notes.userId`.
 */
export function createSubscription(planId: string, userId: string, totalCount = 120) {
  return call("/subscriptions", {
    method: "POST",
    body: { plan_id: planId, total_count: totalCount, customer_notify: true, notes: { userId } },
  });
}

export function fetchSubscription(id: string) {
  return call(`/subscriptions/${encodeURIComponent(id)}`, { method: "GET" });
}

/** Cancels an unpaid subscription at once (used when switching between monthly and yearly). */
export function cancelNow(id: string) {
  return call(`/subscriptions/${encodeURIComponent(id)}/cancel`, {
    method: "POST",
    body: { cancel_at_cycle_end: false },
  });
}

/** Cancels at the end of the paid month; Premium lasts until then. */
export function cancelAtCycleEnd(id: string) {
  return call(`/subscriptions/${encodeURIComponent(id)}/cancel`, {
    method: "POST",
    body: { cancel_at_cycle_end: true },
  });
}

/** HMAC-SHA256 hex of `payload`, compared in constant time with `signature`. */
export function hmacMatches(payload: string, secret: string, signature: string): boolean {
  const expected = Buffer.from(createHmac("sha256", secret).update(payload).digest("hex"));
  const given = Buffer.from(signature.trim().toLowerCase());
  return expected.length === given.length && timingSafeEqual(expected, given);
}

/** Checkout's signature: `payment_id|subscription_id`, with OUR stored subscription id. */
export function verifyPaymentSignature(
  paymentId: string,
  storedSubscriptionId: string,
  signature: string,
  secret: string = requireConfig().keySecret,
): boolean {
  return hmacMatches(`${paymentId}|${storedSubscriptionId}`, secret, signature);
}

/** A webhook's X-Razorpay-Signature over the raw body. */
export function verifyWebhookSignature(
  rawBody: string,
  signature: string,
  secret: string = requireConfig().webhookSecret,
): boolean {
  return hmacMatches(rawBody, secret, signature);
}
