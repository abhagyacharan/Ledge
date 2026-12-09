import { expect, test } from "@playwright/test";

/** Search (CLAUDE.md §6.2, P1): reachable with `/`, finds titles by word and by the start of a word. */

test("press / to search, find a task by the start of a word, and open it", async ({ page }) => {
  await page.goto("/all");
  await page.keyboard.press("q");
  await page.getByLabel("Task", { exact: true }).fill("Zebra crossing paint");
  await page.keyboard.press("Enter");
  await expect(
    page
      .getByRole("status")
      .filter({ hasText: /^Added / })
      .first(),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0); // plain keys are ignored while a dialog is open
  await page.locator("body").click({ position: { x: 5, y: 300 } });

  // / goes to the search page with the box ready.
  await page.keyboard.press("/");
  await expect(page).toHaveURL(/\/search/);
  const box = page.getByRole("searchbox", { name: "Search everything" });
  await expect(box).toBeFocused();

  await box.fill("zebr");
  await box.press("Enter");
  await expect(page).toHaveURL(/\/search\?q=zebr/);
  const result = page.getByRole("link", { name: /^Zebra crossing paint/ });
  await expect(result).toBeVisible();
  await expect(page.getByRole("status")).toContainText("1 task and");

  // A result opens the task drawer, like anywhere else.
  await result.click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");

  // Nothing matches: a clear message instead of an empty page.
  await page.getByRole("searchbox", { name: "Search everything" }).fill("qqqxyz");
  await page.getByRole("searchbox", { name: "Search everything" }).press("Enter");
  await expect(page.getByText(/Nothing matches .qqqxyz./)).toBeVisible();
});

test("the side menu's Search opens the palette, which searches everything", async ({ page }) => {
  await page.goto("/all");
  // The sidebar's Search row opens the same palette as Ctrl K (O, 2026-12-02).
  await page
    .locator("[data-sidebar=sidebar]")
    .getByRole("button", { name: "Search", exact: true })
    .click();
  const palette = page.getByRole("dialog", { name: "Command palette" });
  await expect(palette).toBeVisible();
  await page.keyboard.type("netflix");
  const everything = palette.getByRole("option", { name: /^Search tasks and money for .netflix./ });
  await expect(everything).toBeVisible();
  await everything.click();
  await expect(page).toHaveURL(/\/search\?q=netflix/);
  await expect(page.getByRole("heading", { level: 1, name: "Search" })).toBeVisible();
});

test("search also finds Expense Tracker entries and opens them in their tab", async ({ page }) => {
  await page.goto("/search?q=netflix");
  // Money results have their own card, "Money · 1", each row saying what kind it is.
  const entries = page.getByRole("region", { name: /^Money · \d+$/ });
  const result = entries.getByRole("link", { name: /Netflix and iCloud/ });
  await expect(result).toBeVisible();
  await expect(result).toContainText("Expense ·");
  await result.click();
  await expect(page).toHaveURL(/\/expenses\/spending\?y=\d{4}&m=\d{1,2}&q=netflix/);
  await expect(
    page.getByRole("button", { name: "Edit Netflix and iCloud", exact: true }),
  ).toBeVisible();
});
