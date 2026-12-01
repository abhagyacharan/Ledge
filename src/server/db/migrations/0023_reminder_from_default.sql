ALTER TABLE "task_reminders" ADD COLUMN "from_default" boolean DEFAULT false NOT NULL;--> statement-breakpoint
-- Hand-added data steps (money-first review, 2026-12-01).
-- Rows the scheduler inserted for a default reminder it sent (or a snooze of one) were written with
-- sent_key in the same statement, so created_at equals updated_at; a reminder picked by hand is
-- inserted without sent_key and changes when it is sent. Those rows follow the default again.
UPDATE "task_reminders" SET "from_default" = true WHERE "sent_key" IS NOT NULL AND "created_at" = "updated_at" AND "kind" IN ('at_due', 'before');--> statement-breakpoint
-- Default moments from before this change are marked sent without a notification, so the switch-over
-- (the default now covering every timed task) sends no backlog.
UPDATE "user_settings" SET "reminder_default_since" = now();
