"use client";

import { Repeat } from "lucide-react";
import { useState, useTransition } from "react";
import { DashButton } from "@/components/dash/dash-button";
import { run } from "@/modules/todos/components/run-action";
import { createRecurringFromSuggestionAction, dismissSuggestionAction } from "../recurring-actions";
import { ordinalDay, repeatsOnText } from "../recurring-text";
import { dismissalKey, monthsPhrase, type Suggestion } from "../subscription-finder";
import { money } from "./summary-sum";

/**
 * One quiet card from the subscription finder: "Spotify, ₹119 around the 5th, three months
 * running. Make it repeat?" with Make it repeat and Not a subscription. Place it on the Summary
 * page with the suggestion from `getSubscriptionSuggestion` (renders nothing when there is none).
 */
export function SubscriptionSuggestion({
  suggestion,
  currency,
  locale,
}: {
  suggestion: Suggestion | null;
  currency: string;
  locale: string;
}) {
  const [gone, setGone] = useState(false);
  const [pending, startTransition] = useTransition();
  if (!suggestion || gone) return null;

  function makeIt(s: Suggestion) {
    startTransition(async () => {
      const result = await run(createRecurringFromSuggestionAction({ matchKey: s.matchKey }), {
        success: repeatsOnText(s.day),
      });
      if (result.ok) setGone(true);
    });
  }

  function dismiss(s: Suggestion) {
    startTransition(async () => {
      const result = await run(dismissSuggestionAction({ key: dismissalKey(s.matchKey) }));
      if (result.ok) setGone(true);
    });
  }

  return (
    <section
      aria-label="Subscription suggestion"
      className="dash flex flex-col gap-3 rounded-2xl border border-dash-edge bg-dash-card px-4 py-4 text-dash-ink shadow-(--dash-card-shadow) sm:flex-row sm:items-center sm:p-5 md:rounded-3xl"
    >
      <span
        aria-hidden
        className="grid size-10 shrink-0 place-items-center rounded-full bg-dash-well text-dash-ink-soft"
      >
        <Repeat className="size-[18px]" strokeWidth={1.75} />
      </span>
      <p className="min-w-0 flex-1 text-[15px] text-pretty md:text-sm">
        <span className="font-medium">{suggestion.title}</span>,{" "}
        <span className="font-mono tabular-nums">
          {money(suggestion.medianMinor, { currency, locale })}
        </span>{" "}
        around the {ordinalDay(suggestion.day)}, {monthsPhrase(suggestion)}. Make it repeat?
      </p>
      <div className="flex flex-wrap gap-2">
        <DashButton disabled={pending} onClick={() => makeIt(suggestion)}>
          Make it repeat
        </DashButton>
        <DashButton variant="secondary" disabled={pending} onClick={() => dismiss(suggestion)}>
          Not a subscription
        </DashButton>
      </div>
    </section>
  );
}
