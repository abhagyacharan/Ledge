import { eq, sql } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { clearBudget, getBudget, setBudget } from "@/server/data/budgets";
import {
  categoryTotals,
  createEntry,
  dailyKindTotals,
  emiStatusTotals,
  listEntries,
  monthlyTotals,
  paymentMethodTotals,
  salaryDates,
  searchEntries,
  trashEntry,
  type EntryFilters,
} from "@/server/data/finance";
import {
  confirmEntry,
  createRecurring,
  deleteRecurring,
  getRecurring,
  listRecurring,
  materializeRecurring,
  pauseRecurring,
  setRecurringAmount,
  updateRecurring,
  type RecurringInput,
} from "@/server/data/finance-recurring";
import {
  addDismissal,
  deleteRule,
  learnRule,
  listDismissals,
  listRules,
} from "@/server/data/finance-rules";
import { exportEverything } from "@/server/data/export";
import { getDayFactsInput } from "@/server/data/journal";
import { db } from "@/server/db/client";
import {
  budgets,
  dayNudges,
  financeEntries,
  financeRecurring,
  userSettings,
} from "@/server/db/schema";
import { dbError, PG } from "../helpers/data";
import { createUser, resetAuthData, type TestUser } from "../helpers/fast-users";

let a: TestUser;
let b: TestUser;

beforeEach(async () => {
  process.env.ALLOW_SIGNUP = "true";
  await resetAuthData();
  a = await createUser("a@example.com", "A");
  b = await createUser("b@example.com", "B");
});

const ALL: EntryFilters = { sort: "newest", category: null, q: "" };

const netflix = (over: Partial<RecurringInput> = {}): RecurringInput => ({
  kind: "expense",
  title: "Netflix",
  category: "Subscriptions & Tech",
  amountMinor: 64_900,
  paymentMethod: "Credit card",
  spendLabel: "want",
  dayOfMonth: 5,
  startsOn: "2026-01-01",
  ...over,
});

const entriesOf = (userId: string) =>
  db.select().from(financeEntries).where(eq(financeEntries.userId, userId));

describe("schema and defaults", () => {
  it("gives new accounts the money-first settings", async () => {
    const [row] = await db.select().from(userSettings).where(eq(userSettings.userId, a.id));
    expect(row).toMatchObject({
      reminderDefault: "at_due",
      reminderMorningTime: "09:00:00",
      reminderEveningTime: "20:00:00",
      dayNudgesOn: true,
      billRemindersOn: true,
      wrappedDismissedYear: null,
    });
  });

  it("new entries are confirmed unless said otherwise", async () => {
    const e = await createEntry(a.id, {
      kind: "expense",
      entryDate: "2026-11-02",
      title: "Cab",
      category: "Transportation",
      paymentMethod: "UPI",
      amountMinor: 40_000,
    });
    expect(e).toMatchObject({ confirmed: true, recurringId: null, remindedKey: null });
  });

  it("allows one day nudge per user, day and slot", async () => {
    await db.insert(dayNudges).values({ userId: a.id, date: "2026-12-01", slot: "morning" });
    await db.insert(dayNudges).values({ userId: a.id, date: "2026-12-01", slot: "evening" });
    await db.insert(dayNudges).values({ userId: b.id, date: "2026-12-01", slot: "morning" });
    const again = await dbError(
      db.insert(dayNudges).values({ userId: a.id, date: "2026-12-01", slot: "morning" }),
    );
    expect(again.code).toBe(PG.uniqueViolation);
    const claimed = await db
      .insert(dayNudges)
      .values({ userId: a.id, date: "2026-12-01", slot: "morning" })
      .onConflictDoNothing()
      .returning();
    expect(claimed).toHaveLength(0);
    const badSlot = await dbError(
      db.execute(
        sql`insert into day_nudges (user_id, date, slot) values (${a.id}, '2026-12-01', 'noon')`,
      ),
    );
    expect(badSlot.code).toBe(PG.checkViolation);
  });

  it("refuses a template of the wrong shape", async () => {
    const emi = await dbError(
      db.execute(
        sql`insert into finance_recurring (user_id, kind, title, category, amount_minor, day_of_month, starts_on) values (${a.id}, 'emi', 'Loan', 'Home loan', 100, 5, '2026-01-01')`,
      ),
    );
    expect(emi.code).toBe(PG.checkViolation);
    const day = await dbError(createRecurring(a.id, netflix({ dayOfMonth: 32 })));
    expect(day.code).toBe(PG.checkViolation);
    const ends = await dbError(
      createRecurring(a.id, netflix({ startsOn: "2026-05-01", endsOn: "2026-04-30" })),
    );
    expect(ends.code).toBe(PG.checkViolation);
  });
});

