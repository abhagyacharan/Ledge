"use client";

import { subscribePushAction } from "./notification-actions";
import { detectPushSupport, urlBase64ToUint8Array, type PushSupport } from "./push-support";

/**
 * Browser side of turning reminders on for this device (docs/specs/reminders.md §2), shared by the
 * Settings › Notifications switch and the Home prompt so both behave the same.
 */

export async function readyRegistration(): Promise<ServiceWorkerRegistration> {
  const timeout = new Promise<never>((_, reject) =>
    setTimeout(() => reject(new Error("worker")), 8000),
  );
  return Promise.race([navigator.serviceWorker.ready, timeout]);
}

export function currentSupport(): PushSupport {
  const standalone =
    (navigator as Navigator & { standalone?: boolean }).standalone === true ||
    window.matchMedia("(display-mode: standalone)").matches;
  return detectPushSupport({
    userAgent: navigator.userAgent,
    platform: navigator.platform,
    maxTouchPoints: navigator.maxTouchPoints,
    standalone,
    hasServiceWorker: "serviceWorker" in navigator,
    hasPushManager: "PushManager" in window,
    hasNotification: "Notification" in window,
    permission: "Notification" in window ? Notification.permission : null,
  });
}

export type EnablePushResult =
  { ok: true; deviceId: string } | { ok: false; denied: boolean; error: string };

/**
 * Asks for permission and subscribes this browser. Call it straight from a tap: iPhone refuses the
 * permission prompt otherwise.
 */
export async function enablePush(publicKey: string): Promise<EnablePushResult> {
  try {
    const permission = await Notification.requestPermission();
    if (permission !== "granted") {
      return {
        ok: false,
        denied: permission === "denied",
        error: "Allow notifications to turn reminders on.",
      };
    }
    const reg = await readyRegistration();
    const options = {
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(publicKey),
    };
    let sub: PushSubscription;
    try {
      sub = await reg.pushManager.subscribe(options);
    } catch {
      // A subscription made with another key blocks a new one; drop it and try once more.
      await (await reg.pushManager.getSubscription())?.unsubscribe();
      sub = await reg.pushManager.subscribe(options);
    }
    const result = await subscribePushAction(sub.toJSON());
    if (!result.ok) {
      await sub.unsubscribe();
      return {
        ok: false,
        denied: false,
        error: /push service|host/i.test(result.error)
          ? "This browser's push service isn't supported."
          : result.error,
      };
    }
    return { ok: true, deviceId: result.data.id };
  } catch {
    return { ok: false, denied: false, error: "Couldn't turn reminders on here. Try again." };
  }
}
