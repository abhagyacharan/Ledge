import "server-only";
import { todayIn } from "@/lib/dates";
import { getUserSettings } from "./settings";
import { materializeRecurring } from "./finance-recurring";

/**
 * Makes this month's entries for the user's repeating money, as of today in their time zone.
 * Cheap and safe to call on every page load (it makes nothing the second time). Never throws: a
 * failure here must not stop a page from rendering. Pass `today` when the caller already has it.
 */
export async function ensureRecurringMade(userId: string, today?: string): Promise<void> {
  try {
    const day = today ?? todayIn((await getUserSettings(userId)).timezone);
    await materializeRecurring(userId, day);
  } catch (error) {
    console.error("Could not make repeating entries:", error);
  }
}
