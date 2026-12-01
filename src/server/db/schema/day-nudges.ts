import { sql } from "drizzle-orm";
import { check, date, pgTable, text, unique, uuid } from "drizzle-orm/pg-core";
import { createdAt, id } from "./_columns";
import { user } from "./auth";

/** The two grouped nudges a day can get for date-only tasks due that day. */
export const DAY_NUDGE_SLOTS = ["morning", "evening"] as const;
export type DayNudgeSlot = (typeof DAY_NUDGE_SLOTS)[number];

/**
 * The claim for a grouped day nudge (docs/specs/money-first-roadmap.md, "Reminders"): the reminder
 * tick inserts a row before sending, and the unique key means each user gets at most one
 * notification per day and slot, however many ticks or servers race for it.
 */
export const dayNudges = pgTable(
  "day_nudges",
  {
    id: id(),
    userId: uuid("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    /** The user's local day (floating date). */
    date: date("date", { mode: "string" }).notNull(),
    slot: text("slot", { enum: DAY_NUDGE_SLOTS }).notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    unique("day_nudges_user_date_slot_key").on(t.userId, t.date, t.slot),
    check("day_nudges_slot_check", sql`${t.slot} in ('morning', 'evening')`),
  ],
);

export type DayNudge = typeof dayNudges.$inferSelect;
