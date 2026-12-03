"use client";

import { useTheme } from "next-themes";
import { useSyncExternalStore } from "react";
import { switchTheme } from "@/lib/theme-transition";
import { Ico } from "./icons";

const subscribe = () => () => {};

/**
 * The site's light and dark button, at the right of the nav (O, 2026-12-03). It shares the app's
 * theme (next-themes), so a visitor who signs in keeps the look they picked, and it spreads the new
 * colours from the button in a circle like the app's toggle. Both icons are drawn and CSS shows the
 * one for the current theme (html.dark), so the right icon is there before the page hydrates.
 */
export function ThemeSwitch() {
  const { resolvedTheme, setTheme } = useTheme();
  const mounted = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  const dark = mounted && resolvedTheme === "dark";

  return (
    <button
      type="button"
      className="themebtn"
      aria-label="Dark mode"
      aria-pressed={mounted ? dark : undefined}
      onClick={(e) => {
        const isDark = document.documentElement.classList.contains("dark");
        switchTheme(isDark ? "light" : "dark", e.currentTarget, setTheme);
      }}
    >
      <span className="tb-sun">
        <Ico name="sun" />
      </span>
      <span className="tb-moon">
        <Ico name="moon" />
      </span>
    </button>
  );
}
