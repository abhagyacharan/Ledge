CREATE TABLE "budgets" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"category" text,
	"amount_minor" bigint NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "budgets_user_category_key" UNIQUE("user_id","category"),
	CONSTRAINT "budgets_amount_check" CHECK ("budgets"."amount_minor" > 0 and "budgets"."amount_minor" <= 100000000000),
	CONSTRAINT "budgets_category_check" CHECK ("budgets"."category" is null or char_length("budgets"."category") between 1 and 60)
);
--> statement-breakpoint
CREATE TABLE "day_nudges" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"date" date NOT NULL,
	"slot" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "day_nudges_user_date_slot_key" UNIQUE("user_id","date","slot"),
	CONSTRAINT "day_nudges_slot_check" CHECK ("day_nudges"."slot" in ('morning', 'evening'))
);
--> statement-breakpoint
CREATE TABLE "finance_rules" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"match_key" text NOT NULL,
	"category" text,
	"spend_label" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "finance_rules_user_kind_key_key" UNIQUE("user_id","kind","match_key"),
	CONSTRAINT "finance_rules_kind_check" CHECK ("finance_rules"."kind" in ('income', 'emi', 'expense', 'investment')),
	CONSTRAINT "finance_rules_match_key_check" CHECK (char_length("finance_rules"."match_key") between 1 and 200),
	CONSTRAINT "finance_rules_category_check" CHECK ("finance_rules"."category" is null or char_length("finance_rules"."category") between 1 and 60),
	CONSTRAINT "finance_rules_spend_label_check" CHECK ("finance_rules"."spend_label" is null or ("finance_rules"."kind" = 'expense' and "finance_rules"."spend_label" in ('need', 'want')))
);
--> statement-breakpoint
CREATE TABLE "finance_suggestion_dismissals" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"key" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "finance_suggestion_dismissals_user_key_key" UNIQUE("user_id","key"),
	CONSTRAINT "finance_suggestion_dismissals_key_check" CHECK (char_length("finance_suggestion_dismissals"."key") between 1 and 200)
);
--> statement-breakpoint
CREATE TABLE "finance_recurring" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"title" text NOT NULL,
	"category" text NOT NULL,
	"amount_minor" bigint NOT NULL,
	"payment_method" text,
	"spend_label" text,
	"day_of_month" smallint NOT NULL,
	"starts_on" date NOT NULL,
	"ends_on" date,
	"last_made_on" date,
	"paused" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "finance_recurring_kind_check" CHECK ("finance_recurring"."kind" in ('income', 'expense', 'investment')),
	CONSTRAINT "finance_recurring_title_check" CHECK (char_length("finance_recurring"."title") between 1 and 200),
	CONSTRAINT "finance_recurring_category_check" CHECK (char_length("finance_recurring"."category") between 1 and 60),
	CONSTRAINT "finance_recurring_amount_check" CHECK ("finance_recurring"."amount_minor" > 0 and "finance_recurring"."amount_minor" <= 100000000000),
	CONSTRAINT "finance_recurring_payment_method_only_expense_check" CHECK ("finance_recurring"."kind" = 'expense' or "finance_recurring"."payment_method" is null),
	CONSTRAINT "finance_recurring_spend_label_check" CHECK ("finance_recurring"."spend_label" is null or ("finance_recurring"."kind" = 'expense' and "finance_recurring"."spend_label" in ('need', 'want'))),
	CONSTRAINT "finance_recurring_day_check" CHECK ("finance_recurring"."day_of_month" between 1 and 31),
	CONSTRAINT "finance_recurring_ends_check" CHECK ("finance_recurring"."ends_on" is null or "finance_recurring"."ends_on" >= "finance_recurring"."starts_on")
);
--> statement-breakpoint
ALTER TABLE "user_settings" ALTER COLUMN "reminder_default" SET DEFAULT 'at_due';--> statement-breakpoint
ALTER TABLE "finance_entries" ADD COLUMN "confirmed" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "finance_entries" ADD COLUMN "recurring_id" uuid;--> statement-breakpoint
ALTER TABLE "finance_entries" ADD COLUMN "reminded_key" text;--> statement-breakpoint
ALTER TABLE "user_settings" ADD COLUMN "reminder_evening_time" time DEFAULT '20:00' NOT NULL;--> statement-breakpoint
ALTER TABLE "user_settings" ADD COLUMN "day_nudges_on" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "user_settings" ADD COLUMN "bill_reminders_on" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "user_settings" ADD COLUMN "wrapped_dismissed_year" integer;--> statement-breakpoint
ALTER TABLE "budgets" ADD CONSTRAINT "budgets_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "day_nudges" ADD CONSTRAINT "day_nudges_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "finance_rules" ADD CONSTRAINT "finance_rules_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "finance_suggestion_dismissals" ADD CONSTRAINT "finance_suggestion_dismissals_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "finance_recurring" ADD CONSTRAINT "finance_recurring_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "budgets_user_total_idx" ON "budgets" USING btree ("user_id") WHERE "budgets"."category" is null;--> statement-breakpoint
CREATE INDEX "finance_recurring_user_idx" ON "finance_recurring" USING btree ("user_id");--> statement-breakpoint
ALTER TABLE "finance_entries" ADD CONSTRAINT "finance_entries_recurring_id_finance_recurring_id_fk" FOREIGN KEY ("recurring_id") REFERENCES "public"."finance_recurring"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "finance_entries_recurring_idx" ON "finance_entries" USING btree ("recurring_id","entry_date") WHERE "finance_entries"."recurring_id" is not null;--> statement-breakpoint
-- Hand-added data step (money-first sprint, 2026-12-01): a task with a date and time now reminds at its due time by default, old accounts included.
UPDATE "user_settings" SET "reminder_default" = 'at_due' WHERE "reminder_default" = 'none';