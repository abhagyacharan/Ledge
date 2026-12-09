import { expect, test as setup } from "@playwright/test";
import { AUTH_FILE } from "./constants";

/** Signs in once as the seeded demo user and saves the session for the other tests. */
setup("sign in as the demo user", async ({ page }) => {
  setup.setTimeout(120_000);
  // The dev server compiles each route on first use. Warm up the ones sign-in needs so the first
  // click is not lost to a slow compile or a hot reload.
  await page.request.get("/api/auth/get-session");
  await page.goto("/sign-in", { waitUntil: "networkidle" });

  await expect(async () => {
    await page.goto("/sign-in", { waitUntil: "networkidle" });
    await page.getByLabel("Email").fill("demo@ledge.test");
    await page.getByLabel("Password", { exact: true }).fill("demo-password-123");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page).toHaveURL(/:\d+\/$/, { timeout: 20_000 });
  }).toPass({ timeout: 90_000, intervals: [2_000] });

  // Home offers to turn reminders on in a sheet, once per device (notification-prompt.tsx). Answer
  // "Not now" for the saved session, so the sheet never lands on top of another test's page.
  await page.evaluate(() => window.localStorage.setItem("ledge-push-asked", String(Date.now())));

  await page.context().storageState({ path: AUTH_FILE });
});
