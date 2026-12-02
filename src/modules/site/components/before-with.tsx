"use client";

import { useState, type ReactNode } from "react";

/**
 * The Before / With switch. Side by side on wide screens; from 720 px down the switch appears and
 * shows one card at a time. The cards are server-rendered and passed in.
 */
export function BeforeWith({ before, after }: { before: ReactNode; after: ReactNode }) {
  const [side, setSide] = useState<"before" | "with">("before");
  return (
    <>
      <div className="bw-tabs seg" role="tablist" aria-label="Compare">
        <button
          type="button"
          role="tab"
          id="bw-tab-before"
          aria-controls="bw-before"
          className={side === "before" ? "on" : ""}
          aria-selected={side === "before"}
          onClick={() => setSide("before")}
        >
          Before
        </button>
        <button
          type="button"
          role="tab"
          id="bw-tab-with"
          aria-controls="bw-with"
          className={side === "with" ? "on" : ""}
          aria-selected={side === "with"}
          onClick={() => setSide("with")}
        >
          With Ledge
        </button>
      </div>
      <div className="bw rv">
        <div id="bw-before" className={`bw-card before${side === "before" ? " on" : ""}`}>
          {before}
        </div>
        <div id="bw-with" className={`bw-card with${side === "with" ? " on" : ""}`}>
          {after}
        </div>
      </div>
    </>
  );
}
