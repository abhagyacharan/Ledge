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
import { PREMIUM_PRICE, PREMIUM_YEARLY_PRICE } from "@/config/legal";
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

/** Settings › Plan and billing (docs/specs/going-public.md §3). */
export function BillingSection({ view }: { view: BillingView }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [pending, startTransition] = useTransition();

  async function upgrade(period: BillingPeriod) {
    setError(null);
    setBusy(true);
    const started = await startUpgrade({ period });
    if (!started.ok) {
      setBusy(false);
      setError(started.error);
      return;
    }
    let Razorpay;
    try {
      Razorpay = await loadCheckout();
    } catch {
      setBusy(false);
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
          setBusy(false);
          if (!confirmed.ok) {
            setError(confirmed.error);
            return;
          }
          toast.success(
            !confirmed.data.premium
              ? "Payment received."
              : view.cancelling
                ? `Premium resumed. The next charge is on ${view.untilOn ?? "the day your paid time ends"}.`
                : "You're on Premium.",
          );
          router.refresh();
        });
      },
      modal: { ondismiss: () => setBusy(false) },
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
                  ? `3 plans and 30 voice captures a month. Premium is ${PREMIUM_PRICE} a month${view.yearlyOn ? ` or ${PREMIUM_YEARLY_PRICE} a year` : ""} with no monthly cap.`
                  : view.tier === "owner"
                    ? "This server's owner account."
                    : "No monthly cap."}
            </Sub>
          </span>
        </div>
        {view.tier === "free" || (view.tier === "premium" && view.cancelling) ? (
          <div className="flex flex-col gap-3 border-t border-dash-edge p-4">
            {view.cancelling ? (
              <Sub>
                {`Resume Premium: the first charge is on ${view.untilOn ?? "the day your paid time ends"}. Razorpay takes a refundable ₹5 now to check your payment method.`}
              </Sub>
            ) : null}
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className={pill.primary}
                onClick={() => void upgrade("monthly")}
                disabled={busy || pending}
              >
                {busy || pending ? "Opening…" : `${PREMIUM_PRICE} a month`}
              </button>
              {view.yearlyOn ? (
                <button
                  type="button"
                  className={pill.secondary}
                  onClick={() => void upgrade("yearly")}
                  disabled={busy || pending}
                >
                  {`${PREMIUM_YEARLY_PRICE} a year`}
                </button>
              ) : null}
            </div>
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
