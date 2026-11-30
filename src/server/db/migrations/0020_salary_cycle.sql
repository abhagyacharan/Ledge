ALTER TABLE "user_settings" ADD COLUMN "money_view" text DEFAULT 'month' NOT NULL;--> statement-breakpoint
ALTER TABLE "user_settings" ADD COLUMN "salary_payday" text;--> statement-breakpoint
ALTER TABLE "user_settings" ADD COLUMN "salary_day" smallint;--> statement-breakpoint
ALTER TABLE "user_settings" ADD CONSTRAINT "user_settings_money_view_check" CHECK ("user_settings"."money_view" in ('month', 'cycle'));--> statement-breakpoint
ALTER TABLE "user_settings" ADD CONSTRAINT "user_settings_salary_payday_check" CHECK ("user_settings"."salary_payday" is null or "user_settings"."salary_payday" in ('last_working', 'second_last_working', 'fixed'));--> statement-breakpoint
ALTER TABLE "user_settings" ADD CONSTRAINT "user_settings_salary_day_check" CHECK (case when "user_settings"."salary_payday" = 'fixed' then "user_settings"."salary_day" is not null and "user_settings"."salary_day" between 1 and 31 else "user_settings"."salary_day" is null end);