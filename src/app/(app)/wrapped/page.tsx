import type { Metadata } from "next";
import Link from "next/link";
import { z } from "zod";
import { todayIn } from "@/lib/dates";
import { WrappedStory } from "@/modules/wrapped/components/wrapped-story";
import { getUserSettings } from "@/server/data/settings";
import { getWrappedYears, getYearInReview } from "@/server/data/wrapped";
import { requireUser } from "@/server/session";

export const metadata: Metadata = { title: "Year in review" };

const yearSchema = z.coerce.number().int().min(2000).max(2200);

/**
 * The year in review (Ledge Wrapped): a short story of full-screen cards. `?y=` picks the year;
 * none means the current one. A year with nothing in it gets a plain message, not an empty story.
 */
export default async function WrappedPage({ searchParams }: PageProps<"/wrapped">) {
  const { userId } = await requireUser();
  const [settings, params] = await Promise.all([getUserSettings(userId), searchParams]);
  const thisYear = Number(todayIn(settings.timezone).slice(0, 4));
  const parsed = yearSchema.safeParse(Array.isArray(params.y) ? params.y[0] : params.y);
  const year = parsed.success && parsed.data <= thisYear ? parsed.data : thisYear;
  const years = await getWrappedYears(userId, settings.timezone);

  if (!years.includes(year)) {
    return (
      <div className="dash mx-auto flex max-w-md flex-col items-start gap-3 py-16">
        <h1 className="font-display text-[32px] leading-tight font-semibold text-dash-ink">
          Nothing to look back on for {year}
        </h1>
        <p className="text-dash-ink-soft">
          Once you finish tasks, log money or write in the journal, your year shows up here.
        </p>
        <Link
          href="/"
          className="mt-2 inline-flex h-11 items-center rounded-full bg-dash-ink px-5 text-sm font-medium text-dash-card outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          Back to Home
        </Link>
      </div>
    );
  }

  const review = await getYearInReview(userId, year, settings.timezone);
  return <WrappedStory review={review} currency={settings.currency} locale={settings.locale} />;
}
