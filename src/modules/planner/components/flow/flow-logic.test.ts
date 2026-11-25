import { describe, expect, it } from "vitest";
import { basicsLine, basicsMinutes, formatTotalTime } from "./basics-line";
import {
  answerText,
  basicsSoFar,
  buildSoFar,
  BUSY_SECONDS,
  isBusyReason,
  lengthWords,
  makingLines,
  nextMonday,
  sameTarget,
  startModeOf,
  storedStart,
  summaryLine,
  timeWords,
} from "./flow-logic";
import { stageBar, stepProgress } from "./progress";
import { draftStepLabel } from "./step-label";
import type { PlanAnswer, PlanBasics, PlanQuestion } from "../../schema";

const today = "2026-11-23"; // a Monday

const q = (id: string): PlanQuestion => ({
  id,
  kind: "text",
  text: id,
  options: [],
  scaleLabels: null,
  because: null,
});
const a = (questionId: string): PlanAnswer => ({
  questionId,
  question: questionId,
  kind: "text",
  value: "x",
  custom: null,
});

describe("draftStepLabel", () => {
  const base = { questions: null, followups: null, answers: [] };
  it("names each step", () => {
    expect(draftStepLabel({ ...base, step: "goal" })).toBe("Draft · goal");
    expect(draftStepLabel({ ...base, step: "basics" })).toBe("Draft · basics");
    expect(draftStepLabel({ ...base, step: "making" })).toBe("Draft · making");
    expect(draftStepLabel({ ...base, step: "review" })).toBe("Draft · ready to review");
    expect(draftStepLabel({ ...base, step: null })).toBe("Draft · ready to review");
  });
  it("counts the next question", () => {
    const questions = [q("q1"), q("q2"), q("q3"), q("q4"), q("q5")];
    expect(draftStepLabel({ ...base, step: "questions", questions })).toBe(
      "Draft · question 1 of 5",
    );
    expect(
      draftStepLabel({ ...base, step: "questions", questions, answers: [a("q1"), a("q2")] }),
    ).toBe("Draft · question 3 of 5");
    expect(
      draftStepLabel({
        ...base,
        step: "questions",
        questions: [q("q1")],
        answers: [a("q1")],
      }),
    ).toBe("Draft · question 1 of 1");
  });
  it("counts follow-ups separately from the main questions", () => {
    expect(
      draftStepLabel({
        ...base,
        step: "followups",
        questions: [q("q1")],
        followups: [q("f1"), q("f2")],
        answers: [a("q1"), a("f1")],
      }),
    ).toBe("Draft · follow-up 2 of 2");
  });
});

describe("stepProgress and stepEyebrow", () => {
  it("grows through the steps", () => {
    const values = [
      stepProgress({ name: "goal" }),
      stepProgress({ name: "basics" }),
      stepProgress({ name: "questions", index: 0, total: 5 }),
      stepProgress({ name: "questions", index: 4, total: 5 }),
      stepProgress({ name: "followups", index: 0, total: 2 }),
      stepProgress({ name: "making" }),
      stepProgress({ name: "review" }),
    ];
    expect([...values].sort((x, y) => x - y)).toEqual(values);
    expect(values[values.length - 1]).toBe(100);
  });
  it("names every stage and never says Step 1 of 4", () => {
    const labels = (s: Parameters<typeof stageBar>[0]) => stageBar(s).map((x) => x.label);
    expect(labels({ name: "goal" })).toEqual(["Goal", "Basics", "Questions, about 5", "Your plan"]);
    expect(labels({ name: "questions", index: 1, total: 5 })[2]).toBe("Questions 2 of 5");
    expect(labels({ name: "followups", index: 0, total: 2 })[2]).toBe("Last questions, 1 of 2");
    expect(labels({ name: "making" })[2]).toBe("Questions");
    expect(stageBar({ name: "basics" }).map((x) => x.state)).toEqual([
      "done",
      "current",
      "todo",
      "todo",
    ]);
    expect(stageBar({ name: "followups", index: 0, total: 2 })[1].state).toBe("done");
    expect(stageBar({ name: "making" })[3].state).toBe("current");
  });
});

const basics30: PlanBasics = { length: "1m", minutesPerDay: 30, weekdaysOnly: true };

describe("basics start and weekdays", () => {
  it("finds next Monday strictly after today", () => {
    expect(nextMonday("2026-11-23")).toBe("2026-11-30"); // Monday -> a week on
    expect(nextMonday("2026-11-26")).toBe("2026-11-30"); // Thursday
  });
  it("maps a start date to its chip", () => {
    expect(startModeOf(undefined, today)).toBe("today");
    expect(startModeOf("2026-11-20", today)).toBe("today");
    expect(startModeOf("2026-11-30", today)).toBe("monday");
    expect(startModeOf("2026-12-02", today)).toBe("pick");
    expect(storedStart(today, today)).toBeUndefined();
    expect(storedStart("2026-12-02", today)).toBe("2026-12-02");
  });
  it("words the time with weekdays, but not with weekends only", () => {
    expect(timeWords(basics30)).toBe("30 min a day, weekdays");
    expect(timeWords({ minutesPerDay: "weekends", weekdaysOnly: true })).toBe("weekends only");
    expect(timeWords({ minutesPerDay: 120 })).toBe("2+ hours a day");
  });
  it("writes the summary line", () => {
    // 30 min on 5 days a week = 2 h 30
    expect(summaryLine(basics30, today, "en-GB")).toBe(
      "Mon 23 Nov – Tue 22 Dec · about 2 h 30 a week",
    );
    expect(summaryLine({ ...basics30, startDate: "2026-11-30" }, today, "en-GB")).toBe(
      "Mon 30 Nov – Tue 29 Dec · about 2 h 30 a week",
    );
    expect(summaryLine({ length: { date: today }, minutesPerDay: 30 }, today, "en-GB")).toBeNull();
  });
  it("says where the plan starts", () => {
    expect(basicsSoFar(basics30, today, "en-GB")).toBe(
      "1 month from today · 30 min a day, weekdays",
    );
    expect(lengthWords({ ...basics30, startDate: "2026-11-30" }, today, "en-GB")).toBe(
      "1 month from Mon 30 Nov",
    );
  });
});

