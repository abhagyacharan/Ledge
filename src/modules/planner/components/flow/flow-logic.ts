import { formatRowDay, nextWeekStart } from "@/lib/dates";
import { minutesWords } from "../../plan-status";
import {
  isWeekdaysOnly,
  planEndDate,
  planStartDate,
  weeklyBudgetMinutes,
  type PlanAnswer,
  type PlanBasics,
  type PlanQuestion,
} from "../../schema";

// ---------------------------------------------------------------------------------------------
// Basics: the Start row, Weekdays only and the summary line (screen 10e)

const LENGTH_WORDS = {
  "1w": "1 week",
  "2w": "2 weeks",
  "1m": "1 month",
  "3m": "3 months",
} as const;

/** "30 min a day, weekdays": short, the way the plan so far and the making screen read it. */
export function timeWords(basics: Pick<PlanBasics, "minutesPerDay" | "weekdaysOnly">): string {
  const m = basics.minutesPerDay;
  const base =
    m === "weekends"
      ? "weekends only"
      : m === 60
        ? "1 hour a day"
        : m === 120
          ? "2+ hours a day"
          : `${m} min a day`;
  return isWeekdaysOnly(basics) ? `${base}, weekdays` : base;
}

export type StartMode = "today" | "monday" | "pick";

/** The next Monday strictly after today (a week on when today is a Monday). */
export function nextMonday(today: string): string {
  return nextWeekStart(today, 1);
}

/** Which Start chip a stored start date lights up. A start in the past counts as Today. */
export function startModeOf(startDate: string | undefined, today: string): StartMode {
  if (!startDate || startDate <= today) return "today";
  return startDate === nextMonday(today) ? "monday" : "pick";
}

/** The start date to store: nothing for today, so a draft left for days starts when it is made. */
export function storedStart(startDate: string | undefined, today: string): string | undefined {
  return startDate && startDate > today ? startDate : undefined;
}

/**
 * "Mon 23 Nov – Sun 20 Dec · about 2 h 30 a week", or null while the choices are incomplete or
 * the dates do not fit (a custom end before the start).
 */
export function summaryLine(basics: PlanBasics, today: string, locale: string): string | null {
  const end = planEndDate(basics, today);
  if (!end) return null;
  const start = planStartDate(basics, today);
  const week = minutesWords(weeklyBudgetMinutes(basics));
  return `${formatRowDay(start, today, locale)} – ${formatRowDay(end, today, locale)} · about ${week} a week`;
}

/** "1 month from today" or "Until Mon 21 Dec, from Mon 30 Nov". */
export function lengthWords(basics: PlanBasics, today: string, locale: string): string {
  const start = storedStart(basics.startDate, today);
  const from = start ? `from ${formatRowDay(start, today, locale)}` : "from today";
  if (typeof basics.length === "string") return `${LENGTH_WORDS[basics.length]} ${from}`;
  return `Until ${formatRowDay(basics.length.date, today, locale)}, ${from}`;
}

/** "1 month from today · 30 min a day, weekdays" */
export function basicsSoFar(basics: PlanBasics, today: string, locale: string): string {
  return `${lengthWords(basics, today, locale)} · ${timeWords(basics)}`;
}

// ---------------------------------------------------------------------------------------------
// Your plan so far

export type SoFarTarget =
  | { kind: "goal" }
  | { kind: "basics" }
  | { kind: "question"; round: "main" | "followup"; index: number };

export type SoFarLine = {
  key: string;
  label: string;
  text: string;
  target: SoFarTarget;
  /** True for the line being answered now: it says "Answering now" instead of an answer. */
  current: boolean;
};

export function sameTarget(a: SoFarTarget | null, b: SoFarTarget): boolean {
  if (!a || a.kind !== b.kind) return false;
  if (a.kind === "question" && b.kind === "question") {
    return a.round === b.round && a.index === b.index;
  }
  return true;
}

/** "Websites" from "What kind of websites?": the question, cut short for one line. */
export function shortLabel(text: string, max = 34): string {
  const t = text.trim().replace(/[?.:]+$/, "");
  return t.length <= max ? t : `${t.slice(0, max - 1).trimEnd()}…`;
}

/** What was answered, in one short run of words; empty when the question was skipped. */
export function answerText(answer: PlanAnswer | undefined): string {
  if (!answer) return "";
  const parts: string[] = [];
  const v = answer.value;
  if (typeof v === "string" && v.trim()) parts.push(v.trim());
  else if (typeof v === "number") parts.push(`${v} of 5`);
  else if (Array.isArray(v)) parts.push(...v.filter((x) => x.trim()));
  if (answer.custom?.trim()) parts.push(answer.custom.trim());
  return parts.join(", ");
}

