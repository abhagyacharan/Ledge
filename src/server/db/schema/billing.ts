import { boolean, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { createdAt, id, updatedAt } from "./_columns";
import { user } from "./auth";

/**
 * A person's Razorpay subscription (docs/specs/going-public.md §3). One per person. Only what
 * Razorpay says is stored: never card or UPI details.
 */
export const billingSubscriptions = pgTable("billing_subscriptions", {
  id: id(),
  userId: uuid("user_id")
    .notNull()
    .unique()
    .references(() => user.id, { onDelete: "cascade" }),
  razorpaySubscriptionId: text("razorpay_subscription_id").notNull().unique(),
  status: text("status").notNull(),
  planId: text("plan_id").notNull(),
  currentStart: timestamp("current_start", { withTimezone: true }),
  currentEnd: timestamp("current_end", { withTimezone: true }),
  cancelAtCycleEnd: boolean("cancel_at_cycle_end").notNull().default(false),
  /**
   * Premium already paid for, up to this moment, whatever the current subscription says. Set when
   * Premium is cancelled (the Razorpay subscription is cancelled at once) and carried over to a new
   * subscription that resumes Premium from this date.
   */
  paidUntil: timestamp("paid_until", { withTimezone: true }),
  /**
   * The owner ended Premium from /admin (after refunding a charge in Razorpay): no Premium from this
   * moment, whatever Razorpay reports later. Cleared when a new subscription replaces this one.
   */
  endedByOwnerAt: timestamp("ended_by_owner_at", { withTimezone: true }),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export type BillingSubscription = typeof billingSubscriptions.$inferSelect;

/** Webhook event ids already handled, so a redelivered event is ignored (§3). */
export const billingEvents = pgTable("billing_events", {
  eventId: text("event_id").primaryKey(),
  receivedAt: timestamp("received_at", { withTimezone: true }).notNull().defaultNow(),
});
