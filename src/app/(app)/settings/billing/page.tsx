import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SectionHeader } from "@/modules/account/components/ui";
import { shortDate } from "@/modules/account/settings-data";
import { BillingSection } from "@/modules/billing/components/billing-section";
import { getSubscription } from "@/server/data/billing";
import { getUserSettings } from "@/server/data/settings";
import { getEntitlement } from "@/server/entitlements";
import { billingConfig } from "@/server/env";
import { requireUser } from "@/server/session";

export const metadata: Metadata = { title: "Plan and billing" };

/** Settings › Plan and billing (docs/specs/going-public.md §3). Absent when billing is off. */
export default async function BillingPage() {
  const { userId, user } = await requireUser();
  if (!billingConfig()) notFound();
  const [entitlement, subscription, settings] = await Promise.all([
    getEntitlement(userId),
    getSubscription(userId),
    getUserSettings(userId),
  ]);
  if (entitlement.tier === "unlimited") notFound();
  const config = billingConfig();
  const date = (at: Date | null | undefined) =>
    shortDate(at ?? null, settings.locale, settings.timezone);
  return (
    <>
      <SectionHeader title="Plan and billing" />
      <BillingSection
        view={{
          tier: entitlement.tier,
          plansUsed: entitlement.plansUsed,
          plansLimit: entitlement.plansLimit,
          voiceUsed: entitlement.voiceUsed,
          voiceLimit: entitlement.voiceLimit,
          resetsOn: date(entitlement.periodEnd) ?? "",
          yearlyOn: Boolean(config?.yearlyPlanId),
          yearly: Boolean(config?.yearlyPlanId) && subscription?.planId === config?.yearlyPlanId,
          untilOn: date(entitlement.premiumUntil),
          cancelling:
            entitlement.tier === "premium" &&
            (subscription?.cancelAtCycleEnd === true || subscription?.status === "cancelled"),
          name: user.name ?? "",
          email: user.email ?? "",
        }}
      />
    </>
  );
}
