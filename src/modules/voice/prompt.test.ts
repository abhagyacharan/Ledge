import { describe, expect, it } from "vitest";
import { fakeReply } from "./fake";
import { VOICE_ACTION_VARIANTS, VOICE_JSON_SCHEMA } from "./json-schema";
import { buildUserMessage, buildWhisperPrompt, VOICE_SYSTEM_PROMPT } from "./prompt";
import {
  modelCreateList,
  modelCreateTask,
  modelLogEntry,
  modelMarkEmiPaid,
  modelReply,
  modelUnclear,
} from "./schema";

describe("the JSON schema sent to Groq", () => {
  const zodVariants = {
    create_list: modelCreateList,
    create_task: modelCreateTask,
    log_entry: modelLogEntry,
    mark_emi_paid: modelMarkEmiPaid,
    unclear: modelUnclear,
  };

  it("has the same fields as the Zod reply schema, all required and closed", () => {
    for (const [type, zod] of Object.entries(zodVariants)) {
      const json = VOICE_ACTION_VARIANTS[type as keyof typeof VOICE_ACTION_VARIANTS];
      expect(Object.keys(json.properties).sort()).toEqual(Object.keys(zod.shape).sort());
      expect([...json.required].sort()).toEqual(Object.keys(zod.shape).sort());
      expect(json.additionalProperties).toBe(false);
    }
    expect(VOICE_JSON_SCHEMA.required).toEqual(["actions"]);
    expect(VOICE_JSON_SCHEMA.additionalProperties).toBe(false);
  });
});

describe("prompt", () => {
  it("puts today's facts, the lists, EMIs and the words in the user message", () => {
    const message = buildUserMessage(
      {
        today: "2026-11-15",
        weekday: "Sunday",
        timeZone: "Asia/Kolkata",
        currency: "INR",
        lists: ["General", "Work"],
        emis: [
          {
            ref: "E1",
            title: "Bike loan",
            category: "Vehicle loan",
            amount: "7000",
            dueDate: "2026-11-10",
          },
        ],
        languages: ["English", "Telugu"],
        titleLanguage: "as_spoken",
      },
      "paid the bike loan",
    );
    expect(message).toContain('"languages":["English","Telugu"]');
    expect(message).toContain('"titleLanguage":"as_spoken"');
    expect(message).toContain('"today":"2026-11-15"');
    expect(message).toContain('"Work"');
    expect(message).toContain('"ref":"E1"');
    expect(message).toContain("Food & Groceries");
    expect(message).toContain('"""paid the bike loan"""');
  });

  it("keeps the system prompt fixed (no dates or names inside it)", () => {
    expect(VOICE_SYSTEM_PROMPT).not.toMatch(/\d{4}-\d{2}-\d{2}/);
  });

  it("teaches the system prompt about mixed speech, number words and kal", () => {
    expect(VOICE_SYSTEM_PROMPT).toContain("Languages");
    expect(VOICE_SYSTEM_PROMPT).toContain("paanch sau");
    expect(VOICE_SYSTEM_PROMPT).toContain('"kal"');
    expect(VOICE_SYSTEM_PROMPT).toContain("titleLanguage");
  });

  it("adds native-script language names to the Whisper vocabulary", () => {
    expect(buildWhisperPrompt([], [], ["en", "te"])).toContain("తెలుగు");
    expect(buildWhisperPrompt([], [], ["en"])).not.toContain("తెలుగు");
    const long = buildWhisperPrompt(
      Array.from({ length: 200 }, (_, i) => `List number ${i}`),
      [],
      ["hi", "te", "ta"],
    );
    expect(long.length).toBeLessThanOrEqual(620);
  });

  it("builds a short, de-duplicated Whisper vocabulary", () => {
    const prompt = buildWhisperPrompt(["General", "Work", "work"], ["Swiggy dinner", "Petrol"]);
    expect(prompt.split(", ").filter((w) => w.toLowerCase() === "work")).toHaveLength(1);
    expect(prompt).toContain("Swiggy dinner");
    expect(prompt).toContain("UPI");
    const long = buildWhisperPrompt(
      Array.from({ length: 200 }, (_, i) => `List number ${i}`),
      [],
    );
    expect(long.length).toBeLessThanOrEqual(620);
  });
});