describe("your plan so far", () => {
  const main = [
    { ...q("q1"), text: "What kind of websites?" },
    { ...q("q2"), text: "What can you do already?" },
    { ...q("q3"), text: "How good are you at web design?" },
  ];
  const answers: PlanAnswer[] = [
    { ...a("q1"), value: "Landing pages" },
    { ...a("q2"), value: ["HTML and CSS", "Webflow"] },
  ];
  const base = {
    goal: "Start freelancing",
    basics: basics30,
    questions: main,
    followups: null,
    answers,
    today,
    locale: "en-GB",
  };
  it("has a line for the goal, basics and each answer, and marks the current one", () => {
    const lines = buildSoFar({ ...base, here: { kind: "question", round: "main", index: 2 } });
    expect(lines.map((l) => l.label)).toEqual([
      "Goal",
      "Basics",
      "What kind of websites",
      "What can you do already",
      "How good are you at web design",
    ]);
    expect(lines[3].text).toBe("HTML and CSS, Webflow");
    expect(lines[4]).toMatchObject({ current: true, text: "" });
    expect(lines[2].target).toEqual({ kind: "question", round: "main", index: 0 });
  });
  it("leaves out questions not reached yet", () => {
    const lines = buildSoFar({ ...base, here: { kind: "basics" } });
    expect(lines).toHaveLength(4);
    expect(lines.some((l) => l.current)).toBe(false);
  });
  it("shows the basics as answering now before they are saved", () => {
    const lines = buildSoFar({
      ...base,
      basics: null,
      questions: null,
      answers: [],
      here: { kind: "basics" },
    });
    expect(lines.map((l) => l.key)).toEqual(["goal", "basics"]);
    expect(lines[1].current).toBe(true);
  });
  it("counts scale answers and custom text", () => {
    expect(answerText({ ...a("x"), kind: "scale", value: 3 })).toBe("3 of 5");
    expect(answerText({ ...a("x"), value: null, custom: " my own " })).toBe("my own");
    expect(answerText({ ...a("x"), value: null })).toBe("");
    expect(sameTarget({ kind: "basics" }, { kind: "basics" })).toBe(true);
    expect(sameTarget(null, { kind: "goal" })).toBe(false);
  });
});

describe("making read-back", () => {
  it("builds checked lines from the answers", () => {
    const questions = [
      { ...q("q1"), text: "What kind of websites?" },
      { ...q("q2"), text: "What does done look like at the end?" },
    ];
    const lines = makingLines({
      basics: basics30,
      questions,
      followups: null,
      answers: [
        { ...a("q1"), value: "Landing pages" },
        { ...a("q2"), value: "land a first paid client" },
      ],
      today,
      locale: "en-GB",
    });
    expect(lines).toEqual([
      "1 month from Mon 23 Nov",
      "30 min a day, weekdays",
      "Landing pages",
      "Ends with: land a first paid client",
    ]);
  });
  it("leaves out what it does not know", () => {
    expect(
      makingLines({
        basics: null,
        questions: null,
        followups: null,
        answers: [],
        today,
        locale: "en-GB",
      }),
    ).toEqual([]);
  });
});

describe("busy limit", () => {
  it("spots the rate-limit message and nothing else", () => {
    expect(isBusyReason("Ledge is busy right now. Try again in a minute.")).toBe(true);
    expect(isBusyReason("Ledge couldn't make a plan right now. Try again.")).toBe(false);
    expect(BUSY_SECONDS).toBe(20);
  });
});

describe("basics line", () => {
  it("adds up the hours for a month at 30 minutes a day", () => {
    expect(basicsMinutes({ length: "1m", minutesPerDay: 30 }, today)).toBe(900);
    expect(basicsLine({ length: "1m", minutesPerDay: 30 }, today, "en-GB")).toEqual({
      amount: "15 hours",
      range: "Mon 23 Nov to Tue 22 Dec",
    });
  });
  it("counts only weekend days for weekends only", () => {
    // 2 weeks from Mon 23 Nov: Sat 28, Sun 29, Sat 5, Sun 6 -> 4 days
    expect(basicsMinutes({ length: "2w", minutesPerDay: "weekends" }, today)).toBe(240);
  });
  it("is null for a past or too-distant custom date", () => {
    expect(basicsLine({ length: { date: today }, minutesPerDay: 30 }, today, "en-GB")).toBeNull();
    expect(
      basicsLine({ length: { date: "2028-01-01" }, minutesPerDay: 30 }, today, "en-GB"),
    ).toBeNull();
  });
  it("words totals", () => {
    expect(formatTotalTime(45)).toBe("45 minutes");
    expect(formatTotalTime(60)).toBe("1 hour");
    expect(formatTotalTime(105)).toBe("2 hours");
  });
});
