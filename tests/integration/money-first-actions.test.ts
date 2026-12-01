import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { todayIn } from "@/lib/dates";
import { monthStart } from "@/modules/expenses/recurring-dates";
import { dismissalKey } from "@/modules/expenses/subscription-finder";
import { createEntry, getEntry } from "@/server/data/finance";
import {
  createRecurring,
  getRecurring,
  listRecurring,
  materializeRecurring,
} from "@/server/data/finance-recurring";
import { learnRule, listDismissals, listRules } from "@/server/data/finance-rules";
import { getSubscriptionSuggestion } from "@/server/data/subscription-suggestion";
import { db } from "@/server/db/client";
import { financeEntries } from "@/server/db/schema";
import { testAuth } from "../helpers/action-session";
import { createUser, resetAuthData, type TestUser } from "../helpers/fast-users";

vi.mock("@/server/session", async () => (await import("../helpers/action-session")).sessionModule);
vi.mock("next/headers", async () => (await import("../helpers/action-session")).headersModule);
vi.mock("next/cache", () => ({ revalidatePath: () => undefined }));

const actions = await import("@/modules/expenses/actions");
const recurring = await import("@/modules/expenses/recurring-actions");

let a: TestUser;
let b: TestUser;
const today = todayIn("Asia/Kolkata");

