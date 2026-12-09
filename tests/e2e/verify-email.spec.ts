import { expect, test } from "@playwright/test";
import { markEmailVerified } from "./verify-user";

/**
 * Email verification (docs/specs/going-public.md §4). The e2e server is a separate process, so the
 * emailed link cannot be read here: opening it is covered by tests/integration/verify-email.test.ts,
 * and this spec confirms the address straight in the database.
 */
test.use({ storageState: { cookies: [], origins: [] } });

const PASSWORD = "a-long-test-password";

test("sign up shows Check your inbox, sign-in waits for the link, then lets you in", async ({
  page,
}) => {
  const email = `verify-${Date.now()}@ledge.test`;

  await page.goto("/sign-up");
  // The terms line links to the legal pages.
  await expect(page.getByRole("link", { name: "Terms" })).toHaveAttribute("href", "/terms");
  await expect(page.getByRole("link", { name: "Privacy policy" })).toHaveAttribute(
    "href",
    "/privacy",
  );
  await page.getByLabel("Name").fill("Verify Person");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: "Create account" }).click();

  // No session yet: the page asks for the link instead of entering the app.
  await expect(page.getByRole("heading", { name: "Check your inbox" })).toBeVisible();
  await expect(page.getByText(email)).toBeVisible();
  await expect(page.getByRole("button", { name: "Send the link again" })).toBeVisible();
  await page.goto("/today");
  await expect(page).toHaveURL(/\/sign-in/);

  // Signing in unverified is refused with a clear message and a resend.
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByText("Confirm your email first.")).toBeVisible();
  await page.getByRole("button", { name: "Send the link again" }).click();
  await expect(page.getByText(/Sent\. Check your inbox/)).toBeVisible();

  // After the link is opened, sign-in works and lands on Home.
  await markEmailVerified(email);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(/:\d+\/$/);
  await expect(
    page.getByRole("heading", { level: 1, name: /^Good (morning|afternoon|evening), Verify/ }),
  ).toBeVisible();
});

test("an expired or invalid link explains itself on the sign-in page", async ({ page }) => {
  await page.goto("/sign-in?error=TOKEN_EXPIRED");
  await expect(page.getByRole("alert").filter({ hasText: "expired" })).toBeVisible();
  await page.goto("/sign-in?error=INVALID_TOKEN");
  await expect(page.getByRole("alert").filter({ hasText: "isn't valid" })).toBeVisible();
});
