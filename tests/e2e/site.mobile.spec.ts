import { expect, test, type Page } from "@playwright/test";

/** The public site on a phone: nothing scrolls sideways, the menu and the switches work. */
test.use({ storageState: { cookies: [], origins: [] } });

async function sideways(page: Page) {
  return page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
}

test("the public page fits a phone and its controls work", async ({ page }) => {
  await page.goto("/welcome");
  await page.waitForLoadState("networkidle");
  expect(await sideways(page)).toBeLessThanOrEqual(0);

  // The links fold into a menu sheet.
  await page.getByRole("button", { name: "Menu" }).click();
  const sheet = page.getByRole("navigation", { name: "Menu" });
  await expect(sheet.getByRole("link", { name: "FAQ" })).toBeVisible();
  await page.getByRole("button", { name: "Close menu" }).click();
  await expect(sheet.getByRole("link", { name: "FAQ" })).toBeHidden();

  // Before / With shows one card at a time.
  const compare = page.getByRole("tablist", { name: "Compare" });
  await compare.getByRole("tab", { name: "With Ledge" }).click();
  await expect(page.locator("#bw-with")).toContainClass("on");
  await expect(page.locator("#bw-before")).not.toContainClass("on");
});

test("/install fits a phone and its step cards move with Next and Back", async ({ page }) => {
  await page.goto("/install");
  await page.waitForLoadState("networkidle");
  expect(await sideways(page)).toBeLessThanOrEqual(0);

  // The Pixel is an Android phone, so its steps come first.
  const pane = page.getByRole("tabpanel", { name: "Android" });
  await expect(pane.getByText("Open Ledge in Chrome").last()).toBeVisible();
  await pane.getByRole("button", { name: "Next" }).click();
  await expect(pane.getByText("Step 2 of 5").filter({ visible: true }).first()).toBeVisible();
  await expect(
    pane.getByText("Scroll the menu down").filter({ visible: true }).first(),
  ).toBeVisible();
  await expect(pane.getByRole("img", { name: /Android, step 2/ })).toBeVisible();
  await pane.getByRole("button", { name: "Previous step" }).click();
  await expect(pane.getByRole("img", { name: /Android, step 1/ })).toBeVisible();
});
