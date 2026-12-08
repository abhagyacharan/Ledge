import { z } from "zod";

/** The longest message Settings › Send feedback accepts. */
export const FEEDBACK_MAX = 2000;

export const feedbackSchema = z.object({
  message: z
    .string()
    .trim()
    .min(1, "Write something first.")
    .max(FEEDBACK_MAX, `Keep it under ${FEEDBACK_MAX} characters.`),
});

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

/**
 * The email the owner gets for each piece of feedback: who wrote it (so a reply goes straight back)
 * and their words, kept as plain text. The HTML part escapes everything the person typed.
 */
export function feedbackEmail({
  name,
  email,
  message,
  version,
}: {
  name: string;
  email: string;
  message: string;
  version: string;
}) {
  const who = name.trim() || email;
  const subject = `Ledge feedback from ${who}`;
  const text = [
    `From: ${who} <${email}>`,
    `Ledge ${version}`,
    "",
    message,
    "",
    "Reply to this email to answer them.",
  ].join("\n");
  const html = `<!doctype html><html><body style="margin:0;padding:24px;background:#f2f4f1;font-family:system-ui,-apple-system,Segoe UI,sans-serif;color:#121514">
<div style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:16px;padding:28px">
<p style="margin:0 0 4px;font-size:20px;font-weight:600">New feedback</p>
<p style="margin:0 0 20px;font-size:13px;color:#4a524e">${escapeHtml(who)} &lt;${escapeHtml(email)}&gt; · Ledge ${escapeHtml(version)}</p>
<p style="margin:0 0 20px;font-size:15px;line-height:1.55;white-space:pre-wrap">${escapeHtml(message)}</p>
<p style="margin:0;font-size:13px;color:#4a524e">Reply to this email to answer them.</p>
</div></body></html>`;
  return { subject, text, html };
}
