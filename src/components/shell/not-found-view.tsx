import { Compass } from "lucide-react";
import Link from "next/link";
import { dashButton } from "@/components/dash/dash-button";
import { cn } from "@/lib/utils";

/**
 * The "not found" screen, centred in whatever space it is given. It is also what a signed-in
 * account sees on a page it may not open (for example /admin), so the wording never says whether
 * the page exists: that would tell a visitor which addresses are worth trying.
 */
export function NotFoundView({ className }: { className?: string }) {
  return (
    <div className={cn("flex flex-1 items-center justify-center px-4 py-12", className)}>
      <div className="flex w-full max-w-sm flex-col items-center rounded-3xl border border-dash-edge bg-dash-card px-6 py-10 text-center shadow-(--dash-card-shadow)">
        <span
          aria-hidden
          className="mb-5 grid size-14 place-items-center rounded-full bg-dash-well text-dash-ink"
        >
          <Compass className="size-6" strokeWidth={1.75} />
        </span>
        <h1 className="font-display text-2xl font-semibold text-balance">Page not found</h1>
        <p className="mt-2 text-sm text-pretty text-dash-ink-soft">
          This page doesn&apos;t exist, or your account can&apos;t open it. Check the link, or head
          back to something you use.
        </p>
        <div className="mt-6 flex w-full flex-col gap-2 sm:flex-row sm:justify-center">
          <Link href="/tasks" className={dashButton({ variant: "primary" })}>
            Go to Tasks
          </Link>
          <Link href="/expenses" className={dashButton({ variant: "secondary" })}>
            Go to Expenses
          </Link>
        </div>
        <Link
          href="/"
          className="mt-4 text-[13px] text-dash-ink-soft underline-offset-4 hover:text-dash-ink hover:underline"
        >
          Back to Home
        </Link>
      </div>
    </div>
  );
}
