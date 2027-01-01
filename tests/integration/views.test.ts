import { beforeEach, describe, expect, it } from "vitest";
import { sortByPosition } from "@/lib/ordering";
import { createList, setListArchived, setListViewSettings, trashList } from "@/server/data/lists";
import {
  createTask,
  getListTasks,
  getTask,
  reorderTask,
  setTaskDone,
  trashTask,
} from "@/server/data/tasks";
import {
  countDoneTasks,
  getAllTasks,
  getCompletedTasks,
  getCompletedTasksOn,
  getDueBetweenTasks,
  getDueByTasks,
  getTodayTaskCounts,
} from "@/server/data/views";
import { db } from "@/server/db/client";
import { lists, tasks } from "@/server/db/schema";
import { eq } from "drizzle-orm";
import { parseViewSettings } from "@/modules/todos/view-settings";
import { createUser, resetAuthData, type TestUser } from "../helpers/fast-users";

let a: TestUser;
let b: TestUser;

beforeEach(async () => {
  process.env.ALLOW_SIGNUP = "true";
  await resetAuthData();
  a = await createUser("a@example.com", "A");
  b = await createUser("b@example.com", "B");
});

async function listFor(user: TestUser, name = "List") {
  return createList(user.id, { name });
}

async function taskFor(user: TestUser, listId: string, title: string, extra = {}) {
  const task = await createTask(user.id, { listId, title, ...extra });
  if (!task) throw new Error("expected the task to be created");
  return task;
}

/** Ticks a task off at an exact moment. */
async function finishAt(user: TestUser, listId: string, title: string, at: string) {
  const task = await taskFor(user, listId, title);
  await setTaskDone(user.id, task.id, true);
  await db
    .update(tasks)
    .set({ completedAt: new Date(at) })
    .where(eq(tasks.id, task.id));
  return task;
}

describe("Home's task figures and one day's finished tasks", () => {
  const INDIA = "Asia/Kolkata"; // midnight there is 18:30 UTC the day before

  it("counts what the full lists hold, leaving out Trash, archived lists and other people", async () => {
    const home = await listFor(a, "Home");
    const parent = await taskFor(a, home.id, "Overdue", { dueDate: "2026-11-08" });
    await taskFor(a, home.id, "Its subtask", { dueDate: "2026-11-10", parentId: parent.id });
    await taskFor(a, home.id, "Today", { dueDate: "2026-11-10" });
    await taskFor(a, home.id, "Tomorrow", { dueDate: "2026-11-11" });
    await taskFor(a, home.id, "Undated");
    const gone = await taskFor(a, home.id, "In Trash", { dueDate: "2026-11-01" });
    await trashTask(a.id, gone.id);
    const away = await listFor(a, "Away");
    await taskFor(a, away.id, "Archived", { dueDate: "2026-11-01" });
    await finishAt(a, away.id, "Archived and done", "2026-11-10T06:00:00Z");
    await setListArchived(a.id, away.id, true);
    await finishAt(a, home.id, "Done", "2026-11-10T06:00:00Z");
    const theirs = await listFor(b, "Theirs");
    await taskFor(b, theirs.id, "B overdue", { dueDate: "2026-11-01" });
    await finishAt(b, theirs.id, "B done", "2026-11-10T06:00:00Z");

    expect(await getTodayTaskCounts(a.id, "2026-11-10", INDIA)).toEqual({
      dueToday: 2,
      overdue: 1,
      doneToday: 1,
      overdueDate: "2026-11-08",
    });
    expect(await getDueByTasks(a.id, "2026-11-10")).toHaveLength(3);
  });

  it("gives the overdue date only when there is exactly one, and zeros when there is nothing", async () => {
    const home = await listFor(a, "Home");
    expect(await getTodayTaskCounts(a.id, "2026-11-10", INDIA)).toEqual({
      dueToday: 0,
      overdue: 0,
      doneToday: 0,
      overdueDate: null,
    });
    await taskFor(a, home.id, "One", { dueDate: "2026-11-01" });
    await taskFor(a, home.id, "Two", { dueDate: "2026-11-02" });
    expect(await getTodayTaskCounts(a.id, "2026-11-10", INDIA)).toMatchObject({
      overdue: 2,
      overdueDate: null,
    });
  });

  it("starts and ends the day at the user's own midnight", async () => {
    const home = await listFor(a, "Home");
    await finishAt(a, home.id, "just before", "2026-11-09T18:29:59.999Z");
    await finishAt(a, home.id, "first moment", "2026-11-09T18:30:00Z");
    await finishAt(a, home.id, "last moment", "2026-11-10T18:29:59.999Z");
    await finishAt(a, home.id, "just after", "2026-11-10T18:30:00Z");
    expect(titles(await getCompletedTasksOn(a.id, "2026-11-10", INDIA))).toEqual([
      "first moment",
      "last moment",
    ]);
    expect((await getTodayTaskCounts(a.id, "2026-11-10", INDIA)).doneToday).toBe(2);
  });

  it("covers the whole of a 25-hour day when the clocks go back", async () => {
    const home = await listFor(a, "Home");
    await finishAt(a, home.id, "early", "2026-11-01T04:00:00Z"); // 00:00 in New York, summer time
    await finishAt(a, home.id, "late", "2026-11-02T04:59:00Z"); // 23:59, winter time
    await finishAt(a, home.id, "next day", "2026-11-02T05:00:00Z");
    expect(titles(await getCompletedTasksOn(a.id, "2026-11-01", "America/New_York"))).toEqual([
      "early",
      "late",
    ]);
  });
});

