"use client";

import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import type { SoFarLine, SoFarTarget } from "./flow-logic";

/** What a step hands the frame for "Your plan so far": the lines, and what a tap does. */
export type SoFarData = {
  lines: SoFarLine[];
  onJump: (target: SoFarTarget) => void;
};

/**
 * "Your plan so far" (screens 10d to 10f): the goal, the basics and one short line per answer.
 * Tapping a line jumps back to it; Next then returns to where you were. Used as the desktop's
 * right-hand panel and, on a phone, as the body of the bottom sheet.
 */
export function SoFarList({ lines, onJump }: SoFarData) {
  if (lines.length === 0) {
    return (
      <p className="text-[13px] leading-normal text-dash-ink-soft">
        What Ledge understands shows up here as you answer. Tap any line to change it.
      </p>
    );
  }
  return (
    <ul className="flex flex-col gap-1.5">
      {lines.map((line) => (
        <li key={line.key}>
          <button
            type="button"
            onClick={() => onJump(line.target)}
            aria-current={line.current ? "step" : undefined}
            className={cn(
              "flex min-h-11 w-full items-start gap-2 rounded-2xl px-3 py-2 text-left outline-none transition-colors hover:bg-dash-well focus-visible:ring-3 focus-visible:ring-ring/50",
              line.current && "bg-dash-well shadow-[inset_0_0_0_1.5px_var(--dash-ink)]",
            )}
          >
            <span className="min-w-0 flex-1">
              <span className="block font-mono text-[11px] font-medium text-dash-ink-soft">
                {line.label}
              </span>
              <span
                className={cn(
                  "block text-[14px] leading-snug break-words",
                  line.current ? "font-semibold text-dash-ink" : "text-dash-ink",
                )}
              >
                {line.current ? "Answering now" : line.text}
              </span>
            </span>
            {line.current ? null : (
              <>
                {line.key === "goal" ? (
                  <span className="mt-1 text-xs font-semibold text-dash-ink-soft">Edit</span>
                ) : (
                  <ChevronRight aria-hidden className="mt-3 size-4 shrink-0 text-dash-ink-soft" />
                )}
                <span className="sr-only">. Change this</span>
              </>
            )}
          </button>
        </li>
      ))}
    </ul>
  );
}
