import { describe, expect, it } from "vitest";
import { looksLikeGoal } from "./goal-hint";

/** The quick-add "Make this a plan?" check (docs/specs/plans-redesign.md §1). */

const GOALS = [
  "learn spanish",
  "Learn to play the guitar",
  "learn how to cook",
  "run a 5k in 3 months",
  "get better at public speaking",
  "train for a half marathon",
  "save up for a new laptop",
  "read 12 books by December",
  "be fluent in French by February",
  "I want to start freelancing",
  "I'd like to get fit this year",
  "lose 5 kg in 2 months",
  "become a better writer",
  "build a portfolio within 6 weeks",
  "my goal is to write a novel",
  "master system design",
  "improve my chess",
  "practise piano every day for 30 days",
  "learn rust from scratch",
  "ship my side project by the end of the year",
  "study for the GRE over the next two months",
  "learn spanish #languages p2",
];

const TASKS = [
  "buy milk tomorrow",
  "call mum 5pm",
  "pay rent tomorrow 5pm #home p1",
  "email Kiran about the invoice",
  "book dentist appointment",
  "pick up the kids at 4",
  "submit report by Friday",
  "learn chapter 4 for tomorrow's test",
  "renew passport in 3 days",
  "groceries",
  "learn",
  "",
  "   ",
  "water the plants",
  "send the pitch deck to Asha",
  "review PR on drizzle docs",
  "take vitamin D3 every day from today",
  "study notes at 7:30",
  "gym tonight",
  "call the bank in 10 minutes",
];

describe("looksLikeGoal", () => {
  it.each(GOALS)("reads %j as a goal", (text) => {
    expect(looksLikeGoal(text)).toBe(true);
  });

  it.each(TASKS)("reads %j as an ordinary task", (text) => {
    expect(looksLikeGoal(text)).toBe(false);
  });
});
