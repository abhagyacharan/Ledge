"use client";

import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { minorDigits } from "@/lib/money";
import { cn } from "@/lib/utils";
import { buildCards } from "../cards";
import type { YearInReview } from "../types";
import { CardView, cardTitle } from "./card-views";
import { ShareCard } from "./share-card";

const SWIPE_PX = 48;
const INTERACTIVE = "button, a, input, label, [role='switch'], canvas";

const arrowClass =
  "hidden size-11 shrink-0 place-items-center rounded-full border border-dash-edge bg-dash-card text-dash-ink outline-none transition-[transform,opacity] duration-150 ease-snap hover:bg-dash-well focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-95 disabled:pointer-events-none disabled:opacity-30 md:grid";

/**
 * The year in review as a story: full-screen cards on a phone, a phone-sized frame with arrow
 * buttons on a desktop. Tap the right or left side, swipe, or use the arrow keys; Escape closes.
 * Nothing moves by itself. With reduced motion a card changes instantly.
 */
export function WrappedStory({
  review,
  currency,
  locale,
}: {
  review: YearInReview;
  currency: string;
  locale: string;
}) {
  const router = useRouter();
  const reduced = useReducedMotion();
  const cards = useMemo(() => buildCards(review), [review]);
  const [nav, setNav] = useState({ index: 0, direction: 1 });
  const { index, direction } = nav;
  const root = useRef<HTMLDivElement>(null);
  const start = useRef<{ x: number; y: number } | null>(null);
  const last = cards.length - 1;

  const money = useMemo(() => {
    const digits = minorDigits(currency);
    const f = new Intl.NumberFormat(locale, {
      style: "currency",
      currency,
      maximumFractionDigits: 0,
    });
    return (minor: number) => f.format(minor / 10 ** digits);
  }, [currency, locale]);

  const go = useCallback(
    (delta: number) => {
      setNav((n) => {
        const next = Math.min(last, Math.max(0, n.index + delta));
        return next === n.index ? n : { index: next, direction: delta };
      });
    },
    [last],
  );

  const close = useCallback(() => {
    if (window.history.length > 1) router.back();
    else router.push("/");
  }, [router]);

  useEffect(() => {
    root.current?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
      const target = e.target as HTMLElement | null;
      if (target?.closest("input, textarea, select")) return;
      if (e.key === "ArrowRight") {
        e.preventDefault();
        go(1);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        go(-1);
      } else if (e.key === "Escape") {
        e.preventDefault();
        close();
      } else if (e.key === "Tab" && !window.matchMedia("(min-width: 768px)").matches) {
        // A phone's story covers the screen: keep Tab inside it.
        const items = [
          ...(root.current?.querySelectorAll<HTMLElement>(
            "button:not(:disabled), a[href], [tabindex='0']",
          ) ?? []),
        ].filter((el) => el.getClientRects().length > 0 || el === document.activeElement);
        if (items.length === 0) return;
        const first = items[0];
        const lastEl = items[items.length - 1];
        if (
          e.shiftKey &&
          (document.activeElement === first || document.activeElement === root.current)
        ) {
          e.preventDefault();
          lastEl.focus();
        } else if (!e.shiftKey && document.activeElement === lastEl) {
          e.preventDefault();
          first.focus();
        }
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go, close]);

  const card = cards[index];
  const isShare = card.kind === "share";
  const slide = reduced ? 0 : 28;
  const fade = reduced ? 0 : 0.18;

  return (
    <div
      ref={root}
      role="dialog"
      aria-modal="true"
      aria-label={`Your ${review.year} in review`}
      tabIndex={-1}
      className="dash fixed inset-0 z-50 flex items-center justify-center gap-4 bg-dash-card outline-none md:static md:z-auto md:min-h-[calc(100dvh-7rem)] md:bg-transparent"
    >
      <button
        type="button"
        aria-label="Previous card"
        disabled={index === 0}
        onClick={() => go(-1)}
        className={arrowClass}
      >
        <ChevronLeft aria-hidden className="size-5" />
      </button>

      <div className="relative flex h-full w-full flex-col bg-dash-card md:h-[min(780px,calc(100dvh-7rem))] md:w-[420px] md:overflow-hidden md:rounded-[32px] md:border md:border-dash-edge md:shadow-(--dash-card-shadow)">
        <div className="px-4 pt-[calc(0.75rem+env(safe-area-inset-top,0px))] md:pt-4">
          <div aria-hidden className="flex gap-1">
            {cards.map((_, i) => (
              <span
                key={i}
                className={cn(
                  "h-1 flex-1 rounded-full",
                  i <= index ? "bg-dash-ink" : "bg-dash-track",
                )}
              />
            ))}
          </div>
          <div className="mt-2 flex items-center justify-between">
            <span className="font-mono text-[12px] text-dash-ink-soft">
              {index + 1} / {cards.length}
            </span>
            <button
              type="button"
              aria-label="Close"
              onClick={close}
              className="-mr-2 grid size-11 place-items-center rounded-full text-dash-ink-soft outline-none transition-colors duration-150 hover:bg-dash-well hover:text-dash-ink focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <X aria-hidden className="size-5" />
            </button>
          </div>
        </div>

        <div
          className="flex min-h-0 flex-1 touch-pan-y flex-col overflow-y-auto px-6 pb-[calc(1.5rem+env(safe-area-inset-bottom,0px))] select-none md:select-text"
          onPointerDown={(e) => {
            start.current = (e.target as HTMLElement).closest(INTERACTIVE)
              ? null
              : { x: e.clientX, y: e.clientY };
          }}
          onPointerCancel={() => {
            start.current = null;
          }}
          onPointerUp={(e) => {
            const from = start.current;
            start.current = null;
            if (!from) return;
            const dx = e.clientX - from.x;
            const dy = e.clientY - from.y;
            if (Math.abs(dx) >= SWIPE_PX && Math.abs(dx) > Math.abs(dy)) {
              go(dx < 0 ? 1 : -1);
            } else if (Math.abs(dx) < 10 && Math.abs(dy) < 10 && e.pointerType !== "mouse") {
              // A tap: the left third goes back, the rest goes on. (A mouse uses the arrows.)
              const box = e.currentTarget.getBoundingClientRect();
              go(e.clientX - box.left < box.width * 0.35 ? -1 : 1);
            }
          }}
        >
          <div aria-live="polite" aria-atomic="true" className="my-auto">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={index}
                initial={{ opacity: 0, x: direction * slide }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: fade, ease: [0.23, 1, 0.32, 1] }}
                className="py-4"
              >
                <p className="sr-only">
                  Card {index + 1} of {cards.length}: {cardTitle(card)}
                </p>
                {isShare ? (
                  <div className="h-[min(640px,calc(100dvh-9rem))]">
                    <ShareCard review={review} money={money} />
                  </div>
                ) : (
                  <CardView card={card} money={money} />
                )}
              </motion.div>
            </AnimatePresence>
          </div>
        </div>

        {/* Phones have no arrows: these are for keyboard and screen reader users, shown on focus. */}
        <div className="sr-only focus-within:not-sr-only focus-within:absolute focus-within:right-4 focus-within:bottom-4 focus-within:left-4 focus-within:flex focus-within:justify-between md:hidden">
          <button
            type="button"
            disabled={index === 0}
            onClick={() => go(-1)}
            className="h-11 rounded-full bg-dash-well px-4 text-sm disabled:opacity-40"
          >
            Previous
          </button>
          <button
            type="button"
            disabled={index === last}
            onClick={() => go(1)}
            className="h-11 rounded-full bg-dash-ink px-4 text-sm text-dash-card disabled:opacity-40"
          >
            Next
          </button>
        </div>
      </div>

      <button
        type="button"
        aria-label="Next card"
        disabled={index === last}
        onClick={() => go(1)}
        className={arrowClass}
      >
        <ChevronRight aria-hidden className="size-5" />
      </button>
    </div>
  );
}