describe("budgets", () => {
  it("sets, replaces and clears the one total", async () => {
    expect(await getBudget(a.id)).toBeNull();
    await setBudget(a.id, 3_000_000);
    const second = await setBudget(a.id, 4_000_000);
    expect(second).toMatchObject({ category: null, amountMinor: 4_000_000 });
    expect(await getBudget(a.id)).toMatchObject({ amountMinor: 4_000_000 });
    const rows = await db.select().from(budgets).where(eq(budgets.userId, a.id));
    expect(rows).toHaveLength(1);
    expect(await clearBudget(a.id)).toBe(true);
    expect(await getBudget(a.id)).toBeNull();
    expect(await clearBudget(a.id)).toBe(false);
  });

  it("keeps one total per user in the database, and one row per category", async () => {
    await setBudget(a.id, 100);
    const twoTotals = await dbError(db.insert(budgets).values({ userId: a.id, amountMinor: 200 }));
    expect(twoTotals.code).toBe(PG.uniqueViolation);
    await db.insert(budgets).values({ userId: a.id, category: "Shopping", amountMinor: 300 });
    const twoShopping = await dbError(
      db.insert(budgets).values({ userId: a.id, category: "Shopping", amountMinor: 400 }),
    );
    expect(twoShopping.code).toBe(PG.uniqueViolation);
    const zero = await dbError(db.insert(budgets).values({ userId: b.id, amountMinor: 0 }));
    expect(zero.code).toBe(PG.checkViolation);
  });

  it("user B cannot read, change or clear A's budget", async () => {
    await setBudget(a.id, 3_000_000);
    expect(await getBudget(b.id)).toBeNull();
    expect(await clearBudget(b.id)).toBe(false);
    await setBudget(b.id, 1_000);
    expect(await getBudget(a.id)).toMatchObject({ amountMinor: 3_000_000 });
    expect(await getBudget(b.id)).toMatchObject({ amountMinor: 1_000 });
  });
});

describe("repeating templates", () => {
  it("creates, lists, updates, pauses and deletes", async () => {
    const t = await createRecurring(a.id, netflix());
    expect(t).toMatchObject({ kind: "expense", paused: false, lastMadeOn: null, endsOn: null });
    const salary = await createRecurring(a.id, {
      kind: "income",
      title: "Salary",
      category: "Salary",
      amountMinor: 8_500_000,
      // Expense-only fields are dropped on other kinds.
      paymentMethod: "UPI",
      spendLabel: "need",
      dayOfMonth: 28,
      startsOn: "2026-01-01",
    });
    expect(salary).toMatchObject({ paymentMethod: null, spendLabel: null });
    expect((await listRecurring(a.id)).map((r) => r.title)).toEqual(["Netflix", "Salary"]);

    const updated = await updateRecurring(a.id, t.id, netflix({ amountMinor: 79_900 }));
    expect(updated?.amountMinor).toBe(79_900);
    // The kind cannot change.
    expect(
      await updateRecurring(a.id, t.id, { ...netflix(), kind: "investment", category: "Gold" }),
    ).toBeNull();
    expect((await setRecurringAmount(a.id, t.id, 19_900))?.amountMinor).toBe(19_900);
    expect((await pauseRecurring(a.id, t.id, true))?.paused).toBe(true);
    // Paused ones sort after running ones.
    expect((await listRecurring(a.id)).map((r) => r.title)).toEqual(["Salary", "Netflix"]);
    expect(await deleteRecurring(a.id, t.id)).toBe(true);
    expect(await getRecurring(a.id, t.id)).toBeNull();
  });

  it("user B cannot read or change A's templates", async () => {
    const t = await createRecurring(a.id, netflix());
    expect(await listRecurring(b.id)).toEqual([]);
    expect(await getRecurring(b.id, t.id)).toBeNull();
    expect(await updateRecurring(b.id, t.id, netflix({ amountMinor: 1 }))).toBeNull();
    expect(await setRecurringAmount(b.id, t.id, 1)).toBeNull();
    expect(await pauseRecurring(b.id, t.id, true)).toBeNull();
    expect(await deleteRecurring(b.id, t.id)).toBe(false);
    expect(await getRecurring(a.id, t.id)).toMatchObject({ amountMinor: 64_900, paused: false });
    // B's materialize never makes A's entries.
    expect(await materializeRecurring(b.id, "2026-11-20")).toEqual([]);
    expect(await entriesOf(a.id)).toHaveLength(0);
  });

  it("deleting a template keeps the entries it made, unlinked", async () => {
    const t = await createRecurring(a.id, netflix());
    const [made] = await materializeRecurring(a.id, "2026-11-05");
    expect(await deleteRecurring(a.id, t.id)).toBe(true);
    const [row] = await db.select().from(financeEntries).where(eq(financeEntries.id, made.id));
    expect(row).toMatchObject({ recurringId: null, confirmed: false });
  });
});

