"use client";

import { Check } from "lucide-react";
import { useState, useTransition } from "react";
import { ErrorLine, pill, settingsCard, Sub } from "@/modules/account/components/ui";
import { sendFeedbackAction } from "../actions";
import { FEEDBACK_MAX } from "../feedback-email";

/** Settings › Send feedback: one box, one button, and a thank-you once it's sent. */
export function FeedbackForm({ email }: { email: string }) {
  const [message, setMessage] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [pending, startTransition] = useTransition();
  const empty = message.trim().length === 0;

  function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    startTransition(async () => {
      const result = await sendFeedbackAction({ message });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setMessage("");
      setSent(true);
    });
  }

  if (sent) {
    return (
      <div className={`${settingsCard} flex flex-col items-start gap-3 p-5`} role="status">
        <span className="grid size-10 place-items-center rounded-full bg-dash-well text-dash-ink">
          <Check aria-hidden className="size-5" strokeWidth={2} />
        </span>
        <p className="text-[15px] font-semibold">Thanks, it&apos;s sent.</p>
        <Sub>Every message is read. If a reply helps, it goes to {email}.</Sub>
        <button type="button" className={pill.secondary} onClick={() => setSent(false)}>
          Send another
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className={`${settingsCard} flex flex-col gap-3 p-5`}>
      <label htmlFor="feedback-message" className="text-[15px] font-semibold">
        What&apos;s on your mind?
      </label>
      <Sub>
        An idea, something that broke, or what you like. It goes straight to the person who makes
        Ledge, and a reply goes to {email}.
      </Sub>
      <textarea
        id="feedback-message"
        value={message}
        onChange={(e) => setMessage(e.target.value)}
        maxLength={FEEDBACK_MAX}
        rows={6}
        aria-invalid={error ? true : undefined}
        aria-describedby="feedback-count"
        placeholder="Write anything…"
        className="min-h-36 w-full resize-y rounded-xl border border-dash-edge bg-dash-card px-3.5 py-3 text-base leading-relaxed text-dash-ink outline-none transition-[border-color,box-shadow] duration-150 placeholder:text-dash-ink-soft focus-visible:border-dash-ink/40 focus-visible:ring-3 focus-visible:ring-ring/40 aria-invalid:border-dash-bad md:text-sm"
      />
      <div className="flex items-center justify-between gap-3">
        <span id="feedback-count" className="font-mono text-[12px] text-dash-ink-soft">
          {message.length} / {FEEDBACK_MAX}
        </span>
        <button type="submit" className={pill.primary} disabled={empty || pending}>
          {pending ? "Sending…" : "Send feedback"}
        </button>
      </div>
      {error ? <ErrorLine>{error}</ErrorLine> : null}
    </form>
  );
}
