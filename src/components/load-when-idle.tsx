"use client";

import { createElement, useEffect, useRef, useState, type ComponentType } from "react";
import { useLoaded } from "@/hooks/use-loaded";

/**
 * A component whose code is not in the first load (use-loaded.ts): nothing until it is here. It is
 * fetched when the page is quiet, or at once when `now` is true (the sheet has been opened).
 */
export function Deferred<P extends object>({
  load,
  now,
  props,
}: {
  load: () => Promise<ComponentType<P>>;
  now: boolean;
  props: P;
}) {
  const Component = useLoaded(load, now);
  return Component ? createElement(Component, props) : null;
}

/**
 * Keeps an always-mounted piece of the app (the palette, the voice sheet) out of the first load.
 * These open when a window event is sent; one sent before the code is here fetches it at once and
 * is sent again when it can be heard.
 */
export function LoadWhenIdle<P extends object>({
  load,
  event,
  props,
}: {
  load: () => Promise<ComponentType<P>>;
  /** The window event that opens it. */
  event: string;
  props: P;
}) {
  const [asked, setAsked] = useState(false);
  const missed = useRef<Event | null>(null);
  const Component = useLoaded(load, asked);

  useEffect(() => {
    if (Component) {
      const early = missed.current;
      missed.current = null;
      // The component's own effects have run by now, so it is listening.
      if (early) {
        window.dispatchEvent(
          new CustomEvent(event, { detail: early instanceof CustomEvent ? early.detail : null }),
        );
      }
      return;
    }
    const onEarly = (e: Event) => {
      missed.current = e;
      setAsked(true);
    };
    window.addEventListener(event, onEarly);
    return () => window.removeEventListener(event, onEarly);
  }, [Component, event]);

  return Component ? createElement(Component, props) : null;
}
