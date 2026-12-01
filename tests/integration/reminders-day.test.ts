import { and, eq } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("web-push", async () => (await import("../helpers/web-push-mock")).webPushModule);
vi.mock("@/server/session", async () => (await import("../helpers/action-session")).sessionModule);
vi.mock("next/headers", async () => (await import("../helpers/action-session")).headersModule);
vi.mock("next/cache", () => ({ revalidatePath: () => undefined }));

import { POST as paidPost } from "@/app/api/reminders/bill/[entryId]/paid/route";
import { POST as billSnoozePost } from "@/app/api/reminders/bill/[entryId]/snooze/route";
import { todayIn } from "@/lib/dates";
import { snoozeBill } from "@/server/data/bill-reminders";
import { createEntry, getEntry } from "@/server/data/finance";
import { createRecurring } from "@/server/data/finance-recurring";
import { saveSubscription, setTaskReminder } from "@/server/data/reminders";
import { db } from "@/server/db/client";
import {
  dayNudges,
  financeEntries,
  session,
  taskReminders,
  userSettings,
} from "@/server/db/schema";
import { runReminderTick } from "@/server/reminders";
import { testAuth } from "../helpers/action-session";
import { makeList, makeTask } from "../helpers/data";
import { createUser, resetAuthData, type TestUser } from "../helpers/fast-users";
import { sendNotification } from "../helpers/web-push-mock";

/**
 * Day nudges and bill reminders (docs/specs/reminders.md §14, §15) with a fixed clock and Web Push
 * mocked, and the bill reminder's Paid and Snooze routes.
 */

const MIN = 60_000;
const DAY = "2030-06-10";
/** 09:00 and 20:00 in Asia/Kolkata (the default timezone) on DAY. */
const MORNING = new Date("2030-06-10T03:30:00Z");
const EVENING = new Date("2030-06-10T14:30:00Z");
const plus = (base: Date, minutes: number) => new Date(base.getTime() + minutes * MIN);

let a: TestUser;
let b: TestUser;
let listId: string;
let n = 0;

async function subscribe(userId: string) {
  n += 1;
  const [row] = await db
    .insert(session)
    .values({ userId, token: `day-${n}-${Date.now()}`, expiresAt: new Date("2099-01-01") })
    .returning({ id: session.id });
  await saveSubscription(
    userId,
    row.id,
    { endpoint: `https://fcm.googleapis.com/fcm/send/day-${n}`, keys: { p256dh: "k", auth: "a" } },
    null,
  );
}

type Sent = {
  type: string;
  title: string;
  body: string;
  url: string;
  tag: string;
  entryId?: string;
  round?: string;
};
const sent = () => sendNotification.mock.calls.map((call) => JSON.parse(String(call[1])) as Sent);

const settings = (values: Partial<typeof userSettings.$inferInsert>, userId = a.id) =>
  db.update(userSettings).set(values).where(eq(userSettings.userId, userId));

const dateOnly = (title: string, overrides = {}) =>
  makeTask(a.id, listId, title, { dueDate: DAY, ...overrides });

beforeEach(async () => {
  process.env.ALLOW_SIGNUP = "true";
  process.env.VAPID_PUBLIC_KEY = "public";
  process.env.VAPID_PRIVATE_KEY = "private";
  process.env.VAPID_SUBJECT = "mailto:test@example.com";
  sendNotification.mockReset();
  sendNotification.mockResolvedValue({ statusCode: 201 });
  await resetAuthData();
  a = await createUser("a@example.com", "A");
  b = await createUser("b@example.com", "B");
  listId = (await makeList(a.id, "Home")).id;
  await subscribe(a.id);
  testAuth.reset(a.id);
});

