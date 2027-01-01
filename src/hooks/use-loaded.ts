"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";

/** What has been fetched already, so a screen that mounts again has it from the start. */
const fetched = new Map<() => Promise<unknown>, unknown>();

/** Runs `start` once the page has loaded and the browser has nothing better to do. */
function whenIdle(start: () => void): () => void {
  let cancel: (() => void) | undefined;
  const wait = () => {
    // Safari has no requestIdleCallback in older versions: a short pause does instead.
    if (typeof window.requestIdleCallback === "function") {
      const id = window.requestIdleCallback(start, { timeout: 3000 });
      cancel = () => window.cancelIdleCallback(id);
    } else {
      const id = window.setTimeout(start, 500);
      cancel = () => window.clearTimeout(id);
    }
  };
  if (document.readyState === "complete") wait();
  else window.addEventListener("load", wait, { once: true });
  return () => {
    window.removeEventListener("load", wait);
    cancel?.();
  };
}

/**
 * Code a page can start without, such as a sheet nobody has opened yet: null until it is here. It
 * is fetched when the browser is idle after the page has loaded, so it is normally waiting before
 * the first tap, or at once when `now` turns true. Give it a `load` defined outside the component.
 */
export function useLoaded<T>(load: () => Promise<T>, now: boolean): T | null {
  const [loaded, setLoaded] = useState<{ value: T } | null>(() =>
    fetched.has(load) ? { value: fetched.get(load) as T } : null,
  );

  useEffect(() => {
    if (loaded) return;
    let gone = false;
    const start = () =>
      void load().then(
        (value) => {
          fetched.set(load, value);
          if (!gone) setLoaded({ value });
        },
        () => {
          // In the background nobody is waiting for it: the next tap tries again.
          if (!gone && now) toast.error("Couldn't open this. Check your connection and try again.");
        },
      );
    const stop = now ? start() : whenIdle(start);
    return () => {
      gone = true;
      stop?.();
    };
  }, [load, now, loaded]);

  return loaded?.value ?? null;
}
