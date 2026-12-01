"use client";

import { ChevronDown } from "lucide-react";
import Link from "next/link";
import { useId, useState } from "react";
import { formatDate } from "@/lib/dates";
import { cn } from "@/lib/utils";
import {
  daysText,
  formatWhole,
  untilText,
  usedPercent,
  wholeMajor,
  type DueSource,
  type SafeState,
} from "@/modules/expenses/safe-to-spend";
import type { SafeToSpend } from "@/server/data/safe-to-spend";
import { MoneyFlow } from "./money-flow";

const STATE_WORDS: Record<SafeState, string> = {
  ok: "On track",
  close: "Getting close",
  over: "Over budget",
};

const SOURCE_WORDS: Record<DueSource, string> = {
  emi: "EMI",
  unconfirmed: "Waiting to confirm",
  repeating: "Repeats",
};

const cardClass =
  "flex min-w-0 flex-col gap-3 rounded-2xl border border-dash-edge bg-dash-card p-4 text-dash-ink shadow-(--dash-card-shadow) md:rounded-3xl md:p-5";

/**
 * The Summary's "safe to spend" card (docs/specs/money-first-roadmap.md, section 2): the amount
 * left first, what that is a day, a thin bar with its words beside it, and the working out one tap
 * away. With no budget (`data` is null) it is a quiet prompt to set one.
 */
export function SafeToSpendCard({ data }: { data: SafeToSpend | null }) {
  const [open, setOpen] = useState(false);
  const detailsId = useId();

  if (!data) {
    return (
      <section aria-label="Safe to spend" className={cardClass}>
        <p className="text-[15px] font-semibold">Safe to spend</p>
        <p className="text-sm text-dash-ink-soft">
          Set a budget and Ledge will tell you how much you can spend each day.
        </p>
        <Link
          href="/settings/money"
          className="inline-flex h-11 w-fit items-center rounded-full bg-dash-well px-4 text-[13px] font-medium outline-none transition-colors duration-150 hover:bg-dash-edge focus-visible:ring-3 focus-visible:ring-ring/50 md:h-9"
        >
          Set a monthly budget
        </Link>
      </section>
    );
  }

  const fmt = { currency: data.currency, locale: data.locale };
  const money = (minor: number) => formatWhole(minor, fmt.currency, fmt.locale);
  const until = untilText(data.view, data.range.to, data.locale);
  const over = data.state === "over";
  const percent = usedPercent(data.usedRatio);
  const barWidth = `${Math.min(100, Math.max(0, Math.round(data.usedRatio * 100)))}%`;

  return (
    <section aria-label="Safe to spend" className={cardClass}>
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-[15px] font-semibold">Safe to spend</h2>
        <span
          className={cn(
            "rounded-full px-2.5 py-1 text-[12px] font-medium",
            data.state === "ok" && "bg-dash-good-bg text-dash-good",
            data.state === "close" && "bg-dash-warn-bg text-dash-warn",
            over && "bg-dash-bad-bg text-dash-bad",
          )}
        >
          {STATE_WORDS[data.state]}
        </span>
      </div>

      <div className="flex flex-col gap-1">
        {over ? (
          <p className="font-display text-3xl leading-tight font-semibold tracking-tight tabular-nums md:text-4xl">
            {data.overByMinor > 0 ? (
              <>
                Over budget by{" "}
                <MoneyFlow minor={wholeMajor(data.overByMinor, fmt.currency)} fmt={fmt} />
              </>
            ) : (
              "Budget used up"
            )}
          </p>
        ) : (
          <p className="font-display text-3xl leading-tight font-semibold tracking-tight tabular-nums md:text-4xl">
            <MoneyFlow minor={wholeMajor(data.leftMinor, fmt.currency)} fmt={fmt} /> left
          </p>
        )}
        <p className="text-sm text-dash-ink-soft">
          {over
            ? `Nothing left to spend ${until}.`
            : `About ${money(data.perDayMinor)} a day for ${daysText(data.daysLeft)}, ${until}.`}
        </p>
      </div>

      <div className="flex flex-col gap-1.5">
        <div aria-hidden className="h-2 overflow-hidden rounded-full bg-dash-track">
          <div
            className={cn(
              "h-full rounded-full transition-[width] duration-300 ease-out motion-reduce:transition-none",
              data.state === "ok" && "bg-dash-accent",
              data.state === "close" && "bg-dash-warn",
              over && "bg-dash-bad",
            )}
            style={{ width: barWidth }}
          />
        </div>
        <p className="font-mono text-[12px] text-dash-ink-soft">
          {percent}% of {money(data.budgetMinor)} budget used
        </p>
      </div>

      <button
        type="button"
        aria-expanded={open}
        aria-controls={detailsId}
        onClick={() => setOpen((v) => !v)}
        className="inline-flex h-11 w-fit items-center gap-1.5 rounded-full bg-dash-well px-3.5 text-[13px] font-medium outline-none transition-colors duration-150 hover:bg-dash-edge focus-visible:ring-3 focus-visible:ring-ring/50 md:h-8"
      >
        {open ? "Hide details" : "How this is worked out"}
        <ChevronDown
          aria-hidden
          className={cn(
            "size-3.5 transition-transform duration-150 motion-reduce:transition-none",
            open && "rotate-180",
          )}
        />
      </button>

      <div id={detailsId} hidden={!open} className="flex flex-col gap-3">
        <dl className="flex flex-col text-sm">
          <Row label="Budget" value={money(data.budgetMinor)} />
          <Row label="Spent so far" value={`− ${money(data.spentMinor)}`} />
          {data.emiPaidMinor > 0 ? (
            <Row label="EMIs paid" value={`− ${money(data.emiPaidMinor)}`} />
          ) : null}
          <Row label="Still to come" value={`− ${money(data.dueMinor)}`} />
          <Row
            label={over ? "Over by" : "Left"}
            value={money(over ? data.overByMinor : data.leftMinor)}
            strong
          />
        </dl>

        {data.due.length > 0 ? (
          <div className="flex flex-col gap-1.5">
            <h3 className="text-[12px] font-medium text-dash-ink-soft">Still to come {until}</h3>
            <ul className="flex flex-col divide-y divide-dash-edge text-sm">
              {data.due.map((item) => (
                <li key={`${item.source}-${item.id}`} className="flex items-center gap-3 py-2">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{item.title}</span>
                    <span className="block text-[12px] text-dash-ink-soft">
                      {SOURCE_WORDS[item.source]} · {formatDate(item.date, data.locale)}
                    </span>
                  </span>
                  <span className="shrink-0 font-mono">{money(item.amountMinor)}</span>
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <p className="text-sm text-dash-ink-soft">Nothing else is due {until}.</p>
        )}

        <p className="text-[12px] text-dash-ink-soft">
          Counts expenses and EMIs. Investments and income are not part of it.
        </p>
      </div>
    </section>
  );
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div
      className={cn(
        "flex items-center justify-between gap-3 border-b border-dash-edge py-2 last:border-b-0",
        strong && "font-semibold",
      )}
    >
      <dt className={strong ? undefined : "text-dash-ink-soft"}>{label}</dt>
      <dd className="font-mono">{value}</dd>
    </div>
  );
}
