import { revalidatePath } from "next/cache";
import { todayIn } from "@/lib/dates";
import { BILL_GONE, billRequest, json, STALE } from "@/server/reminder-route";
import { markBillPaid } from "@/server/data/bill-reminders";
import { getUserSettings } from "@/server/data/settings";

export const dynamic = "force-dynamic";

/**
 * POST /api/reminders/bill/<entryId>/paid: a bill reminder's Paid button
 * (docs/specs/reminders.md §15). An EMI is marked paid today (the user's day); an unconfirmed
 * entry is confirmed. Optional JSON body `{ round }` (the entry date it was sent for). 401 when
 * signed out, 403 from another site, 404 for an entry that is not this user's, 409 for a stale
 * round.
 */
export async function POST(request: Request, { params }: { params: Promise<{ entryId: string }> }) {
  const req = await billRequest(request, params);
  if (!req.ok) return req.response;
  const { timezone } = await getUserSettings(req.userId);
  const result = await markBillPaid(req.userId, req.entryId, todayIn(timezone), req.round);
  if (result === "not_found") return json({ ok: false, error: BILL_GONE }, 404);
  if (result === "stale") return json({ ok: false, error: STALE }, 409);
  revalidatePath("/", "layout");
  return json({ ok: true });
}