describe("fake mode replies", () => {
  const emis = [
    {
      ref: "E1",
      title: "Bike loan",
      category: "Vehicle loan",
      amount: "7000",
      dueDate: "2026-11-10",
    },
  ];
  const reply = (text: string) => modelReply.parse(fakeReply(text, "2026-11-15", emis));

  it("hears a reminder and a time, and keeps them out of the title", () => {
    const { actions } = reply(
      "Create a task to call mom tomorrow at 5pm and remind me 10 minutes before",
    );
    expect(actions).toEqual([
      expect.objectContaining({
        type: "create_task",
        title: "Call mom",
        dueDate: "2026-11-16",
        dueTime: "17:00",
        reminder: "before_10",
      }),
    ]);
    expect(
      reply("Add a task to pay rent today, remind me an hour before").actions[0],
    ).toMatchObject({ title: "Pay rent", reminder: "before_60" });
    expect(reply("Add a task to stretch remind me at the time").actions[0]).toMatchObject({
      reminder: "at_due",
    });
    // 7 minutes is not one of the choices: no reminder rather than a wrong one.
    expect(reply("Add a task to stretch remind me 7 minutes before").actions[0]).toMatchObject({
      reminder: null,
    });
    expect(reply("Add a task to stretch").actions[0]).toMatchObject({ reminder: null });
  });

  it("a reply without a reminder, or with an unknown one, reads as no reminder", () => {
    const base = {
      type: "create_task",
      title: "Pay rent",
      list: null,
      listRef: null,
      dueDate: null,
      dueTime: null,
      priority: "none",
      notes: null,
      repeatEvery: "none",
      repeatInterval: null,
      repeatDays: [],
      repeatUntil: null,
    };
    expect(modelCreateTask.parse(base).reminder).toBeNull();
    expect(modelCreateTask.parse({ ...base, reminder: "soon" }).reminder).toBeNull();
    expect(modelCreateTask.parse({ ...base, reminder: "before_15" }).reminder).toBe("before_15");
  });

  it("splits an expense and a task", () => {
    const { actions } = reply(
      "Spent 500 on petrol today and create a task to make blueberry cheesecake",
    );
    expect(actions.map((a) => a.type)).toEqual(["log_entry", "create_task"]);
    expect(actions[0]).toMatchObject({
      amount: "500",
      category: "Transportation",
      date: "2026-11-15",
    });
    expect(actions[1]).toMatchObject({ title: "Make blueberry cheesecake" });
  });

  it("hears a repeat and keeps it out of the title", () => {
    const daily = reply("Add a task to take vitamin D3 every day from today").actions[0];
    expect(daily).toMatchObject({
      type: "create_task",
      title: "Take vitamin D3",
      dueDate: "2026-11-15",
      repeatEvery: "day",
      repeatDays: [],
    });
    const weekly = reply("Add a task to take supplements every day on Wednesday").actions[0];
    expect(weekly).toMatchObject({
      title: "Take supplements",
      repeatEvery: "week",
      repeatDays: ["WE"],
    });
    expect(reply("Add a task to call mom").actions[0]).toMatchObject({ repeatEvery: "none" });
  });

  it("marks an EMI paid", () => {
    const { actions } = reply("Had to pay the EMI of bike loan of 7,000 rupees today");
    expect(actions[0]).toMatchObject({ type: "mark_emi_paid", emi: "E1" });
  });

  it("creates a list with its tasks", () => {
    const { actions } = reply(
      "Create a list called photography, and in that add 2 tasks such as take 5 photos of sun and click 10 photos of the moon today",
    );
    expect(actions[0]).toMatchObject({ type: "create_list", name: "Photography" });
    expect(actions.slice(1).every((a) => a.type === "create_task" && a.listRef === "L1")).toBe(
      true,
    );
    expect(actions).toHaveLength(3);
  });

  it("reads UPI and a foreign currency word", () => {
    const { actions } = reply("spent $500 on red bull cans via upi");
    expect(actions[0]).toMatchObject({
      paymentMethod: "UPI",
      currencyWord: "dollars",
      category: "Food & Groceries",
    });
  });

  it("understands a Hindi sentence", () => {
    const { actions } = reply("kal doodh lena hai aur 450 lunch pe kharch kiye");
    expect(actions[0]).toMatchObject({
      type: "create_task",
      title: "Buy milk",
      dueDate: "2026-11-16",
    });
    expect(actions[1]).toMatchObject({
      type: "log_entry",
      amount: "450",
      title: "Lunch",
      category: "Dining & Entertainment",
    });
  });

  it("understands a Telugu and English mix", () => {
    const { actions } = reply("repu gym ki vellali, 200 auto ki pay chesanu");
    expect(actions[0]).toMatchObject({
      type: "create_task",
      title: "Go to the gym",
      dueDate: "2026-11-16",
    });
    expect(actions[1]).toMatchObject({
      type: "log_entry",
      amount: "200",
      title: "Auto",
      category: "Transportation",
    });
  });

  it("marks anything else unclear", () => {
    expect(reply("hello there").actions[0].type).toBe("unclear");
  });
});
