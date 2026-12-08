import type { Metadata } from "next";
import { AccountContent } from "@/modules/account/account-content";
import { SettingsHome } from "@/modules/account/components/settings-home";
import { homeSummaries, shortDate } from "@/modules/account/settings-data";
import { getUserSettings } from "@/server/data/settings";
import { planBadge, planBadgeText } from "@/server/entitlements";
import { billingConfig } from "@/server/env";
import { pushConfigured } from "@/server/push";
import { requireUser } from "@/server/session";
import { APP_VERSION } from "@/server/version";

export const metadata: Metadata = { title: "Settings" };

/**
 * /settings: on a phone the settings home (screen 9a); with a mouse Account, beside the settings
 * column (screen 9b).
 */
export default async function SettingsPage() {
  const { userId, user } = await requireUser();
  const [summaries, badge, settings] = await Promise.all([
    homeSummaries(userId),
    planBadge(userId, user.email),
    getUserSettings(userId),
  ]);
  const untilOn = badge.premium ? shortDate(badge.until, settings.locale, settings.timezone) : null;
  const planLabel = planBadgeText(badge, untilOn);
  const billingSummary = !badge.premium
    ? "Free"
    : badge.renews
      ? untilOn
        ? `Premium, renews ${untilOn}`
        : "Premium"
      : (planLabel ?? "Premium");
  return (
    <>
      <SettingsHome
        user={user}
        summaries={{ ...summaries, billing: billingSummary }}
        planLabel={planLabel}
        version={APP_VERSION}
        pushOn={pushConfigured()}
        billingOn={billingConfig() !== null}
      />
      <div className="hidden md:contents">
        <AccountContent />
      </div>
    </>
  );
}