describe("day nudges", () => {
  it("sends one grouped nudge per slot, never twice, listing only today's date-only tasks", async () => {
    await dateOnly("Pay rent", { priority: 3 });
    await dateOnly("Call bank");
    await dateOnly("Buy milk");
    // None of these are listed: a time, its own reminder (None too), a subtask, done, in Trash,
    // due another day.
    await dateOnly("Timed", { dueTime: "17:00" });
    const own = await dateOnly("Own reminder");
    await setTaskReminder(a.id, own.id, { kind: "at_due" });
    const muted = await dateOnly("Muted");
    await setTaskReminder(a.id, muted.id, { kind: "none" });
    const parent = await dateOnly("Parent", { dueDate: "2030-06-11" });
    await dateOnly("Subtask", { parentId: parent.id });
    await dateOnly("Done", { status: "done", completedAt: new Date() });
    await dateOnly("Trashed", { deletedAt: new Date() });
    await dateOnly("Yesterday", { dueDate: "2030-06-09" });

    expect((await runReminderTick(plus(MORNING, -1))).nudges).toBe(0);
    expect((await runReminderTick(MORNING)).nudges).toBe(1);
    expect((await runReminderTick(plus(MORNING, 1))).nudges).toBe(0);
    const nudge = sent().find((p) => p.type === "nudge");
    expect(nudge).toEqual({
      type: "nudge",
      title: "3 tasks for today",
      body: "Pay rent, Call bank, +1",
      url: "/today",
      tag: "ledge-day-nudge",
    });

    // The evening slot, with two ticks racing for it.
    const [one, two] = await Promise.all([runReminderTick(EVENING), runReminderTick(EVENING)]);
    expect(one.nudges + two.nudges).toBe(1);
    expect((await runReminderTick(plus(EVENING, 5))).nudges).toBe(0);
    const slots = await db.select().from(dayNudges).where(eq(dayNudges.userId, a.id));
    expect(slots.map((s) => s.slot).sort()).toEqual(["evening", "morning"]);
  });

  it("skips archived lists, and lists a task whose only row was made for a default reminder", async () => {
    const archived = await makeList(a.id, "Old", { isArchived: true });
    await makeTask(a.id, archived.id, "In an archived list", { dueDate: DAY });
    const t = await dateOnly("Time removed");
    await db.insert(taskReminders).values({
      userId: a.id,
      taskId: t.id,
      kind: "at_due",
      sentKey: "sent",
      fromDefault: true,
    });
    expect((await runReminderTick(MORNING)).nudges).toBe(1);
    expect(sent()[0]).toMatchObject({ title: "1 task for today", body: "Time removed" });
  });

  it("never nudges about earlier days", async () => {
    await dateOnly("Overdue", { dueDate: "2030-06-09" });
    expect((await runReminderTick(MORNING)).nudges).toBe(0);
    expect((await runReminderTick(EVENING)).nudges).toBe(0);
    expect(sendNotification).not.toHaveBeenCalled();
  });

  it("sends nothing when switched off", async () => {
    await settings({ dayNudgesOn: false });
    await dateOnly("Pay rent");
    expect((await runReminderTick(MORNING)).nudges).toBe(0);
    expect(sendNotification).not.toHaveBeenCalled();
  });

  it("an empty day claims nothing, so a task added later in the window still gets it", async () => {
    expect((await runReminderTick(MORNING)).nudges).toBe(0);
    expect(await db.select().from(dayNudges)).toHaveLength(0);
    await dateOnly("Added late");
    expect((await runReminderTick(plus(MORNING, 30))).nudges).toBe(1);
    expect(sent()[0]).toMatchObject({ title: "1 task for today", body: "Added late" });
  });

  it("sends up to two hours late, not later; a later morning time the same day still sends", async () => {
    await dateOnly("Pay rent");
    expect((await runReminderTick(plus(MORNING, 121))).nudges).toBe(0);
    // O moves the morning time to 10:53 at 11:01: it goes out at 10:53, eight minutes late.
    await settings({ reminderMorningTime: "10:53" });
    expect((await runReminderTick(plus(MORNING, 121))).nudges).toBe(1);
  });

  it("waits for quiet hours to end", async () => {
    await settings({ quietStart: "08:00", quietEnd: "10:00" });
    await dateOnly("Pay rent");
    expect((await runReminderTick(MORNING)).nudges).toBe(0);
    expect((await runReminderTick(plus(MORNING, 59))).nudges).toBe(0);
    expect((await runReminderTick(plus(MORNING, 60))).nudges).toBe(1);
  });

  it("follows the user's timezone", async () => {
    await settings({ timezone: "America/New_York" });
    await dateOnly("Pay rent");
    // 09:00 in New York on 10 June (EDT, UTC-4) is 13:00 UTC.
    expect((await runReminderTick(MORNING)).nudges).toBe(0);
    expect((await runReminderTick(new Date("2030-06-10T12:59:00Z"))).nudges).toBe(0);
    expect((await runReminderTick(new Date("2030-06-10T13:00:00Z"))).nudges).toBe(1);
  });

  it("when both slots are due at once only the later one is sent", async () => {
    await settings({ reminderMorningTime: "19:00" });
    await dateOnly("Pay rent");
    expect((await runReminderTick(plus(EVENING, 30))).nudges).toBe(1);
    expect(sendNotification).toHaveBeenCalledTimes(1);
    expect(await db.select().from(dayNudges)).toHaveLength(2);
  });
});

