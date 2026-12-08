import { CalendarPlus, Crown, UserRound, Users } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageTitle } from "@/components/dash/page-title";
import { StatTile } from "@/components/dash/stat-tile";
import { EmptyState } from "@/components/shell/empty-state";
import { formatUsd } from "@/lib/ai-cost";
import { EndPremiumButton } from "@/modules/billing/components/end-premium-button";
import { getAdminOverview, isOwner, type AdminAccount } from "@/server/data/admin";
import { requireUser } from "@/server/session";

/** The tab title names the page only for the owner; everyone else sees the not-found title. */
export async function generateMetadata(): Promise<Metadata> {
  const { userId } = await requireUser();
  return { title: (await isOwner(userId)) ? "Owner view" : "Page not found" };
}

const TIER_LABEL: Record<AdminAccount["tier"], string> = {
  unlimited: "Unlimited",
  owner: "Owner",
  free: "Free",
  premium: "Premium",
};

const joined = (d: Date) =>
  new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric" }).format(d);

const th = "py-2 pr-3 font-medium";

/** The owner's view: counts and a per-account table. Everyone else gets a 404. */
export default async function AdminPage() {
  const { userId } = await requireUser();
  const overview = await getAdminOverview(userId);
  if (!overview) notFound();

  return (
    <div className="dash">
      <PageTitle
        title="Owner view"
        meta="Counts only. Never anyone's tasks, money, journal or AI text."
      />
      <dl className="mb-5 overflow-hidden rounded-2xl border border-dash-edge bg-dash-card shadow-(--dash-card-shadow) sm:grid sm:grid-cols-2 sm:gap-3 sm:overflow-visible sm:border-0 sm:bg-transparent sm:shadow-none lg:grid-cols-4">
        <StatTile variant="card" label="Accounts" value={String(overview.accounts)} icon={Users} />
        <StatTile
          variant="card"
          label="Sign-ups, last 30 days"
          value={String(overview.signUpsLast30Days)}
          icon={CalendarPlus}
        />
        <StatTile variant="card" label="Free" value={String(overview.free)} icon={UserRound} />
        <StatTile variant="card" label="Premium" value={String(overview.premium)} icon={Crown} />
      </dl>
      <section
        aria-labelledby="accounts-heading"
        className="rounded-2xl border border-dash-edge bg-dash-card px-4 pt-3.5 pb-2 shadow-(--dash-card-shadow) md:px-5"
      >
        <h2 id="accounts-heading" className="mb-2 text-[13px] font-semibold text-dash-ink">
          Accounts
        </h2>
        {overview.rows.length === 0 ? (
          <EmptyState
            title="No accounts yet"
            hint="Accounts appear here once people sign up."
            icon={Users}
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[34rem] text-left text-sm">
                <thead>
                  <tr className="font-mono text-[11px] text-dash-ink-soft uppercase">
                    <th scope="col" className={th}>
                      Email
                    </th>
                    <th scope="col" className={th}>
                      Joined
                    </th>
                    <th scope="col" className={th}>
                      Plan
                    </th>
                    <th scope="col" className={`${th} text-right`}>
                      AI requests
                    </th>
                    <th scope="col" className="py-2 text-right font-medium">
                      AI cost (est.)
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {overview.rows.map((r) => (
                    <tr key={r.email} className="border-t border-dash-edge text-dash-ink">
                      <td className="max-w-56 truncate py-3 pr-3">{r.email}</td>
                      <td className="py-3 pr-3 font-mono text-xs whitespace-nowrap">
                        {joined(r.joinedAt)}
                      </td>
                      <td className="py-3 pr-3 whitespace-nowrap">
                        {TIER_LABEL[r.tier]}
                        {r.tier === "premium" ? (
                          <EndPremiumButton userId={r.userId} email={r.email} />
                        ) : null}
                      </td>
                      <td className="py-3 pr-3 text-right font-mono text-xs tabular-nums">
                        {r.aiRequests}
                      </td>
                      <td className="py-3 text-right font-mono text-xs tabular-nums">
                        {formatUsd(r.aiCostMicros)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="py-3 text-xs text-dash-ink-soft">
              AI figures are for this calendar month. Costs are estimates from token counts. To
              refund someone, refund the payment in the Razorpay dashboard, then use End now.
            </p>
          </>
        )}
      </section>
    </div>
  );
}
