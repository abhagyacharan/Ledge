"use client";

import { useEffect } from "react";

/**
 * Moves things once, the first time they scroll into view: the scraps in Before tip out of line, the
 * reminders arrive one after the other, and the footer's "Ledge." rises with its bouncing full stop.
 * Nothing else on the page waits for a scroll. Without JavaScript, or with reduced motion, everything
 * is simply there: the server renders the final state and this never runs.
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
