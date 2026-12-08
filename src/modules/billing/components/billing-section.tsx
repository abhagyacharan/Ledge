"use client";

import { Crown, Infinity as InfinityIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/modules/todos/components/confirm-dialog";
import {
  ErrorLine,
  GroupLabel,
  pill,
  RowIcon,
  settingsCard,
  Sub,
} from "@/modules/account/components/ui";
import { PREMIUM_PRICE, PREMIUM_REGION_NOTE, PREMIUM_YEARLY_PRICE } from "@/config/legal";
import { cn } from "@/lib/utils";
import { cancelPremium, confirmUpgrade, startUpgrade } from "../actions";
import type { BillingPeriod } from "../schema";
import { loadCheckout, type CheckoutResponse } from "../checkout";

export type BillingView = {
  tier: "owner" | "free" | "premium";
  plansUsed: number;
  plansLimit: number | null;
  voiceUsed: number;
  voiceLimit: number | null;
  /** When the monthly counts reset, written out. */
  resetsOn: string;
  /** Free: Premium ended this month, so the counts started on this date (written out), not the 1st. */
  countedSinceOn: string | null;
  /** The yearly plan is set up on this server. */
  yearlyOn: boolean;
  /** The current Premium is the yearly plan. */
  yearly: boolean;
  /** Premium: the renew or end date, written out. */
  untilOn: string | null;
  /** Premium cancelled: it ends on untilOn and can be resumed from then. */
  cancelling: boolean;
  name: string;
  email: string;
};

function UsageBar({ label, used, limit }: { label: string; used: number; limit: number | null }) {
  const pct = limit ? Math.min(100, Math.round((used / limit) * 100)) : 0;
  return (
    <div className="flex flex-col gap-1.5 p-4">
      <div className="flex items-baseline justify-between gap-3 text-[15px] font-medium">
        <span>{label}</span>
        <span className="font-mono text-[13px] text-dash-ink-soft">
          {limit === null ? `${used} · No monthly cap` : `${used} of ${limit}`}
        </span>
      </div>
      {limit !== null ? (
        <div
          role="progressbar"
          aria-label={label}
          aria-valuemin={0}
          aria-valuemax={limit}
          aria-valuenow={Math.min(used, limit)}
          className="h-2 overflow-hidden rounded-full bg-dash-track"
        >
          <div
            className={used >= limit ? "h-full bg-dash-bad" : "h-full bg-dash-ink"}
            style={{ width: `${pct}%` }}
          />
        </div>
      ) : null}
    </div>
  );
}

/** The line under the counts: when they reset, or what happens when a cancelled Premium ends. */
export function countsNote(view: BillingView): string {
  if (view.tier === "premium") {
    return view.cancelling && view.untilOn
      ? `After ${view.untilOn} you're on Free: 3 plans and 30 voice captures a month, counted from ${view.untilOn}.`
      : "No monthly cap while you're on Premium.";
  }
  if (view.tier === "owner") return "No monthly cap on the owner account.";
  return view.countedSinceOn
    ? `Counted since ${view.countedSinceOn}, when Premium ended. Counts reset on ${view.resetsOn}.`
    : `Counts reset on ${view.resetsOn}.`;
}

/** The plan a cancelled Premium resumes on: the one it had, if this server still offers it. */
export function resumePeriod(view: Pick<BillingView, "yearly" | "yearlyOn">): BillingPeriod {
  return view.yearly && view.yearlyOn ? "yearly" : "monthly";
}

const PERIOD_PRICE: Record<BillingPeriod, string> = {
  monthly: `${PREMIUM_PRICE} a month`,
  yearly: `${PREMIUM_YEARLY_PRICE} a year`,
};

/**
 * A cancelled Premium: Resume keeps the same plan, Change plan offers both. Either way nothing is
 * charged until the paid time ends (the subscription starts then); Razorpay only checks the card now.
 */
function ResumeBlock({
  view,
  opening,
  pending,
  changingPlan,
  onChangePlan,
  onResume,
}: {
  view: BillingView;
  opening: BillingPeriod | null;
  pending: boolean;
  changingPlan: boolean;
  onChangePlan: (on: boolean) => void;
  onResume: (period: BillingPeriod) => void;
}) {
  const current = resumePeriod(view);
  const busy = opening !== null || pending;
  const from = view.untilOn ?? "the day your paid time ends";
  return (
    <div className="flex flex-col gap-3 border-t border-dash-edge p-4">
      <div>
        <span className="block text-[15px] font-medium">Resume Premium</span>
        <Sub>
          {changingPlan
            ? `Pick a plan. Its first charge is on ${from}; Razorpay takes a refundable ₹5 now to check your payment method.`
            : `Nothing is charged until ${from}. Razorpay takes a refundable ₹5 now to check your payment method.`}
        </Sub>
      </div>
      {changingPlan ? (
        <div className="flex flex-col gap-2" role="group" aria-label="Choose a plan">
          {(["monthly", "yearly"] as const).map((period) => (
            <button
              key={period}
              type="button"
              className={cn(pill.secondary, "justify-between")}
              onClick={() => onResume(period)}
              disabled={busy}
            >
              <span>
                {period === "yearly" ? "Yearly" : "Monthly"}
                {period === current ? " (your plan)" : ""}
              </span>
              <span className="font-mono text-[13px] text-dash-ink-soft">
                {opening === period ? "Opening…" : PERIOD_PRICE[period]}
              </span>
            </button>
          ))}
          <button
            type="button"
            className={cn(pill.small, "self-start")}
            onClick={() => onChangePlan(false)}
            disabled={busy}
          >
            Back
          </button>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className={pill.primary}
            onClick={() => onResume(current)}
            disabled={busy}
          >
            {opening === current
              ? "Opening…"
              : current === "yearly"
                ? "Resume yearly"
                : "Resume monthly"}
          </button>
          {view.yearlyOn ? (
            <button
              type="button"
              className={pill.secondary}
              onClick={() => onChangePlan(true)}
              disabled={busy}
            >
              Change plan
            </button>
          ) : null}
        </div>
      )}
    </div>
  );
}

/** Settings › Plan and billing (docs/specs/going-public.md §3). */
export function BillingSection({ view }: { view: BillingView }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [opening, setOpening] = useState<BillingPeriod | null>(null);
  const [changingPlan, setChangingPlan] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [pending, startTransition] = useTransition();

  async function upgrade(period: BillingPeriod) {
    setError(null);
    setOpening(period);
    const started = await startUpgrade({ period });
    if (!started.ok) {
      setOpening(null);
      setError(started.error);
      return;
    }
    let Razorpay;
    try {
      Razorpay = await loadCheckout();
    } catch {
      setOpening(null);
      setError("Couldn't load Razorpay Checkout. Check your connection and try again.");
      return;
    }
    const checkout = new Razorpay({
      key: started.data.keyId,
      subscription_id: started.data.subscriptionId,
      name: "Ledge",
      description: period === "yearly" ? "Ledge Premium, yearly" : "Ledge Premium, monthly",
      prefill: { name: view.name, email: view.email },
      handler: (response: CheckoutResponse) => {
        startTransition(async () => {
          const confirmed = await confirmUpgrade(response);
          setOpening(null);
          setChangingPlan(false);
          if (!confirmed.ok) {
            setError(confirmed.error);
            return;
          }
          toast.success(
            !confirmed.data.premium
              ? "Payment received."
              : view.cancelling
                ? `Premium resumed, ${period}. The first charge is on ${view.untilOn ?? "the day your paid time ends"}.`
                : "You're on Premium.",
          );
          router.refresh();
        });
      },
      modal: { ondismiss: () => setOpening(null) },
    });
    checkout.open();
  }

  function cancel() {
    setError(null);
    startTransition(async () => {
      const result = await cancelPremium({});
      if (!result.ok) {
        setError(result.error);
        return;
      }
      toast.success(
        `Premium stays on until ${view.untilOn ?? "the end of the period you paid for"}. You won't be charged again.`,
      );
      router.refresh();
    });
  }

  return (
    <>
      <GroupLabel>Current plan</GroupLabel>
      <div className={settingsCard}>
        <div className="flex items-center gap-3 p-4">
          <RowIcon>{view.tier === "owner" ? <InfinityIcon /> : <Crown />}</RowIcon>
          <span className="min-w-0 flex-1">
            <span className="block text-[15px] font-medium">
              {view.tier === "owner"
                ? "Owner — no limits"
                : view.tier === "premium"
                  ? view.yearly
                    ? "Premium, yearly"
                    : "Premium"
                  : "Free"}
            </span>
            <Sub>
              {view.tier === "premium" && view.untilOn
                ? view.cancelling
                  ? `Cancelled. Premium stays on until ${view.untilOn}.`
                  : `Renews on ${view.untilOn}`
                : view.tier === "free"
                  ? `3 plans and 30 voice captures a month. Premium is ${PREMIUM_PRICE} a month${view.yearlyOn ? ` or ${PREMIUM_YEARLY_PRICE} a year` : ""} with no monthly cap. ${PREMIUM_REGION_NOTE}`
                  : view.tier === "owner"
                    ? "This server's owner account."
                    : "No monthly cap."}
            </Sub>
          </span>
        </div>
        {view.tier === "premium" && view.cancelling ? (
          <ResumeBlock
            view={view}
            opening={opening}
            pending={pending}
            changingPlan={changingPlan}
            onChangePlan={setChangingPlan}
            onResume={(period) => void upgrade(period)}
          />
        ) : null}
        {view.tier === "free" ? (
          <div className="flex flex-wrap gap-2 border-t border-dash-edge p-4">
            <button
              type="button"
              className={pill.primary}
              onClick={() => void upgrade("monthly")}
              disabled={opening !== null || pending}
            >
              {opening === "monthly" ? "Opening…" : `${PREMIUM_PRICE} a month`}
            </button>
            {view.yearlyOn ? (
              <button
                type="button"
                className={pill.secondary}
                onClick={() => void upgrade("yearly")}
                disabled={opening !== null || pending}
              >
                {opening === "yearly" ? "Opening…" : `${PREMIUM_YEARLY_PRICE} a year`}
              </button>
            ) : null}
          </div>
        ) : null}
        {view.tier === "premium" && !view.cancelling ? (
          <div className="border-t border-dash-edge p-4">
            <button
              type="button"
              className={pill.dangerText}
              onClick={() => setConfirming(true)}
              disabled={pending}
            >
              Cancel Premium
            </button>
          </div>
        ) : null}
      </div>
      {error ? <ErrorLine className="px-1">{error}</ErrorLine> : null}

      <GroupLabel>This month</GroupLabel>
      <div className={settingsCard}>
        <UsageBar label="Plans" used={view.plansUsed} limit={view.plansLimit} />
        <div className="border-t border-dash-edge">
          <UsageBar label="Voice captures" used={view.voiceUsed} limit={view.voiceLimit} />
        </div>
      </div>
      <p className="px-1 text-[13px] text-dash-ink-soft">{countsNote(view)}</p>

      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title="Cancel Premium?"
        description={`Cancelling does not refund what you have paid for this ${view.yearly ? "year" : "month"}. Premium stays on until ${view.untilOn ?? "the end of the period you paid for"}, then you move to Free and you won't be charged again. Your data is kept.`}
        confirmLabel="Cancel Premium"
        onConfirm={cancel}
      />
    </>
  );
}
