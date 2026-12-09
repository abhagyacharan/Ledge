"use client";

import { ChevronRight, House, Lock, Search, Settings, Trash2 } from "lucide-react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { Sidebar, SidebarContent, SidebarFooter, SidebarHeader } from "@/components/ui/sidebar";
import { enabledModules, isCurrent, type AppModule } from "@/config/modules";
import { cn } from "@/lib/utils";
import { Avatar } from "@/modules/account/components/ui";
import { OPEN_PALETTE_EVENT } from "@/modules/todos/components/shortcuts";
import { Brand } from "./brand";
import { BetaTag, NavRow } from "./nav-row";
import { SignOutButton } from "./sign-out-button";
import { ThemeToggle } from "./theme-toggle";

/**
 * The desktop sidebar (O, 2026-12-02, replacing the "Modules" label and open-and-close sections):
 * Home and every module from the registry in one short list, a line, then the views of the module
 * you are in (Tasks: its views, Plans and your lists; Expense Tracker: its tabs), which scroll on
 * their own, then a line and Search (Ctrl K), Trash, Settings and your account. Home and Journal
 * have no views, so the middle stays empty there. Nothing can slide under Search any more,
 * because only one module's views are ever shown. Phones use the bottom tab bar (MobileTabBar).
 */
export function AppSidebar({
  user,
  planLabel = null,
  journalLocked = false,
}: {
  user: { name: string; email: string; image: string | null };
  /** "Premium" or "Premium until 8 Jan 2027"; null on Free, for the owner and without billing. */
  planLabel?: string | null;
  /** The Journal row shows a lock icon while the journal is locked (screen 7h). */
  journalLocked?: boolean;
}) {
  const pathname = usePathname();
  const modules = enabledModules();
  // Plans is registered but lives inside Tasks (sidebarLink: false), so its pages show Tasks.
  const shown = modules.filter((m) => m.sidebarLink !== false);
  const active = shown.find((m) => m.owns(pathname) && m.nav.length > 0) ?? null;

  return (
    <Sidebar className="border-r border-sidebar-border">
      <SidebarHeader className="px-4 pt-5 pb-3">
        <Brand />
      </SidebarHeader>
      <nav aria-label="Modules" className="flex shrink-0 flex-col gap-1 px-2.5 pb-3">
        <NavRow href="/" label="Home" icon={House} strong current={pathname === "/"} />
        {shown.map((m) => (
          <ModuleRow
            key={m.id}
            module={m}
            pathname={pathname}
            locked={m.id === "journal" && journalLocked}
          />
        ))}
      </nav>
      <SidebarContent className="mx-2.5 gap-1 border-t border-sidebar-border pt-3">
        {active ? (
          <div id={`nav-${active.id}`} aria-label={`${active.label} views`} role="group">
            <p className="px-2.5 pb-1.5 font-mono text-[11px] font-medium text-muted-foreground">
              {active.label}
            </p>
            <div className="flex flex-col gap-1">
              {active.id === "expenses" ? (
                // The chosen month or year goes with you from tab to tab (docs/specs/expenses.md).
                <Suspense fallback={<ViewRows module={active} pathname={pathname} query="" />}>
                  <PeriodViewRows module={active} pathname={pathname} />
                </Suspense>
              ) : (
                <ViewRows module={active} pathname={pathname} query="" />
              )}
              {active.SidebarSection ? <active.SidebarSection /> : null}
            </div>
          </div>
        ) : null}
      </SidebarContent>
      <SidebarFooter className="mx-2.5 gap-1 border-t border-sidebar-border px-0 pt-3 pb-4">
        <NavRow
          href="/search"
          label="Search"
          icon={Search}
          current={pathname === "/search"}
          // The same palette as Ctrl K: jump anywhere, or press Enter to search everything.
          onPress={() => window.dispatchEvent(new Event(OPEN_PALETTE_EVENT))}
          trailing={
            <kbd aria-hidden className="font-mono text-[11px] font-medium text-muted-foreground">
              Ctrl K
            </kbd>
          }
        />
        <NavRow href="/trash" label="Trash" icon={Trash2} current={pathname === "/trash"} />
        <NavRow
          href="/settings"
          label="Settings"
          icon={Settings}
          current={pathname === "/settings" || pathname.startsWith("/settings/")}
        />
        <div className="mt-3 flex items-center gap-2.5 border-t border-sidebar-border px-1 pt-3">
          {/* The profile photo, or initials (Settings › Account). */}
          <Avatar image={user.image} name={user.name} className="size-8 text-xs" />
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-1.5 text-sm font-medium">
              <span className="truncate">{user.name}</span>
              {planLabel ? (
                <Link
                  href="/settings/billing"
                  title={planLabel}
                  aria-label={`${planLabel}. Plan and billing`}
                  className="rounded-full outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  <BetaTag label="Premium" />
                </Link>
              ) : null}
            </p>
            <p className="truncate text-xs text-muted-foreground">{user.email}</p>
          </div>
          <ThemeToggle />
        </div>
        <SignOutButton />
      </SidebarFooter>
    </Sidebar>
  );
}

