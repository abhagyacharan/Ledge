"use client";

import { motion, useReducedMotion } from "motion/react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import type { EntryKind } from "@/server/db/schema";

export type EntryTypeOption = { value: EntryKind | "task"; label: string };

/**
 * The type that was chosen and the row's scroll just before a new type was picked. Choosing a
 * type builds a fresh form (so its fields reset), which also builds a fresh row; the sheet keeps
 * this in state so the new row can fade the old pill out and keep its scroll (O, 2026-11-30).
 */
export type TypeHandoff = { prev: EntryKind; scroll: number };

const hidden = { opacity: 0, scale: 0.85 };
const shown = { opacity: 1, scale: 1 };

/**
 * The type chips at the top of "Log a transaction". The chosen chip's dark pill stays in place:
 * the old one shrinks and fades while the new one grows in, at the same time (O, 2026-11-30).
 */
export function EntryTypeRow({
  kind,
  types,
  onChoose,
  handoff,
  onHandoff,
  label = "Type",
}: {
  kind: EntryKind;
  types: EntryTypeOption[];
  /** The radio group's name for screen readers. */
  label?: string;
  onChoose: (value: EntryKind | "task") => void;
  handoff: TypeHandoff | null;
  onHandoff: (next: TypeHandoff | null) => void;
}) {
  const reduce = useReducedMotion();
  const row = useRef<HTMLDivElement>(null);
  // Read once when this row is built; cleared after mount so "Save and add another" (a new row
  // of the same type) and later opens start still.
  const [from] = useState(handoff);
  const prev = from?.prev ?? null;
  useEffect(() => {
    if (from) onHandoff(null);
    // Only on mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Before paint: put the scroll back where it was and keep the chosen chip in view.
  useLayoutEffect(() => {
    const el = row.current;
    const chip = el?.querySelector<HTMLElement>("[data-on]");
    if (!el || !chip) return;
    if (from) el.scrollLeft = from.scroll;
    const left = chip.offsetLeft;
    if (left < el.scrollLeft || left + chip.offsetWidth > el.scrollLeft + el.clientWidth) {
      const target = left - (el.clientWidth - chip.offsetWidth) / 2;
      if (from && !reduce) el.scrollTo({ left: target, behavior: "smooth" });
      else el.scrollLeft = target;
    }
    // Only on mount: each type change builds a new row.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const choose = (value: EntryKind | "task") => {
    const el = row.current;
    if (el && value !== "task") onHandoff({ prev: kind, scroll: el.scrollLeft });
    onChoose(value);
  };

  return (
    <div
      ref={row}
      role="radiogroup"
      aria-label={label}
      className="no-scrollbar -mx-4 -mt-1 flex gap-2 overflow-x-auto px-4 sm:-mx-6 sm:px-6"
    >
      {types.map((t) => {
        const on = t.value === kind;
        const wasOn = t.value === prev;
        return (
          <button
            key={t.value}
            type="button"
            role="radio"
            aria-checked={on}
            data-on={on || undefined}
            onClick={() => {
              if (!on) choose(t.value);
            }}
            className={cn(
              "group relative isolate inline-flex h-11 shrink-0 items-center rounded-full px-4 text-[14px] font-medium whitespace-nowrap outline-none transition-colors duration-200 focus-visible:ring-3 focus-visible:ring-ring/50 md:h-9 md:text-[13px]",
              on ? "text-dash-card" : "text-dash-ink",
              // The label's colour crosses over with its pill (the row is new, so start from the
              // old colour).
              prev && on && "starting:text-dash-ink",
              wasOn && "starting:text-dash-card",
            )}
          >
            <span
              aria-hidden
              className="absolute inset-0 -z-20 rounded-full bg-dash-well transition-colors duration-150 group-hover:bg-dash-edge"
            />
            {on || wasOn ? (
              <motion.span
                aria-hidden
                className="absolute inset-0 -z-10 rounded-full bg-dash-ink"
                initial={on ? (prev ? hidden : false) : shown}
                animate={on ? shown : hidden}
                transition={reduce ? { duration: 0 } : { duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              />
            ) : null}
            {t.label}
          </button>
        );
      })}
    </div>
  );
}
