import "server-only";
import { eq } from "drizzle-orm";
import { db } from "@/server/db/client";
import { billingEvents, billingSubscriptions, type BillingSubscription } from "@/server/db/schema";

/**
 * Razorpay subscriptions and webhook events (docs/specs/going-public.md §3). Functions that read a
 * person's data take `userId` and filter by it. Webhook updates find the row by the subscription id
 * alone, never by anything else in the event body.
 */

/** Statuses of a subscription that renews by itself (Premium, and Razorpay will charge again). */
const LIVE_STATUSES = new Set(["authenticated", "active", "pending"]);

/**
 * Premium while the status is authenticated, active or pending (Razorpay still retrying a charge),
 * or cancelled with the paid period still running. Anything else is Free. `paidUntil` (see
 * premiumState) extends this.
 */
export function isPremiumStatus(status: string, currentEnd: Date | null, now: Date): boolean {
  if (LIVE_STATUSES.has(status)) return true;
  if (status === "cancelled") return currentEnd !== null && currentEnd.getTime() > now.getTime();
  return false;
}

export type PremiumState = {
  premium: boolean;
  /** Razorpay will charge again: the subscription renews by itself. */
  renewing: boolean;
  /** When Premium renews (renewing) or ends (not renewing); null if unknown. */
  until: Date | null;
  /** Not Premium now: when the last paid Premium ended, if ever. */
  endedAt: Date | null;
};

type PremiumFields = Pick<BillingSubscription, "status" | "currentEnd" | "paidUntil"> & {
  endedByOwnerAt?: Date | null;
};

function later(a: Date | null, b: Date | null): Date | null {
  if (!a) return b;
  if (!b) return a;
  return a.getTime() >= b.getTime() ? a : b;
}

/**
 * The one rule for Premium (docs/specs/going-public.md §3): a renewing subscription, or time already
 * paid for (a cancelled subscription's current_end, or paid_until carried from an earlier one).
 */
export function premiumState(sub: PremiumFields | null, now: Date): PremiumState {
  if (!sub) return { premium: false, renewing: false, until: null, endedAt: null };
  // Ended by the owner (a refund): Free from that moment, whatever the subscription says.
  if (sub.endedByOwnerAt && sub.endedByOwnerAt.getTime() <= now.getTime()) {
    return { premium: false, renewing: false, until: null, endedAt: sub.endedByOwnerAt };
  }
  const renewing = LIVE_STATUSES.has(sub.status);
  const paidEnd = later(sub.status === "cancelled" ? sub.currentEnd : null, sub.paidUntil);
  const paidRunning = paidEnd !== null && paidEnd.getTime() > now.getTime();
  if (renewing) {
    // A resumed subscription has no current_end until it starts; it renews when the paid time ends.
    return { premium: true, renewing, until: sub.currentEnd ?? sub.paidUntil, endedAt: null };
  }
  if (paidRunning) return { premium: true, renewing, until: paidEnd, endedAt: null };
  return { premium: false, renewing, until: null, endedAt: paidEnd };
}

/**
 * The end of the time already paid for, recorded before cancelling: current_end for an active or
 * authenticated subscription, current_start for a pending one (that cycle's charge has not gone
 * through), never earlier than what was already carried.
 */
export function paidThrough(
  sub: Pick<BillingSubscription, "status" | "currentStart" | "currentEnd" | "paidUntil">,
): Date | null {
  const end = sub.status === "pending" ? sub.currentStart : sub.currentEnd;
  return later(end, sub.paidUntil);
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

/**
 * A just-created subscription, stored as `created` before Checkout opens. Replaces an old row;
 * `paidUntil` carries Premium already paid for (a resume), so it lasts while the new one is unpaid.
 */
export async function createPendingSubscription(
  userId: string,
  subscriptionId: string,
  planId: string,
  paidUntil: Date | null = null,
): Promise<BillingSubscription> {
  const values = {
    userId,
    razorpaySubscriptionId: subscriptionId,
    status: "created",
    planId,
    currentStart: null,
    currentEnd: null,
    cancelAtCycleEnd: false,
    paidUntil,
    endedByOwnerAt: null,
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

/**
 * Before cancelling: records the time already paid for, so Premium lasts until then whatever
 * Razorpay reports after the cancel, and marks the subscription as not renewing.
 */
export async function markCancelled(userId: string, paidUntil: Date | null): Promise<void> {
  await db
    .update(billingSubscriptions)
    .set({ cancelAtCycleEnd: true, paidUntil })
    .where(eq(billingSubscriptions.userId, userId));
}

/**
 * The owner's "End Premium now" (/admin, after a refund in Razorpay): Free from `now`. Razorpay's
 * subscription must already be cancelled by the caller if it was renewing.
 */
export async function endPremiumByOwner(userId: string, now: Date): Promise<void> {
  await db
    .update(billingSubscriptions)
    .set({ endedByOwnerAt: now, cancelAtCycleEnd: true, paidUntil: now })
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

/** Forgets an event id so Razorpay's retry is handled (used when saving the event failed). */
export async function forgetEvent(eventId: string): Promise<void> {
  await db.delete(billingEvents).where(eq(billingEvents.eventId, eventId));
}

/** True the first time an event id is seen, false for a redelivery. */
export async function recordEventOnce(eventId: string): Promise<boolean> {
  const rows = await db
    .insert(billingEvents)
    .values({ eventId })
    .onConflictDoNothing()
    .returning({ eventId: billingEvents.eventId });
  return rows.length > 0;
}
