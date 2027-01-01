import { expect, test, type Page } from "@playwright/test";

/**
 * Repeating tasks (CLAUDE.md §6.2, P1): make a task repeat from the drawer, complete it (a finished
 * copy goes to Completed and the task moves to its next date), undo, and set a custom repeat.
 * The drawer's Repeat row opens its editor in a popover (docs/design/new-design.md screen 2f).
 */

const toast = (page: Page) => page.locator("[data-sonner-toast]").first();

/** The task drawer (its Details card tells it apart from the popovers it opens). */
const drawer = (page: Page) =>
  page.getByRole("dialog").filter({ has: page.getByRole("region", { name: "Details" }) });

/** The Repeat popover. */
const repeatEditor = (page: Page) =>
  page.getByRole("dialog").filter({ has: page.getByRole("radiogroup", { name: "How often" }) });

async function openRepeat(page: Page) {
  await drawer(page)
    .getByRole("button", { name: /^Repeat: / })
    .click();
  await expect(repeatEditor(page)).toBeVisible();
  return repeatEditor(page);
}

async function addTask(page: Page, title: string) {
  await page.keyboard.press("q");
  await page.getByLabel("Task", { exact: true }).fill(title);
  await page.keyboard.press("Enter");
  await expect(
    page
      .getByRole("status")
      .filter({ hasText: /^Added / })
      .first(),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
}

test("a weekly task moves on when completed, keeps a copy in Completed, and undo puts it back", async ({
  page,
}) => {
  await page.goto("/all");
  await addTask(page, "E2E repeater");

  // Open it and make it repeat every week, starting today.
  await page.getByRole("link", { name: /^E2E repeater/ }).click();
  await expect(drawer(page)).toBeVisible();
  await drawer(page)
    .getByRole("button", { name: /^Due date:/ })
    .click();
  // A quick choice says its weekday too ("Today Wed").
  await page.getByRole("button", { name: /^Today/ }).click();
  await expect(drawer(page).getByRole("button", { name: /^Due date: Today/ })).toBeVisible();
  const repeat = await openRepeat(page);
  await repeat.getByRole("radio", { name: "Weekly" }).click();
  await expect(repeat.getByText(/^Every week on /)).toBeVisible();
  await page.keyboard.press("Escape"); // close the Repeat popover
  await expect(repeatEditor(page)).toHaveCount(0);
  await expect(drawer(page).getByRole("button", { name: /^Repeat: Every week on / })).toBeVisible();
  await expect(drawer(page).getByRole("status")).toHaveText(/^Saved/);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);

  // The row says it repeats (the All tasks table has a column for the date and repeat).
  const row = page
    .getByRole("row")
    .filter({ has: page.getByRole("link", { name: /^E2E repeater/ }) });
  await expect(row).toContainText("Every week on");
  await expect(row).toContainText("Today");

  // Completing it does not finish it: it moves to next week, and a toast says so.
  await page.getByRole("checkbox", { name: "E2E repeater: mark done" }).click();
  await expect(toast(page)).toContainText('Done "E2E repeater". Next:');
  await expect(row).not.toContainText("Today");
  // Not ticked: it waits for next week, and can't be ticked ahead of its day.
  await expect(page.getByRole("checkbox", { name: /^E2E repeater: mark/ })).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "E2E repeater: repeats, not due yet" }),
  ).toBeVisible();

  // Undo puts the date back and removes the copy.
  await toast(page).getByRole("button", { name: "Undo" }).click();
  await expect(row).toContainText("Today");
  await expect(page.getByRole("checkbox", { name: "E2E repeater: mark done" })).toHaveAttribute(
    "aria-checked",
    "false",
  );
  await page.goto("/completed");
  await expect(page.getByRole("link", { name: /^E2E repeater/ })).toHaveCount(0);

  // Complete it for real: now Completed has the finished copy.
  await page.goto("/all");
  await page.getByRole("checkbox", { name: "E2E repeater: mark done" }).click();
  await expect(toast(page)).toContainText('Done "E2E repeater"');
  await page.goto("/completed");
  await expect(page.getByRole("link", { name: /^E2E repeater/ })).toBeVisible();
});

test("the Repeat box stays open while its changes are being saved", async ({ page }) => {
  await page.goto("/all");
  // The details are fetched in the background, before anyone opens a task.
  await page.waitForFunction(() =>
    performance.getEntriesByType("resource").some((r) => r.name.includes("task-drawer-body")),
  );
  await page.waitForLoadState("networkidle");
  await page.keyboard.press("q");
  await page.getByLabel("Task", { exact: true }).fill("E2E slow repeat");
  await page.keyboard.press("Enter");
  await expect(
    page
      .getByRole("status")
      .filter({ hasText: /^Added / })
      .first(),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);

  await page.getByRole("link", { name: /^E2E slow repeat/ }).click();
  await expect(drawer(page).getByRole("button", { name: "Close task" })).toBeFocused();

  // Slow saves: they finish while the box is still in use.
  await page.route("**/all*", async (route) => {
    if (route.request().method() === "POST") await new Promise((r) => setTimeout(r, 700));
    await route.continue();
  });
  const repeat = await openRepeat(page);
  await repeat.getByRole("radio", { name: "Weekly" }).click();
  await repeat.getByRole("radio", { name: /^Every N/ }).click();
  const every = repeat.getByLabel("Every", { exact: true });
  await every.fill("3");
  await every.press("Enter");
  await expect(repeat.getByText(/^Every 3 weeks on /)).toBeVisible();
  await expect(drawer(page).getByRole("status")).toHaveText("Saving…");
  await expect(drawer(page).getByRole("status")).toHaveText(/^Saved/);
  await expect(every).toBeFocused();
  await expect(repeat).toBeVisible();
});

