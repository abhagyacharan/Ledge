import { ArrowRight } from "lucide-react";
import { Instrument_Serif } from "next/font/google";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { Brand } from "@/components/shell/brand";
import { Dither } from "@/modules/site/components/dither";

// The public site's serif italic, for the one slanted word in the headline (as on /welcome).
const instrumentSerif = Instrument_Serif({
  variable: "--font-serif",
  subsets: ["latin"],
  weight: "400",
  style: ["italic"],
});

/** What Ledge holds, in the public site's words (src/modules/site/content.ts, the tour). */
const PARTS = [
  { name: "Tasks & Plans", line: "Quick add, reminders, plans with a timeline" },
  { name: "Money", line: "Safe to spend until salary, bills and EMIs" },
  { name: "Journal", line: "A page a day that already knows your day" },
  { name: "Voice", line: "Hold + and speak, in 11 languages" },
] as const;

/**
 * First visit? The public page explains the app (src/app/(site)/welcome). A plain pill, like the
 * site's own buttons.
 */
function SiteLink({ className }: { className: string }) {
  return (
    <Link
      href="/welcome"
      className={cn(
        "inline-flex min-h-11 w-fit items-center gap-1.5 rounded-full border border-black/10 bg-white/80 px-4 text-sm font-semibold text-[#111214] backdrop-blur-md outline-none hover:bg-white focus-visible:ring-3 focus-visible:ring-[#f26b21]/50 dark:border-white/10 dark:bg-white/10 dark:text-[#f2f4f1] dark:hover:bg-white/15",
        className,
      )}
    >
      See what Ledge does
      <ArrowRight className="size-3.5" aria-hidden />
    </Link>
  );
}

/**
 * Sign in and sign up, in the public site's look (redesign, O 2026-12-03). Wide screens: a dark
 * panel on the left like the site's tour (always dark, in both themes) with the logo, the site's
 * headline, what Ledge holds and the orange dither in its corner. On the right, the form on a card
 * over the site's pale canvas (dark in dark mode) with a slow orange dither behind it. Phones: the
 * logo, the card and the link to the public page.
 */
export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <div
      className={cn(
        instrumentSerif.variable,
        "grid min-h-svh md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]",
      )}
    >
      <aside className="relative isolate hidden flex-col justify-between gap-12 overflow-hidden bg-[#121514] p-10 text-[#f2f4f1] [--accent:#f58445] [--dash-accent:#f58445] md:flex lg:p-14">
        <div
          aria-hidden
          className="pointer-events-none absolute top-0 right-0 -z-10 h-[70%] w-[70%] max-w-[420px]"
        >
          <Dither pattern="corner" at="tr" dot={4} opacity={0.42} speed={0.5} intensity={0.9} />
        </div>
        <Link href="/welcome" aria-label="Ledge: about the app" className="w-fit rounded-md">
          <Brand size="lg" />
        </Link>
        <div className="max-w-md">
          <p className="font-mono text-xs font-medium text-[#f58445]">The everyday ledger</p>
          <p className="mt-4 font-display text-4xl leading-[1.02] font-bold tracking-[-0.035em] lg:text-5xl">
            Your day and your money, in one{" "}
            <span className="font-[family-name:var(--font-serif)] font-normal tracking-normal italic">
              calm
            </span>{" "}
            place.
          </p>
          <p className="mt-5 text-base text-[#f2f4f1]/75">
            Tasks, plans, money and a daily journal that already know about each other.
          </p>
        </div>
        <section aria-label="What Ledge holds" className="max-w-md">
          <ul className="grid gap-3">
            {PARTS.map((p) => (
              <li key={p.name} className="flex items-baseline gap-3 text-sm">
                <span
                  aria-hidden
                  className="size-1.5 shrink-0 translate-y-[-2px] rounded-full bg-[#f58445]"
                />
                <span className="font-medium">{p.name}</span>
                <span className="text-[#f2f4f1]/60">{p.line}</span>
              </li>
            ))}
          </ul>
          <p className="mt-6 font-mono text-xs text-[#f2f4f1]/55">
            Free to start. Works in your browser, installs on your phone.
          </p>
        </section>
      </aside>

      <div className="relative isolate flex flex-col overflow-hidden bg-[#eef0ec] [--accent:#f26b21] dark:bg-[#0f1211]">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 top-1/2 -z-10 mx-auto h-[640px] max-w-[760px] -translate-y-1/2"
        >
          <Dither pattern="blob" dot={5} opacity={0.3} speed={0.6} intensity={0.9} />
        </div>
        <main className="flex flex-1 flex-col justify-center px-4 py-10 md:px-10">
          {/* Phones have no dark panel, so the logo stands above the card. */}
          <Link
            href="/welcome"
            aria-label="Ledge: about the app"
            className="mx-auto mb-7 flex w-fit items-center justify-center rounded-xl text-[#111214] md:hidden dark:text-[#f2f4f1]"
          >
            <Brand size="lg" />
          </Link>
          <div className="mx-auto w-full max-w-sm rounded-[28px] border border-black/5 bg-card p-6 text-card-foreground shadow-[0_30px_60px_-28px_rgb(17_18_20/0.32)] sm:p-8 dark:border-white/10">
            {children}
          </div>
          {/* Phones: the link to the public page sits under the card. */}
          <SiteLink className="mx-auto mt-6 md:hidden" />
        </main>
        {/* Wide screens: the link to the public page waits in the top right corner, like a site's
            nav link, so it doesn't compete with "New to Ledge? Create an account" in the card. It
            comes after the form in the page, so Tab reaches the form first. */}
        <SiteLink className="absolute top-6 right-6 hidden md:flex lg:top-8 lg:right-8" />
      </div>
    </div>
  );
}
