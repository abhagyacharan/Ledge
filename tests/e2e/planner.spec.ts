import { expect, test } from "@playwright/test";

/**
 * Making a plan (docs/specs/plans-module.md §2b, §2c). The e2e server runs with VOICE_FAKE=1, so the
 * questions, the follow-up and the plan come from built-in rules, never from Groq. Goal, basics,
 * all four question kinds, a follow-up, then the review by keyboard (cut, keep, edit), Add plan
 * and Undo.
 */

test("make a plan: goal, basics, questions, follow-up, keyboard review, add, undo", async ({
  page,
}) => {
  // A long flow on a dev server that compiles each step the first time it is shown.
  test.setTimeout(120_000);
  await page.goto("/plans/new");

  // 1. Goal
  await page.getByLabel("Your goal, in your own words").fill("Learn e2e juggling in two weeks");
  await page.getByRole("button", { name: "Next", exact: true }).click();

  // 2. Basics
  // Next saves the draft first (slow the first time the dev server compiles it).
  await expect(page.getByRole("heading", { name: "Two quick basics" })).toBeVisible({
    timeout: 30_000,
  });
  await page.getByRole("radio", { name: "1 month" }).click();
  await page.getByRole("radio", { name: "30 min" }).click();
  // The line under the choices sums it up: the dates, and the time a week.
  await expect(page.getByRole("status").filter({ hasText: /about .+ a week$/ })).toBeVisible();
  await page.getByRole("button", { name: "Next", exact: true }).click();

  // 3. Questions: one choice (moves on by itself), several, scale, text. The stage bar counts them.
  const stages = page.getByRole("list", { name: "Stages of making a plan" });
  await expect(stages).toContainText("Questions 1 of 4");
  await page.getByRole("radio", { name: /Landing pages/ }).click();
  await expect(stages).toContainText("Questions 2 of 4");
  await page.getByRole("checkbox", { name: /Built a site/ }).click();
  await expect(page.getByText("1 picked")).toBeVisible();
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(stages).toContainText("Questions 3 of 4");
  const four = page.getByRole("radio", { name: "4", exact: true });
  await four.click();
  await expect(four).toHaveAttribute("aria-checked", "true");
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(stages).toContainText("Questions 4 of 4");
  await page.getByLabel("Anything you have already tried, or want to avoid?").fill("Cold calls");
  await page.getByRole("button", { name: "Next", exact: true }).click();

  // 3b. Follow-up: the end of the Questions stage.
  await expect(stages).toContainText("Last questions, 1 of 1");
  await page.getByRole("checkbox", { name: "Never" }).click();
  await page.getByRole("button", { name: "Next", exact: true }).click();

  // 5/6. Review. On a desktop it is the outline with a detail panel, driven by keyboard.
  await expect(page.getByText("Review your plan")).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText(/^9 tasks · /)).toBeVisible();

  // The first task starts picked; e opens it in the panel with its title ready to edit.
  const first = page.getByRole("button", { name: "Write down what done looks like. Open." });
  await expect(first).toHaveAttribute("aria-current", "true");
  await page.keyboard.press("e");
  const title = page.getByLabel("Task title");
  await expect(title).toBeFocused();
  await title.fill("Write down my juggling goal");
  await title.press("Enter"); // edits apply at once; Enter leaves the field
  await expect(
    page.getByRole("button", { name: "Write down my juggling goal. Open." }),
  ).toBeVisible();

  // j moves to the second task, x cuts it: 8 tasks are left.
  await page.keyboard.press("j");
  await expect(
    page.getByRole("button", { name: "Choose your first small project. Open." }),
  ).toHaveAttribute("aria-current", "true");
  await page.keyboard.press("x");
  await expect(
    page.getByRole("button", { name: "Choose your first small project, cut" }),
  ).toBeVisible();
  await expect(page.getByText(/^8 tasks · /)).toBeVisible();

  // Add plan, then land on the plan's page.
  await page.getByRole("button", { name: "Add plan" }).click();
  await expect(page).toHaveURL(/\/plans\/[0-9a-f-]{36}$/);
  const toast = page.locator("[data-sonner-toast]", { hasText: "Added 8 tasks to" });
  await expect(toast).toBeVisible();
  await expect(page.getByText("Learn e2e juggling in").first()).toBeVisible();

  // Undo returns to the review.
  await toast.getByRole("button", { name: "Undo" }).click();
  await expect(page).toHaveURL(/\/plans\/[0-9a-f-]{36}\/setup$/);
  await expect(page.getByText("Review your plan")).toBeVisible();
});
