/** Minutes a verification link works for. Matches `emailVerification.expiresIn` in src/server/auth.ts. */
export const VERIFY_LINK_MINUTES = 60;

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

/**
 * The confirm-your-email message sent on sign-up and again on request: plain words, one link, and
 * what to do if it was not them. Same single-column inline-style HTML as the reset email.
 */
export function verifyEmailEmail({ name, url }: { name: string; url: string }) {
  const first = name.trim().split(/\s+/)[0] || "there";
  const subject = "Confirm your email for Ledge";
  const text = [
    `Hi ${first},`,
    "",
    "Welcome to Ledge. To finish creating your account, confirm this email address by opening this link:",
    "",
    url,
    "",
    `The link stops working after ${VERIFY_LINK_MINUTES} minutes. You can ask for a new one on the sign-in page.`,
    "If you didn't create a Ledge account, you can ignore this email.",
  ].join("\n");
  const safeUrl = escapeHtml(url);
  const html = `<!doctype html><html><body style="margin:0;padding:24px;background:#f2f4f1;font-family:system-ui,-apple-system,Segoe UI,sans-serif;color:#121514">
<div style="max-width:480px;margin:0 auto;background:#ffffff;border-radius:16px;padding:28px">
<p style="margin:0 0 16px;font-size:20px;font-weight:600">Confirm your email</p>
<p style="margin:0 0 16px;font-size:15px;line-height:1.5">Hi ${escapeHtml(first)}, welcome to Ledge. Confirm this address to finish creating your account.</p>
<p style="margin:0 0 20px"><a href="${safeUrl}" style="display:inline-block;background:#1f6b4a;color:#ffffff;text-decoration:none;font-weight:600;font-size:15px;padding:12px 20px;border-radius:999px">Confirm my email</a></p>
<p style="margin:0 0 8px;font-size:13px;line-height:1.5;color:#4a524e">The link stops working after ${VERIFY_LINK_MINUTES} minutes. If the button does not work, copy this address into your browser:</p>
<p style="margin:0 0 20px;font-size:13px;word-break:break-all;color:#4a524e">${safeUrl}</p>
<p style="margin:0;font-size:13px;line-height:1.5;color:#4a524e">If you didn't create a Ledge account, ignore this email.</p>
</div></body></html>`;
  return { subject, text, html };
}

/**
 * What the sign-in page says when the emailed link sends someone back with ?error=<code> (Better
 * Auth's codes). Unknown codes get nothing, so a made-up code cannot put text on the page.
 */
export function verifyErrorMessage(code: string | undefined): string | null {
  switch (code) {
    case "TOKEN_EXPIRED":
      return "That link has expired. Sign in and we'll send you a new one.";
    case "INVALID_TOKEN":
      return "That link isn't valid. Sign in and we'll send you a new one.";
    default:
      return null;
  }
}
