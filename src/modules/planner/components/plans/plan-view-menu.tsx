"use client";

import { ChevronDown, Rows3 } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import {
  GROUP_WORDS,
  LIST_GROUPS,
  listViewParams,
  type ListGroup,
  type ListView,
} from "../../plan-page";

/**
 * The View button of a plan's own list (docs/design/screens/plans-redesign 10r): the list's sort and filter folded
 * into one menu. Group: By phase (the default), By due date or Manual order. Filter: Show done
 * tasks, Only this week. The choice lives in the URL (`?by=`, `?done=1`, `?week=1`), so it
 * survives a reload and opening a task, and the server reads it to shape the list.
 */
export function PlanViewMenu({ view }: { view: ListView }) {
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();

  function go(next: ListView) {
    const params = new URLSearchParams(search.toString());
    for (const key of ["by", "done", "week"]) params.delete(key);
    for (const [key, value] of Object.entries(listViewParams(next))) params.set(key, value);
    const query = params.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  }

  const changed = view.group !== "phase" || view.showDone || view.onlyThisWeek;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={`View: ${GROUP_WORDS[view.group]}`}
        className={cn(
          "inline-flex h-11 items-center gap-1.5 rounded-full border px-3.5 text-[13px] font-medium whitespace-nowrap outline-none transition-colors duration-150 focus-visible:shadow-[0_0_0_2px_var(--background),0_0_0_4px_var(--dash-ink)] md:h-9 [&_svg]:size-3.5",
          changed
            ? "border-dash-ink bg-dash-well text-dash-ink"
            : "border-dash-edge bg-dash-card text-dash-ink hover:bg-dash-well",
        )}
      >
        <Rows3 aria-hidden />
        View · {GROUP_WORDS[view.group].toLowerCase()}
        <ChevronDown aria-hidden className="text-dash-ink-soft" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="dash w-56 rounded-2xl p-1.5">
        <DropdownMenuLabel className="text-xs text-dash-ink-soft">Group</DropdownMenuLabel>
        <DropdownMenuRadioGroup
          value={view.group}
          onValueChange={(v) => go({ ...view, group: v as ListGroup })}
        >
          {LIST_GROUPS.map((g) => (
            <DropdownMenuRadioItem key={g} value={g} className="min-h-11 md:min-h-8">
              {GROUP_WORDS[g]}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
        <DropdownMenuSeparator />
        <DropdownMenuLabel className="text-xs text-dash-ink-soft">Filter</DropdownMenuLabel>
        <DropdownMenuCheckboxItem
          checked={view.showDone}
          onCheckedChange={(checked) => go({ ...view, showDone: checked === true })}
          className="min-h-11 md:min-h-8"
        >
          Show done tasks
        </DropdownMenuCheckboxItem>
        <DropdownMenuCheckboxItem
          checked={view.onlyThisWeek}
          onCheckedChange={(checked) => go({ ...view, onlyThisWeek: checked === true })}
          className="min-h-11 md:min-h-8"
        >
          Only this week
        </DropdownMenuCheckboxItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
