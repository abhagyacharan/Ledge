"use server";

import { z } from "zod";
import { fail, ok, type Result } from "@/lib/result";
import { guarded, refresh } from "@/server/action-guard";
import { isOwner } from "@/server/data/admin";
import { endPremiumByOwner, getSubscription, premiumState } from "@/server/data/billing";
import { billingConfig } from "@/server/env";
import { cancelNow } from "@/server/razorpay";

/**
 * The owner's billing tools in /admin (docs/specs/going-public.md §6). The one place an action takes
 * another person's id: it is refused unless the signed-in account is OWNER_EMAIL.
 */

const endPremiumSchema = z.object({ userId: z.uuid() });

/**
 * End Premium now: used after refunding a charge in the Razorpay dashboard. Cancels the Razorpay
 * subscription if it still renews, then makes the account Free from this moment.
 */
export async function endPremiumNow(input: unknown): Promise<Result<void>> {
  return guarded(endPremiumSchema, input, async (data, ownerId) => {
    // Same answer as a missing page, so the action reveals nothing to anyone else.
    if (!(await isOwner(ownerId))) return fail("Not found.");
    if (!billingConfig()) return fail("Billing isn't set up on this server.");
    const sub = await getSubscription(data.userId);
    const now = new Date();
    if (!sub || !premiumState(sub, now).premium) return fail("That account isn't on Premium.");
    if (premiumState(sub, now).renewing) {
      try {
        await cancelNow(sub.razorpaySubscriptionId);
      } catch (error) {
        console.error("Razorpay cancel (owner ending Premium) failed:", error);
        return fail("Couldn't reach Razorpay to cancel the subscription. Try again in a minute.");
      }
    }
    await endPremiumByOwner(data.userId, now);
    refresh();
    return ok();
  });
}