/** The day `day` of the month `back` months before this one. */
function monthsBack(back: number, day = 5): string {
  const year = Number(today.slice(0, 4));
  const index = year * 12 + Number(today.slice(5, 7)) - 1 - back;
  const y = Math.floor(index / 12);
  const m = (index % 12) + 1;
  return `${y}-${String(m).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

const expense = (title: string, entryDate: string, amountMinor = 11900) => ({
  kind: "expense" as const,
  entryDate,
  title,
  category: "Subscriptions & Tech",
  amountMinor,
  paymentMethod: "UPI",
  spendLabel: "want" as const,
});

beforeEach(async () => {
  await resetAuthData();
  a = await createUser("a@example.com", "A");
  b = await createUser("b@example.com", "B");
  testAuth.reset(a.id);
});

describe("createEntryAction and updateEntryAction", () => {
  const input = (extra: Record<string, unknown> = {}) => ({
    kind: "expense",
    entryDate: today,
    title: "Spotify",
    category: "Subscriptions & Tech",
    amount: "119",
    paymentMethod: "UPI",
    spendLabel: "want",
    ...extra,
  });

  it("remembers the category and Need/Want on create", async () => {
    const result = await actions.createEntryAction(input());
    expect(result.ok).toBe(true);
    const rules = await listRules(a.id);
    expect(rules).toHaveLength(1);
    expect(rules[0]).toMatchObject({
      kind: "expense",
      matchKey: "spotify",
      category: "Subscriptions & Tech",
      spendLabel: "want",
    });
  });

  it("remembers the new category when an entry is edited", async () => {
    const entry = await createEntry(a.id, {
      ...expense("Swiggy", today),
      category: "Food & Groceries",
    });
    const result = await actions.updateEntryAction({
      id: entry.id,
      ...input({ title: "Swiggy", category: "Shopping", spendLabel: "need" }),
    });
    expect(result.ok).toBe(true);
    expect((await listRules(a.id))[0]).toMatchObject({
      matchKey: "swiggy",
      category: "Shopping",
      spendLabel: "need",
    });
  });

  it("makes a template from a repeating entry and does not make this month twice", async () => {
    const result = await actions.createEntryAction(input({ repeatMonthly: true }));
    expect(result).toMatchObject({
      ok: true,
      data: { created: 1, repeatsOn: Number(today.slice(8)) },
    });
    const [template] = await listRecurring(a.id);
    expect(template).toMatchObject({
      kind: "expense",
      title: "Spotify",
      amountMinor: 11900,
      dayOfMonth: Number(today.slice(8)),
      paymentMethod: "UPI",
      spendLabel: "want",
    });
    expect(template.lastMadeOn).toBe(today);
    expect(await materializeRecurring(a.id, today)).toEqual([]);
  });

  it("makes no template when the switch is off", async () => {
    await actions.createEntryAction(input());
    expect(await listRecurring(a.id)).toEqual([]);
  });

  it("confirms an expected entry when its edit is saved", async () => {
    const template = await createRecurring(a.id, {
      kind: "expense",
      title: "Rent",
      category: "Housing & Utilities",
      amountMinor: 1500000,
      dayOfMonth: 1,
      startsOn: monthsBack(1, 1),
    });
    const [made] = await materializeRecurring(a.id, today);
    expect(made.confirmed).toBe(false);
    expect(made.recurringId).toBe(template.id);
    const result = await actions.updateEntryAction({
      id: made.id,
      ...input({
        title: "Rent",
        category: "Housing & Utilities",
        amount: "15500",
        entryDate: made.entryDate,
      }),
    });
    expect(result.ok).toBe(true);
    const saved = await getEntry(a.id, made.id);
    expect(saved).toMatchObject({ confirmed: true, amountMinor: 1550000 });
  });

  it("refuses to edit another user's entry", async () => {
    const entry = await createEntry(a.id, expense("Spotify", today));
    testAuth.reset(b.id);
    const result = await actions.updateEntryAction({ id: entry.id, ...input({ title: "Mine" }) });
    expect(result.ok).toBe(false);
    expect((await getEntry(a.id, entry.id))?.title).toBe("Spotify");
    expect(await listRules(b.id)).toEqual([]);
  });
});

describe("ownership of repeating money, rules and suggestions", () => {
  async function templateOfA() {
    return createRecurring(a.id, {
      kind: "expense",
      title: "Netflix",
      category: "Subscriptions & Tech",
      amountMinor: 64900,
      dayOfMonth: 7,
      startsOn: monthStart(today),
    });
  }

  it("user B cannot confirm A's entry", async () => {
    const entry = await createEntry(a.id, expense("Spotify", today));
    await db
      .update(financeEntries)
      .set({ confirmed: false })
      .where(eq(financeEntries.id, entry.id));
    testAuth.reset(b.id);
    expect((await recurring.confirmEntryAction({ id: entry.id })).ok).toBe(false);
    expect((await getEntry(a.id, entry.id))?.confirmed).toBe(false);
    testAuth.reset(a.id);
    expect((await recurring.confirmEntryAction({ id: entry.id })).ok).toBe(true);
    expect((await getEntry(a.id, entry.id))?.confirmed).toBe(true);
  });

  it("user B cannot pause, change or delete A's template", async () => {
    const template = await templateOfA();
    testAuth.reset(b.id);
    expect((await recurring.pauseRecurringAction({ id: template.id, paused: true })).ok).toBe(
      false,
    );
    expect((await recurring.setRecurringAmountAction({ id: template.id, amount: "1" })).ok).toBe(
      false,
    );
    expect((await recurring.deleteRecurringAction({ id: template.id })).ok).toBe(false);
    expect(await getRecurring(a.id, template.id)).toMatchObject({
      paused: false,
      amountMinor: 64900,
    });
  });

  it("the owner can pause, change and delete a template", async () => {
    const template = await templateOfA();
    expect((await recurring.pauseRecurringAction({ id: template.id, paused: true })).ok).toBe(true);
    expect((await getRecurring(a.id, template.id))?.paused).toBe(true);
    expect((await recurring.setRecurringAmountAction({ id: template.id, amount: "700" })).ok).toBe(
      true,
    );
    expect((await getRecurring(a.id, template.id))?.amountMinor).toBe(70000);
    expect((await recurring.deleteRecurringAction({ id: template.id })).ok).toBe(true);
    expect(await getRecurring(a.id, template.id)).toBeNull();
  });

  it("user B cannot remove A's rule", async () => {
    const rule = await learnRule(a.id, {
      kind: "expense",
      title: "Swiggy",
      category: "Food & Groceries",
    });
    testAuth.reset(b.id);
    expect((await recurring.deleteRuleAction({ id: rule?.id })).ok).toBe(false);
    expect(await listRules(a.id)).toHaveLength(1);
    testAuth.reset(a.id);
    expect((await recurring.deleteRuleAction({ id: rule?.id })).ok).toBe(true);
    expect(await listRules(a.id)).toEqual([]);
  });

  it("rejects bad input", async () => {
    expect((await recurring.confirmEntryAction({ id: "nope" })).ok).toBe(false);
    expect((await recurring.pauseRecurringAction({ id: "x", paused: 1 })).ok).toBe(false);
  });

  async function seedSpotify(userId: string) {
    for (const back of [1, 2, 3]) {
      await createEntry(userId, expense("Spotify", monthsBack(back)));
    }
  }

  it("finds a suggestion from the user's own entries only", async () => {
    await seedSpotify(a.id);
    expect(await getSubscriptionSuggestion(a.id, today)).toMatchObject({
      matchKey: "spotify",
      medianMinor: 11900,
      day: 5,
      months: 3,
    });
    expect(await getSubscriptionSuggestion(b.id, today)).toBeNull();
  });

  it("makes a template from a suggestion, not twice, and only for its owner", async () => {
    await seedSpotify(a.id);
    testAuth.reset(b.id);
    expect((await recurring.createRecurringFromSuggestionAction({ matchKey: "spotify" })).ok).toBe(
      false,
    );
    expect(await listRecurring(b.id)).toEqual([]);

    testAuth.reset(a.id);
    const made = await recurring.createRecurringFromSuggestionAction({ matchKey: "spotify" });
    expect(made).toMatchObject({ ok: true, data: { day: 5 } });
    const [template] = await listRecurring(a.id);
    expect(template).toMatchObject({
      title: "Spotify",
      amountMinor: 11900,
      dayOfMonth: 5,
      kind: "expense",
      spendLabel: "want",
    });
    // Not logged yet this month: the repeat makes it on its day (at once if that has passed).
    expect(template.lastMadeOn).toBeNull();
    const madeNow = await materializeRecurring(a.id, today);
    expect(madeNow).toHaveLength(Number(today.slice(8)) >= 5 ? 1 : 0);
    // It is no longer suggested, and asking again fails.
    expect(await getSubscriptionSuggestion(a.id, today)).toBeNull();
    expect((await recurring.createRecurringFromSuggestionAction({ matchKey: "spotify" })).ok).toBe(
      false,
    );
  });

  it("counts this month as made when the charge is already logged this month", async () => {
    await seedSpotify(a.id);
    const first = monthStart(today);
    await createEntry(a.id, expense("spotify ", first));
    expect((await recurring.createRecurringFromSuggestionAction({ matchKey: "spotify" })).ok).toBe(
      true,
    );
    const [template] = await listRecurring(a.id);
    expect(template.lastMadeOn).toBe(first);
    expect(await materializeRecurring(a.id, today)).toEqual([]);
  });

  it("a trashed charge this month does not count as made", async () => {
    await seedSpotify(a.id);
    const entry = await createEntry(a.id, expense("Spotify", monthStart(today)));
    await db
      .update(financeEntries)
      .set({ deletedAt: new Date() })
      .where(eq(financeEntries.id, entry.id));
    await recurring.createRecurringFromSuggestionAction({ matchKey: "spotify" });
    expect((await listRecurring(a.id))[0].lastMadeOn).toBeNull();
  });

  it("dismisses a suggestion with a very long name", async () => {
    const long = "x".repeat(200);
    for (const back of [1, 2, 3]) await createEntry(a.id, expense(long, monthsBack(back)));
    const before = await getSubscriptionSuggestion(a.id, today);
    expect(before?.matchKey).toBe(long);
    const key = dismissalKey(long);
    expect(key.length).toBeLessThanOrEqual(200);
    expect((await recurring.dismissSuggestionAction({ key })).ok).toBe(true);
    expect((await recurring.dismissSuggestionAction({ key: long })).ok).toBe(true);
    expect(await getSubscriptionSuggestion(a.id, today)).toBeNull();
  });

  it("'Not a subscription' stops the suggestion, for that user only", async () => {
    await seedSpotify(a.id);
    await seedSpotify(b.id);
    expect((await recurring.dismissSuggestionAction({ key: "sub:spotify" })).ok).toBe(true);
    expect(await listDismissals(a.id)).toEqual(["sub:spotify"]);
    expect(await getSubscriptionSuggestion(a.id, today)).toBeNull();
    expect(await getSubscriptionSuggestion(b.id, today)).not.toBeNull();
  });
});
