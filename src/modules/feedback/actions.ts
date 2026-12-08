"use server";

import { LEGAL } from "@/config/legal";
import { fail, ok, type Result } from "@/lib/result";
import { sendEmail } from "@/server/email";
import { getEmailConfig, ownerEmail } from "@/server/env";
import { takeFeedback } from "@/server/feedback-limit";
import { requireUser } from "@/server/session";
import { APP_VERSION } from "@/server/version";
import { feedbackEmail, feedbackSchema } from "./feedback-email";

/**
 * Settings › Send feedback: emails the owner (OWNER_EMAIL, else the contact address on the legal
 * pages) with the person's words, and sets Reply-To to them so a reply goes straight back.
 */
export async function sendFeedbackAction(input: unknown): Promise<Result<void>> {
  const { userId, user } = await requireUser();
  const parsed = feedbackSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check your message.");
  if (getEmailConfig().mode === "off") {
    return fail(`Feedback can't be sent from here yet. Write to ${LEGAL.contactEmail} instead.`);
  }
  if (!takeFeedback(userId)) {
    return fail("That's a lot of feedback for one day. Thank you! Try again tomorrow.");
  }
  try {
    await sendEmail({
      to: ownerEmail() ?? LEGAL.contactEmail,
      replyTo: user.email,
      ...feedbackEmail({
        name: user.name,
        email: user.email,
        message: parsed.data.message,
        version: APP_VERSION,
      }),
    });
    return ok();
  } catch (error) {
    console.error("Feedback email failed:", error instanceof Error ? error.message : error);
    return fail("Couldn't send it just now. Try again in a moment.");
  }
}
