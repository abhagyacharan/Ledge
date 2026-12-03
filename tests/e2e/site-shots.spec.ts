import { mkdirSync, writeFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { Client } from "pg";
import { AUTH_FILE } from "./constants";

/**
 * Captures the real app for the public site's pictures (src/modules/site). Not part of the normal
 * run: it only does anything with SITE_SHOTS=1.
 *
 *   SITE_SHOTS=1 pnpm exec playwright test tests/e2e/site-shots.spec.ts --project=desktop
 *
 * It signs in as the seeded demo user (fresh e2e database; scripts/seed.ts holds the plan, the
 * reminder, the routines, the photo and the salary rule the shots show), writes a journal page for
 * today, turns on the salary cycle view, sets a budget so "safe to spend" shows, and saves to
 * public/site/:
 *
 * - phone screens (390 x 844, 3x): Home (the hero), Plans, Money and Journal (the tour);
 * - laptop screens (1440 x 900, 2x): the Start freelancing plan page, Money and Journal;
 * - the Ledge Wrapped share card (1080 x 1350, no amounts) for the bento grid.
 *
 * Each phone and laptop screen is saved twice: in light (`name.png`) and in dark (`name-dark.png`),
 * which the site shows in its own dark mode.
 *
 * Run it before 5 pm (India time), while "Pay electricity bill" is still ahead and not overdue.
 * Home greets by the time of day; for "Good morning, John" in the afternoon, set SHOT_TZ to a time
 * zone where it is still morning on the same date (for example SHOT_TZ=Europe/London before 5:30 pm
 * India time). It only changes the e2e demo user's time zone.
 * Then update the numbers the site quotes from the shots (HERO_CALLOUTS and the Money tour point
 * in src/modules/site/content.ts).
 */
test.skip(!process.env.SITE_SHOTS, "Set SITE_SHOTS=1 to capture screenshots for the public page");
test.use({ storageState: AUTH_FILE });

const OUT = "public/site";
/** A modern phone's screen. The mockups crop from the top. */
const PHONE = { width: 390, height: 844 };
/** Room for the phone's status bar, so the app's first line clears the mockup's rounded corner. */
const STATUS_BAR = 34;

async function tidy(page: Page) {
  // Hide the Next.js dev badge and stop the caret blinking, so the shots are clean and stable.
  await page.addStyleTag({
    content: "nextjs-portal{display:none!important} *{caret-color:transparent!important}",
  });
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(600);
}

/** A phone screen with room for the status bar above the app, in the app's own background. */
async function tidyPhone(page: Page) {
  await tidy(page);
  await page.evaluate((pad) => {
    const bg = getComputedStyle(document.body).backgroundColor;
    document.documentElement.style.background = bg;
    document.documentElement.style.paddingTop = `${pad}px`;
  }, STATUS_BAR);
  await page.waitForTimeout(300);
}

/** Saves the screen in light, then again in dark as `name-dark.png`, then goes back to light. */
async function shootBoth(page: Page, name: string, ready: (page: Page) => Promise<void>) {
  await ready(page);
  await page.screenshot({ path: `${OUT}/${name}.png` });
  await page.emulateMedia({ colorScheme: "dark" });
  await page.reload();
  await ready(page);
  await page.screenshot({ path: `${OUT}/${name}-dark.png` });
  await page.emulateMedia({ colorScheme: "light" });
}

test("capture the app for the public page", async ({ browser }) => {
  test.setTimeout(420_000);
  mkdirSync(OUT, { recursive: true });

  if (process.env.SHOT_TZ) {
    const db = new Client({ connectionString: process.env.E2E_DATABASE_URL });
    await db.connect();
    await db.query(
      `UPDATE user_settings SET timezone = $1
         WHERE user_id = (SELECT id FROM "user" WHERE email = 'demo@ledge.test')`,
      [process.env.SHOT_TZ],
    );
    await db.end();
  }

  const phone = await browser.newContext({
    storageState: AUTH_FILE,
    viewport: PHONE,
    deviceScaleFactor: 3,
    isMobile: true,
    hasTouch: true,
    colorScheme: "light",
    reducedMotion: "reduce",
  });
  const page = await phone.newPage();

  // A journal page for today, so the Journal screen has a mood and words.
  await page.goto("/journal");
  await page.waitForLoadState("networkidle");
  const good = page.getByRole("radio", { name: "Good" });
  await expect(async () => {
    await good.tap();
    await expect(good).toHaveAttribute("aria-checked", "true", { timeout: 2_000 });
  }).toPass({ timeout: 30_000 });
  await page
    .getByRole("textbox", { name: "Today's page" })
    .fill(
      "Paid the rent and called mom. Long walk after work, then cooked dal at home instead of ordering in. Picked my three best projects for the portfolio; writing the pitch is next.",
    );
  await expect(page.getByText(/^Saved /)).toBeVisible({ timeout: 15_000 });
  await page.getByRole("textbox", { name: "Today's page" }).blur();

  // Count money by salary cycle (the seed saves the payday rule but keeps the month view, which the
  // expense tests read).
  await page.goto("/settings/money");
  await page.waitForLoadState("networkidle");
  const cycle = page.getByRole("radiogroup", { name: "Count money by" }).getByRole("radio", {
    name: "Salary cycle",
  });
  await expect(async () => {
    await cycle.tap();
    await expect(cycle).toHaveAttribute("aria-checked", "true", { timeout: 2_000 });
  }).toPass({ timeout: 30_000 });

  // A budget for the cycle, so Home, the Summary and the tour show "safe to spend".
  const budget = page.getByRole("textbox", { name: "Budget per salary cycle" });
  await expect(async () => {
    await budget.click();
    await budget.fill("35000");
    await budget.press("Tab");
    await page.waitForTimeout(1_500);
    await page.reload();
    await expect(budget).toHaveValue("35000", { timeout: 5_000 });
  }).toPass({ timeout: 60_000 });

  // A day that is going well: the overdue tasks the seed leaves (the e2e tests need them) are
  // ticked off, so Today shows what is due today and the Repeating card.
  await page.goto("/today");
  await page.waitForLoadState("networkidle");
  const overdue = page.locator("section[aria-labelledby=overdue-heading]");
  for (const title of [
    "Send monthly invoice",
    "Pay rent",
    "Review pull requests",
    "Write project proposal",
  ]) {
    // Which tasks are overdue depends on the hour the seed ran; tick only the ones that are.
    const box = overdue.getByRole("checkbox", { name: `${title}: mark done` });
    if ((await box.count()) === 0) continue;
    await box.tap();
    await expect(overdue.getByText(title, { exact: true })).toHaveCount(0, { timeout: 10_000 });
  }

  const screens = [
    { name: "home", path: "/" },
    { name: "plans", path: "/plans" },
    { name: "money", path: "/expenses" },
    { name: "journal", path: "/journal" },
  ];
  for (const screen of screens) {
    await page.goto(screen.path);
    await shootBoth(page, `phone-${screen.name}`, tidyPhone);
  }
  await phone.close();

  const laptop = await browser.newContext({
    storageState: AUTH_FILE,
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 2,
    colorScheme: "light",
    reducedMotion: "reduce",
  });
  const desk = await laptop.newPage();

  // Tasks & Plans: the plan's own page (timeline, Up next today, the weeks). An open task would
  // cover it, so none is opened.
  await desk.goto("/tasks");
  await desk
    .getByRole("link", { name: /^Start freelancing/ })
    .first()
    .click();
  await desk.waitForURL(/\/lists\//);
  await expect(desk.getByRole("heading", { name: "Up next today" })).toBeVisible();
  await shootBoth(desk, "laptop-tasks", tidy);

  for (const screen of [
    { name: "money", path: "/expenses" },
    { name: "journal", path: "/journal" },
  ]) {
    await desk.goto(screen.path);
    await shootBoth(desk, `laptop-${screen.name}`, tidy);
  }

  // Ledge Wrapped: the last card's share picture, straight from its canvas (amounts off).
  await desk.goto("/wrapped");
  await tidy(desk);
  const next = desk.getByRole("button", { name: "Next card" });
  while (await next.isEnabled()) {
    await next.click();
    await desk.waitForTimeout(150);
  }
  const canvas = desk.locator("canvas[role=img]");
  await expect(canvas).toBeVisible();
  await desk.waitForTimeout(1_000);
  const dataUrl = await canvas.evaluate((c: HTMLCanvasElement) => c.toDataURL("image/png"));
  writeFileSync(`${OUT}/wrapped-card.png`, Buffer.from(dataUrl.split(",")[1] ?? "", "base64"));
  await laptop.close();
});