describe("bill reminders", () => {
  async function emi(title: string, overrides: Partial<Parameters<typeof createEntry>[1]> = {}) {
    return createEntry(a.id, {
      kind: "emi",
      entryDate: DAY,
      title,
      category: "Home loan",
      amountMinor: 1_250_000,
      status: "scheduled",
      ...overrides,
    });
  }

  async function unconfirmed(title: string, userId = a.id) {
    const row = await createEntry(userId, {
      kind: "expense",
      entryDate: DAY,
      title,
      category: "Bills",
      amountMinor: 64_900,
    });
    await db.update(financeEntries).set({ confirmed: false }).where(eq(financeEntries.id, row.id));
    return row;
  }

  const bills = () => sent().filter((p) => p.type === "bill");

  it("reminds once at the morning time about scheduled EMIs and unconfirmed entries due today", async () => {
    const loan = await emi("Home loan");
    const netflix = await unconfirmed("Netflix");
    await emi("Paid already", { status: "paid", paidOn: DAY });
    await emi("Tomorrow", { entryDate: "2030-06-11" });
    await createEntry(a.id, {
      kind: "expense",
      entryDate: DAY,
      title: "Confirmed",
      category: "Bills",
      amountMinor: 100,
    });

    expect((await runReminderTick(plus(MORNING, -1))).bills).toBe(0);
    expect((await runReminderTick(MORNING)).bills).toBe(2);
    expect((await runReminderTick(plus(MORNING, 1))).bills).toBe(0);
    expect(bills()).toEqual(
      expect.arrayContaining([
        {
          type: "bill",
          entryId: loan.id,
          title: "Bill due today",
          body: "Home loan · ₹12,500.00",
          url: "/expenses/emis?y=2030&m=6",
          tag: `bill-${loan.id}`,
          round: DAY,
        },
        expect.objectContaining({
          entryId: netflix.id,
          body: "Netflix · ₹649.00",
          url: "/expenses/spending?y=2030&m=6",
        }),
      ]),
    );
    expect(bills()).toHaveLength(2);
  });

  it("leaves repeating income and investments out, and Paid does nothing to them", async () => {
    for (const kind of ["income", "investment"] as const) {
      const row = await createEntry(a.id, {
        kind,
        entryDate: DAY,
        title: kind === "income" ? "Salary" : "SIP",
        category: kind === "income" ? "Salary" : "Mutual fund",
        amountMinor: 100_000,
      });
      await db
        .update(financeEntries)
        .set({ confirmed: false })
        .where(eq(financeEntries.id, row.id));
      const res = await paidPost(
        new Request("http://localhost:3000/api/reminders/bill", {
          method: "POST",
          headers: { "sec-fetch-site": "same-origin" },
        }),
        { params: Promise.resolve({ entryId: row.id }) },
      );
      expect(res.status).toBe(409);
      expect(await getEntry(a.id, row.id)).toMatchObject({ confirmed: false });
    }
    expect((await runReminderTick(MORNING)).bills).toBe(0);
    expect(sendNotification).not.toHaveBeenCalled();
  });

  it("sends nothing when switched off", async () => {
    await settings({ billRemindersOn: false });
    await emi("Home loan");
    expect((await runReminderTick(MORNING)).bills).toBe(0);
    expect(sendNotification).not.toHaveBeenCalled();
  });

  it("makes today's entry from a repeating template and reminds about it", async () => {
    await createRecurring(a.id, {
      kind: "expense",
      title: "Spotify",
      category: "Subscriptions",
      amountMinor: 11_900,
      dayOfMonth: 10,
      startsOn: "2030-01-01",
    });
    expect((await runReminderTick(MORNING)).bills).toBe(1);
    expect(bills()[0]).toMatchObject({ body: "Spotify · ₹119.00" });
  });

  it("snooze sends it again ten minutes later, once", async () => {
    const loan = await emi("Home loan");
    expect((await runReminderTick(MORNING)).bills).toBe(1);
    expect(await snoozeBill(a.id, loan.id, plus(MORNING, 1), DAY)).toEqual(plus(MORNING, 11));
    expect((await runReminderTick(plus(MORNING, 5))).bills).toBe(0);
    expect((await runReminderTick(plus(MORNING, 11))).bills).toBe(1);
    expect((await runReminderTick(plus(MORNING, 12))).bills).toBe(0);
    expect(bills()).toHaveLength(2);
  });

  describe("Paid and Snooze routes", () => {
    const params = (entryId: string) => ({ params: Promise.resolve({ entryId }) });
    const post = (
      body?: unknown,
      headers: Record<string, string> = { "sec-fetch-site": "same-origin" },
    ) =>
      new Request("http://localhost:3000/api/reminders/bill", {
        method: "POST",
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
      });

    it("Paid marks an EMI paid today", async () => {
      const loan = await emi("Home loan");
      const res = await paidPost(post({ round: DAY }), params(loan.id));
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual({ ok: true });
      expect(await getEntry(a.id, loan.id)).toMatchObject({
        status: "paid",
        paidOn: todayIn("Asia/Kolkata"),
      });
      // Paid again is fine.
      expect((await paidPost(post({ round: DAY }), params(loan.id))).status).toBe(200);
    });

    it("Paid confirms an unconfirmed entry", async () => {
      const netflix = await unconfirmed("Netflix");
      expect((await paidPost(post(), params(netflix.id))).status).toBe(200);
      expect(await getEntry(a.id, netflix.id)).toMatchObject({ confirmed: true });
    });

    it("Paid stops a pending snooze", async () => {
      const loan = await emi("Home loan");
      await runReminderTick(MORNING);
      await snoozeBill(a.id, loan.id, plus(MORNING, 1), DAY);
      await paidPost(post({ round: DAY }), params(loan.id));
      expect((await runReminderTick(plus(MORNING, 11))).bills).toBe(0);
    });

    it("Snooze sets the snooze; a paid bill or another date answers 409", async () => {
      const loan = await emi("Home loan");
      const res = await billSnoozePost(post({ round: DAY }), params(loan.id));
      expect(res.status).toBe(200);
      const [row] = await db.select().from(financeEntries).where(eq(financeEntries.id, loan.id));
      expect(row.remindedKey).toMatch(/^2030-06-10\|snooze\|/);
      expect((await billSnoozePost(post({ round: "2030-06-09" }), params(loan.id))).status).toBe(
        409,
      );
      expect((await paidPost(post({ round: "2030-06-09" }), params(loan.id))).status).toBe(409);
      await paidPost(post({ round: DAY }), params(loan.id));
      expect((await billSnoozePost(post({ round: DAY }), params(loan.id))).status).toBe(409);
    });

    it("both refuse another user's entry with 404 and leave it alone", async () => {
      const theirs = await unconfirmed("Their rent", b.id);
      expect((await paidPost(post(), params(theirs.id))).status).toBe(404);
      expect((await billSnoozePost(post(), params(theirs.id))).status).toBe(404);
      const [row] = await db
        .select()
        .from(financeEntries)
        .where(and(eq(financeEntries.id, theirs.id), eq(financeEntries.userId, b.id)));
      expect(row).toMatchObject({ confirmed: false, remindedKey: null });
    });

    it("answer 401 signed out, 403 from another site, 404 for a bad id", async () => {
      const loan = await emi("Home loan");
      expect(
        (await paidPost(post(undefined, { "sec-fetch-site": "cross-site" }), params(loan.id)))
          .status,
      ).toBe(403);
      testAuth.reset("");
      expect((await paidPost(post(), params(loan.id))).status).toBe(401);
      expect((await billSnoozePost(post(), params(loan.id))).status).toBe(401);
      testAuth.reset(a.id);
      expect((await paidPost(post(), params("not-a-uuid"))).status).toBe(404);
      expect(await getEntry(a.id, loan.id)).toMatchObject({ status: "scheduled" });
    });
  });
});
