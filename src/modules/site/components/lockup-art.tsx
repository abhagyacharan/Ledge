import { L_PATH, RULE_PATH, WORDMARK } from "@/components/shell/brand";

/**
 * The Ledge lockup (docs/brand/usage.md: the L on the double rule, then the outlined wordmark) drawn
 * large for the footer, from the same paths as public/brand/ledge-horizontal-accent-dark.svg. The
 * viewBox ends at the bottom of the g's tail, so CSS can put the baseline exactly on the footer's
 * line (`margin-bottom` of 5.62 / 128.67 of the width). Decorative: the page names Ledge elsewhere.
 */

export function LockupArt({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 -28 128.67 33.62" fill="currentColor" aria-hidden="true">
      <g transform="translate(-6 -28)">
        <path d={L_PATH} />
        <path d={RULE_PATH} style={{ fill: "var(--dash-accent)" }} />
      </g>
      <path d={WORDMARK} transform="translate(36 0)" />
    </svg>
  );
}
