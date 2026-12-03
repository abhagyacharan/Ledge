import "server-only";
import { eq } from "drizzle-orm";
import { db } from "@/server/db/client";
import { billingEvents, billingSubscriptions, type BillingSubscription } from "@/server/db/schema";

/**
 * Razorpay subscriptions and webhook events (docs/specs/going-public.md §3). Functions that read a
 * person's data take `userId` and filter by it. Webhook updates find the row by the subscription id
 * alone, never by anything else in the event body.
 */

/** Statuses that make someone Premium regardless of the period end. */
const LIVE_STATUSES = new Set(["authenticated", "active", "pending"]);

/**
 * Premium while the status is authenticated, active or pending (Razorpay still retrying a charge),
 * or cancelled with the paid period still running (cancelled at cycle end). Anything else is Free.
 */
export function isPremiumStatus(status: string, currentEnd: Date | null, now: Date): boolean {
  if (LIVE_STATUSES.has(status)) return true;
  if (status === "cancelled") return currentEnd !== null && currentEnd.getTime() > now.getTime();
  return false;
}

/** The fields Ledge uses from Razorpay's subscription entity (times are Unix seconds). */
export type RazorpaySubscription = {
  id: string;
  status: string;
  plan_id?: string | null;
  current_start?: number | null;
  current_end?: number | null;
};

function fromUnix(seconds: number | null | undefined): Date | null {
  return typeof seconds === "number" && Number.isFinite(seconds) && seconds > 0
    ? new Date(seconds * 1000)
    : null;
}

/** A just-created subscription, stored as `created` before Checkout opens. Replaces an old row. */
export async function createPendingSubscription(
  userId: string,
  subscriptionId: string,
  planId: string,
): Promise<BillingSubscription> {
  const values = {
    userId,
    razorpaySubscriptionId: subscriptionId,
    status: "created",
    planId,
    currentStart: null,
    currentEnd: null,
    cancelAtCycleEnd: false,
  };
  const [row] = await db
    .insert(billingSubscriptions)
    .values(values)
    .onConflictDoUpdate({ target: billingSubscriptions.userId, set: values })
    .returning();
  return row;
}

/**
 * Stores what Razorpay says about a subscription, found by its id only. Returns the updated row, or
 * null when no row has that id (unknown subscriptions are ignored). When `userId` is given the row
 * must also belong to that person, so a signed-in check can never touch someone else's row.
 */
export async function upsertSubscriptionFromRazorpay(
  subscription: RazorpaySubscription,
  userId?: string,
): Promise<BillingSubscription | null> {
  const existing = await getSubscriptionByRazorpayId(subscription.id);
  if (!existing) return null;
  if (userId !== undefined && existing.userId !== userId) return null;
  const [row] = await db
    .update(billingSubscriptions)
    .set({
      status: subscription.status,
      planId: subscription.plan_id || existing.planId,
      currentStart: fromUnix(subscription.current_start) ?? existing.currentStart,
      currentEnd: fromUnix(subscription.current_end) ?? existing.currentEnd,
    })
    .where(eq(billingSubscriptions.id, existing.id))
    .returning();
  return row ?? null;
}

/** Marks the person's subscription as ending at the end of the paid month (after Cancel). */
export async function markCancelAtCycleEnd(userId: string): Promise<void> {
  await db
    .update(billingSubscriptions)
    .set({ cancelAtCycleEnd: true })
    .where(eq(billingSubscriptions.userId, userId));
}

export async function getSubscription(userId: string): Promise<BillingSubscription | null> {
  const [row] = await db
    .select()
    .from(billingSubscriptions)
    .where(eq(billingSubscriptions.userId, userId));
  return row ?? null;
}

/** Webhook lookup only: the caller must act on the returned row's own user id. */
export async function getSubscriptionByRazorpayId(
  subscriptionId: string,
): Promise<BillingSubscription | null> {
  const [row] = await db
    .select()
    .from(billingSubscriptions)
    .where(eq(billingSubscriptions.razorpaySubscriptionId, subscriptionId));
  return row ?? null;
}

/** True the first time an event id is seen, false for a redelivery. */
/** Forgets an event id so Razorpay's retry is handled (used when saving the event failed). */
export async function forgetEvent(eventId: string): Promise<void> {
  await db.delete(billingEvents).where(eq(billingEvents.eventId, eventId));
}

export async function recordEventOnce(eventId: string): Promise<boolean> {
  const rows = await db
    .insert(billingEvents)
    .values({ eventId })
    .onConflictDoNothing()
    .returning({ eventId: billingEvents.eventId });
  return rows.length > 0;
}
