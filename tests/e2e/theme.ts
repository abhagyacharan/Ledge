import type { Page } from "@playwright/test";

/**
 * Opens pages in a chosen theme. Ledge starts in dark whatever the device says (decision
 * 2026-12-07), and a visitor's own choice is kept by next-themes under "theme" in localStorage, so
 * the tests store that choice before any page loads. The device scheme is set too, to match.
 */
export async function useTheme(page: Page, scheme: "light" | "dark") {
  await page.addInitScript((value) => window.localStorage.setItem("theme", value), scheme);
  await page.emulateMedia({ colorScheme: scheme });
}
