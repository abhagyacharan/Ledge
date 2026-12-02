"use client";

import { useEffect, useState } from "react";

/**
 * How much of the bottom of the screen the on-screen keyboard covers, in CSS pixels, and the
 * height that is still visible above it. Read from `window.visualViewport`, which shrinks when a
 * phone keyboard opens even where the page itself does not resize (iOS Safari). Returns zeros on
 * desktops and in browsers without it. Only listens while `active`.
 */
export function useKeyboardInset(active: boolean): { inset: number; visible: number } {
  const [state, setState] = useState({ inset: 0, visible: 0 });
  useEffect(() => {
    const vv = typeof window === "undefined" ? undefined : window.visualViewport;
    if (!active || !vv) return;
    const update = () => {
      const inset = Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop));
      setState({ inset, visible: Math.round(vv.height) });
    };
    update();
    vv.addEventListener("resize", update);
    vv.addEventListener("scroll", update);
    return () => {
      vv.removeEventListener("resize", update);
      vv.removeEventListener("scroll", update);
    };
  }, [active]);
  return active ? state : { inset: 0, visible: 0 };
}
