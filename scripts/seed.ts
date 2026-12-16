/**
 * Development seed: a demo user with realistic lists, subtasks, overdue,
 * recurring, completed and trashed tasks, so every view can be checked quickly.
 * It also holds the sample data the public page's screenshots show (tests/e2e/site-shots.spec.ts):
 * an active plan, a task with a reminder, three daily routines, a profile photo and a salary
 * cycle rule with last month's salary.
 *
 * Run with `pnpm db:seed`. REFUSES to run when NODE_ENV=production.
 * Re-running replaces the demo user and everything it owns.
 */
import { readFileSync } from "node:fs";
import { config } from "dotenv";

const DEMO_EMAIL = "demo@ledge.test";
const DEMO_PASSWORD = "demo-password-123"; // dev-only demo account, never used in production
const TIMEZONE = "Asia/Kolkata";

async function main() {
  if (process.env.NODE_ENV === "production") {
    console.error("Refusing to seed: NODE_ENV is production.");
    process.exit(1);
  }

  config({ path: ".env", quiet: true });
  // Sign-ups may be closed in .env; the seed needs one account, for this process only.
  process.env.ALLOW_SIGNUP = "true";

  // Imported after the checks above so nothing touches the database in production.
  const { eq } = await import("drizzle-orm");
  const { generateNKeysBetween } = await import("fractional-indexing");
  const { auth } = await import("@/server/auth");
  const { db } = await import("@/server/db/client");
  const { financeEntries, lists, tasks, user } = await import("@/server/db/schema");
  const { addDaysIso, isoWeekday } = await import("@/lib/dates");
  const { avatarUrl } = await import("@/modules/account/avatar");
  const { composeNotes } = await import("@/modules/planner/estimate");
  const { ruleForRepeat } = await import("@/modules/planner/resolve");
  const { saveAvatar } = await import("@/server/data/avatars");
  const { createList } = await import("@/server/data/lists");
  const { activatePlan, createDraft, updateDraft } = await import("@/server/data/plans");
  const { setTaskReminder } = await import("@/server/data/reminders");
  const { updateUserSettings } = await import("@/server/data/settings");
  const { completeRecurringTask, createTask } = await import("@/server/data/tasks");

  const today = new Intl.DateTimeFormat("en-CA", { timeZone: TIMEZONE }).format(new Date());
  const day = (offset: number): string => {
    const d = new Date(`${today}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() + offset);
    return d.toISOString().slice(0, 10);
  };
  const ago = (days: number, hour = 10): Date => {
    const d = new Date(`${today}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() - days);
    d.setUTCHours(hour, 0, 0, 0);
    return d;
  };
  const keys = (n: number) => generateNKeysBetween(null, null, n);

  // Start clean: removing the demo user cascades to everything it owns.
  await db.delete(user).where(eq(user.email, DEMO_EMAIL));

  const created = await auth.api.signUpEmail({
    body: { email: DEMO_EMAIL, password: DEMO_PASSWORD, name: "John Mathew" },
  });
  const userId = created.user.id;
  // Sign-in needs a confirmed email since Sprint 2; the demo account has no inbox to confirm from.
  await db.update(user).set({ emailVerified: true }).where(eq(user.id, userId));

  // The sign-up hook already created settings and the default list, General (the inbox).
  const [inbox] = await db.select().from(lists).where(eq(lists.userId, userId));
  if (!inbox?.isInbox) throw new Error("Expected the sign-up hook to create General");

  // Lists (General sorts first; new keys go after it).
  const listSpecs = [
    { name: "Home", icon: "house", color: "#f59e0b", description: "Around the house" },
    {
      name: "Work",
      icon: "briefcase",
      color: "#3b82f6",
      description: "Day job",
    },
    {
      name: "Open source",
      icon: "sprout",
      color: "#10b981",
      description: "Goal: become a regular maintainer",
      targetDate: day(60),
    },
    { name: "Admin", icon: "receipt", color: "#8b5cf6", description: "Bills and paperwork" },
  ];
  const listKeys = keys(listSpecs.length + 1).slice(1); // slot 0 belongs to General
  const insertedLists = await db
    .insert(lists)
    .values(listSpecs.map((l, i) => ({ ...l, userId, position: listKeys[i] })))
    .returning();
  const byName = Object.fromEntries(insertedLists.map((l) => [l.name, l]));
  const home = byName["Home"];
  const work = byName["Work"];
  const oss = byName["Open source"];
  const admin = byName["Admin"];

  type TaskSeed = {
    key: string;
    listId: string;
    title: string;
    parentKey?: string;
    notes?: string;
    priority?: number;
    dueDate?: string;
    dueTime?: string;
    done?: Date;
    rule?: string;
    mode?: "fixed" | "after_completion";
    originKey?: string;
    deletedAt?: Date;
  };

  const seeds: TaskSeed[] = [
    // General
    { key: "dentist", listId: inbox.id, title: "Call the dentist" },
    {
      key: "desk",
      listId: inbox.id,
      title: "Look into a standing desk",
      notes: "Compare 3 options",
    },
    // Home
    {
      key: "rent",
      listId: home.id,
      title: "Pay rent",
      priority: 3,
      dueDate: day(-2),
    },
    {
      key: "groceries",
      listId: home.id,
      title: "Buy groceries",
      dueDate: day(0),
      dueTime: "18:00",
    },
    // Due today with no time: always in the Today block, never overdue (the e2e tests rely on it).
    { key: "callmom", listId: home.id, title: "Call mom", dueDate: day(0) },
    {
      key: "tap",
      listId: home.id,
      title: "Fix the leaking tap",
      priority: 1,
      dueDate: day(3),
    },
    { key: "passport", listId: home.id, title: "Renew passport", priority: 2, dueDate: day(20) },
    { key: "trip", listId: home.id, title: "Plan weekend trip", dueDate: day(6) },
    { key: "train", listId: home.id, title: "Book train", parentKey: "trip", done: ago(1) },
    { key: "hotel", listId: home.id, title: "Book hotel", parentKey: "trip", dueDate: day(2) },
    { key: "pack", listId: home.id, title: "Pack bags", parentKey: "trip" },
    // Work (board)
    {
      key: "proposal",
      listId: work.id,
      title: "Write project proposal",
      priority: 3,
      dueDate: day(0),
      dueTime: "11:00",
    },
    {
      key: "prs",
      listId: work.id,
      title: "Review pull requests",
      priority: 2,
      dueDate: day(-1),
    },
    {
      key: "slides",
      listId: work.id,
      title: "Prepare Q4 slides",
      dueDate: day(5),
    },
    {
      key: "vendor",
      listId: work.id,
      title: "Reply to vendor about the contract",
    },
    { key: "backlog", listId: work.id, title: "Tidy up the backlog" },
    // Open source (a goal)
    {
      key: "triage",
      listId: oss.id,
      title: "Triage new issues",
      dueDate: day(2),
      rule: "FREQ=WEEKLY;BYDAY=MO",
      mode: "fixed",
    },
    {
      key: "guide",
      listId: oss.id,
      title: "Write a contributing guide",
      priority: 2,
      dueDate: day(10),
    },
    {
      key: "guide1",
      listId: oss.id,
      title: "Outline the sections",
      parentKey: "guide",
      done: ago(0, 8),
    },
    { key: "guide2", listId: oss.id, title: "Draft the first version", parentKey: "guide" },
    // Admin: an overdue recurring task and its completed snapshot
    {
      key: "invoice",
      listId: admin.id,
      title: "Send monthly invoice",
      priority: 3,
      dueDate: day(-5),
      rule: "FREQ=MONTHLY;BYMONTHDAY=1",
      mode: "after_completion",
    },
    {
      key: "invoice-prev",
      listId: admin.id,
      title: "Send monthly invoice",
      done: ago(35),
      originKey: "invoice",
    },
    // Completed in different days for the Completed view
    { key: "done-today", listId: home.id, title: "Water the plants", done: ago(0, 7) },
    { key: "done-yesterday", listId: work.id, title: "Send weekly update", done: ago(1) },
    { key: "done-earlier", listId: inbox.id, title: "Back up the laptop", done: ago(3) },
    // Trash
    { key: "trashed", listId: inbox.id, title: "Old idea (in Trash)", deletedAt: ago(2) },
  ];

  // Position keys are per (list, parent) group so ordering is independent.
  const groupOf = (s: TaskSeed) => `${s.listId}:${s.parentKey ?? ""}`;
  const counts = new Map<string, number>();
  for (const s of seeds) counts.set(groupOf(s), (counts.get(groupOf(s)) ?? 0) + 1);
  const groupKeys = new Map<string, string[]>();
  for (const [g, n] of counts) groupKeys.set(g, keys(n));
  const used = new Map<string, number>();

  const ids = new Map<string, string>();
  // Parents and origins first, so the rows they point to already exist.
  const ordered = [...seeds].sort(
    (a, b) => Number(!!a.parentKey || !!a.originKey) - Number(!!b.parentKey || !!b.originKey),
  );
  for (const s of ordered) {
    const g = groupOf(s);
    const i = used.get(g) ?? 0;
    used.set(g, i + 1);
    const [row] = await db
      .insert(tasks)
      .values({
        userId,
        listId: s.listId,
        parentId: s.parentKey ? ids.get(s.parentKey) : null,
        title: s.title,
        notes: s.notes ?? null,
        status: s.done ? "done" : "open",
        completedAt: s.done ?? null,
        priority: s.priority ?? 0,
        dueDate: s.dueDate ?? null,
        dueTime: s.dueTime ?? null,
        recurrenceRule: s.rule ?? null,
        recurrenceMode: s.mode ?? "fixed",
        recurrenceOriginId: s.originKey ? ids.get(s.originKey) : null,
        deletedAt: s.deletedAt ?? null,
        position: groupKeys.get(g)![i], // non-null: every group was sized from `seeds` above
      })
      .returning({ id: tasks.id });
    ids.set(s.key, row.id);
  }

  // The rest goes through the app's own data functions, so order keys, plan links and reminder
  // rows are made exactly as the app makes them.

  // Due today at 5 pm in General, reminding 5 minutes before (the public page's notification).
  const bill = await createTask(userId, {
    listId: inbox.id,
    title: "Pay electricity bill",
    dueDate: day(0),
    dueTime: "17:00",
  });
  if (!bill) throw new Error("Could not create the electricity bill task");
  await setTaskReminder(userId, bill.id, { kind: "before", offsetMinutes: 5 });

  // Three daily routines for Today's Repeating card, two already ticked off today ("2 of 3 done").
  const routines = ["Take vitamin D3", "Walk for 30 minutes", "Read 20 pages"];
  for (const [i, title] of routines.entries()) {
    const routine = await createTask(userId, {
      listId: home.id,
      title,
      dueDate: day(0),
      recurrenceRule: ruleForRepeat("daily", day(0)),
      recurrenceMode: "fixed",
    });
    if (!routine) throw new Error(`Could not create the routine ${title}`);
    if (i < 2) await completeRecurringTask(userId, routine.id, day(0));
  }

  // An active plan, "Start freelancing": one month of weekdays, 30 minutes a day, from the Monday
  // of last week, so today falls in week 2. Everything dated before today is done (so it reads
  // On track); on a Tuesday that is 6 of 18, with "Write your pitch" up next.
  const thisMonday = addDaysIso(day(0), 1 - isoWeekday(day(0)));
  const start = addDaysIso(thisMonday, -7);
  const end = addDaysIso(start, 29); // "1 month" is 30 days (LENGTH_DAYS)
  const at = (offset: number) => addDaysIso(start, offset);
  const phases = [
    { id: "offer", name: "Your offer", startDate: start, endDate: at(6) },
    { id: "portfolio", name: "Portfolio", startDate: at(7), endDate: at(13) },
    { id: "outreach", name: "Outreach", startDate: at(14), endDate: end },
  ];
  type PlanTaskSeed = {
    title: string;
    phase: string;
    on: number;
    minutes: number;
    notes?: string;
    weekdays?: boolean;
    milestone?: boolean;
  };
  const planTasks: PlanTaskSeed[] = [
    { title: "List the services you can sell", phase: "offer", on: 0, minutes: 30 },
    { title: "Pick one niche to focus on", phase: "offer", on: 1, minutes: 20 },
    { title: "Look at what 5 freelancers charge", phase: "offer", on: 2, minutes: 30 },
    { title: "Set your starting rates", phase: "offer", on: 3, minutes: 20 },
    { title: "Write a one-line offer", phase: "offer", on: 4, minutes: 30 },
    { title: "Pick your 3 best projects", phase: "portfolio", on: 7, minutes: 20 },
    {
      title: "Write your pitch",
      phase: "portfolio",
      on: 8,
      minutes: 30,
      notes: "Who you help, what you do for them, and one result you can point to.",
    },
    { title: "Write a case study for project 1", phase: "portfolio", on: 9, minutes: 30 },
    { title: "Write a case study for project 2", phase: "portfolio", on: 10, minutes: 30 },
    { title: "Put your portfolio page online", phase: "portfolio", on: 11, minutes: 30 },
    { title: "List 30 businesses to pitch", phase: "outreach", on: 14, minutes: 30 },
    { title: "Send 3 pitches", phase: "outreach", on: 15, minutes: 15, weekdays: true },
    { title: "Write a cold email template", phase: "outreach", on: 14, minutes: 15 },
    { title: "Post your offer on LinkedIn", phase: "outreach", on: 16, minutes: 15 },
    { title: "Follow up on every pitch", phase: "outreach", on: 21, minutes: 15 },
    { title: "Book two intro calls", phase: "outreach", on: 23, minutes: 15 },
    { title: "Send your first proposal", phase: "outreach", on: 25, minutes: 15 },
    { title: "Land a first paid client", phase: "outreach", on: 29, minutes: 15, milestone: true },
  ];
  const goal = "Start freelancing as a designer and land my first paid client";
  const draft = await createDraft(userId, { goal, title: "Start freelancing" });
  if (!draft) throw new Error("Could not create the plan draft");
  await updateDraft(userId, draft.id, {
    basics: { length: "1m", minutesPerDay: 30, startDate: start, weekdaysOnly: true },
  });
  const planList = await createList(userId, { name: "Start freelancing", targetDate: end });
  const milestoneTaskIds: string[] = [];
  for (const t of planTasks) {
    const dueDate = at(t.on);
    const made = await createTask(userId, {
      listId: planList.id,
      title: t.title,
      notes: composeNotes(t.minutes, t.notes ?? ""),
      priority: t.milestone ? 3 : 0,
      dueDate,
      recurrenceRule: t.weekdays ? ruleForRepeat("weekdays", dueDate) : null,
      recurrenceMode: "fixed",
      recurrenceUntil: t.weekdays ? end : null,
      planId: draft.id,
      planPhase: t.phase,
    });
    if (!made) throw new Error(`Could not create the plan task ${t.title}`);
    if (t.milestone) milestoneTaskIds.push(made.id);
    if (!t.weekdays && dueDate < day(0)) {
      // Ticked off in the evening of its own day, so Completed and the streak look lived in.
      await db
        .update(tasks)
        .set({ status: "done", completedAt: new Date(`${dueDate}T13:30:00Z`) })
        .where(eq(tasks.id, made.id));
    }
  }
  const plan = await activatePlan(userId, draft.id, {
    title: "Start freelancing",
    summary: "Shape one clear offer, show your best work, then pitch a few businesses every day.",
    startDate: start,
    endDate: end,
    phases,
    resources: [],
    listId: planList.id,
    listCreated: true,
    milestoneTaskIds,
  });
  if (!plan) throw new Error("Could not activate the plan");

  // A profile photo (a drawing, not a real person), shown on Home and in the sidebar.
  const photo = readFileSync("scripts/seed-assets/demo-avatar.png");
  const version = await saveAvatar(userId, "image/png", photo);
  await db
    .update(user)
    .set({ image: avatarUrl(version) })
    .where(eq(user.id, userId));

  // Money entries. The current month matches the sample sheet: inflows 28,000.00, EMIs and loans
  // 10,142.00, living expenses 4,600.00 (so net savings 13,258.00 and a savings rate of 47.4%).
  // Earlier months of the same year get plausible numbers so the annual trend is not empty.
  const year = Number(today.slice(0, 4));
  const thisMonth = Number(today.slice(5, 7));
  const on = (month: number, dom: number) =>
    `${year}-${String(month).padStart(2, "0")}-${String(dom).padStart(2, "0")}`;
  type Entry = typeof financeEntries.$inferInsert;
  const money: Entry[] = [];
  const add = (e: Omit<Entry, "userId">) => money.push({ userId, ...e });

  // Salary cycles (docs/specs/salary-cycle.md): paid on the second-last working day, with each
  // earlier month's ₹85,000 salary logged on the 28th (which moves that month's payday to the 28th;
  // this month's has not come yet). The view stays "month" so the sample-sheet numbers below hold
  // (the e2e tests read them); the screenshot script switches to the cycle view itself.
  await updateUserSettings(userId, { salaryPayday: "second_last_working", salaryDay: null });
  const salary = (entryDate: string) =>
    add({
      kind: "income",
      entryDate,
      title: "Acme Corp salary",
      category: "Salary",
      amountMinor: 8_500_000,
    });
  if (thisMonth === 1) salary(`${year - 1}-12-28`);
  add({
    kind: "income",
    entryDate: on(thisMonth, 1),
    title: "Design retainer",
    category: "Freelance",
    amountMinor: 2_500_000,
  });
  add({
    kind: "income",
    entryDate: on(thisMonth, 15),
    title: "Quarterly bonus",
    category: "Bonus",
    amountMinor: 300_000,
    notes: "Q3 performance bonus",
  });
  add({
    kind: "emi",
    entryDate: on(thisMonth, 5),
    title: "Home loan",
    category: "Home loan",
    lender: "HDFC Bank",
    emiType: "Fixed EMI",
    amountMinor: 650_000,
    status: "paid",
    paidOn: on(thisMonth, 5),
  });
  add({
    kind: "emi",
    entryDate: on(thisMonth, 10),
    title: "Car loan",
    category: "Vehicle loan",
    lender: "SBI",
    emiType: "Fixed EMI",
    amountMinor: 264_200,
    status: "paid",
    paidOn: on(thisMonth, 10),
  });
  add({
    kind: "emi",
    entryDate: on(thisMonth, 28),
    title: "Credit card bill",
    category: "Credit card",
    lender: "ICICI Bank",
    emiType: "Credit card bill",
    amountMinor: 100_000,
    status: "scheduled",
  });
  add({
    kind: "expense",
    entryDate: on(thisMonth, 3),
    title: "Metro pass and cabs",
    category: "Transportation",
    paymentMethod: "UPI",
    spendLabel: "need",
    amountMinor: 400_000,
  });
  add({
    kind: "expense",
    entryDate: on(thisMonth, 7),
    title: "Netflix and iCloud",
    category: "Subscriptions & Tech",
    paymentMethod: "Credit card",
    spendLabel: "want",
    amountMinor: 60_000,
    notes: "Monthly plans",
  });
  add({
    kind: "investment",
    entryDate: on(thisMonth, 6),
    title: "Index fund SIP",
    category: "Mutual fund",
    platform: "Groww",
    amountMinor: 500_000,
  });

  for (let m = 1; m < thisMonth; m++) {
    salary(on(m, 28));
    if (m % 3 === 0) {
      add({
        kind: "income",
        entryDate: on(m, 20),
        title: "Freelance project",
        category: "Freelance",
        amountMinor: 400_000 + m * 10_000,
      });
    }
    add({
      kind: "emi",
      entryDate: on(m, 5),
      title: "Home loan",
      category: "Home loan",
      lender: "HDFC Bank",
      emiType: "Fixed EMI",
      amountMinor: 650_000,
      status: "paid",
      paidOn: on(m, 5),
    });
    add({
      kind: "emi",
      entryDate: on(m, 10),
      title: "Car loan",
      category: "Vehicle loan",
      lender: "SBI",
      emiType: "Fixed EMI",
      amountMinor: 264_200,
      status: "paid",
      paidOn: on(m, 11),
    });
    add({
      kind: "expense",
      entryDate: on(m, 4),
      title: "Groceries",
      category: "Food & Groceries",
      paymentMethod: "UPI",
      spendLabel: "need",
      amountMinor: 600_000 + m * 15_000,
    });
    add({
      kind: "expense",
      entryDate: on(m, 12),
      title: "Electricity and internet",
      category: "Housing & Utilities",
      paymentMethod: "Net banking",
      amountMinor: 220_000,
    });
    add({
      kind: "expense",
      entryDate: on(m, 18),
      title: "Dinner out",
      category: "Dining & Entertainment",
      paymentMethod: "Credit card",
      spendLabel: "want",
      amountMinor: 180_000 + (m % 4) * 20_000,
    });
    add({
      kind: "investment",
      entryDate: on(m, 6),
      title: "Index fund SIP",
      category: "Mutual fund",
      platform: "Groww",
      amountMinor: 500_000,
    });
  }
  await db.insert(financeEntries).values(money);

  console.log(`Seeded demo user ${DEMO_EMAIL} (password: ${DEMO_PASSWORD})`);
  console.log(
    `  ${insertedLists.length + 1} lists, ${seeds.length} tasks, ${money.length} money entries`,
  );
  process.exit(0);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
