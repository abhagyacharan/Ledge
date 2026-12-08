"use client";

import { useEffect } from "react";

/**
 * Reveal once (O's design): each `.rv` block starts soft and blurred, sharpens the first time it
 * scrolls into view, then stays sharp. Without JavaScript, or with reduced motion, every block is
 * simply there: the server renders them sharp and this never runs. The footer's "Ledge." uses the
 * same in and out classes for its rising letters and bouncing full stop.
 */
export function SiteMotion() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (!("IntersectionObserver" in window)) return;
    const blocks = Array.from(document.querySelectorAll<HTMLElement>(".lg .rv, .lg .wm-clip"));
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          e.target.classList.replace("out", "in");
          io.unobserve(e.target);
        }
      },
      { threshold: 0.12, rootMargin: "0px 0px -6% 0px" },
    );
    for (const el of blocks) {
      el.classList.add("out");
      io.observe(el);
    }
    return () => io.disconnect();
  }, []);
  return null;
}
