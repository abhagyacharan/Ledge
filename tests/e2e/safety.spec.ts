import { expect, test, type Page } from "@playwright/test";

/**
 * Phase 5 end-to-end flows (CLAUDE.md §13): quick-add a task and complete it with undo; open a
 * task in the drawer and edit it. Plus the Trash screen and the keyboard shortcuts.
 * Every test creates its own data so none depends on another or on the seed's tasks.
 */

const toast = (page: Page) => page.locator("[data-sonner-toast]").first();

/** Trash with a mouse is a table (screen 6i); phones get a list of rows instead. */
const trashTable = (page: Page) => page.getByRole("table", { name: "Items in Trash" });

async function quickAdd(page: Page, title: string) {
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
}

test("quick-add a task with q, complete it, and undo", async ({ page }) => {
  await page.goto("/all");
  await expect(page.getByRole("heading", { level: 1, name: "Tasks" })).toBeVisible();

  await quickAdd(page, "Undo me");
  const checkbox = page.getByRole("checkbox", { name: "Undo me: mark done" });
  await expect(checkbox).toBeVisible();

  await checkbox.click();
  await expect(toast(page)).toContainText('Completed "Undo me"');

  await toast(page).getByRole("button", { name: "Undo" }).click();
  // Back to open: the checkbox offers "mark done" again.
  await expect(page.getByRole("checkbox", { name: "Undo me: mark done" })).toBeVisible();
  await expect(page.getByRole("checkbox", { name: "Undo me: mark done" })).toHaveAttribute(
    "aria-checked",
    "false",
  );
});

test("undo pressed the moment the message appears still unticks the task", async ({ page }) => {
  await page.goto("/all");
  await quickAdd(page, "Undo me fast");
  const checkbox = page.getByRole("checkbox", { name: "Undo me fast: mark done" });
  await expect(checkbox).toBeVisible();

  // Press Undo from inside the page, before the refreshed list can arrive.
  await page.evaluate(() => {
    const look = new MutationObserver(() => {
      const shown = [...document.querySelectorAll("[data-sonner-toast]")].find((t) =>
        t.textContent?.includes('Completed "Undo me fast"'),
      );
      const undo = shown?.querySelector<HTMLElement>("button[data-action], button[data-button]");
      if (!undo) return;
      look.disconnect();
      document.body.dataset.undone = "yes";
      undo.click();
    });
    look.observe(document.body, { childList: true, subtree: true });
  });
  await checkbox.click();
  await expect(page.locator("body")).toHaveAttribute("data-undone", "yes");
  await expect(checkbox).toHaveAttribute("aria-checked", "false");
  await page.waitForLoadState("networkidle");
  await expect(checkbox).toHaveAttribute("aria-checked", "false");
});

test("a task opens and closes at once, without waiting for the server", async ({ page }) => {
  await page.goto("/all");
  await quickAdd(page, "Open me at once");
  const link = page.getByRole("link", { name: /^Open me at once/ });
  await expect(link).toBeVisible();
  await page.waitForLoadState("networkidle");

  // Hold back every page the server sends from now on.
  let hold = true;
  const held: (() => void)[] = [];
  await page.route(
    (url) => url.searchParams.has("_rsc"),
    async (route) => {
      if (hold) await new Promise<void>((release) => held.push(release));
      await route.continue().catch(() => undefined);
    },
  );
  const letGo = () => {
    hold = false;
    for (const release of held.splice(0)) release();
  };

  const dialog = page.getByRole("dialog");
  const title = dialog.getByLabel("Title", { exact: true });
  await link.click();
  await expect(title).toHaveValue("Open me at once");
  await expect(page).toHaveURL(/[?&]task=[0-9a-f-]{36}/);

  // Back closes it, still with no answer from the server, and stays on the list.
  await page.goBack();
  await expect(dialog).toHaveCount(0);
  await expect(page).toHaveURL(/\/all$/);

  // Words typed before the full details arrive are still there, and saved, afterwards.
  await link.click();
  await title.fill("Typed early");
  letGo();
  await page.waitForLoadState("networkidle");
  await expect(title).toHaveValue("Typed early");
  await title.press("Tab");
  await expect(dialog.getByRole("status")).toHaveText(/^Saved \d/);

  // Closing does not wait either, and Escape in a field saves it first.
  const notes = dialog.getByLabel("Notes", { exact: true });
  await notes.fill("Saved by closing");
  await expect.poll(() => page.url()).toContain("task=");
  hold = true;
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  letGo();
  await expect(page).toHaveURL(/\/all$/);
  await page.getByRole("link", { name: /^Typed early/ }).click();
  await expect(notes).toHaveValue("Saved by closing");
});

