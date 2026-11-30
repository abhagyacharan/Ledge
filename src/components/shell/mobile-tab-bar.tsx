"use client";

import { House, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { enabledModules } from "@/config/modules";
import { cn } from "@/lib/utils";
import { FILLED_TAB_ICONS } from "./tab-icons";

/** Settings pages show no tab bar on a phone (and no round + button). */
export function onSettings(pathname: string): boolean {
  return pathname === "/settings" || pathname.startsWith("/settings/");
}

/** At most three modules are pinned to the bar beside Home (docs/design/new-design.md §3). */
const MAX_PINS = 3;

/** How long the page must stay still before the bar comes back. */
const SETTLE_MS = 250;

/**
 * While the page scrolls, in either direction, the tab bar and the + slide away; they come back
 * once it has been still for SETTLE_MS (O, 2026-11-30). It works through `data-scrolling` on
 * <html>, so the + (a separate component) moves with the bar; the CSS is in globals.css.
 */
function useHideWhileScrolling() {
  useEffect(() => {
    const root = document.documentElement;
    let timer: number | undefined;
    const onScroll = () => {
      root.dataset.scrolling = "1";
      window.clearTimeout(timer);
      timer = window.setTimeout(() => delete root.dataset.scrolling, SETTLE_MS);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.clearTimeout(timer);
      delete root.dataset.scrolling;
    };
  }, []);
}

/**
 * Phone navigation (docs/design/new-design.md §3, `LedgeTabBar`): a floating 64px pill with Home and the
 * pinned modules, each an icon and a short label. The round + button sits to its right on the same
 * line (FAB_CLASS). There is no More or Search tab: Search, Trash and Settings are tiles on Home.
 * Hidden from tablet width up, where the sidebar takes over, and on Settings, whose sections lead
 * back with "‹ Settings" and "‹ Home" instead (O, 2026-11-23).
 */
export function MobileTabBar() {
  const pathname = usePathname();
  useHideWhileScrolling();
  if (onSettings(pathname)) return null;
  const pins = enabledModules().slice(0, MAX_PINS);
  const tabs: { id: string; href: string; label: string; icon: LucideIcon; current: boolean }[] = [
    { id: "home", href: "/", label: "Home", icon: House, current: pathname === "/" },
    ...pins.map((m) => ({
      id: m.id,
      href: m.route,
      label: m.shortLabel ?? m.label,
      icon: m.icon,
      current: m.owns(pathname),
    })),
  ];

  return (
    <>
      {/* A soft blur under the bar and the +, so they stay readable over whatever scrolls
          beneath (O, 2026-11-30). It fades out of the way when the page is near the bar. */}
      <div
        aria-hidden
        data-tabbar-veil
        className="pointer-events-none fixed inset-x-0 bottom-0 z-20 h-[calc(var(--tabbar-gap)+4rem)] bg-gradient-to-t from-background/70 to-transparent backdrop-blur-[6px] [mask-image:linear-gradient(to_top,black_70%,transparent)] md:hidden"
      />
      <nav
        aria-label="Main"
        data-tabbar
        // 16px from the left edge (the page gutter); the right edge stops 8px short of the 56px +
        // button, which is centred on the bar's height.
        className="fixed bottom-(--tabbar-gap) left-4 right-[5.5rem] z-30 h-16 rounded-full border border-dash-edge bg-card p-1.5 shadow-[0_12px_32px_-12px_rgb(16_24_16/0.28),0_2px_6px_-2px_rgb(16_24_16/0.08)] md:hidden dark:shadow-[0_14px_36px_-12px_rgb(0_0_0/0.7)]"
      >
        <ul
          className="grid h-full gap-0.5"
          style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }}
        >
          {tabs.map((tab) => (
            <li key={tab.id}>
              <Link
                href={tab.href}
                aria-current={tab.current ? "page" : undefined}
                className={cn(
                  // A pill inside the pill: concentric with the bar, over the 44px tap minimum. The
                  // current tab is filled and its label turns ink and semibold, never colour alone.
                  "flex h-full w-full flex-col items-center justify-center gap-1 rounded-full text-[11px] leading-none outline-none transition-[background-color,color,transform] duration-150 ease-snap focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset active:scale-[0.96]",
                  tab.current
                    ? "bg-dash-well font-semibold text-foreground"
                    : "font-medium text-muted-foreground",
                )}
              >
                {(() => {
                  // The current tab swaps its line icon for the filled one; no colour change.
                  const Filled = tab.current ? FILLED_TAB_ICONS[tab.id] : undefined;
                  return Filled ? (
                    <Filled className="size-[18px]" />
                  ) : (
                    <tab.icon aria-hidden className="size-[18px]" strokeWidth={1.85} />
                  );
                })()}
                {tab.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </>
  );
}
