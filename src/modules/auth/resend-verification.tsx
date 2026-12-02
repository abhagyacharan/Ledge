"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";

/** Where the emailed link lands afterwards: /sign-in sends a signed-in visitor on to Home. */
export const VERIFY_CALLBACK = "/sign-in";

/**
 * "Send the link again" for an address that has not confirmed yet. The server allows 3 a minute
 * (src/server/auth.ts); the answer is the same whether or not the address has an account.
 */
export function ResendVerification({ email }: { email: string }) {
  const [state, setState] = useState<"idle" | "sending" | "sent" | "limited" | "failed">("idle");

  async function resend() {
    setState("sending");
    const { error } = await authClient.sendVerificationEmail({
      email,
      callbackURL: VERIFY_CALLBACK,
    });
    if (!error) setState("sent");
    else setState(error.status === 429 ? "limited" : "failed");
  }

  return (
    <div className="flex flex-col gap-2">
      <Button
        type="button"
        variant="outline"
        className="h-11"
        onClick={resend}
        disabled={state === "sending"}
      >
        {state === "sending" ? "Sending…" : "Send the link again"}
      </Button>
      <p role="status" className="text-sm text-muted-foreground">
        {state === "sent" ? "Sent. Check your inbox, and your spam folder." : null}
        {state === "limited" ? "Too many requests. Wait a minute and try again." : null}
        {state === "failed" ? "We couldn't send it. Try again in a moment." : null}
      </p>
    </div>
  );
}
