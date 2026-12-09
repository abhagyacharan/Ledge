import { expect, test } from "@playwright/test";
import { openJournal } from "./journal-pin";

/**
 * The sidebar (O, 2026-12-02; CLAUDE.md §8): Home and every module in one short list, then the
 * views of the module you are in. Journal has no views, so the middle stays empty there; a module
 * with views (Expense Tracker) is a link that goes to its home and brings its views in.
 */
test("module rows are links, and only the current module's views show", async ({ page }) => {
  await openJournal(page);

  const sidebar = page.locator("[data-sidebar=sidebar]");
  const modules = sidebar.getByRole("navigation", { name: "Modules" });
  await expect(modules.getByRole("link", { name: "Journal" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  // On Journal no module's views are listed.
  await expect(sidebar.getByRole("group", { name: /views$/ })).toHaveCount(0);
  await expect(sidebar.getByRole("link", { name: "Income" })).toHaveCount(0);

  // Expense Tracker goes to its Summary and brings its tabs into the sidebar.
  const tracker = modules.getByRole("link", { name: "Expense Tracker" });
  await expect(tracker).not.toHaveAttribute("aria-current", /.+/);
  await tracker.click();
  await expect(page).toHaveURL(/\/expenses$/);
  await expect(tracker).toHaveAttribute("aria-current", "true");
  const views = sidebar.getByRole("group", { name: "Expense Tracker views" });
  await expect(views.getByRole("link", { name: "Income" })).toBeVisible();
  await expect(views.getByRole("link", { name: "Summary" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await expect(modules.getByRole("link", { name: "Journal" })).not.toHaveAttribute(
    "aria-current",
    /.+/,
  );
});

test("the Lists section collapses, and its + only shows while it is open", async ({ page }) => {
  await page.goto("/today");
  const sidebar = page.locator("[data-sidebar=sidebar]");
  const lists = sidebar.getByRole("button", { name: "Lists", exact: true });
  await expect(lists).toHaveAttribute("aria-expanded", "true");
  await expect(sidebar.getByRole("button", { name: "New list" })).toBeVisible();
  await expect(sidebar.getByRole("link", { name: "Work", exact: true })).toBeVisible();

  await lists.click();
  await expect(lists).toHaveAttribute("aria-expanded", "false");
  await expect(sidebar.getByRole("button", { name: "New list" })).toHaveCount(0);
  await expect(sidebar.getByRole("link", { name: "Work", exact: true })).toHaveCount(0);

  await lists.click();
  await expect(sidebar.getByRole("link", { name: "Work", exact: true })).toBeVisible();
});
