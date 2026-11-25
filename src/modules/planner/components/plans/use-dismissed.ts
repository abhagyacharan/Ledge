"use client";

import { useCallback, useSyncExternalStore } from "react";

const EVENT = "ledge:dismissed";
/** Fallback when storage is blocked: the choice then lasts until the page is reloaded. */
const memory = new Map<string, number>();

/** Reads a small remembered number from this browser; null when none. */
function read(key: string): number | null {
  try {
    const raw = window.localStorage.getItem(key);
    const n = raw === null ? null : Number(raw);
    if (n !== null && Number.isFinite(n)) return n;
  } catch {
    // Blocked: fall back to memory.
  }
  return memory.get(key) ?? null;
}

/**
 * A "Not now" that is remembered per plan in this browser (the behind banner and the Add more
 * suggestion). `dismissedAt` is the number stored with it (for example the overdue count then);
 * the caller shows the thing again once the situation grew past it.
 */
export function useDismissed(key: string): {
  dismissedAt: number | null;
  dismiss: (at: number) => void;
} {
  const subscribe = useCallback((onChange: () => void) => {
    window.addEventListener(EVENT, onChange);
    window.addEventListener("storage", onChange);
    return () => {
      window.removeEventListener(EVENT, onChange);
      window.removeEventListener("storage", onChange);
    };
  }, []);
  const dismissedAt = useSyncExternalStore(
    subscribe,
    () => read(key),
    () => null,
  );
  const dismiss = useCallback(
    (at: number) => {
      memory.set(key, at);
      try {
        window.localStorage.setItem(key, String(at));
      } catch {
        // Not remembered across visits.
      }
      window.dispatchEvent(new Event(EVENT));
    },
    [key],
  );
  return { dismissedAt, dismiss };
}
