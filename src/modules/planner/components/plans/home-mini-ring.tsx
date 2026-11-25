import { cn } from "@/lib/utils";
import { progressPercent } from "../../plan-view";

/**
 * A small progress ring with no number inside, for the sidebar and the Lists menu (screens 10q,
 * 10s). The percent is in the accessible name, so the fill never carries it alone. `hole` is the
 * colour class of the surface behind it (the ring's centre).
 */
export function MiniRing({
  done,
  total,
  hole = "bg-sidebar",
  className,
}: {
  done: number;
  total: number;
  hole?: string;
  className?: string;
}) {
  const percent = progressPercent(done, total);
  return (
    <span
      role="img"
      aria-label={`${percent}% done`}
      style={{ background: `conic-gradient(var(--dash-ink) 0 ${percent}%, var(--dash-track) 0)` }}
      className={cn("grid size-[18px] shrink-0 rounded-full p-[3.5px]", className)}
    >
      <span className={cn("size-full rounded-full", hole)} />
    </span>
  );
}
