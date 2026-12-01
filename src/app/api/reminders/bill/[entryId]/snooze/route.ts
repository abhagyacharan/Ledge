import { BILL_GONE, billRequest, json, STALE } from "@/server/reminder-route";
import { snoozeBill } from "@/server/data/bill-reminders";

export const dynamic = "force-dynamic";

/**
 * POST /api/reminders/bill/<entryId>/snooze: a bill reminder's Snooze button
 * (docs/specs/reminders.md §15). The same reminder rings again in ten minutes. Optional JSON body
 * `{ round }`. 401 when signed out, 403 from another site, 404 for an entry that is not this
 * user's, 409 for a stale round or a bill already paid.
 */
export async function POST(request: Request, { params }: { params: Promise<{ entryId: string }> }) {
  const req = await billRequest(request, params);
  if (!req.ok) return req.response;
  const until = await snoozeBill(req.userId, req.entryId, new Date(), req.round);
  if (!until) return json({ ok: false, error: BILL_GONE }, 404);
  if (until === STALE) return json({ ok: false, error: STALE }, 409);
  return json({ ok: true, until: until.toISOString() });
}
