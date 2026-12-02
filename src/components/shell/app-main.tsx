"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { useActivePlans } from "@/modules/planner/components/plans/plans-nav";
import { onSettings } from "./mobile-tab-bar";

/**
 * The page area. The Expense Tracker gets the wide canvas. Every other page, including every Tasks
 * tab, is one centred column of the same width, so the Tasks header and tab bar never shift when
 * you switch tabs (O, 2026-11-12). Phones leave room at the bottom for the bottom bar and + button.
 */
export function AppMain({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  // An active plan's own list is the plan's page, with its summary column (O, 2026-12-02).
  const planLists = useActivePlans().map((p) => p.listId);
  // The Expense Tracker, the Tasks overview and All tasks use the wide canvas (screens 3f, 6a, 6d).
  // The Plans home (8b) and the plan review with its side panel (8i) use it too; the steps before
  // the review keep their own narrow column inside it.
  const wide =
    pathname.startsWith("/expenses") ||
    pathname === "/tasks" ||
    pathname === "/all" ||
    pathname === "/plans" ||
    /^\/plans\/[^/]+\/(setup|more)$/.test(pathname) ||
    // A plan's page (10m) has the summary column beside the phases.
    /^\/plans\/[0-9a-f-]{36}$/.test(pathname) ||
    (pathname.startsWith("/lists/") && planLists.includes(pathname.slice("/lists/".length)));
  return (
    <main
      className={cn(
        // Phones: clear of the notch and rounded corners (viewport-fit=cover), and room at the
        // bottom for the tab bar and the + button above it.
        "mx-auto w-full flex-1 px-[max(1rem,env(safe-area-inset-left,0px),env(safe-area-inset-right,0px))] pt-[calc(1.5rem+env(safe-area-inset-top,0px))] pb-[calc(var(--tabbar-h)+6rem)] md:px-8 md:pt-10 md:pb-16",
        wide ? "max-w-6xl" : "max-w-4xl",
        // Settings has no tab bar on a phone, so only the home bar needs room.
        onSettings(pathname) && "pb-[calc(env(safe-area-inset-bottom,0px)+2rem)]",
      )}
    >
      {children}
    </main>
  );
}
