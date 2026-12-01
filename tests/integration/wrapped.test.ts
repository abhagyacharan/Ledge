import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { dismissWrappedAction } from "@/modules/wrapped/actions";
import { createEntry } from "@/server/data/finance";
import { getWrappedYears, getYearInReview } from "@/server/data/wrapped";
import { db } from "@/server/db/client";
import { journalEntries, lists, plans, tasks, userSettings } from "@/server/db/schema";
import { testAuth } from "../helpers/action-session";
import { createUser, resetAuthData, type TestUser } from "../helpers/fast-users";

vi.mock("@/server/session", async () => (await import("../helpers/action-session")).sessionModule);
vi.mock("next/headers", async () => (await import("../helpers/action-session")).headersModule);
vi.mock("next/cache", () => ({ revalidatePath: () => undefined }));

let a: TestUser;
let b: TestUser;
const TZ = "Asia/Kolkata";

beforeEach(async () => {
  process.env.ALLOW_SIGNUP = "true";
  await resetAuthData();
  a = await createUser("a@example.com", "A");
  b = await createUser("b@example.com", "B");
  testAuth.reset(a.id);
});

async function inboxOf(userId: string) {
  const [row] = await db.select().from(lists).where(eq(lists.userId, userId));
  return row.id;
}

async function done(
  userId: string,
  title: string,
  completedAt: string,
  extra: Partial<typeof tasks.$inferInsert> = {},
) {
  const [row] = await db
    .insert(tasks)
    .values({
      userId,
      listId: await inboxOf(userId),
      title,
      status: "done",
      completedAt: new Date(completedAt),
      position: "a0",
      ...extra,
    })
    .returning();
  return row;
}

const expense = (
  userId: string,
  date: string,
  category: string,
  amountMinor: number,
  label?: "need" | "want",
) =>
  createEntry(userId, {
    kind: "expense",
    entryDate: date,
    title: category,
    category,
    amountMinor,
    paymentMethod: "UPI",
    spendLabel: label ?? null,
  });

