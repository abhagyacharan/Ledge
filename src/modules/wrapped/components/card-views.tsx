import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { MOODS } from "@/modules/journal/limits";
import { MONTH_NAMES, type WrappedCard } from "../cards";

/** Whole-unit money for a card ("₹1,20,000"). */
export type MoneyFormat = (minor: number) => string;

const MONTH_LETTERS = MONTH_NAMES.map((m) => m[0]);

function Eyebrow({ children }: { children: ReactNode }) {
  return (
    <p className="font-mono text-[12px] font-medium tracking-[0.08em] text-dash-ink-soft uppercase">
      {children}
    </p>
  );
}

function Big({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <p
      className={cn(
        "font-display text-[88px] leading-none font-semibold tracking-[-0.03em] text-dash-accent",
        className,
      )}
    >
      {children}
    </p>
  );
}

function Line({ children }: { children: ReactNode }) {
  return <p className="text-[19px] leading-snug text-balance text-dash-ink">{children}</p>;
}

/** Twelve small bars, one per month; a month with nothing is a faint stub. */
function MonthBars({
  values,
  max,
  label,
  show,
}: {
  values: (number | null)[];
  max: number;
  /** Spoken summary of the chart. */
  label: string;
  show: (v: number) => string;
}) {
  return (
    <div role="img" aria-label={label} className="mt-2 w-full">
      <div aria-hidden className="flex h-32 items-end gap-1.5">
        {values.map((v, i) => {
          const pct = v === null ? 0 : Math.max(0, Math.min(100, (v / max) * 100));
          return (
            <div key={i} className="flex h-full flex-1 flex-col justify-end">
              <div
                title={v === null ? undefined : `${MONTH_NAMES[i]}: ${show(v)}`}
                className={cn(
                  "w-full rounded-t-md",
                  v === null && "h-1 bg-dash-track",
                  v !== null && (v < 0 ? "h-1 bg-dash-bad" : "bg-dash-accent"),
                )}
                style={v !== null && v >= 0 ? { height: `${Math.max(pct, 4)}%` } : undefined}
              />
            </div>
          );
        })}
      </div>
      <div aria-hidden className="mt-1.5 flex gap-1.5">
        {MONTH_LETTERS.map((l, i) => (
          <span key={i} className="flex-1 text-center font-mono text-[11px] text-dash-ink-soft">
            {l}
          </span>
        ))}
      </div>
    </div>
  );
}

