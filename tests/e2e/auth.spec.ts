import { expect, test } from "@playwright/test";
import { markEmailVerified } from "./verify-user";

/**
 * Sign up and sign in (CLAUDE.md §13). These tests start signed out. Each run uses a fresh email,
 * and the sign-in limit (5 a minute) is cleared before the run, so repeated runs are fine.
 */
test.use({ storageState: { cookies: [], origins: [] } });

const PASSWORD = "a-long-test-password";

test("sign up, sign out, and sign in again", async ({ page }) => {
  const email = `e2e-${Date.now()}@ledge.test`;

  // Protected pages send a signed-out visitor to the sign-in page.
  await page.goto("/today");
  await expect(page).toHaveURL(/\/sign-in/);

  // Sign up. A short password is refused with a clear message before anything is sent.
  await page.goto("/sign-up");
  await page.getByLabel("Name").fill("E2E Person");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill("short");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByText("Use at least 10 characters")).toBeVisible();

  await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: "Create account" }).click();
  // New accounts confirm their email first (verify-email.spec.ts); here we confirm it directly.
  await expect(page.getByRole("heading", { name: "Check your inbox" })).toBeVisible();
  await markEmailVerified(email);
  await page.goto("/sign-in");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
  // They then land on Home, which greets them and opens quick add in place.
  await expect(page).toHaveURL(/:\d+\/$/);
  await expect(
    page.getByRole("heading", { level: 1, name: /^Good (morning|afternoon|evening), E2E/ }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Add a task" }).first().click();
  await expect(page.getByRole("dialog", { name: "Add a task" })).toBeVisible();
  await page.keyboard.press("Escape");
  await page.goto("/tasks");
  await expect(page.getByRole("heading", { level: 1, name: "Overview" })).toBeVisible();

  // The new account starts with nothing to do, and no one else's tasks.
  await expect(page.getByText("All caught up.")).toBeVisible();
  await expect(page.getByRole("main").getByText("Pay rent", { exact: true })).toHaveCount(0);

  // Sign out.
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/sign-in/);
  await page.goto("/tasks");
  await expect(page).toHaveURL(/\/sign-in/);

  // A wrong password gets one general message; the right one gets you in.
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill("not-the-password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.locator("form [role=alert]")).toHaveText(
    "That email and password don't match.",
  );

  await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/:\d+\/$/);
  // Home's Log a transaction button opens the expense sheet right there.
  await page.getByRole("button", { name: "Log a transaction" }).first().click();
  await expect(page.getByRole("dialog", { name: "Add expense" })).toBeVisible();
  await expect(page).toHaveURL(/:\d+\/$/);
});

test("an unknown email gets the same message as a wrong password", async ({ page }) => {
  await page.goto("/sign-in");
  await page.getByLabel("Email").fill("nobody-here@ledge.test");
  await page.getByLabel("Password", { exact: true }).fill("whatever-it-is");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.locator("form [role=alert]")).toHaveText(
    "That email and password don't match.",
  );
});
