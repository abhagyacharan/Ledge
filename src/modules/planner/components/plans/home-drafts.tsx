"use client";

import { ChevronDown } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { DraftCard } from "./draft-card";

export type HomeDraft = { id: string; title: string; stepText: string; ago: string };

/**
 * Drafts folded into one quiet row (screens 10a, 10b): "1 draft · Run a 5k · question 3 of 5 · 2
 * days ago" with Continue and Discard. With several it says "3 drafts" and Show opens a list with
 * Continue and Discard on each.
 */
export function HomeDrafts({ drafts }: { drafts: HomeDraft[] }) {
  const [open, setOpen] = useState(false);
  if (drafts.length === 0) return null;
  const box = "rounded-2xl border border-dashed border-dash-ink-soft/60 px-4 py-1";
  const [only] = drafts;
  if (drafts.length === 1 && only) {
    return (
      <div className={box}>
        <DraftCard
          planId={only.id}
          title={only.title}
          stepText={only.stepText}
          ago={only.ago}
          lead="1 draft"
        />
      </div>
    );
  }
  return (
    <div className={box}>
      <div className="flex items-center gap-3">
        <p className="min-w-0 flex-1 py-3 text-[13px] text-dash-ink-soft">
          <span className="font-semibold text-dash-ink">{drafts.length} drafts</span>
          {" · "}started and not added yet
        </p>
        <button
          type="button"
          aria-expanded={open}
          aria-controls="home-drafts-list"
          onClick={() => setOpen((o) => !o)}
          className="inline-flex h-11 items-center gap-1 rounded-full px-3 text-[13px] font-semibold text-dash-ink outline-none transition-colors duration-150 hover:bg-dash-well focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          {open ? "Hide" : "Show"}
          <ChevronDown
            aria-hidden
            className={cn("size-4 transition-transform duration-200", open && "rotate-180")}
          />
        </button>
      </div>
      {open ? (
        <ul id="home-drafts-list" className="border-t border-dash-edge">
          {drafts.map((d, i) => (
            <li key={d.id} className={i > 0 ? "border-t border-dash-edge" : undefined}>
              <DraftCard planId={d.id} title={d.title} stepText={d.stepText} ago={d.ago} />
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
