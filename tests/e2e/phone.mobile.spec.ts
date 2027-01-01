import { expect, test, type Page } from "@playwright/test";

/**
 * Phone-width checks (CLAUDE.md §8, §15): no sideways scrolling, tap targets of at least 44 px,
 * and a full-screen task drawer. Runs on a Pixel 7 sized screen with touch.
 */

const MIN = 44;

/** Dialogs and panels zoom in for a moment; measure only once they have stopped moving. */
const settle = (page: Page) => page.waitForTimeout(450);

/** Interactive controls that are visible on screen, with their size. Inline text links in sentences are skipped. */
async function smallTargets(page: Page): Promise<string[]> {
  return page.evaluate((min) => {
    const selector =
      "a[href], button, input:not([type=hidden]), select, textarea, [role=checkbox], [role=combobox], [role=menuitem], [role=option]";
    const out: string[] = [];
    for (const el of document.querySelectorAll<HTMLElement>(selector)) {
      // A checkbox inside a label is tapped through the label, so measure the label.
      const target =
        el instanceof HTMLInputElement && el.type === "checkbox" ? (el.closest("label") ?? el) : el;
      const box = target.getBoundingClientRect();
      const style = getComputedStyle(el);
      if (box.width === 0 || box.height === 0) continue;
      if (style.visibility === "hidden" || style.display === "none") continue;
      if (el.closest("[aria-hidden=true], [inert], nextjs-portal, [data-nextjs-toast]")) continue;
      if (el.closest("p") && el.tagName === "A") continue; // a link inside a sentence
      if (el.closest("p") && el.tagName === "BUTTON") continue; // a text button inside a sentence
      const hasText = (el.textContent ?? "").trim().length > 0;
      const tooShort = box.height < min - 0.5;
      const tooNarrow = !hasText && box.width < min - 0.5; // icon-only controls must be 44 wide too
      if (tooShort || tooNarrow) {
        const name =
          el.getAttribute("aria-label") ?? (el.textContent ?? "").trim().slice(0, 30) ?? el.tagName;
        out.push(
          `${el.tagName.toLowerCase()} "${name}" is ${Math.round(box.width)}x${Math.round(box.height)}`,
        );
      }
    }
    return out;
  }, MIN);
}

async function noSidewaysScroll(page: Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
}

const SCREENS = [
  "/tasks",
  "/today",
  "/upcoming",
  "/all",
  "/completed",
  "/trash",
  "/settings",
  "/settings/account",
  "/settings/security",
  "/settings/appearance",
  "/settings/voice",
  "/settings/journal-lock",
  "/settings/tasks",
  "/settings/export",
  "/settings/delete",
  "/settings/about",
  "/search",
  "/journal",
  "/search?q=call",
  "/expenses",
  "/expenses/income",
  "/expenses/emis",
  "/expenses/spending",
  "/expenses/investments",
];

for (const path of SCREENS) {
  test(`${path}: fits the screen and has big enough tap targets`, async ({ page }) => {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await page.waitForLoadState("networkidle");
    await noSidewaysScroll(page);
    // Known: the Journal's 14 day dots are 24 px, O's decision to make (CLAUDE.md §14). Expected to
    // fail, so it does not hide new failures; once the dots are bigger this line must go.
    test.fail(path === "/journal", "The Journal's day dots are 24 px");
    expect(await smallTargets(page)).toEqual([]);
  });
}

