import { Check } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { FILTER_LABELS, type PlanFilter } from "../../plan-view";

/** Drafts have no chip of their own: they fold into one row under Active (screens 10a, 10b). */
export const HOME_FILTERS = ["active", "done", "archived"] as const;
export type HomeFilter = (typeof HOME_FILTERS)[number];

/** `?status=` to a chip; the old "drafts" and anything unknown read as Active. */
export function toHomeFilter(filter: PlanFilter): HomeFilter {
  return filter === "done" || filter === "archived" ? filter : "active";
}

/**
 * The Active, Done and Archived chips (screens 10a, 10b). Each is a link that sets `?status=`, so
 * the choice is in the URL and the back button works. The look is 36px tall; the link is 44px
 * tall, so the hit area is full size. The current chip has a tick as well as the dark fill.
 */
export function PlansFilter({
  current,
  counts,
}: {
  current: HomeFilter;
  counts: Record<HomeFilter, number>;
}) {
  return (
    <nav aria-label="Show plans">
      <ul className="-mx-4 flex overflow-x-auto px-4 [scrollbar-width:none] md:mx-0 md:px-0 [&::-webkit-scrollbar]:hidden">
        {HOME_FILTERS.map((f) => {
          const on = f === current;
          return (
            <li key={f} className="shrink-0">
              <Link
                href={f === "active" ? "/plans" : `/plans?status=${f}`}
                aria-current={on ? "page" : undefined}
                replace
                scroll={false}
                className="group/chip inline-flex h-11 items-center px-0.5 outline-none"
              >
                <span
                  className={cn(
                    "inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-medium whitespace-nowrap transition-[background-color,color,transform] duration-150 ease-snap group-focus-visible/chip:shadow-[0_0_0_2px_var(--background),0_0_0_4px_var(--dash-ink)] group-active/chip:scale-[0.97] motion-reduce:transition-none",
                    on
                      ? "bg-dash-ink font-semibold text-dash-card"
                      : "bg-dash-well text-dash-ink group-hover/chip:bg-dash-edge",
                  )}
                >
                  {on ? <Check aria-hidden className="size-3.5" strokeWidth={2.5} /> : null}
                  {FILTER_LABELS[f]}
                  <span
                    className={cn(
                      "font-mono text-xs",
                      on ? "text-dash-card/75" : "text-dash-ink-soft",
                    )}
                  >
                    {counts[f]}
                  </span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