describe("materializeRecurring", () => {
  it("makes one unconfirmed entry on the day, and nothing on a second call", async () => {
    const t = await createRecurring(a.id, netflix());
    expect(await materializeRecurring(a.id, "2026-11-04")).toEqual([]);
    const first = await materializeRecurring(a.id, "2026-11-05");
    expect(first).toHaveLength(1);
    expect(first[0]).toMatchObject({
      kind: "expense",
      entryDate: "2026-11-05",
      title: "Netflix",
      category: "Subscriptions & Tech",
      amountMinor: 64_900,
      paymentMethod: "Credit card",
      spendLabel: "want",
      confirmed: false,
      recurringId: t.id,
    });
    expect(await materializeRecurring(a.id, "2026-11-05")).toEqual([]);
    expect(await materializeRecurring(a.id, "2026-11-30")).toEqual([]);
    expect(await entriesOf(a.id)).toHaveLength(1);
    expect((await getRecurring(a.id, t.id))?.lastMadeOn).toBe("2026-11-05");

    // Next month, one more.
    const december = await materializeRecurring(a.id, "2026-12-09");
    expect(december.map((e) => e.entryDate)).toEqual(["2026-12-05"]);
    expect(await entriesOf(a.id)).toHaveLength(2);
  });

  it("is safe when called at the same time", async () => {
    await createRecurring(a.id, netflix());
    await createRecurring(a.id, netflix({ title: "Spotify", amountMinor: 11_900, dayOfMonth: 1 }));
    const results = await Promise.all(
      Array.from({ length: 6 }, () => materializeRecurring(a.id, "2026-11-20")),
    );
    expect(results.flat()).toHaveLength(2);
    expect(await entriesOf(a.id)).toHaveLength(2);
  });

  it("clamps the 31st to the month's end, in February too", async () => {
    await createRecurring(a.id, netflix({ title: "Rent", dayOfMonth: 31 }));
    expect(await materializeRecurring(a.id, "2027-02-27")).toEqual([]);
    const feb = await materializeRecurring(a.id, "2027-02-28");
    expect(feb.map((e) => e.entryDate)).toEqual(["2027-02-28"]);
    expect(await materializeRecurring(a.id, "2027-02-28")).toEqual([]);
    expect(await materializeRecurring(a.id, "2027-03-30")).toEqual([]);
    const march = await materializeRecurring(a.id, "2027-03-31");
    expect(march.map((e) => e.entryDate)).toEqual(["2027-03-31"]);
    // A leap year's February ends on the 29th.
    await createRecurring(b.id, netflix({ title: "Rent", dayOfMonth: 31 }));
    expect((await materializeRecurring(b.id, "2028-02-29")).map((e) => e.entryDate)).toEqual([
      "2028-02-29",
    ]);
  });

  it("only makes the current month, not months missed", async () => {
    await createRecurring(a.id, netflix({ startsOn: "2026-01-01" }));
    const made = await materializeRecurring(a.id, "2026-11-10");
    expect(made.map((e) => e.entryDate)).toEqual(["2026-11-05"]);
  });

  it("skips paused templates and dates outside the start and end", async () => {
    const paused = await createRecurring(a.id, netflix({ title: "Paused" }));
    await pauseRecurring(a.id, paused.id, true);
    // Starts after this month's day: nothing until next month.
    await createRecurring(a.id, netflix({ title: "Starts late", startsOn: "2026-11-10" }));
    // Ended before this month's day.
    await createRecurring(
      a.id,
      netflix({ title: "Ended", startsOn: "2026-01-01", endsOn: "2026-11-04" }),
    );
    // Starts next month.
    await createRecurring(a.id, netflix({ title: "Next month", startsOn: "2026-12-01" }));
    expect(await materializeRecurring(a.id, "2026-11-20")).toEqual([]);

    const december = await materializeRecurring(a.id, "2026-12-05");
    expect(december.map((e) => e.title).sort()).toEqual(["Next month", "Starts late"]);
    // Resuming a paused template makes this month's entry if its day has come.
    await pauseRecurring(a.id, paused.id, false);
    expect((await materializeRecurring(a.id, "2026-12-06")).map((e) => e.title)).toEqual([
      "Paused",
    ]);
  });

  it("does not remake an entry that was trashed or moved, or one already linked", async () => {
    const t = await createRecurring(a.id, netflix());
    const [made] = await materializeRecurring(a.id, "2026-11-05");
    await trashEntry(a.id, made.id);
    // Even with last_made_on wiped, the trashed entry still counts as this month's.
    await db
      .update(financeRecurring)
      .set({ lastMadeOn: null })
      .where(eq(financeRecurring.id, t.id));
    expect(await materializeRecurring(a.id, "2026-11-06")).toEqual([]);

    // A template made from an existing entry passes lastMadeOn so its first month is not doubled.
    const fromEntry = await createRecurring(a.id, netflix({ title: "Gym" }), {
      lastMadeOn: "2026-11-02",
    });
    expect(await materializeRecurring(a.id, "2026-11-20")).toEqual([]);
    expect((await getRecurring(a.id, fromEntry.id))?.lastMadeOn).toBe("2026-11-02");
  });
});

