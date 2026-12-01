"use server";

import { todayIn } from "@/lib/dates";
import { fail, ok } from "@/lib/result";
import { guarded, NOT_FOUND, refresh } from "@/server/action-guard";
import {
  confirmEntry,
  createRecurring,
  deleteRecurring,
  pauseRecurring,
  setRecurringAmount,
} from "@/server/data/finance-recurring";
import { addDismissal, deleteRule } from "@/server/data/finance-rules";
import { getUserSettings } from "@/server/data/settings";
import { entryDateThisMonth, findSuggestionByKey } from "@/server/data/subscription-suggestion";
import {
  confirmEntrySchema,
  dismissSuggestionSchema,
  pauseRecurringSchema,
  recurringAmountSchema,
  recurringIdSchema,
  ruleIdSchema,
} from "./money-first-schema";
import { monthStart } from "./recurring-dates";
import { dismissalKey, MAX_DISMISSAL_KEY } from "./subscription-finder";
import { suggestionKeySchema } from "./schema";

/**
 * Actions for repeating money, the subscription finder and rules that learn. Each is guarded
 * (signed-in user, Zod) and goes through a data function that filters by the user, so another
 * user's template, entry or rule answers "no longer exists".
 */

/** Ticks an expected entry, so it counts in totals. */
export async function confirmEntryAction(input: unknown) {
  return guarded(confirmEntrySchema, input, async ({ id }, userId) => {
    if (!(await confirmEntry(userId, id))) return fail(NOT_FOUND);
    refresh();
    return ok();
  });
}

/**
 * "Make it repeat" on the finder's card. The suggestion is found again on the server from the
 * user's own entries, so nothing about the amount or day comes from the client. This month counts
 * as made only when the charge is already logged this month; otherwise the repeat makes it on its
 * day (at once, when the day has passed).
 */
export async function createRecurringFromSuggestionAction(input: unknown) {
  return guarded(suggestionKeySchema, input, async ({ matchKey }, userId) => {
    const today = todayIn((await getUserSettings(userId)).timezone);
    const suggestion = await findSuggestionByKey(userId, today, matchKey);
    if (!suggestion) return fail("That suggestion is no longer here.");
    await createRecurring(
      userId,
      {
        kind: "expense",
        title: suggestion.title,
        category: suggestion.category,
        amountMinor: suggestion.medianMinor,
        paymentMethod: suggestion.paymentMethod,
        spendLabel: suggestion.spendLabel,
        dayOfMonth: suggestion.day,
        startsOn: monthStart(today),
      },
      { lastMadeOn: await entryDateThisMonth(userId, today, matchKey) },
    );
    refresh();
    return ok({ day: suggestion.day });
  });
}

/** Pauses a repeat (nothing new is made) or resumes it. */
export async function pauseRecurringAction(input: unknown) {
  return guarded(pauseRecurringSchema, input, async ({ id, paused }, userId) => {
    if (!(await pauseRecurring(userId, id, paused))) return fail(NOT_FOUND);
    refresh();
    return ok();
  });
}

/** Changes what the next entries will be for. Entries already made keep their amount. */
export async function setRecurringAmountAction(input: unknown) {
  return guarded(recurringAmountSchema, input, async ({ id, amount }, userId) => {
    if (!(await setRecurringAmount(userId, id, amount))) return fail(NOT_FOUND);
    refresh();
    return ok();
  });
}

/** Stops a repeat for good. Entries it already made stay. */
export async function deleteRecurringAction(input: unknown) {
  return guarded(recurringIdSchema, input, async ({ id }, userId) => {
    if (!(await deleteRecurring(userId, id))) return fail(NOT_FOUND);
    refresh();
    return ok();
  });
}

/** "Not a subscription": the finder will not suggest this name again. */
export async function dismissSuggestionAction(input: unknown) {
  return guarded(dismissSuggestionSchema, input, async ({ key }, userId) => {
    await addDismissal(
      userId,
      key.startsWith("sub:") ? key.slice(0, MAX_DISMISSAL_KEY).trimEnd() : dismissalKey(key),
    );
    refresh();
    return ok();
  });
}

/** Removes one thing Ledge remembers (Settings › Money). */
export async function deleteRuleAction(input: unknown) {
  return guarded(ruleIdSchema, input, async ({ id }, userId) => {
    if (!(await deleteRule(userId, id))) return fail(NOT_FOUND);
    refresh();
    return ok();
  });
}
