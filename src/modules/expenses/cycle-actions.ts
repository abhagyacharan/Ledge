"use server";

import { fail, ok } from "@/lib/result";
import { guarded, refresh } from "@/server/action-guard";
import { getUserSettings, updateUserSettings } from "@/server/data/settings";
import { moneyViewSchema, salaryPaydaySchema } from "./cycle-schema";

/**
 * Salary cycle settings (docs/specs/salary-cycle.md §7, §9). Both save on the user's own settings
 * row and re-render the Expense Tracker, Home and Settings.
 */

/** Count by month or by salary cycle. A cycle needs a payday first, so that is refused. */
export async function setMoneyViewAction(input: unknown) {
  return guarded(moneyViewSchema, input, async ({ view }, userId) => {
    if (view === "cycle") {
      const settings = await getUserSettings(userId);
      if (!settings.salaryPayday) return fail("Tell Ledge when your salary comes first.");
    }
    // Switching back to months keeps the payday, so turning cycles on again needs no setup.
    await updateUserSettings(userId, { moneyView: view });
    refresh();
    return ok();
  });
}

/** Saves when salary comes, and with `view` set, switches the view in the same save. */
export async function saveSalaryPaydayAction(input: unknown) {
  return guarded(salaryPaydaySchema, input, async ({ payday, day, view }, userId) => {
    await updateUserSettings(userId, {
      salaryPayday: payday,
      salaryDay: day,
      ...(view ? { moneyView: view } : {}),
    });
    refresh();
    return ok();
  });
}
