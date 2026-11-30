import { z } from "zod";
import { MONEY_VIEWS, SALARY_PAYDAYS } from "@/server/db/schema";

/** Zod schemas for salary cycles (docs/specs/salary-cycle.md §7, §9), shared by actions and forms. */

/** Count by: Month · Salary cycle. */
export const moneyViewSchema = z.object({ view: z.enum(MONEY_VIEWS) }).strict();

/**
 * The payday rule. The day (1 to 31) is required for a fixed date and ignored otherwise, so it is
 * stored as null. `view` set to "cycle" also switches the view in the same save.
 */
export const salaryPaydaySchema = z
  .object({
    payday: z.enum(SALARY_PAYDAYS),
    day: z
      .number()
      .int()
      .min(1, "Pick a day from 1 to 31.")
      .max(31, "Pick a day from 1 to 31.")
      .nullable()
      .optional(),
    view: z.enum(MONEY_VIEWS).optional(),
  })
  .strict()
  .superRefine((value, ctx) => {
    if (value.payday === "fixed" && (value.day === null || value.day === undefined)) {
      ctx.addIssue({ code: "custom", path: ["day"], message: "Pick a day from 1 to 31." });
    }
  })
  .transform((value) => ({
    payday: value.payday,
    day: value.payday === "fixed" ? (value.day ?? null) : null,
    view: value.view,
  }));

export type SalaryPaydayInput = z.input<typeof salaryPaydaySchema>;