test("the bottom tab bar, Home's tiles, the Lists menu and a list's View panel", async ({
  page,
}) => {
  await page.goto("/tasks");
  const bar = page.getByRole("navigation", { name: "Main" });
  await expect(bar.getByRole("link", { name: "Tasks" })).toHaveAttribute("aria-current", "page");
  await expect(bar.getByRole("link", { name: "Home" })).toBeVisible();
  await expect(bar.getByRole("link", { name: "Money" })).toBeVisible();
  await expect(bar.getByRole("link", { name: "Journal" })).toBeVisible();
  // Search is the fifth tab (it opens the palette); there is no More tab. The header keeps its
  // round Search button too.
  await expect(bar.getByRole("button", { name: "Search" })).toBeVisible();
  await expect(bar.getByRole("button", { name: "More" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Search tasks and expenses" })).toBeVisible();

  // Trash and Settings are tiles on Home (Search is a tab).
  await bar.getByRole("link", { name: "Home" }).tap();
  await expect(bar.getByRole("link", { name: "Home" })).toHaveAttribute("aria-current", "page");
  const more = page.getByRole("navigation", { name: "More" });
  await expect(more.getByRole("link", { name: "Settings" })).toBeVisible();
  await expect(more.getByRole("link", { name: "Trash" })).toBeVisible();
  await expect(more.getByRole("button", { name: "Search" })).toHaveCount(0);

  // The Search tab opens the palette.
  await bar.getByRole("button", { name: "Search" }).tap();
  await expect(page.getByPlaceholder("Jump to anything, or search")).toBeVisible();
  await page.keyboard.press("Escape");
  await page.goto("/tasks");

  // The lists are on the Overview's Lists card (docs/design/new-design.md screen 2a).
  await page.getByRole("region", { name: "Lists" }).getByRole("link", { name: /^Work/ }).tap();
  await expect(page.getByRole("link", { name: "Tasks" }).first()).toBeVisible();
  await expect(page.getByRole("heading", { level: 1, name: "Work" })).toBeVisible();
  await page.waitForLoadState("networkidle");
  await noSidewaysScroll(page);
  expect(await smallTargets(page)).toEqual([]);

  await page.getByRole("button", { name: /^Sort:/ }).tap();
  await expect(page.getByRole("menu")).toBeVisible();
  await settle(page);
  expect(await smallTargets(page)).toEqual([]);
});

test("the task drawer fills the screen and has big enough tap targets", async ({ page }) => {
  await page.goto("/today");
  await page.getByRole("link", { name: /^Call mom/ }).tap();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await page.waitForTimeout(400); // let the slide-in finish
  const box = await dialog.boundingBox();
  const viewport = page.viewportSize();
  expect(box?.width).toBeGreaterThanOrEqual((viewport?.width ?? 0) - 1);
  expect(box?.height).toBeGreaterThanOrEqual((viewport?.height ?? 0) - 1);
  expect(await smallTargets(page)).toEqual([]);
  await noSidewaysScroll(page);
});

test("the drawer of a repeating task has big enough tap targets", async ({ page }) => {
  await page.goto("/today");
  await page.getByRole("link", { name: /^Send monthly invoice/ }).tap();
  const dialog = page.getByRole("dialog");
  await page.waitForTimeout(400); // let the slide-in finish
  expect(await smallTargets(page)).toEqual([]);
  // The Repeat row opens its editor in a popover; its chips must be big enough too.
  await dialog.getByRole("button", { name: /^Repeat: / }).tap();
  await expect(page.getByRole("radiogroup", { name: "How often" })).toBeVisible();
  await settle(page);
  expect(await smallTargets(page)).toEqual([]);
  await noSidewaysScroll(page);
});

test("quick add button is always reachable and the dialog fits", async ({ page }) => {
  await page.goto("/tasks");
  const add = page.getByRole("button", { name: /Quick add task/ });
  await expect(add).toBeVisible();
  const box = await add.boundingBox();
  expect(box?.width).toBeGreaterThanOrEqual(MIN);
  await add.tap();
  await expect(page.getByRole("dialog", { name: "Add a task" })).toBeVisible();
  await settle(page);
  expect(await smallTargets(page)).toEqual([]);
});

test("quick add chips have big enough tap targets", async ({ page }) => {
  await page.goto("/tasks");
  await page.getByRole("button", { name: /Quick add task/ }).tap();
  await page.getByLabel("Task", { exact: true }).fill("Pay rent tomorrow 5pm #home p1");
  await expect(page.getByRole("list", { name: "Understood from your text" })).toBeVisible();
  await settle(page);
  expect(await smallTargets(page)).toEqual([]);
  await noSidewaysScroll(page);
});

test("the expense dialog fits a phone and has big enough tap targets", async ({ page }) => {
  await page.goto("/expenses/emis");
  await page.getByRole("button", { name: "Log a transaction" }).tap();
  await expect(page.getByRole("dialog")).toBeVisible();
  await settle(page);
  expect(await smallTargets(page)).toEqual([]);
  await noSidewaysScroll(page);
});

test("the expense tabs scroll sideways inside their own bar, not the page", async ({ page }) => {
  await page.goto("/expenses");
  const tabs = page.getByRole("navigation", { name: "Expense areas" });
  await expect(tabs.getByRole("link", { name: "Summary" })).toBeVisible();
  await tabs.getByRole("link", { name: "Investments" }).scrollIntoViewIfNeeded();
  await tabs.getByRole("link", { name: "Investments" }).tap();
  await expect(page).toHaveURL(/\/expenses\/investments/);
  await noSidewaysScroll(page);
});

test("the log-a-transaction sheet and the period picker fit a phone", async ({ page }) => {
  await page.goto("/expenses");
  await page.getByRole("button", { name: "Log a transaction" }).tap();
  await expect(page.getByRole("dialog", { name: "Add expense" })).toBeVisible();
  await settle(page);
  expect(await smallTargets(page)).toEqual([]);
  await page.getByRole("button", { name: "Close" }).tap();

  await page.getByRole("button", { name: /^Choose period/ }).tap();
  await expect(page.getByRole("dialog", { name: "Choose a period" })).toBeVisible();
  await settle(page);
  expect(await smallTargets(page)).toEqual([]);
  await noSidewaysScroll(page);
});

test("the new list form fits a phone and has big enough tap targets", async ({ page }) => {
  await page.goto("/tasks");
  await page.getByRole("button", { name: "New list" }).first().tap();
  await expect(page.getByRole("dialog", { name: "New list" })).toBeVisible();
  await settle(page);
  expect(await smallTargets(page)).toEqual([]);
  await noSidewaysScroll(page);
});
