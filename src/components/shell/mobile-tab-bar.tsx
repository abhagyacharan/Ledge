"use client";

import { House, Search, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { enabledModules } from "@/config/modules";
import { cn } from "@/lib/utils";
import { OPEN_PALETTE_EVENT } from "@/modules/todos/components/shortcuts";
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
 * While the page scrolls, in either direction, the bottom bar and the + slide away; they come back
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
 * Phone navigation (docs/design/new-design.md §3, `LedgeTabBar`; restyled O 2026-12-02): a bar
 * along the bottom edge, see-through with a blur, with five tabs, each an icon over a short label:
 * Home, the first three modules (the Expense Tracker reads "Money" here) and Search (money-first
 * sprint). The round + button floats above it on the right (FAB_CLASS). Trash and Settings are
 * tiles on Home.
 * Hidden from tablet width up, where the sidebar takes over, and on Settings, whose sections lead
 * back with "‹ Settings" and "‹ Home" instead (O, 2026-11-23).
 */
export function MobileTabBar() {
  const pathname = usePathname();
  useHideWhileScrolling();
  if (onSettings(pathname)) return null;
  const pins = enabledModules().slice(0, MAX_PINS);
  const tabs: {
    id: string;
    href: string;
    label: string;
    icon: LucideIcon;
    current: boolean;
    /** When set, the tab is a button that runs this instead of a link (Search). */
    onPress?: () => void;
  }[] = [
    { id: "home", href: "/", label: "Home", icon: House, current: pathname === "/" },
    ...pins.map((m) => ({
      id: m.id,
      href: m.route,
      label: m.id === "expenses" ? "Money" : (m.shortLabel ?? m.label),
      icon: m.icon,
      current: m.owns(pathname),
    })),
    {
      id: "search",
      href: "/search",
      label: "Search",
      icon: Search,
      current: pathname === "/search" || pathname.startsWith("/search/"),
      // The same palette as the sidebar's Search row and Ctrl K; the link is the fallback.
      onPress: () => window.dispatchEvent(new Event(OPEN_PALETTE_EVENT)),
    },
  ];

  return (
    <nav
      aria-label="Main"
      data-tabbar
      // Edge to edge on the bottom of the screen, see-through with a blur, like the bar in X
      // (O, 2026-12-02). A hairline on top; the home bar's inset is padding, not tap area.
      className="fixed inset-x-0 bottom-0 z-30 h-(--tabbar-h) border-t border-dash-edge bg-background/70 pb-[env(safe-area-inset-bottom,0px)] backdrop-blur-xl backdrop-saturate-150 md:hidden supports-[not(backdrop-filter:blur(1px))]:bg-background"
    >
      <ul
        className="mx-auto grid h-14 max-w-md"
        style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }}
      >
        {tabs.map((tab) => {
          // Icon over a small label. The current tab swaps to its filled icon and its label turns
          // ink and semibold, never colour alone.
          const className = cn(
            "flex h-full w-full flex-col items-center justify-center gap-1 text-[10.5px] leading-none outline-none transition-[color,transform] duration-150 ease-snap focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset active:scale-[0.94]",
            tab.current ? "font-semibold text-foreground" : "font-medium text-muted-foreground",
          );
          const Filled = tab.current ? FILLED_TAB_ICONS[tab.id] : undefined;
          const content = (
            <>
              {Filled ? (
                <Filled className="size-[22px]" />
              ) : (
                <tab.icon aria-hidden className="size-[22px]" strokeWidth={1.75} />
              )}
              {tab.label}
            </>
          );
          return (
            <li key={tab.id}>
              {tab.onPress ? (
                <button type="button" onClick={tab.onPress} className={className}>
                  {content}
                </button>
              ) : (
                <Link
                  href={tab.href}
                  aria-current={tab.current ? "page" : undefined}
                  className={className}
                >
                  {content}
                </Link>
              )}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
