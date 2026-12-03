"use server";

import { fail, ok, type Result } from "@/lib/result";
import { guarded, refresh } from "@/server/action-guard";
import {
  createPendingSubscription,
  getSubscription,
  isPremiumStatus,
  markCancelAtCycleEnd,
  upsertSubscriptionFromRazorpay,
} from "@/server/data/billing";
import { getEntitlement } from "@/server/entitlements";
import { billingConfig } from "@/server/env";
import {
  cancelAtCycleEnd,
  cancelNow,
  createSubscription,
  fetchSubscription,
  verifyPaymentSignature,
} from "@/server/razorpay";
import { cancelPremiumSchema, confirmUpgradeSchema, startUpgradeSchema } from "./schema";

/** Plan and billing actions (docs/specs/going-public.md §3). The browser's word never makes Premium. */

const OFF = "Billing isn't set up on this server.";
const RAZORPAY_DOWN = "Couldn't reach Razorpay. Try again in a minute.";

/** Creates a subscription and returns what Checkout needs. Refused while one is live. */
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
    const existing = await getSubscription(userId);
    if (existing && isPremiumStatus(existing.status, existing.currentEnd, new Date())) {
      return fail("You already have Premium.");
    }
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
    let subscriptionId: string;
    try {
      subscriptionId = (await createSubscription(planId, userId, yearly ? 10 : 120)).id;
    } catch (error) {
      console.error("Razorpay create subscription failed:", error);
      return fail(RAZORPAY_DOWN);
    }
    await createPendingSubscription(userId, subscriptionId, planId);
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
    return ok({ premium: row ? isPremiumStatus(row.status, row.currentEnd, new Date()) : false });
  });
}

/** Cancels at the end of the paid month. */
export async function cancelPremium(input: unknown = {}): Promise<Result<void>> {
  return guarded(cancelPremiumSchema, input, async (_data, userId) => {
    if (!billingConfig()) return fail(OFF);
    const stored = await getSubscription(userId);
    if (!stored || !isPremiumStatus(stored.status, stored.currentEnd, new Date())) {
      return fail("You don't have Premium to cancel.");
    }
    if (stored.cancelAtCycleEnd) return ok();
    try {
      const fresh = await cancelAtCycleEnd(stored.razorpaySubscriptionId);
      if (fresh.id !== stored.razorpaySubscriptionId) return fail(RAZORPAY_DOWN);
      await upsertSubscriptionFromRazorpay(fresh, userId);
    } catch (error) {
      console.error("Razorpay cancel failed:", error);
      return fail(RAZORPAY_DOWN);
    }
    await markCancelAtCycleEnd(userId);
    refresh();
    return ok();
  });
}
