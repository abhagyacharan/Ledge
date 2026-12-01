"use client";

import { ArrowRight, X } from "lucide-react";
import Link from "next/link";
import { useState, useTransition } from "react";
import { wrappedHomeYear } from "../home-window";
import { dismissWrappedAction } from "../actions";

/**
 * Home's "Your 2026 in Ledge is ready" card. Shows from 20 December to 15 January (the user's
 * own date) unless that year was dismissed. The orchestrator places it on Home:
 * `<WrappedHomeCard today={todayIn(timezone)} dismissedYear={settings.wrappedDismissedYear} />`.
 * Must sit inside `.dash`.
 */
export function WrappedHomeCard({
  today,
  dismissedYear,
}: {
  /** The user's own date, "YYYY-MM-DD". */
  today: string;
  dismissedYear: number | null;
}) {
  const [hidden, setHidden] = useState(false);
  const [pending, start] = useTransition();
  const year = wrappedHomeYear(today, dismissedYear);
  if (year === null || hidden) return null;

  return (
    <div className="flex items-center gap-1 rounded-2xl border border-dash-edge bg-dash-card py-1 pr-1 pl-4 shadow-(--dash-card-shadow)">
      <Link
        href={`/wrapped?y=${year}`}
        className="group flex min-h-14 min-w-0 flex-1 items-center gap-3 rounded-xl text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <span className="min-w-0 flex-1">
          <span className="block font-display text-[17px] leading-tight font-semibold text-dash-ink">
            Your {year} in Ledge is ready
          </span>
          <span className="mt-0.5 block text-[13px] text-dash-ink-soft">
            A short look back at your year
          </span>
        </span>
        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-dash-ink px-3.5 py-2 text-[13px] font-medium text-dash-card transition-transform duration-150 ease-snap group-active:scale-[0.97]">
          See it
          <ArrowRight aria-hidden className="size-3.5" />
        </span>
      </Link>
      <button
        type="button"
        aria-label={`Dismiss your ${year} year in review`}
        disabled={pending}
        onClick={() => {
          setHidden(true);
          start(async () => {
            await dismissWrappedAction({ year });
          });
        }}
        className="grid size-11 shrink-0 place-items-center rounded-full text-dash-ink-soft outline-none transition-colors duration-150 hover:bg-dash-well hover:text-dash-ink focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <X aria-hidden className="size-4" />
      </button>
    </div>
  );
}