function joinList(items: string[]): string {
  if (items.length <= 1) return items.join("");
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

/** The face of one card. Wrapped in a live region by the story, so a change is read out. */
export function CardView({ card, money }: { card: WrappedCard; money: MoneyFormat }) {
  switch (card.kind) {
    case "intro":
      return (
        <div className="flex flex-col gap-5">
          <Eyebrow>Ledge</Eyebrow>
          <h2 className="font-display text-[56px] leading-[1.02] font-semibold tracking-[-0.025em] text-dash-ink">
            Your {card.year}
            <br />
            <span className="text-dash-accent">in review</span>
          </h2>
          {card.facts.length > 0 ? (
            <Line>This year you {joinList(card.facts)}.</Line>
          ) : (
            <Line>A quiet year. Here is what Ledge has.</Line>
          )}
          <p className="text-[14px] text-dash-ink-soft">
            Tap, swipe or use the arrow keys to start.
          </p>
        </div>
      );
    case "tasks":
      return (
        <div className="flex flex-col gap-4">
          <Eyebrow>Tasks</Eyebrow>
          <h2 className="sr-only">Tasks finished</h2>
          <Big>{card.done.toLocaleString("en-IN")}</Big>
          <Line>{card.done === 1 ? "task finished this year." : "tasks finished this year."}</Line>
          {card.busiest ? (
            <Line>
              Your busiest month was <strong className="font-semibold">{card.busiest.month}</strong>
              , with {card.busiest.count.toLocaleString("en-IN")}{" "}
              {card.busiest.count === 1 ? "task" : "tasks"} done.
            </Line>
          ) : null}
          {card.plans.length > 0 ? (
            <p className="text-[15px] text-dash-ink-soft">
              You also finished{" "}
              {card.plans.length === 1 ? "the plan" : `${card.plans.length} plans`}:{" "}
              {joinList(card.plans.slice(0, 3).map((p) => `“${p}”`))}.
            </p>
          ) : null}
        </div>
      );
    case "plans":
      return (
        <div className="flex flex-col gap-4">
          <Eyebrow>Plans</Eyebrow>
          <h2 className="sr-only">Plans finished</h2>
          <Big>{card.plans.length}</Big>
          <Line>
            {card.plans.length === 1 ? "plan finished this year." : "plans finished this year."}
          </Line>
          <p className="text-[15px] text-dash-ink-soft">
            {joinList(card.plans.slice(0, 3).map((p) => `“${p}”`))}.
          </p>
        </div>
      );
    case "routine":
      return (
        <div className="flex flex-col gap-4">
          <Eyebrow>Routines</Eyebrow>
          <h2 className="sr-only">Longest routine streak</h2>
          <Big>{card.days}</Big>
          <Line>days in a row.</Line>
          <Line>
            That was your longest streak, on{" "}
            <strong className="font-semibold">“{card.title}”</strong>.
          </Line>
        </div>
      );
    case "money":
      return (
        <div className="flex flex-col gap-4">
          <Eyebrow>Money</Eyebrow>
          <h2 className="sr-only">Money in and out</h2>
          <div>
            <p className="text-[15px] text-dash-ink-soft">Came in</p>
            <p className="font-mono text-[40px] leading-tight font-medium tracking-[-0.02em] text-dash-good">
              {money(card.incomeMinor)}
            </p>
          </div>
          <div>
            <p className="text-[15px] text-dash-ink-soft">Went out (spending and EMIs)</p>
            <p className="font-mono text-[40px] leading-tight font-medium tracking-[-0.02em] text-dash-ink">
              {money(card.spentMinor)}
            </p>
          </div>
          {card.investedMinor > 0 ? (
            <p className="text-[15px] text-dash-ink-soft">
              You also put {money(card.investedMinor)} into investments.
            </p>
          ) : null}
        </div>
      );
    case "savings": {
      const rates = card.byMonth.filter((v): v is number => v !== null);
      const best = rates.length ? Math.max(...rates) : null;
      const bestMonth = best === null ? null : MONTH_NAMES[card.byMonth.indexOf(best)];
      return (
        <div className="flex flex-col gap-3">
          <Eyebrow>Savings</Eyebrow>
          <h2 className="sr-only">Savings rate by month</h2>
          {card.yearRate !== null ? (
            <>
              <Big>{Math.round(card.yearRate)}%</Big>
              <Line>of what came in, you kept.</Line>
            </>
          ) : (
            <Line>Your savings rate, month by month.</Line>
          )}
          <MonthBars
            values={card.byMonth}
            max={Math.max(50, ...rates)}
            show={(v) => `${Math.round(v)}%`}
            label={`Savings rate by month${bestMonth ? `. Best month: ${bestMonth}, ${Math.round(best ?? 0)}%` : ""}`}
          />
          {bestMonth ? (
            <p className="text-[15px] text-dash-ink-soft">
              Best month: {bestMonth}, at {Math.round(best ?? 0)}%.
            </p>
          ) : null}
        </div>
      );
    }
    case "categories":
      return (
        <div className="flex flex-col gap-4">
          <Eyebrow>Spending</Eyebrow>
          <h2 className="font-display text-[34px] leading-tight font-semibold tracking-[-0.02em] text-dash-ink">
            Where most of it went
          </h2>
          <ol className="flex flex-col gap-4">
            {card.rows.map((r, i) => (
              <li key={r.category}>
                <div className="flex items-baseline justify-between gap-3">
                  <span className="text-[18px] font-medium text-dash-ink">
                    {i + 1}. {r.category}
                  </span>
                  <span className="font-mono text-[15px] text-dash-ink-soft">
                    {Math.round(r.sharePct)}%
                  </span>
                </div>
                <div aria-hidden className="mt-1.5 h-2.5 rounded-full bg-dash-track">
                  <div
                    className="h-full rounded-full bg-dash-accent"
                    style={{ width: `${Math.max(2, Math.min(100, r.sharePct))}%` }}
                  />
                </div>
                <p className="mt-1 font-mono text-[14px] text-dash-ink-soft">
                  {money(r.amountMinor)}
                </p>
              </li>
            ))}
          </ol>
        </div>
      );
    case "needwant":
      return (
        <div className="flex flex-col gap-4">
          <Eyebrow>Needs and wants</Eyebrow>
          <h2 className="sr-only">Need versus want</h2>
          <Big>{card.needPct}%</Big>
          <Line>of your labelled spending was for needs.</Line>
          <div aria-hidden className="flex h-4 overflow-hidden rounded-full bg-dash-track">
            <div className="h-full bg-dash-ink" style={{ width: `${card.needPct}%` }} />
            <div className="h-full bg-dash-accent" style={{ width: `${card.wantPct}%` }} />
          </div>
          <div className="flex justify-between gap-3 text-[14px]">
            <span className="text-dash-ink">
              Needs <span className="font-mono text-dash-ink-soft">{money(card.needMinor)}</span>
            </span>
            <span className="text-dash-ink">
              Wants <span className="font-mono text-dash-ink-soft">{money(card.wantMinor)}</span>
            </span>
          </div>
        </div>
      );
    case "journal": {
      const mood = card.avgMood === null ? null : MOODS[Math.round(card.avgMood) - 1];
      const moods = card.byMonth.filter((v): v is number => v !== null);
      return (
        <div className="flex flex-col gap-3">
          <Eyebrow>Journal</Eyebrow>
          <h2 className="sr-only">Journal days and mood</h2>
          <Big>{card.days}</Big>
          <Line>{card.days === 1 ? "day written." : "days written."}</Line>
          {mood ? (
            <>
              <Line>
                Your mood averaged{" "}
                <strong className="font-semibold">{mood.label.toLowerCase()}</strong> over the year.
              </Line>
              {moods.length > 1 ? (
                <MonthBars
                  values={card.byMonth}
                  max={5}
                  show={(v) => v.toFixed(1)}
                  label={`Average mood by month, from 1 to 5. Year average ${card.avgMood?.toFixed(1)}.`}
                />
              ) : null}
            </>
          ) : null}
        </div>
      );
    }
    case "share":
      return null;
  }
}

/** A short title for the screen reader and the close button's context. */
export function cardTitle(card: WrappedCard): string {
  switch (card.kind) {
    case "intro":
      return "Your year in review";
    case "tasks":
      return "Tasks finished";
    case "plans":
      return "Plans finished";
    case "routine":
      return "Longest routine streak";
    case "money":
      return "Money in and out";
    case "savings":
      return "Savings rate by month";
    case "categories":
      return "Top spending";
    case "needwant":
      return "Need versus want";
    case "journal":
      return "Journal and mood";
    case "share":
      return "Share your year";
  }
}