test("open a task in the drawer, edit it, and the changes are saved", async ({ page }) => {
  await page.goto("/all");
  await quickAdd(page, "Edit me");

  await page.getByRole("link", { name: /^Edit me/ }).click();
  await expect(page).toHaveURL(/[?&]task=[0-9a-f-]{36}/);
  // By name: the sheet it was added in may still be sliding away.
  const dialog = page.getByRole("dialog", { name: "Task details" });
  await expect(dialog).toBeVisible();

  // Title saves when you leave the box.
  const title = dialog.getByLabel("Title", { exact: true });
  await title.fill("Edited title");
  await title.press("Tab");
  await expect(dialog.getByRole("status")).toHaveText(/^Saved/);

  // Notes save on blur too.
  await dialog.getByLabel("Notes").fill("Some notes");
  await dialog.getByLabel("Notes").blur();

  // A picker saves at once.
  await dialog
    .getByRole("radiogroup", { name: "Priority" })
    .getByRole("radio", { name: "High" })
    .click();
  await expect(dialog.getByRole("status")).toHaveText(/^Saved/);

  // Everything is still there after a reload, with the drawer open at the same address.
  await page.reload();
  const again = page.getByRole("dialog");
  await expect(again.getByLabel("Title", { exact: true })).toHaveValue("Edited title");
  await expect(again.getByLabel("Notes")).toHaveValue("Some notes");
  await expect(
    again.getByRole("radiogroup", { name: "Priority" }).getByRole("radio", { name: "High" }),
  ).toHaveAttribute("aria-checked", "true");
});