const titles = (rows: { title: string }[]) => rows.map((r) => r.title).sort();

describe("Today and Upcoming queries", () => {
  it("getDueByTasks returns open tasks due today or earlier, with list context", async () => {
    const home = await listFor(a, "Home");
    await taskFor(a, home.id, "Overdue", { dueDate: "2026-11-01" });
    await taskFor(a, home.id, "Today", { dueDate: "2026-11-10" });
    await taskFor(a, home.id, "Tomorrow", { dueDate: "2026-11-11" });
    await taskFor(a, home.id, "Undated");
    const finished = await taskFor(a, home.id, "Finished", { dueDate: "2026-11-02" });
    await setTaskDone(a.id, finished.id, true);

    const rows = await getDueByTasks(a.id, "2026-11-10");
    expect(titles(rows)).toEqual(["Overdue", "Today"]);
    const row = rows.find((r) => r.title === "Overdue");
    expect(row).toMatchObject({ listName: "Home", listIsInbox: false });
  });

  it("includes dated subtasks, with the parent's title", async () => {
    const home = await listFor(a, "Home");
    const parent = await taskFor(a, home.id, "Plan trip");
    await taskFor(a, home.id, "Book hotel", { parentId: parent.id, dueDate: "2026-11-10" });
    const rows = await getDueByTasks(a.id, "2026-11-10");
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ title: "Book hotel", parentTitle: "Plan trip" });
  });

  it("getDueBetweenTasks is inclusive at both ends", async () => {
    const home = await listFor(a);
    await taskFor(a, home.id, "before", { dueDate: "2026-11-10" });
    await taskFor(a, home.id, "first", { dueDate: "2026-11-11" });
    await taskFor(a, home.id, "last", { dueDate: "2026-11-24" });
    await taskFor(a, home.id, "after", { dueDate: "2026-11-25" });
    const rows = await getDueBetweenTasks(a.id, "2026-11-11", "2026-11-24");
    expect(titles(rows)).toEqual(["first", "last"]);
  });
});

describe("what the views hide", () => {
  it("hides trashed tasks, trashed lists and archived lists, and their tasks", async () => {
    const shown = await listFor(a, "Shown");
    const archived = await listFor(a, "Archived");
    const trashed = await listFor(a, "Trashed");
    await taskFor(a, shown.id, "visible", { dueDate: "2026-11-01" });
    const gone = await taskFor(a, shown.id, "in trash", { dueDate: "2026-11-01" });
    await taskFor(a, archived.id, "archived list task", { dueDate: "2026-11-01" });
    await taskFor(a, trashed.id, "trashed list task", { dueDate: "2026-11-01" });
    await trashTask(a.id, gone.id);
    await setListArchived(a.id, archived.id, true);
    await trashList(a.id, trashed.id);

    expect(titles(await getDueByTasks(a.id, "2026-11-10"))).toEqual(["visible"]);
    expect(titles(await getAllTasks(a.id))).toEqual(["visible"]);
  });

  it("never returns another user's tasks", async () => {
    const mine = await listFor(a);
    const theirs = await listFor(b);
    await taskFor(a, mine.id, "mine", { dueDate: "2026-11-01" });
    await taskFor(b, theirs.id, "theirs", { dueDate: "2026-11-01" });
    expect(titles(await getDueByTasks(a.id, "2026-11-10"))).toEqual(["mine"]);
    expect(titles(await getAllTasks(a.id))).toEqual(["mine"]);
    expect(titles(await getDueBetweenTasks(a.id, "2026-01-01", "2026-12-31"))).toEqual(["mine"]);
    expect(await getCompletedTasks(a.id)).toEqual([]);
  });
});