describe("getYearInReview", () => {
  it("counts tasks by month in the user's timezone, leaving out deleted tasks, subtasks and other years", async () => {
    await done(a.id, "Mar", "2026-03-10T06:00:00Z");
    await done(a.id, "Mar 2", "2026-03-11T06:00:00Z");
    // 20:00 UTC on 31 Dec 2025 is already 1 Jan 2026 in India.
    await done(a.id, "New year", "2025-12-31T20:00:00Z");
    // 19:00 UTC on 31 Dec 2026 is 1 Jan 2027 in India: not this year.
    await done(a.id, "Next year", "2026-12-31T19:00:00Z");
    await done(a.id, "Trashed", "2026-03-12T06:00:00Z", { deletedAt: new Date() });
    const parent = await done(a.id, "Parent", "2026-05-01T06:00:00Z");
    await done(a.id, "Sub", "2026-05-01T06:00:00Z", { parentId: parent.id });
    await done(b.id, "B's task", "2026-03-10T06:00:00Z");

    const r = await getYearInReview(a.id, 2026, TZ);
    expect(r.tasksByMonth[0]).toBe(1);
    expect(r.tasksByMonth[2]).toBe(2);
    expect(r.tasksByMonth[4]).toBe(1);
    expect(r.tasksDone).toBe(4);
  });

  it("finds the longest streak of any one routine and names it", async () => {
    const run = await done(a.id, "Run", "2026-04-01T00:00:00Z");
    const read = await done(a.id, "Read", "2026-04-01T00:00:00Z");
    for (const day of ["01", "02", "03", "04"]) {
      await done(a.id, "Run", `2026-04-${day}T06:00:00Z`, { recurrenceOriginId: run.id });
    }
    // Two routines on alternate days never add up to one longer streak.
    for (const day of ["01", "03", "05"]) {
      await done(a.id, "Read", `2026-04-${day}T06:00:00Z`, { recurrenceOriginId: read.id });
    }
    const r = await getYearInReview(a.id, 2026, TZ);
    expect(r.routine).toEqual({ title: "Run", days: 4 });

    const other = await getYearInReview(b.id, 2026, TZ);
    expect(other.routine).toBeNull();
  });

  it("sums money, savings rate, top categories and need vs want, for this user only", async () => {
    await createEntry(a.id, {
      kind: "income",
      entryDate: "2026-01-05",
      title: "Salary",
      category: "Salary",
      amountMinor: 100_000_00,
    });
    await expense(a.id, "2026-01-10", "Food", 30_000_00, "need");
    await expense(a.id, "2026-02-10", "Food", 10_000_00, "want");
    await expense(a.id, "2026-02-11", "Travel", 20_000_00);
    await expense(a.id, "2025-12-31", "Food", 99_000_00);
    await expense(b.id, "2026-01-10", "Rent", 90_000_00, "need");

    const r = await getYearInReview(a.id, 2026, TZ);
    expect(r.money.incomeMinor).toBe(100_000_00);
    expect(r.money.spentMinor).toBe(60_000_00);
    expect(r.money.savingsRate).toBe(40);
    expect(r.money.savingsRateByMonth[0]).toBe(70);
    expect(r.money.savingsRateByMonth[1]).toBeNull();
    expect(r.topCategories.map((c) => c.category)).toEqual(["Food", "Travel"]);
    expect(r.topCategories[0]).toMatchObject({ amountMinor: 40_000_00, sharePct: 66.7 });
    expect(r.needWant).toEqual({ needMinor: 30_000_00, wantMinor: 10_000_00 });
  });

  it("counts journal days and average mood, and plans finished in the year", async () => {
    await db.insert(journalEntries).values([
      { userId: a.id, entryDate: "2026-02-01", body: "x", mood: 4 },
      { userId: a.id, entryDate: "2026-02-02", body: "y", mood: 5 },
      { userId: a.id, entryDate: "2026-03-02", body: "z", mood: null },
      { userId: a.id, entryDate: "2025-03-02", body: "old", mood: 1 },
      { userId: b.id, entryDate: "2026-02-01", body: "b", mood: 1 },
    ]);
    await db.insert(plans).values([
      {
        userId: a.id,
        title: "Spanish",
        goal: "g",
        status: "done",
        completedAt: new Date("2026-06-01T00:00:00Z"),
      },
      {
        userId: a.id,
        title: "Old",
        goal: "g",
        status: "done",
        completedAt: new Date("2025-06-01T00:00:00Z"),
      },
      { userId: a.id, title: "Active", goal: "g", status: "active" },
      {
        userId: b.id,
        title: "B plan",
        goal: "g",
        status: "done",
        completedAt: new Date("2026-06-01T00:00:00Z"),
      },
    ]);
    const r = await getYearInReview(a.id, 2026, TZ);
    expect(r.journal.days).toBe(3);
    expect(r.journal.avgMood).toBe(4.5);
    expect(r.journal.moodByMonth[1]).toBe(4.5);
    expect(r.journal.moodByMonth[2]).toBeNull();
    expect(r.plansFinished).toEqual([{ title: "Spanish" }]);
  });
});

describe("getWrappedYears", () => {
  it("lists the user's years with anything in them, newest first, ignoring other users", async () => {
    await done(a.id, "T", "2025-05-01T06:00:00Z");
    await expense(a.id, "2026-01-10", "Food", 100);
    await db.insert(journalEntries).values({ userId: a.id, entryDate: "2024-01-01", body: "x" });
    await expense(b.id, "2023-01-10", "Food", 100);
    expect(await getWrappedYears(a.id, TZ)).toEqual([2026, 2025, 2024]);
    expect(await getWrappedYears(b.id, TZ)).toEqual([2023]);
  });
});

describe("dismissWrappedAction", () => {
  const dismissed = async (userId: string) =>
    (await db.select().from(userSettings).where(eq(userSettings.userId, userId)))[0]
      .wrappedDismissedYear;

  it("saves the year for the signed-in user only", async () => {
    const res = await dismissWrappedAction({ year: 2026 });
    expect(res.ok).toBe(true);
    expect(await dismissed(a.id)).toBe(2026);
    expect(await dismissed(b.id)).toBeNull();
  });

  it("ignores a user id from the client and refuses a bad year", async () => {
    await dismissWrappedAction({ year: 2025, userId: b.id });
    expect(await dismissed(b.id)).toBeNull();
    expect(await dismissed(a.id)).toBe(2025);
    const bad = await dismissWrappedAction({ year: "soon" });
    expect(bad.ok).toBe(false);
    expect(await dismissed(a.id)).toBe(2025);
  });
});
