import { cn } from "@/lib/utils";
import { minutesWords, overWords, type WeekLoad } from "../../plan-status";

/**
 * The load strip (screen 10i): one bar per plan week, planned minutes against the weekly budget.
 * A week over budget says so in words ("Over by 40 min") and its bar gets a 1px ring, so it is
 * never told by colour alone. A text list of the same numbers is there for screen readers.
 */
export function LoadStrip({ weeks }: { weeks: WeekLoad[] }) {
  if (weeks.length === 0) return null;
  const budget = Math.max(...weeks.map((w) => w.budget));
  const scale = Math.max(budget, ...weeks.map((w) => w.minutes), 1);
  return (
    <section
      aria-label="Weekly load"
      className="rounded-2xl border border-dash-edge bg-dash-card px-4 py-3.5 shadow-(--dash-card-shadow)"
    >
      <div className="mb-2.5 flex items-baseline justify-between gap-3">
        <h2 className="text-xs font-semibold tracking-wide text-dash-ink-soft">Weekly load</h2>
        <span className="font-mono text-xs font-medium text-dash-ink-soft">
          Budget {minutesWords(budget)} a week
        </span>
      </div>
      <ul className="flex items-end gap-3">
        {weeks.map((w) => {
          const over = overWords(w);
          return (
            <li key={w.week} className="flex min-w-0 flex-1 flex-col gap-1.5">
              <div aria-hidden className="relative flex h-14 items-end rounded-lg bg-dash-well">
                <div
                  className={cn(
                    "w-full rounded-lg bg-dash-ink-soft",
                    over && "bg-dash-ink ring-1 ring-dash-ink ring-offset-2 ring-offset-dash-card",
                  )}
                  style={{
                    height: `${Math.max(w.minutes > 0 ? 4 : 0, (w.minutes / scale) * 100)}%`,
                  }}
                />
                <div
                  className="absolute inset-x-0 border-t border-dashed border-dash-ink"
                  style={{ bottom: `${(budget / scale) * 100}%` }}
                />
              </div>
              <div className="font-mono text-xs leading-tight font-medium text-dash-ink">
                <span className="block text-dash-ink-soft">Week {w.week}</span>
                {minutesWords(w.minutes)}
              </div>
              {over ? (
                <div className="text-xs leading-tight font-semibold text-dash-ink">{over}</div>
              ) : null}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
