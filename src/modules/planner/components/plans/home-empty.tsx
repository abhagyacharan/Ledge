import { Plus, Target } from "lucide-react";
import Link from "next/link";
import { dashButton } from "@/components/dash/dash-button";
import { cn } from "@/lib/utils";
import { EXAMPLE_GOALS, exampleHref } from "./home-ago";

const STEPS = [
  { title: "Say your goal", hint: "In your own words, typed or spoken." },
  { title: "Answer a few questions", hint: "2 basics and about 5 more. About 2 minutes." },
  { title: "Keep the plan", hint: "Skim it, cut what you don't want, add it." },
];

/** What "off" says under New plan when the server has no AI key (screen 10c). */
export const PLANNER_OFF =
  "New plans are off for now. This Ledge server has no AI key, so it can't write questions or plans.";

/**
 * Plans home with no plans yet (screen 10c): the three steps once, New plan, and three example
 * goals that open the goal step already typed. With no AI key the button stays but is off, with
 * the reason right under it.
 */
export function HomeEmpty({ available }: { available: boolean }) {
  return (
    <section className="mt-2 flex flex-col items-start gap-6 rounded-3xl border border-dash-edge bg-dash-card p-5 shadow-(--dash-card-shadow) md:mt-4 md:p-8">
      <div className="flex flex-col gap-2">
        <span
          aria-hidden
          className="grid size-11 place-items-center rounded-full bg-dash-well text-dash-ink"
        >
          <Target className="size-5" strokeWidth={1.75} />
        </span>
        <h2 className="font-display text-2xl font-semibold tracking-[-0.01em] md:text-[28px]">
          Turn a goal into tasks you&apos;ll actually do.
        </h2>
      </div>
      <ol className="flex w-full flex-col gap-4 md:flex-row md:gap-8">
        {STEPS.map((step, i) => (
          <li key={step.title} className="flex flex-1 items-start gap-3">
            <span
              aria-hidden
              className="grid size-7 shrink-0 place-items-center rounded-full bg-dash-ink font-mono text-xs font-semibold text-dash-card"
            >
              {i + 1}
            </span>
            <span className="flex flex-col gap-0.5">
              <span className="text-[15px] font-semibold">{step.title}</span>
              <span className="text-[13px] text-dash-ink-soft">{step.hint}</span>
            </span>
          </li>
        ))}
      </ol>
      <div className="flex flex-col items-start gap-2">
        {available ? (
          <Link href="/plans/new" className={cn(dashButton(), "h-12 gap-2 px-5 md:h-11")}>
            <Plus aria-hidden />
            New plan
          </Link>
        ) : (
          <>
            <span
              aria-disabled="true"
              className={cn(dashButton(), "h-12 gap-2 px-5 opacity-50 md:h-11")}
            >
              <Plus aria-hidden />
              New plan
            </span>
            <p role="note" className="max-w-md text-[13px] text-dash-ink-soft">
              {PLANNER_OFF} Your plans and their tasks still work.
            </p>
          </>
        )}
      </div>
      {available ? (
        <div className="flex flex-col gap-2">
          <p className="text-xs font-medium text-dash-ink-soft">Or start from an example</p>
          <ul className="flex flex-wrap gap-2">
            {EXAMPLE_GOALS.map((goal) => (
              <li key={goal}>
                <Link
                  href={exampleHref(goal)}
                  className="inline-flex h-11 items-center rounded-full bg-dash-well px-4 text-[13px] font-medium text-dash-ink outline-none transition-colors duration-150 hover:bg-dash-edge focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  {goal}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}