describe("unconfirmed entries", () => {
  async function seed() {
    await createEntry(a.id, {
      kind: "income",
      entryDate: "2026-11-01",
      title: "Salary",
      category: "Salary",
      amountMinor: 8_000_000,
    });
    await createEntry(a.id, {
      kind: "expense",
      entryDate: "2026-11-05",
      title: "Groceries",
      category: "Food & Groceries",
      paymentMethod: "UPI",
      spendLabel: "need",
      amountMinor: 200_000,
    });
    await createEntry(a.id, {
      kind: "emi",
      entryDate: "2026-11-05",
      title: "Home loan",
      category: "Home loan",
      status: "scheduled",
      amountMinor: 1_000_000,
    });
    // Made by templates, not yet confirmed.
    await createRecurring(a.id, netflix());
    await createRecurring(a.id, {
      kind: "income",
      title: "Salary",
      category: "Salary",
      amountMinor: 9_000_000,
      dayOfMonth: 28,
      startsOn: "2026-01-01",
    });
    await createRecurring(a.id, {
      kind: "investment",
      title: "SIP",
      category: "Mutual fund",
      amountMinor: 500_000,
      dayOfMonth: 5,
      startsOn: "2026-01-01",
    });
    const made = await materializeRecurring(a.id, "2026-11-30");
    expect(made).toHaveLength(3);
    return made;
  }

  const NOV = { from: "2026-11-01", to: "2026-11-30" };

  it("stay out of every total until confirmed", async () => {
    const made = await seed();

    expect(await monthlyTotals(a.id, 2026)).toEqual([
      { month: 11, income: 8_000_000, emi: 1_000_000, expense: 200_000, investment: 0 },
    ]);
    expect(await categoryTotals(a.id, "expense", NOV)).toEqual([
      { category: "Food & Groceries", amountMinor: 200_000, count: 1 },
    ]);
    expect(await paymentMethodTotals(a.id, NOV)).toEqual([
      { method: "UPI", amountMinor: 200_000, count: 1 },
    ]);
    expect(await emiStatusTotals(a.id, NOV)).toEqual([
      { status: "scheduled", amountMinor: 1_000_000, count: 1 },
    ]);
    const daily = await dailyKindTotals(a.id, NOV);
    expect(daily.reduce((sum, d) => sum + d.amount, 0)).toBe(9_200_000);
    expect(await salaryDates(a.id, "2026-01-01", "2026-12-31")).toEqual(["2026-11-01"]);
    expect((await searchEntries(a.id, "Netflix")).length).toBe(0);
    const facts = await getDayFactsInput(a.id, "2026-11-05", "Asia/Kolkata");
    expect(facts).toMatchObject({ investedMinor: 0, emiMinor: 1_000_000 });
    expect(facts.expenses).toEqual([
      { category: "Food & Groceries", label: "need", amountMinor: 200_000 },
    ]);

    // The lists still show them, flagged.
    const expenses = await listEntries(a.id, "expense", NOV, ALL);
    expect(expenses.map((e) => [e.title, e.confirmed])).toEqual([
      ["Netflix", false],
      ["Groceries", true],
    ]);

    for (const entry of made) expect((await confirmEntry(a.id, entry.id))?.confirmed).toBe(true);
    expect(await monthlyTotals(a.id, 2026)).toEqual([
      { month: 11, income: 17_000_000, emi: 1_000_000, expense: 264_900, investment: 500_000 },
    ]);
    expect(await salaryDates(a.id, "2026-01-01", "2026-12-31")).toEqual([
      "2026-11-01",
      "2026-11-28",
    ]);
    expect((await searchEntries(a.id, "Netflix")).length).toBe(1);
  });

  it("user B cannot confirm A's entry", async () => {
    const [made] = await seed();
    expect(await confirmEntry(b.id, made.id)).toBeNull();
    const [row] = await db.select().from(financeEntries).where(eq(financeEntries.id, made.id));
    expect(row.confirmed).toBe(false);
  });

  it("an entry in Trash cannot be confirmed", async () => {
    const [made] = await seed();
    await trashEntry(a.id, made.id);
    expect(await confirmEntry(a.id, made.id)).toBeNull();
  });
});

