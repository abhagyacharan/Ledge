"use client";

import { motion, useReducedMotion } from "motion/react";
import { useLayoutEffect, useRef, useState, type RefObject } from "react";
import { cn } from "@/lib/utils";
import type { EntryKind } from "@/server/db/schema";

export type EntryTypeOption = { value: EntryKind | "task"; label: string };

type Spot = { x: number; width: number };

/**
 * Where the pill and the row's scroll were just before a type was chosen. Choosing a type builds
 * a fresh form (so its fields reset), which also builds a fresh row; the sheet keeps this in a ref
 * so the new row can start the pill where the old one was and slide it across, like the tab bars
 * (O, 2026-11-30).
 */
export type TypeHandoff = Spot & { scroll: number; at: number };

/** The type chips at the top of "Log a transaction", with one dark pill that slides between them. */
export function EntryTypeRow({
  kind,
  types,
  onChoose,
  handoffRef,
}: {
  kind: EntryKind;
  types: EntryTypeOption[];
  onChoose: (value: EntryKind | "task") => void;
  handoffRef: RefObject<TypeHandoff | null>;
}) {
  const reduce = useReducedMotion();
  const row = useRef<HTMLDivElement>(null);
  const [pill, setPill] = useState<{ from: Spot | null; to: Spot } | null>(null);
  const to = pill?.to ?? null;

  // Before paint: put the scroll back where it was, find the chosen chip, and keep it in view.
  useLayoutEffect(() => {
    // Only a choice made just now counts, so a later fresh open never slides in from an old spot.
    // (Not cleared here: React runs this twice in development and the second run would lose it.)
    const saved = handoffRef.current;
    const from = saved && performance.now() - saved.at < 1000 ? saved : null;
    const el = row.current;
    const chip = el?.querySelector<HTMLElement>("[data-on]");
    if (!el || !chip) return;
    if (from) el.scrollLeft = from.scroll;
    setPill({ from, to: { x: chip.offsetLeft, width: chip.offsetWidth } });
    const left = chip.offsetLeft;
    if (left < el.scrollLeft || left + chip.offsetWidth > el.scrollLeft + el.clientWidth) {
      const target = left - (el.clientWidth - chip.offsetWidth) / 2;
      if (from && !reduce) el.scrollTo({ left: target, behavior: "smooth" });
      else el.scrollLeft = target;
    }
    // Only on mount: each type change builds a new row.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const choose = (value: EntryKind | "task", at: number) => {
    const el = row.current;
    if (el && to && value !== "task") handoffRef.current = { ...to, scroll: el.scrollLeft, at };
    onChoose(value);
  };

  return (
    <div
      ref={row}
      role="radiogroup"
      aria-label="Type"
      className="no-scrollbar relative isolate -mx-4 -mt-1 flex gap-2 overflow-x-auto px-4 sm:-mx-6 sm:px-6"
    >
      {pill ? (
        <motion.span
          aria-hidden
          className="absolute inset-y-0 left-0 -z-10 rounded-full bg-dash-ink"
          initial={pill.from ? { x: pill.from.x, width: pill.from.width } : false}
          animate={{ x: pill.to.x, width: pill.to.width }}
          transition={reduce ? { duration: 0 } : { type: "spring", duration: 0.35, bounce: 0 }}
        />
      ) : null}
      {types.map((t) => {
        const on = t.value === kind;
        return (
          <button
            key={t.value}
            type="button"
            role="radio"
            aria-checked={on}
            data-on={on || undefined}
            onClick={(e) => {
              // The event's time is on the same clock as performance.now().
              if (!on) choose(t.value, e.timeStamp);
            }}
            className={cn(
              "group relative inline-flex h-11 shrink-0 items-center rounded-full px-4 text-[14px] font-medium whitespace-nowrap outline-none transition-colors duration-200 focus-visible:ring-3 focus-visible:ring-ring/50 md:h-9 md:text-[13px]",
              // Until the pill has been placed (the first paint), the chosen chip fills itself.
              on ? cn("text-dash-card", !to && "bg-dash-ink") : "text-dash-ink",
            )}
          >
            {/* Each chip's grey well sits under the sliding pill; the label sits over it. */}
            <span
              aria-hidden
              className="absolute inset-0 -z-20 rounded-full bg-dash-well transition-colors duration-150 group-hover:bg-dash-edge"
            />
            {t.label}
          </button>
        );
      })}
    </div>
  );
}
