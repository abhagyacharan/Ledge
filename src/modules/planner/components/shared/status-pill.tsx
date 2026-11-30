import {
  Archive,
  Check,
  CircleCheck,
  CirclePlay,
  ClockAlert,
  Flag,
  PencilLine,
  type LucideIcon,
} from "lucide-react";
import type { PlanStatus } from "@/server/db/schema";
import { cn } from "@/lib/utils";
import { healthWords, type PlanHealth } from "../../plan-status";

type Pill = { label: string; icon: LucideIcon; tone: string };

const PILLS: Record<PlanStatus, Pill> = {
  draft: { label: "Draft", icon: PencilLine, tone: "bg-dash-well text-dash-ink" },
  active: { label: "Active", icon: CirclePlay, tone: "bg-dash-well text-dash-ink" },
  done: { label: "Done", icon: Check, tone: "bg-dash-good-bg text-dash-good" },
  archived: { label: "Archived", icon: Archive, tone: "bg-dash-well text-dash-ink-soft" },
};

const HEALTH_ICONS: Record<PlanHealth["kind"], LucideIcon> = {
  behind: ClockAlert,
  ends_today: Flag,
  on_track: CircleCheck,
};

/** The pill for a plan: an active plan with a health shows it in words (§2), else its status. */
export function pillFor(status: PlanStatus, health?: PlanHealth | null): Pill {
  if (status === "active" && health) {
    return {
      label: healthWords(health),
      icon: HEALTH_ICONS[health.kind],
      // Being behind is calm (10l): the same neutral well, told by the words and the icon.
      tone: "bg-dash-well text-dash-ink",
    };
  }
  return PILLS[status];
}

/**
 * The plan's status as words and an icon, never colour alone (docs/specs/plans-redesign.md §2):
 * Behind by n, On track or Ends today for an active plan given its `health` (from
 * `planHealth` in plan-status.ts), else Draft, Active, Done or Archived.
 */
export function StatusPill({
  status,
  health,
  size = "md",
  className,
}: {
  status: PlanStatus;
  health?: PlanHealth | null;
  /** "sm" is the 20px pill of the plan cards and rows. */
  size?: "sm" | "md";
  className?: string;
}) {
  const pill = pillFor(status, health);
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full font-semibold whitespace-nowrap",
        size === "sm" ? "h-5 px-2 text-[11px]" : "h-[22px] px-2.5 text-[11px]",
        pill.tone,
        className,
      )}
    >
      <pill.icon aria-hidden className="size-3" strokeWidth={2.25} />
      {pill.label}
    </span>
  );
}