test("a box opened the moment another one has closed stays open", async ({ page }) => {
  await page.goto("/all");
  await addTask(page, "E2E quick boxes");
  await page.getByRole("link", { name: /^E2E quick boxes/ }).click();
  const due = drawer(page).getByRole("button", { name: /^Due date:/ });
  await due.click();
  await expect(page.getByRole("button", { name: /^Today/ })).toBeVisible();

  // Press Repeat in the instant the date box leaves the page: too short for a real click to hit.
  await page.evaluate(() => {
    const box = document.querySelector("[data-slot=popover-content]");
    const repeat = document.querySelector<HTMLElement>('button[aria-label^="Repeat:"]');
    new MutationObserver((_, watcher) => {
      if (box?.isConnected) return;
      watcher.disconnect();
      repeat?.focus();
      repeat?.click();
    }).observe(document.body, { childList: true, subtree: true });
  });
  await page.getByRole("button", { name: /^Today/ }).click();
  await expect(repeatEditor(page)).toBeVisible();
  // Long enough for the focus to have been taken back, and the box to have faded out.
  await page.waitForTimeout(600);
  await expect(repeatEditor(page)).toBeVisible();

  // Closed the normal way, a box still gives the focus back to its button.
  await page.keyboard.press("Escape");
  await expect(repeatEditor(page)).toHaveCount(0);
  await expect(drawer(page).getByRole("button", { name: /^Repeat:/ })).toBeFocused();
});

test("a custom repeat: every 2 weeks on chosen weekdays, counted from when it is finished", async ({
  page,
}) => {
  await page.goto("/all");
  await addTask(page, "E2E custom repeat");
  await page.getByRole("link", { name: /^E2E custom repeat/ }).click();
  await expect(drawer(page)).toBeVisible();

  // Turning a repeat on gives a task with no date today's date.
  let repeat = await openRepeat(page);
  await repeat.getByRole("radio", { name: "Weekly" }).click();
  await expect(repeat.getByText(/^Every week on /)).toBeVisible();
  await expect(drawer(page).getByRole("button", { name: /^Due date: Today/ })).toBeVisible();

  // "Every N…" swaps in a number: every 2 weeks.
  await repeat.getByRole("radio", { name: /^Every N/ }).click();
  const every = repeat.getByLabel("Every", { exact: true });
  await every.fill("2");
  await every.press("Enter");
  await expect(repeat.getByText(/^Every 2 weeks on /)).toBeVisible();
  await expect(
    repeat.getByRole("radiogroup", { name: "Unit" }).getByRole("radio", { name: "weeks" }),
  ).toHaveAttribute("aria-checked", "true");

  // Add Monday and Friday. Today's weekday is already on, and pressing it would turn it off.
  const days = repeat.getByRole("group", { name: "Repeat on" });
  for (const name of ["Monday", "Friday"]) {
    const day = days.getByRole("button", { name });
    if ((await day.getAttribute("aria-pressed")) !== "true") await day.click();
    await expect(day).toHaveAttribute("aria-pressed", "true");
  }

  await repeat
    .getByRole("radiogroup", { name: "Next one counts from" })
    .getByRole("radio", { name: "When I complete it" })
    .click();
  await expect(repeat.getByText(/^Every 2 weeks after you finish it/)).toBeVisible();

  // It is all saved: same after a reload. (Wait for every save to finish first: the Saved label
  // can still be showing from an earlier change.)
  await page.waitForLoadState("networkidle");
  await expect(drawer(page).getByRole("status")).toHaveText(/^Saved/);
  await page.reload();
  await expect(
    drawer(page).getByRole("button", { name: /^Repeat: Every 2 weeks after you finish it/ }),
  ).toBeVisible();
  repeat = await openRepeat(page);
  await expect(repeat.getByLabel("Every", { exact: true })).toHaveValue("2");

  // Tapping the chosen chip again stops the repeat and removes the extra controls.
  await repeat.getByRole("radio", { name: /^Every N/ }).click();
  await expect(repeat.getByText("Does not repeat. Pick how often.")).toBeVisible();
  await expect(repeat.getByLabel("Every", { exact: true })).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(
    drawer(page).getByRole("button", { name: /^Repeat: Does not repeat/ }),
  ).toBeVisible();
});
