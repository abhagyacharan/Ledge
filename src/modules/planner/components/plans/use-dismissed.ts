"use client";

import { useCallback, useSyncExternalStore } from "react";

const EVENT = "ledge:dismissed";
/** Fallback when storage is blocked: the choice then lasts until the page is reloaded. */
const memory = new Map<string, string>();

/** Reads a small remembered string from this browser; null when none. */
function read(key: string): string | null {
  try {
    const raw = window.localStorage.getItem(key);
    if (raw !== null) return raw;
  } catch {
    // Blocked: fall back to memory.
  }
  return memory.get(key) ?? null;
}

/**
 * A "Not now" that is remembered per key in this browser, as text (the behind banner stores the
 * overdue task ids it was pressed over). `dismissed` is null until pressed.
 */
export function useDismissedText(key: string): {
  dismissed: string | null;
  dismiss: (value: string) => void;
} {
  const subscribe = useCallback((onChange: () => void) => {
    window.addEventListener(EVENT, onChange);
    window.addEventListener("storage", onChange);
    return () => {
      window.removeEventListener(EVENT, onChange);
      window.removeEventListener("storage", onChange);
    };
  }, []);
  const dismissed = useSyncExternalStore(
    subscribe,
    () => read(key),
    () => null,
  );
  const dismiss = useCallback(
    (value: string) => {
      memory.set(key, value);
      try {
        window.localStorage.setItem(key, value);
      } catch {
        // Not remembered across visits.
      }
      window.dispatchEvent(new Event(EVENT));
    },
    [key],
  );
  return { dismissed, dismiss };
}

/**
 * The same, for a number (the Add more suggestion). `dismissedAt` is the number stored with it;
 * the caller shows the thing again once the situation grew past it.
 */
export function useDismissed(key: string): {
  dismissedAt: number | null;
  dismiss: (at: number) => void;
} {
  const { dismissed, dismiss } = useDismissedText(key);
  const n = dismissed === null ? null : Number(dismissed);
  const dismissedAt = n !== null && Number.isFinite(n) ? n : null;
  const dismissNumber = useCallback((at: number) => dismiss(String(at)), [dismiss]);
  return { dismissedAt, dismiss: dismissNumber };
}