describe("rules", () => {
  it("learns a rule per normalised name and kind, and upserts it", async () => {
    const first = await learnRule(a.id, {
      kind: "expense",
      title: "  Swiggy ",
      category: "Dining & Entertainment",
      spendLabel: "want",
    });
    expect(first).toMatchObject({
      kind: "expense",
      matchKey: "swiggy",
      category: "Dining & Entertainment",
      spendLabel: "want",
    });
    const second = await learnRule(a.id, {
      kind: "expense",
      title: "SWIGGY",
      category: "Food & Groceries",
      spendLabel: "need",
    });
    expect(second?.id).toBe(first?.id);
    expect(second).toMatchObject({ category: "Food & Groceries", spendLabel: "need" });
    expect(await listRules(a.id)).toHaveLength(1);

    // Same name, other kind: its own rule.
    await learnRule(a.id, { kind: "income", title: "Swiggy", category: "Refunds" });
    expect(await listRules(a.id)).toHaveLength(2);
  });

  it("keeps what it knew for anything not given, and clears Need/Want when saved without one", async () => {
    await learnRule(a.id, {
      kind: "expense",
      title: "Milk",
      category: "Food & Groceries",
      spendLabel: "need",
    });
    // Category only: the label stays.
    const kept = await learnRule(a.id, { kind: "expense", title: "milk", category: "Shopping" });
    expect(kept).toMatchObject({ category: "Shopping", spendLabel: "need" });
    // Saved with no label: it is cleared.
    const cleared = await learnRule(a.id, {
      kind: "expense",
      title: "milk",
      category: "Shopping",
      spendLabel: null,
    });
    expect(cleared).toMatchObject({ category: "Shopping", spendLabel: null });
    // Label only on an existing rule keeps the category.
    const labelOnly = await learnRule(a.id, { kind: "expense", title: "milk", spendLabel: "want" });
    expect(labelOnly).toMatchObject({ category: "Shopping", spendLabel: "want" });
  });

  it("ignores empty names, nothing to remember, and Need/Want on other kinds", async () => {
    expect(await learnRule(a.id, { kind: "expense", title: "   ", category: "Shopping" })).toBe(
      null,
    );
    expect(await learnRule(a.id, { kind: "expense", title: "Cab" })).toBeNull();
    expect(await learnRule(a.id, { kind: "expense", title: "Cab", spendLabel: null })).toBeNull();
    const income = await learnRule(a.id, {
      kind: "income",
      title: "Bonus",
      category: "Bonus",
      spendLabel: "want",
    });
    expect(income).toMatchObject({ category: "Bonus", spendLabel: null });
    expect(await listRules(a.id)).toHaveLength(1);
  });

  it("user B cannot read or delete A's rules, and learning never touches A's", async () => {
    const rule = await learnRule(a.id, {
      kind: "expense",
      title: "Swiggy",
      category: "Dining & Entertainment",
    });
    if (!rule) throw new Error("rule not stored");
    expect(await listRules(b.id)).toEqual([]);
    expect(await deleteRule(b.id, rule.id)).toBe(false);
    await learnRule(b.id, { kind: "expense", title: "Swiggy", category: "Shopping" });
    expect(await listRules(a.id)).toMatchObject([{ category: "Dining & Entertainment" }]);
    expect(await deleteRule(a.id, rule.id)).toBe(true);
    expect(await listRules(a.id)).toEqual([]);
  });
});

