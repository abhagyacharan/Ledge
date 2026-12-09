import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { useTheme } from "./theme";

/** The public site (src/app/(site)): /welcome, which signed-out visitors see at /, and /install. */
test.use({ storageState: { cookies: [], origins: [] } });

const HEADLINE = "Your day and your money, in one calm place.";

async function axeReport(page: Page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  return violations.map(
    (v) =>
      `${v.id}: ${v.help}\n    ${v.nodes
        .slice(0, 3)
        .map((n) => n.target.join(" "))
        .join("\n    ")}`,
  );
}

test("signed-out visitors see the public page at /", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL(/:\d+\/$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(HEADLINE);

  // The product tour switches between Tasks & Plans, Money and Journal.
  const tour = page.getByRole("tablist", { name: "Product tour" });
  await tour.getByRole("tab", { name: "Money" }).click();
  await expect(tour.getByRole("tab", { name: "Money" })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("heading", { name: /Know what's safe to spend/ })).toBeVisible();

  // The Type demo uses the app's quick-add parser; a chip can be removed.
  await page
    .getByRole("tablist", { name: "Input method" })
    .getByRole("tab", { name: "Type" })
    .click();
  await page.getByRole("button", { name: "Send invoice" }).click();
  await expect(page.getByText("Priority: High")).toBeVisible();
  await page.getByRole("button", { name: "Remove Priority: High" }).click();
  await expect(page.getByText("Priority: High")).toHaveCount(0);

  // Sign in goes to the real sign-in page.
  await page.getByRole("link", { name: "Sign in", exact: true }).first().click();
  await expect(page).toHaveURL(/\/sign-in/);
});

/** The page's background in each theme (site.css). */
const CANVAS = { light: "rgb(238, 240, 236)", dark: "rgb(11, 13, 12)" } as const;

test("the site opens dark, and the nav's button switches it to light and back", async ({
  page,
}) => {
  // Dark is the default even on a light device (decision 2026-12-07).
  await page.emulateMedia({ colorScheme: "light", reducedMotion: "reduce" });
  await page.goto("/welcome");
  const lg = page.locator(".lg");
  const button = page.getByRole("button", { name: "Dark mode" });
  await expect(lg).toHaveCSS("background-color", CANVAS.dark);
  await expect(button).toHaveAttribute("aria-pressed", "true");
  await button.click();
  await expect(button).toHaveAttribute("aria-pressed", "false");
  await expect(lg).toHaveCSS("background-color", CANVAS.light);
  // The choice is kept: the next page opens light too.
  await page.goto("/install");
  await expect(page.locator(".lg")).toHaveCSS("background-color", CANVAS.light);
  await page.getByRole("button", { name: "Dark mode" }).click();
  await expect(page.locator(".lg")).toHaveCSS("background-color", CANVAS.dark);
});

for (const path of ["/welcome", "/install"]) {
  for (const scheme of ["light", "dark"] as const) {
    test(`${path} in ${scheme} is accessible`, async ({ page }) => {
      // Reduced motion shows every section in its final state, so axe sees a still page.
      await useTheme(page, scheme);
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.goto(path);
      await page.waitForLoadState("networkidle");
      // The site follows the app's theme (the visitor's choice, else dark).
      await expect(page.locator(".lg")).toHaveCSS("background-color", CANVAS[scheme]);
      const report = await axeReport(page);
      expect(report, report.join("\n")).toEqual([]);
    });
  }
}

test("sign-in and sign-up point first-time visitors to the public page", async ({ page }) => {
  for (const path of ["/sign-in", "/sign-up"]) {
    await page.goto(path);
    await page.getByRole("link", { name: "See what Ledge does" }).click();
    await expect(page).toHaveURL(/\/welcome$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(HEADLINE);
  }
});

test("one FAQ answer is open at a time", async ({ page }) => {
  await page.goto("/welcome");
  const first = page.getByRole("button", { name: "Who is Ledge for?" });
  const other = page.getByRole("button", { name: "Who can see my data?" });
  await expect(first).toHaveAttribute("aria-expanded", "true");
  await other.click();
  await expect(other).toHaveAttribute("aria-expanded", "true");
  await expect(first).toHaveAttribute("aria-expanded", "false");
  await other.click();
  await expect(other).toHaveAttribute("aria-expanded", "false");
});

test("the nav: clear at the top, a hairline once scrolled, hidden on the way down", async ({
  page,
}) => {
  await page.goto("/welcome");
  const wrap = page.locator(".navwrap");
  const bar = page.locator(".nbar");
  await expect(bar).not.toContainClass("scrolled");
  // Down past the hero: the bar hides.
  for (let i = 0; i < 8; i++) await page.mouse.wheel(0, 300);
  await expect(wrap).toContainClass("hide");
  // A small scroll up brings it back, with its hairline.
  await page.mouse.wheel(0, -120);
  await expect(wrap).not.toContainClass("hide");
  await expect(bar).toContainClass("scrolled");
  // Its links jump to the sections.
  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "FAQ" }).click();
  await expect(page).toHaveURL(/#faq$/);
});

test("/install shows the steps for the chosen phone and remembers the choice", async ({ page }) => {
  await page.goto("/install");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Ledge on your home screen. Thirty seconds.",
  );
  const phones = page.getByRole("tablist", { name: "Your phone" });
  // A desktop browser is not an iPhone, so Android comes first.
  await expect(phones.getByRole("tab", { name: "Android" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await phones.getByRole("tab", { name: "iPhone" }).click();
  const ios = page.getByRole("tabpanel", { name: "iPhone" });
  await expect(ios.getByRole("button", { name: /Tap Share/ })).toBeVisible();
  await ios.getByRole("button", { name: /Tap Add to Home Screen/ }).click();
  await expect(ios.getByText("Step 3 of 5").first()).toBeVisible();
  await expect(ios.getByRole("img", { name: /iPhone, step 3/ })).toBeVisible();

  await page.reload();
  await expect(phones.getByRole("tab", { name: "iPhone" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
});