/** A module's views as rows; `query` is added to each link ("?y=2026&m=11"). */
function ViewRows({
  module: m,
  pathname,
  query,
}: {
  module: AppModule;
  pathname: string;
  query: string;
}) {
  return m.nav.map((item) => (
    <NavRow
      key={item.route}
      href={`${item.route}${query}`}
      label={item.label}
      icon={item.icon}
      current={isCurrent(item.route, pathname, m.route)}
    />
  ));
}

/** The Expense Tracker's tabs, carrying the period (`y` and `m`) but not one tab's filters. */
function PeriodViewRows({ module: m, pathname }: { module: AppModule; pathname: string }) {
  const search = useSearchParams();
  const keep = new URLSearchParams();
  for (const key of ["y", "m"]) {
    const value = search.get(key);
    if (value) keep.set(key, value);
  }
  const text = keep.toString();
  return <ViewRows module={m} pathname={pathname} query={text ? `?${text}` : ""} />;
}

/**
 * A module's row. Journal (no views) is a plain link, raised while you are on it. Tasks and the
 * Expense Tracker go to their home page and bring their views into the middle of the sidebar; the
 * chevron turns down while they are the one shown.
 */
function ModuleRow({
  module: m,
  pathname,
  locked = false,
}: {
  module: AppModule;
  pathname: string;
  locked?: boolean;
}) {
  const inside = m.owns(pathname) || (m.id === "todos" && pathname.startsWith("/plans"));
  if (m.nav.length === 0) {
    return (
      <NavRow
        href={m.route}
        label={m.label}
        icon={m.icon}
        strong
        current={inside}
        badge={m.beta ? "Beta" : undefined}
        trailing={
          locked ? (
            <>
              <Lock aria-hidden className="size-3.5 shrink-0 text-muted-foreground" />
              <span className="sr-only">(locked)</span>
            </>
          ) : null
        }
      />
    );
  }
  return (
    <Link
      href={m.route}
      aria-current={inside ? "true" : undefined}
      aria-controls={inside ? `nav-${m.id}` : undefined}
      className={cn(
        "flex h-11 w-full min-w-0 items-center gap-2.5 rounded-xl px-2.5 text-left text-sm font-medium text-foreground outline-none transition-[background-color,color] duration-150 focus-visible:ring-3 focus-visible:ring-ring/50 md:h-9",
        inside ? "bg-sidebar-accent" : "hover:bg-sidebar-accent",
      )}
    >
      <m.icon
        aria-hidden
        className={cn("size-4 shrink-0", inside && "text-dash-accent")}
        strokeWidth={1.85}
      />
      <span className="min-w-0 flex-1 truncate">{m.label}</span>
      <ChevronRight
        aria-hidden
        className={cn(
          "size-4 shrink-0 text-muted-foreground transition-transform duration-200 ease-snap",
          inside && "rotate-90",
        )}
      />
    </Link>
  );
}