describe("finder dismissals", () => {
  it("adds once per key and lists only the user's own", async () => {
    await addDismissal(a.id, "spotify");
    await addDismissal(a.id, "spotify");
    await addDismissal(a.id, "  ");
    await addDismissal(b.id, "gym");
    expect(await listDismissals(a.id)).toEqual(["spotify"]);
    expect(await listDismissals(b.id)).toEqual(["gym"]);
  });
});

describe("export", () => {
  it("includes budgets, templates, rules and dismissals, and only the user's own", async () => {
    await setBudget(a.id, 3_000_000);
    await createRecurring(a.id, netflix());
    await learnRule(a.id, { kind: "expense", title: "Swiggy", category: "Shopping" });
    await addDismissal(a.id, "spotify");
    await setBudget(b.id, 1);
    await createRecurring(b.id, netflix({ title: "B's" }));
    const data = await exportEverything(a.id);
    expect(data.budgets).toMatchObject([{ amountMinor: 3_000_000, category: null }]);
    expect(data.repeatingMoney).toMatchObject([{ title: "Netflix" }]);
    expect(data.moneyRules).toMatchObject([{ matchKey: "swiggy" }]);
    expect(data.dismissedSuggestions).toMatchObject([{ key: "spotify" }]);
    expect(data.settings).toMatchObject({ dayNudgesOn: true, billRemindersOn: true });
  });
});

describe("cascade", () => {
  it("deleting a user removes their money-first rows", async () => {
    await setBudget(a.id, 1);
    await createRecurring(a.id, netflix());
    await learnRule(a.id, { kind: "expense", title: "x", category: "Shopping" });
    await addDismissal(a.id, "y");
    await db.insert(dayNudges).values({ userId: a.id, date: "2026-12-01", slot: "morning" });
    await db.execute(sql`delete from "user" where id = ${a.id}`);
    for (const table of [
      "budgets",
      "finance_recurring",
      "finance_rules",
      "finance_suggestion_dismissals",
      "day_nudges",
    ]) {
      const result = await db.execute(
        sql`select count(*)::int as n from ${sql.identifier(table)} where user_id = ${a.id}`,
      );
      expect(result.rows[0]).toEqual({ n: 0 });
    }
  });
});