describe("All and Completed queries", () => {
  it("getAllTasks returns open and done tasks including subtasks", async () => {
    const home = await listFor(a);
    const parent = await taskFor(a, home.id, "parent");
    await taskFor(a, home.id, "child", { parentId: parent.id });
    const done = await taskFor(a, home.id, "done");
    await setTaskDone(a.id, done.id, true);
    expect(titles(await getAllTasks(a.id))).toEqual(["child", "done", "parent"]);
  });

  it("openOnly leaves finished tasks out but keeps an open parent's finished subtasks", async () => {
    const home = await listFor(a);
    const parent = await taskFor(a, home.id, "open parent");
    const step = await taskFor(a, home.id, "done step", { parentId: parent.id });
    await setTaskDone(a.id, step.id, true);
    const old = await taskFor(a, home.id, "done parent");
    const oldStep = await taskFor(a, home.id, "done step of done parent", { parentId: old.id });
    await setTaskDone(a.id, oldStep.id, true);
    await setTaskDone(a.id, old.id, true);

    expect(titles(await getAllTasks(a.id, { openOnly: true }))).toEqual([
      "done step",
      "open parent",
    ]);
  });

  it("getAllTasks puts open tasks before finished ones, so a row limit never drops them", async () => {
    const home = await listFor(a);
    const first = await taskFor(a, home.id, "done first");
    const second = await taskFor(a, home.id, "done second");
    await setTaskDone(a.id, first.id, true);
    await setTaskDone(a.id, second.id, true);
    await taskFor(a, home.id, "open");
    expect((await getAllTasks(a.id)).map((t) => t.title)).toEqual([
      "open",
      "done second",
      "done first",
    ]);
  });

  it("countDoneTasks counts finished top-level tasks that the view would show, only mine", async () => {
    const home = await listFor(a);
    const archived = await listFor(a, "Archived");
    const theirs = await listFor(b);
    const parent = await taskFor(a, home.id, "done");
    const step = await taskFor(a, home.id, "done step", { parentId: parent.id });
    const gone = await taskFor(a, home.id, "done, in Trash");
    const away = await taskFor(a, archived.id, "done, archived list");
    await taskFor(a, home.id, "open");
    const other = await taskFor(b, theirs.id, "not mine");
    for (const t of [step, parent, gone, away]) await setTaskDone(a.id, t.id, true);
    await setTaskDone(b.id, other.id, true);
    await trashTask(a.id, gone.id);
    await setListArchived(a.id, archived.id, true);

    expect(await countDoneTasks(a.id)).toBe(1);
  });

  it("view and list rows never carry the full-text search column", async () => {
    const home = await listFor(a);
    await taskFor(a, home.id, "plain");
    const [viewRow] = await getAllTasks(a.id);
    const [listRow] = await getListTasks(a.id, home.id);
    expect(viewRow).not.toHaveProperty("search");
    expect(listRow).not.toHaveProperty("search");
  });

  it("getCompletedTasks returns finished tasks newest first and respects the limit", async () => {
    const home = await listFor(a);
    const first = await taskFor(a, home.id, "first");
    const second = await taskFor(a, home.id, "second");
    const open = await taskFor(a, home.id, "still open");
    await setTaskDone(a.id, first.id, true);
    await new Promise((r) => setTimeout(r, 15));
    await setTaskDone(a.id, second.id, true);
    expect(open.status).toBe("open");

    expect((await getCompletedTasks(a.id)).map((t) => t.title)).toEqual(["second", "first"]);
    expect((await getCompletedTasks(a.id, 1)).map((t) => t.title)).toEqual(["second"]);
  });
});