/**
 * One line each for the goal, the basics and every question answered so far (main round, then
 * follow-ups), plus the one being answered now. Each carries where tapping it jumps to.
 */
export function buildSoFar(input: {
  goal: string;
  basics: PlanBasics | null;
  questions: PlanQuestion[] | null;
  followups: PlanQuestion[] | null;
  answers: PlanAnswer[];
  today: string;
  locale: string;
  here: SoFarTarget | null;
}): SoFarLine[] {
  const { here } = input;
  const lines: SoFarLine[] = [];
  const goalTarget: SoFarTarget = { kind: "goal" };
  if (input.goal.trim()) {
    lines.push({
      key: "goal",
      label: "Goal",
      text: input.goal.trim(),
      target: goalTarget,
      current: false,
    });
  }
  const basicsTarget: SoFarTarget = { kind: "basics" };
  const basicsHere = sameTarget(here, basicsTarget);
  if (input.basics || basicsHere) {
    lines.push({
      key: "basics",
      label: "Basics",
      text: input.basics ? basicsSoFar(input.basics, input.today, input.locale) : "",
      target: basicsTarget,
      current: basicsHere && !input.basics,
    });
  }
  const byId = new Map(input.answers.map((a) => [a.questionId, a]));
  for (const [round, list] of [
    ["main", input.questions],
    ["followup", input.followups],
  ] as const) {
    (list ?? []).forEach((q, index) => {
      const target: SoFarTarget = { kind: "question", round, index };
      const text = answerText(byId.get(q.id));
      const now = sameTarget(here, target);
      if (!text && !now) return;
      lines.push({
        key: `${round}-${q.id}`,
        label: shortLabel(q.text),
        text,
        target,
        current: now && !text,
      });
    });
  }
  return lines;
}

// ---------------------------------------------------------------------------------------------
// Making your plan (screen 10h)

const END_QUESTION = /\b(end(s|ing)?|finish(es|ed)?|outcome|result|success|achieve)\b/i;

/** The first answer that says how it should end, if a question asked for it. */
export function endsWith(questions: PlanQuestion[], answers: PlanAnswer[]): string | null {
  const byId = new Map(answers.map((a) => [a.questionId, a]));
  for (const q of questions) {
    if (!END_QUESTION.test(q.text)) continue;
    const text = answerText(byId.get(q.id));
    if (text && text.length <= 80) return text;
  }
  return null;
}

/** A short line from the choices made: "Landing pages · HTML and CSS". */
export function answersLine(questions: PlanQuestion[], answers: PlanAnswer[]): string | null {
  const byId = new Map(answers.map((a) => [a.questionId, a]));
  const bits: string[] = [];
  for (const q of questions) {
    if (END_QUESTION.test(q.text)) continue;
    const a = byId.get(q.id);
    if (!a || a.kind === "scale") continue;
    const text = answerText(a);
    if (text && text.length <= 40) bits.push(text);
    if (bits.length === 2) break;
  }
  if (bits.length === 0) return null;
  const joined = bits.join(" · ");
  return joined.charAt(0).toUpperCase() + joined.slice(1);
}

/** The checked lines of the making screen: Ledge reading back what it is using. */
export function makingLines(input: {
  basics: PlanBasics | null;
  questions: PlanQuestion[] | null;
  followups: PlanQuestion[] | null;
  answers: PlanAnswer[];
  today: string;
  locale: string;
}): string[] {
  const lines: string[] = [];
  if (input.basics) {
    const start = planStartDate(input.basics, input.today);
    const from = formatRowDay(start, input.today, input.locale);
    lines.push(
      typeof input.basics.length === "string"
        ? `${LENGTH_WORDS[input.basics.length]} from ${from}`
        : `Until ${formatRowDay(input.basics.length.date, input.today, input.locale)}, from ${from}`,
    );
    lines.push(timeWords(input.basics));
  }
  const all = [...(input.questions ?? []), ...(input.followups ?? [])];
  const mine = answersLine(all, input.answers);
  if (mine) lines.push(mine);
  const ends = endsWith(all, input.answers);
  if (ends) lines.push(`Ends with: ${ends}`);
  return lines;
}

// ---------------------------------------------------------------------------------------------
// The busy limit

/** Seconds the busy screen waits before it tries once more by itself. */
export const BUSY_SECONDS = 20;

/** Whether a failure reason is Groq's rate limit (the planner's "Ledge is busy right now" text). */
export function isBusyReason(reason: string): boolean {
  return /\bLedge is busy\b/i.test(reason);
}
