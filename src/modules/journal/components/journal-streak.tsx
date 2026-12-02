import Link from "next/link";
import { cn } from "@/lib/utils";

/**
 * The last 14 days as small dots above the day (O, 2026-12-02): filled where you wrote, an
 * outline where you did not, today ringed. Each dot opens that day. Beside them, the current run
 * of days in a row ("3-day streak"). Words carry the meaning too, never the dots alone.
 */
export function JournalStreak({
  days,
  streak,
  today,
  selected,
  locale,
}: {
  days: { date: string; done: boolean }[];
  streak: number;
  today: string;
  selected: string;
  locale: string;
}) {
  const written = days.filter((d) => d.done).length;
  const label = (iso: string) =>
    new Intl.DateTimeFormat(locale, {
      weekday: "long",
      day: "numeric",
      month: "short",
      timeZone: "UTC",
    }).format(new Date(`${iso}T00:00:00Z`));
  return (
    <div className="mb-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 px-1">
      <ol aria-label={`Last 14 days: you wrote on ${written}`} className="flex items-center">
        {days.map((d) => (
          <li key={d.date}>
            <Link
              href={d.date === today ? "/journal" : `/journal?d=${d.date}`}
              aria-label={`${label(d.date)}: ${d.done ? "written" : "no page"}`}
              aria-current={d.date === selected ? "date" : undefined}
              className="group grid size-6 place-items-center rounded-full outline-none focus-visible:ring-3 focus-visible:ring-ring/50 md:size-5"
            >
              <span
                aria-hidden
                className={cn(
                  "block size-2.5 rounded-full transition-transform duration-150 ease-snap group-hover:scale-125",
                  d.done ? "bg-dash-accent" : "border-[1.5px] border-dash-ink-soft/35",
                  d.date === today &&
                    "ring-2 ring-dash-ink/60 ring-offset-2 ring-offset-(--background)",
                  d.date === selected && d.date !== today && "ring-2 ring-dash-ink-soft/50",
                )}
              />
            </Link>
          </li>
        ))}
      </ol>
      <p className="font-mono text-[12px] text-dash-ink-soft">
        {streak > 0 ? (
          <>
            <span className="font-semibold text-dash-ink">{streak}-day streak</span>
            {" · "}
          </>
        ) : null}
        {written} of 14 days
      </p>
    </div>
  );
}
