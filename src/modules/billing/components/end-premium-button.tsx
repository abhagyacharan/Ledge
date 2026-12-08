"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/modules/todos/components/confirm-dialog";
import { endPremiumNow } from "../admin-actions";

/**
 * /admin: ends one account's Premium at once, after the owner has refunded a charge in the Razorpay
 * dashboard (refunds themselves happen there, not in Ledge).
 */
export function EndPremiumButton({ userId, email }: { userId: string; email: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  function end() {
    startTransition(async () => {
      const result = await endPremiumNow({ userId });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success(`Premium ended for ${email}.`);
      router.refresh();
    });
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        disabled={pending}
        aria-label={`End Premium now for ${email}`}
        className="ml-2 rounded-full px-2 py-1 text-xs font-medium text-dash-bad underline-offset-2 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50"
      >
        {pending ? "Ending…" : "End now"}
      </button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title="End Premium now?"
        description={`${email} moves to Free straight away, and their Razorpay subscription is cancelled so it can't charge again. Use this after refunding them in the Razorpay dashboard: this does not refund anything.`}
        confirmLabel="End Premium"
        onConfirm={end}
      />
    </>
  );
}
