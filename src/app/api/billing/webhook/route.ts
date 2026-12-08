import { z } from "zod";
import {
  forgetEvent,
  getSubscriptionByRazorpayId,
  recordEventOnce,
  upsertSubscriptionFromRazorpay,
} from "@/server/data/billing";
import { billingConfig } from "@/server/env";
import { fetchSubscription, verifyWebhookSignature } from "@/server/razorpay";

/**
 * Razorpay webhooks (docs/specs/going-public.md §3): raw body, constant-time signature check, each
 * event id handled once, the subscription found by its id only. Unknown ids are acknowledged.
 */

export const dynamic = "force-dynamic";

const eventSchema = z.object({
  event: z.string(),
  payload: z
    .object({
      subscription: z
        .object({
          entity: z.object({
            id: z.string().min(1),
            status: z.string().min(1),
            plan_id: z.string().nullish(),
            current_start: z.number().nullish(),
            current_end: z.number().nullish(),
          }),
        })
        .optional(),
    })
    .optional(),
});

export async function POST(request: Request): Promise<Response> {
  const config = billingConfig();
  if (!config) return new Response("Billing is off.", { status: 404 });
  const raw = await request.text();
  const signature = request.headers.get("x-razorpay-signature") ?? "";
  if (!signature || !verifyWebhookSignature(raw, signature, config.webhookSecret)) {
    return new Response("Bad signature.", { status: 400 });
  }

  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return new Response("OK");
  }
  const parsed = eventSchema.safeParse(body);
  if (!parsed.success || !parsed.data.event.startsWith("subscription.")) {
    return new Response("OK");
  }
  const entity = parsed.data.payload?.subscription?.entity;
  if (!entity) return new Response("OK");

  const eventId = request.headers.get("x-razorpay-event-id");
  if (eventId && !(await recordEventOnce(eventId))) return new Response("OK");

  try {
    if (await getSubscriptionByRazorpayId(entity.id)) {
      // Razorpay is the source of truth: fetching the current state makes late or out-of-order
      // events harmless (a stale "charged" can't undo a "cancelled").
      const fresh = await fetchSubscription(entity.id);
      if (fresh.id === entity.id) await upsertSubscriptionFromRazorpay(fresh);
    } else {
      console.warn("Razorpay webhook for an unknown subscription:", entity.id, entity.status);
    }
  } catch (error) {
    // Forget the event so Razorpay's retry is not dropped as a duplicate.
    if (eventId) await forgetEvent(eventId).catch(() => undefined);
    console.error("Razorpay webhook save failed:", error);
    return new Response("Try again.", { status: 500 });
  }
  return new Response("OK");
}
