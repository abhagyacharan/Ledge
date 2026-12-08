"use server";

import { fail, ok, type Result } from "@/lib/result";
import { guarded, refresh } from "@/server/action-guard";
import {
  createPendingSubscription,
  getSubscription,
  markCancelled,
  paidThrough,
  premiumState,
  upsertSubscriptionFromRazorpay,
} from "@/server/data/billing";
import { getEntitlement } from "@/server/entitlements";
import { billingConfig } from "@/server/env";
import {
  cancelNow,
  createSubscription,
  fetchSubscription,
  verifyPaymentSignature,
} from "@/server/razorpay";
import { cancelPremiumSchema, confirmUpgradeSchema, startUpgradeSchema } from "./schema";

/** Plan and billing actions (docs/specs/going-public.md §3). The browser's word never makes Premium. */

const OFF = "Billing isn't set up on this server.";
const RAZORPAY_DOWN = "Couldn't reach Razorpay. Try again in a minute.";

/** A resumed subscription starting sooner than this starts at once instead (Razorpay needs a future start_at). */
const MIN_START_AHEAD_MS = 10 * 60 * 1000;

/**
 * Creates a subscription and returns what Checkout needs. Refused while one renews. With Premium
 * cancelled but still paid for, this resumes: the new subscription starts when the paid time ends,
 * so nothing is charged twice (monthly or yearly, either way).
 */
export async function startUpgrade(
  input: unknown = {},
): Promise<Result<{ subscriptionId: string; keyId: string }>> {
  return guarded(startUpgradeSchema, input, async (data, userId) => {
    const config = billingConfig();
    if (!config) return fail(OFF);
    const yearly = data.period === "yearly";
    const planId = yearly ? config.yearlyPlanId : config.planId;
    if (!planId) return fail("The yearly plan isn't available yet.");
    const entitlement = await getEntitlement(userId);
    if (entitlement.tier === "owner") return fail("The owner account has no limits.");
    const now = new Date();
    const existing = await getSubscription(userId);
    const state = premiumState(existing, now);
    if (state.renewing) return fail("You already have Premium.");
    // Time already paid for carries over; the new subscription starts when it ends.
    const paidUntil = state.premium ? state.until : null;
    // Reuse an unpaid subscription instead of making a second one: a replaced subscription could
    // later be paid in another tab and leave the person charged but on Free.
    if (existing && existing.status === "created") {
      if (existing.planId === planId) {
        return ok({ subscriptionId: existing.razorpaySubscriptionId, keyId: config.keyId });
      }
      // Switching between monthly and yearly: cancel the unpaid one first, so it can never be paid.
      try {
        await cancelNow(existing.razorpaySubscriptionId);
      } catch (error) {
        console.error("Razorpay cancel of the unpaid subscription failed:", error);
        return fail(RAZORPAY_DOWN);
      }
    }
    const startAt =
      paidUntil && paidUntil.getTime() - now.getTime() > MIN_START_AHEAD_MS ? paidUntil : null;
    let subscriptionId: string;
    try {
      subscriptionId = (await createSubscription(planId, userId, yearly ? 10 : 120, startAt)).id;
    } catch (error) {
      console.error("Razorpay create subscription failed:", error);
      return fail(RAZORPAY_DOWN);
    }
    await createPendingSubscription(userId, subscriptionId, planId, paidUntil);
    return ok({ subscriptionId, keyId: config.keyId });
  });
}

/**
 * After Checkout: checks the signature against the subscription id WE stored for this person (never
 * the one in the input), then stores what Razorpay itself says about it.
 */
export async function confirmUpgrade(input: unknown): Promise<Result<{ premium: boolean }>> {
  return guarded(confirmUpgradeSchema, input, async (data, userId) => {
    const config = billingConfig();
    if (!config) return fail(OFF);
    const stored = await getSubscription(userId);
    if (!stored || stored.razorpaySubscriptionId !== data.razorpay_subscription_id) {
      return fail("That payment doesn't match your upgrade. Contact support if you were charged.");
    }
    const valid = verifyPaymentSignature(
      data.razorpay_payment_id,
      stored.razorpaySubscriptionId,
      data.razorpay_signature,
      config.keySecret,
    );
    if (!valid) return fail("Couldn't verify the payment. Contact support if you were charged.");
    let row;
    try {
      const fresh = await fetchSubscription(stored.razorpaySubscriptionId);
      if (fresh.id !== stored.razorpaySubscriptionId) return fail(RAZORPAY_DOWN);
      row = await upsertSubscriptionFromRazorpay(fresh, userId);
    } catch (error) {
      console.error("Razorpay fetch subscription failed:", error);
      return fail("Payment received. Your plan will update in a minute.");
    }
    refresh();
    return ok({ premium: premiumState(row, new Date()).premium });
  });
}

/**
 * Cancels the Razorpay subscription at once, so it can never be charged again, and keeps Premium
 * until the time already paid for ends (recorded in paid_until first).
 */
export async function cancelPremium(input: unknown = {}): Promise<Result<void>> {
  return guarded(cancelPremiumSchema, input, async (_data, userId) => {
    if (!billingConfig()) return fail(OFF);
    const stored = await getSubscription(userId);
    const state = premiumState(stored, new Date());
    if (!stored || !state.premium) return fail("You don't have Premium to cancel.");
    if (!state.renewing) return ok();
    const paidUntil = paidThrough(stored);
    try {
      const fresh = await cancelNow(stored.razorpaySubscriptionId);
      if (fresh.id !== stored.razorpaySubscriptionId) return fail(RAZORPAY_DOWN);
      await markCancelled(userId, paidUntil);
      await upsertSubscriptionFromRazorpay(fresh, userId);
    } catch (error) {
      console.error("Razorpay cancel failed:", error);
      return fail(RAZORPAY_DOWN);
    }
    refresh();
    return ok();
  });
}
