"use client";

import { BellRing } from "lucide-react";
import { useEffect, useState, useTransition } from "react";
import { toast } from "sonner";
import { DashButton } from "@/components/dash/dash-button";
import { Sheet, SheetBody, SheetFooter, SheetHeader } from "@/components/dash/sheet";
import { ErrorLine } from "@/modules/account/components/ui";
import { currentSupport, enablePush, readyRegistration } from "../enable-push";
import { shouldAskForPush } from "../push-support";

/** When "Not now" was pressed on this device (ms since epoch). */
const DISMISSED_KEY = "ledge-push-asked";
/** A moment after Home appears, so the sheet doesn't land on top of the first paint. */
const DELAY_MS = 1200;

function readDismissed(): number | null {
  try {
    const raw = window.localStorage.getItem(DISMISSED_KEY);
    const at = raw === null ? NaN : Number(raw);
    return Number.isFinite(at) ? at : null;
  } catch {
    return null;
  }
}

/**
 * Home's offer to turn reminders on (docs/specs/reminders.md §2): a sheet, once per device, where
 * notifications can work and haven't been answered. The browser's own permission prompt only opens
 * from the Turn on tap, since phones refuse a prompt that no tap asked for.
 */
export function NotificationPrompt({ publicKey }: { publicKey: string }) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, startBusy] = useTransition();

  useEffect(() => {
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      const support = currentSupport();
      const permission = "Notification" in window ? Notification.permission : null;
      const early = { support, permission, dismissedAt: readDismissed(), now: Date.now() };
      if (!shouldAskForPush({ ...early, subscribed: false })) return;
      let subscribed = false;
      try {
        const reg = await readyRegistration();
        subscribed = (await reg.pushManager.getSubscription()) !== null;
      } catch {
        return; // No service worker (plain http, or it failed): the switch in Settings explains.
      }
      if (!cancelled && shouldAskForPush({ ...early, subscribed })) setOpen(true);
    }, DELAY_MS);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, []);

  function notNow() {
    try {
      window.localStorage.setItem(DISMISSED_KEY, String(Date.now()));
    } catch {
      // Private mode: it may ask again next visit, which is harmless.
    }
    setOpen(false);
  }

  function turnOn() {
    setError(null);
    startBusy(async () => {
      const result = await enablePush(publicKey);
      if (result.ok) {
        setOpen(false);
        toast.success("Reminders are on for this device.");
        return;
      }
      if (result.denied) {
        setOpen(false);
        toast(
          "Notifications are blocked. Allow them in your browser's site settings to get reminders.",
        );
        return;
      }
      setError(result.error);
    });
  }

  return (
    <Sheet open={open} onOpenChange={(next) => (next ? setOpen(true) : notNow())}>
      <SheetHeader title="Get reminders on this device?" />
      <SheetBody>
        <div className="flex items-start gap-3">
          <span
            aria-hidden
            className="grid size-11 shrink-0 place-items-center rounded-full bg-dash-well text-dash-ink"
          >
            <BellRing className="size-5" strokeWidth={1.75} />
          </span>
          <p className="text-[15px] text-pretty text-dash-ink-soft">
            Ledge can nudge you when a task is due, and on the day a bill or EMI is due, even when
            the app is closed. You can change this any time in Settings › Notifications.
          </p>
        </div>
        {error ? <ErrorLine className="mt-3">{error}</ErrorLine> : null}
      </SheetBody>
      <SheetFooter>
        <DashButton variant="secondary" className="flex-1" onClick={notNow} disabled={busy}>
          Not now
        </DashButton>
        <DashButton className="flex-1" onClick={turnOn} disabled={busy}>
          {busy ? "Turning on…" : "Turn on"}
        </DashButton>
      </SheetFooter>
    </Sheet>
  );
}