describe("reorderTask (drag and drop)", () => {
  async function seedThree() {
    const list = await listFor(a);
    const one = await taskFor(a, list.id, "one");
    const two = await taskFor(a, list.id, "two");
    const three = await taskFor(a, list.id, "three");
    return { list, one, two, three };
  }
  const order = async (listId: string) =>
    sortByPosition(await getListTasks(a.id, listId)).map((t) => t.title);

  it("puts a task between two neighbours", async () => {
    const { list, one, two, three } = await seedThree();
    await reorderTask(a.id, three.id, { afterId: one.id, beforeId: two.id });
    expect(await order(list.id)).toEqual(["one", "three", "two"]);
  });

  it("moves to the top and to the bottom", async () => {
    const { list, one, two, three } = await seedThree();
    await reorderTask(a.id, three.id, { afterId: null, beforeId: one.id });
    expect(await order(list.id)).toEqual(["three", "one", "two"]);
    await reorderTask(a.id, three.id, { afterId: two.id, beforeId: null });
    expect(await order(list.id)).toEqual(["one", "two", "three"]);
  });

  it("survives many moves in a row", async () => {
    const { list, one, two, three } = await seedThree();
    for (let i = 0; i < 20; i++) {
      await reorderTask(a.id, three.id, { afterId: one.id, beforeId: two.id });
      await reorderTask(a.id, two.id, { afterId: one.id, beforeId: three.id });
    }
    expect(await order(list.id)).toEqual(["one", "two", "three"]);
  });

  it("refuses neighbours from another list, another parent, or itself", async () => {
    const { one, two } = await seedThree();
    const other = await listFor(a, "Other");
    const elsewhere = await taskFor(a, other.id, "elsewhere");
    const child = await taskFor(a, (await getTask(a.id, one.id))?.listId ?? "", "child", {
      parentId: one.id,
    });
    expect(await reorderTask(a.id, one.id, { afterId: elsewhere.id })).toBeNull();
    expect(await reorderTask(a.id, one.id, { beforeId: child.id })).toBeNull();
    expect(await reorderTask(a.id, one.id, { afterId: one.id })).toBeNull();
    expect(await reorderTask(a.id, two.id, { afterId: crypto.randomUUID() })).toBeNull();
  });

  it("copes with out-of-order neighbours by placing the task after the first", async () => {
    const { list, one, two, three } = await seedThree();
    // "after" is actually below "before": the call must not throw.
    const result = await reorderTask(a.id, one.id, { afterId: three.id, beforeId: two.id });
    expect(result).not.toBeNull();
    expect((await order(list.id)).at(-1)).toBe("one");
  });

  it("another user cannot reorder my tasks or use my tasks as neighbours", async () => {
    const { list, one, two } = await seedThree();
    const theirs = await listFor(b);
    const theirTask = await taskFor(b, theirs.id, "theirs");
    expect(await reorderTask(b.id, one.id, { afterId: null, beforeId: two.id })).toBeNull();
    expect(await reorderTask(b.id, theirTask.id, { afterId: one.id })).toBeNull();
    expect(await order(list.id)).toEqual(["one", "two", "three"]);
  });
});

describe("saved view settings", () => {
  it("are stored on the list and read back", async () => {
    const list = await listFor(a);
    const settings = { sort: "due", group: "priority", showCompleted: true };
    expect(await setListViewSettings(a.id, list.id, settings)).toBe(true);
    const [row] = await db.select().from(lists).where(eq(lists.id, list.id));
    expect(parseViewSettings(row.viewSettings)).toMatchObject(settings);
  });

  it("another user cannot change my list's view settings", async () => {
    const list = await listFor(a);
    expect(await setListViewSettings(b.id, list.id, { sort: "priority" })).toBe(false);
    const [row] = await db.select().from(lists).where(eq(lists.id, list.id));
    expect(parseViewSettings(row.viewSettings).sort).toBe("manual");
  });

  it("a trashed list's settings cannot be changed", async () => {
    const list = await listFor(a);
    await trashList(a.id, list.id);
    expect(await setListViewSettings(a.id, list.id, { sort: "due" })).toBe(false);
  });
});