test("a deleted task can be undone, then restored or erased from the Trash screen", async ({
  page,
}) => {
  await page.goto("/all");
  await quickAdd(page, "Trash me");
  await page.getByRole("link", { name: /^Trash me/ }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete", exact: true }).click();

  // Undo straight away: it comes back.
  await expect(toast(page)).toContainText("Task moved to Trash");
  await toast(page).getByRole("button", { name: "Undo" }).click();
  await expect(page.getByRole("link", { name: /^Trash me/ })).toBeVisible();

  // Delete it again and find it on the Trash screen.
  await page.getByRole("link", { name: /^Trash me/ }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete", exact: true }).click();
  await page.goto("/trash");
  await expect(trashTable(page).getByText("Trash me")).toBeVisible();
  // The table says when each item goes for good ("8 Jan"), under its own column.
  await expect(
    trashTable(page).getByRole("columnheader", { name: "Removed for good" }),
  ).toBeVisible();
  await expect(trashTable(page).getByRole("row", { name: /Trash me/ })).toContainText(
    /\d{1,2} [A-Z][a-z]{2}/,
  );

  // Restore it, then delete it for good (with a confirmation).
  await page.getByRole("button", { name: "Restore Trash me" }).click();
  await expect(page.getByRole("button", { name: "Restore Trash me" })).toHaveCount(0);
  await page.goto("/all");
  await expect(page.getByRole("link", { name: /^Trash me/ })).toBeVisible();

  await page.getByRole("link", { name: /^Trash me/ }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete", exact: true }).click();
  await page.goto("/trash");
  await page.getByRole("button", { name: "Delete forever: Trash me" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Delete forever" }).click();
  await expect(page.getByRole("button", { name: "Delete forever: Trash me" })).toHaveCount(0);
});

test("seeded Trash item can be restored", async ({ page }) => {
  await page.goto("/trash");
  await expect(trashTable(page).getByText("Old idea (in Trash)")).toBeVisible();
  await page.getByRole("button", { name: "Restore Old idea (in Trash)" }).click();
  await expect(page.getByRole("button", { name: "Restore Old idea (in Trash)" })).toHaveCount(0);
  await page.goto("/all");
  await expect(page.getByRole("link", { name: /^Old idea \(in Trash\)/ })).toBeVisible();
});

test("keyboard shortcuts: ?, j and k, x, e, Ctrl+K and /", async ({ page }) => {
  // Own list with two tasks, so nothing depends on the seed.
  await page.goto("/all");
  await page.getByRole("button", { name: "New list" }).first().click();
  await page.getByLabel("Name", { exact: true }).fill("Keys list");
  await page.getByRole("button", { name: "Create list" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Keys list" })).toBeVisible();
  const add = page.getByRole("textbox", { name: "Add to Keys list" });
  for (const title of ["Key A", "Key B"]) {
    await add.fill(title);
    await add.press("Enter");
    await expect(page.getByRole("link", { name: new RegExp(`^${title}`) })).toBeVisible();
  }
  await page.locator("body").click({ position: { x: 5, y: 300 } });

  // ? shows the help.
  await page.keyboard.press("?");
  await expect(page.getByRole("dialog", { name: "Keyboard shortcuts" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);

  // j moves down, k moves up.
  await page.keyboard.press("j");
  await expect(page.getByRole("link", { name: /^Key A/ })).toBeFocused();
  await page.keyboard.press("j");
  await expect(page.getByRole("link", { name: /^Key B/ })).toBeFocused();
  await page.keyboard.press("k");
  await expect(page.getByRole("link", { name: /^Key A/ })).toBeFocused();

  // x ticks the selected task.
  await page.keyboard.press("j");
  await page.keyboard.press("x");
  await expect(toast(page)).toContainText('Completed "Key B"');
  await page.waitForLoadState("networkidle"); // the list refreshes after the save; focus before that is lost

  // e opens the selected task with the title ready to edit; Escape closes the drawer.
  await page.getByRole("link", { name: /^Key A/ }).focus();
  await page.keyboard.press("e");
  await expect(page.getByRole("dialog").getByLabel("Title", { exact: true })).toBeFocused();
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);

  // Ctrl+K opens the palette; typing filters; Enter jumps.
  await page.locator("body").click({ position: { x: 5, y: 300 } });
  await page.keyboard.press("Control+k");
  const palette = page.getByRole("dialog", { name: "Command palette" });
  await expect(palette).toBeVisible();
  await page.keyboard.type("upcoming");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/upcoming/);

  // The palette can also jump to a list.
  await page.locator("body").click({ position: { x: 5, y: 300 } });
  await page.keyboard.press("Control+k");
  await expect(page.getByRole("dialog", { name: "Command palette" })).toBeVisible();
  await page.keyboard.type("Keys list");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { level: 1, name: "Keys list" })).toBeVisible();

  // / goes to the search page with its box ready.
  await page.locator("body").click({ position: { x: 5, y: 300 } });
  await page.keyboard.press("/");
  await expect(page).toHaveURL(/\/search/);
  await expect(page.getByRole("searchbox", { name: "Search everything" })).toBeFocused();
});

test("quick add understands a sentence: date, time, list and priority", async ({ page }) => {
  await page.goto("/all");
  await page.keyboard.press("q");
  const input = page.getByLabel("Task", { exact: true });
  await input.fill("NL pay rent tomorrow 5pm #home p1");

  // The chips show what was understood, and the words leave the title.
  const chips = page.getByRole("list", { name: "Understood from your text" });
  await expect(chips).toContainText("Tomorrow, 5:00 pm");
  await expect(chips).toContainText("List: Home");
  await expect(chips).toContainText("Priority: High");

  // A removed chip puts its words back into the task and stops applying.
  await chips.getByRole("button", { name: "Remove Priority: High" }).click();
  await expect(chips).not.toContainText("Priority: High");

  await input.press("Enter");
  await expect(
    page
      .getByRole("status")
      .filter({ hasText: /to Home, due tomorrow, 5:00 pm/ })
      .first(),
  ).toBeVisible();
  await page.keyboard.press("Escape");

  // It is in the Home list with its date, and the title is clean (and keeps "p1").
  await page.goto("/upcoming");
  const row = page.getByRole("link", { name: /^NL pay rent p1/ });
  await expect(row).toBeVisible();
  await expect(row).toContainText("5:00 pm");
  await expect(row).toContainText("Home");
});

test("quick add has every task field: date, priority, notes and repeat", async ({ page }) => {
  await page.goto("/all");
  await page.keyboard.press("q");
  const dialog = page.getByRole("dialog", { name: "Add a task" });
  await dialog.getByLabel("Task", { exact: true }).fill("Full form task");
  // Date, Time and Reminder are chips in the sheet's body (docs/specs/reminders.md §3).
  await dialog.getByRole("button", { name: /^Date:/ }).click();
  // A quick choice closes the date picker straight away (docs/design/new-design.md screen 2e).
  await page.getByRole("button", { name: /^Tomorrow/ }).click();
  await expect(dialog.getByRole("button", { name: /^Date: Tomorrow/ })).toBeVisible();
  await expect(dialog.getByRole("button", { name: /^Time:/ })).toBeVisible();
  await dialog.getByRole("button", { name: "More options" }).click();
  await dialog.getByRole("radio", { name: "High" }).check();
  await dialog.getByLabel("Notes").fill("Written in quick add");
  await dialog
    .getByRole("radiogroup", { name: "How often" })
    .getByRole("radio", { name: "Weekly" })
    .click();
  await expect(dialog.getByText(/^Every week on /)).toBeVisible();
  await dialog.getByRole("button", { name: "Save and add another" }).click();
  await expect(
    page
      .getByRole("status")
      .filter({ hasText: /^Added / })
      .first(),
  ).toBeVisible();
  await page.keyboard.press("Escape");

  // Everything arrived on the task.
  await page.getByRole("link", { name: /^Full form task/ }).click();
  const drawer = page.getByRole("dialog");
  await expect(
    drawer.getByRole("radiogroup", { name: "Priority" }).getByRole("radio", { name: "High" }),
  ).toHaveAttribute("aria-checked", "true");
  await expect(drawer.getByLabel("Notes")).toHaveValue("Written in quick add");
  // The drawer names the day ("Thu 10 Dec") rather than saying Tomorrow.
  const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
  const dayMonth = new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    timeZone: "Asia/Kolkata",
  }).format(tomorrow);
  await expect(drawer.getByRole("button", { name: /^Due date: / })).toContainText(dayMonth);
  await expect(drawer.getByText(/^Every week on /)).toBeVisible();
});

test("the inline add field takes the next task without waiting for the last one", async ({
  page,
}) => {
  await page.goto("/all");
  await page.getByRole("button", { name: "New list" }).first().click();
  await page.getByLabel("Name", { exact: true }).fill("Fast list");
  await page.getByRole("button", { name: "Create list" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Fast list" })).toBeVisible();
  await page.waitForLoadState("networkidle");

  // Hold back every save, and make the third one fail.
  let sent = 0;
  let letGo = () => {};
  const released = new Promise<void>((resolve) => (letGo = resolve));
  await page.route("**/lists/*", async (route) => {
    if (route.request().method() !== "POST") return route.continue();
    sent += 1;
    const fails = sent === 3;
    await released;
    await (fails ? route.abort() : route.continue());
  });

  const add = page.getByRole("textbox", { name: "Add to Fast list" });
  await add.click();
  for (const title of ["First quick", "Second quick", "Third quick"]) {
    await page.keyboard.type(title);
    await page.keyboard.press("Enter");
    await expect(add).toHaveValue("");
    await expect(add).toBeFocused();
    await expect(page.getByText(title, { exact: true })).toBeVisible();
  }
  letGo();

  // The first two are in the list, in order. The third comes back to the field to try again.
  await expect(page.getByRole("link", { name: /quick$/ })).toHaveText([
    "First quick",
    "Second quick",
  ]);
  await expect(add).toHaveValue("Third quick");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("link", { name: /^Third quick/ })).toBeVisible();
});

test("the inline add field opens the full form with what was typed", async ({ page }) => {
  await page.goto("/all");
  await page
    .getByRole("textbox", { name: /^Add a task/ })
    .first()
    .fill("From the inline field");
  await page
    .getByRole("button", { name: /More options: open the full form/ })
    .first()
    .click();
  const dialog = page.getByRole("dialog", { name: "Add a task" });
  await expect(dialog.getByLabel("Task", { exact: true })).toHaveValue("From the inline field");
  await expect(dialog.getByRole("radiogroup", { name: "Priority" })).toBeVisible();
  await expect(dialog.getByLabel("Notes")).toBeVisible();
});

test("a shortcut works while the last sheet is still sliding away", async ({ page }) => {
  await page.goto("/tasks");
  await page.keyboard.press("q");
  const sheet = page.getByRole("dialog", { name: "Add a task" });
  await expect(sheet).toBeVisible();

  // Press q the moment the sheet starts to close, which a person (or a slow machine) can do too.
  await page.evaluate(() => {
    const observer = new MutationObserver(() => {
      if (!document.querySelector("[role=dialog][data-closed]")) return;
      observer.disconnect();
      document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "q", bubbles: true }));
      document.body.dataset.pressed = "true";
    });
    observer.observe(document.body, { subtree: true, childList: true, attributes: true });
  });
  await page.keyboard.press("Escape");
  await expect(page.locator("body[data-pressed]")).toBeAttached();
  // An open one: the sheet that is leaving is still on the page for a moment.
  await expect(page.locator("[role=dialog]:not([data-closed])")).toBeVisible();
  await expect(sheet).toBeVisible();
});
