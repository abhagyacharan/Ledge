import { percentOf } from "@/lib/money";
import type { YearInReview } from "./types";

export const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

/** One card of the story. Each carries only what it shows; the view decides how it looks. */
export type WrappedCard =
  | { kind: "intro"; year: number; facts: string[] }
  | {
      kind: "tasks";
      done: number;
      busiest: { month: string; count: number } | null;
      plans: string[];
    }
  | { kind: "plans"; plans: string[] }
  | { kind: "routine"; title: string; days: number }
  | { kind: "money"; incomeMinor: number; spentMinor: number; investedMinor: number }
  | { kind: "savings"; yearRate: number | null; byMonth: (number | null)[] }
  | { kind: "categories"; rows: YearInReview["topCategories"] }
  | { kind: "needwant"; needMinor: number; wantMinor: number; needPct: number; wantPct: number }
  | { kind: "journal"; days: number; avgMood: number | null; byMonth: (number | null)[] }
  | { kind: "share" };

export type WrappedCardKind = WrappedCard["kind"];

const plural = (n: number, one: string, many = `${one}s`) =>
  `${n.toLocaleString("en-IN")} ${n === 1 ? one : many}`;

/** The busiest month by tasks finished (the earliest wins a tie); null with no tasks. */
export function busiestMonth(byMonth: number[]): { month: string; count: number } | null {
  let best = -1;
  byMonth.forEach((n, i) => {
    if (n > 0 && (best < 0 || n > byMonth[best])) best = i;
  });
  return best < 0 ? null : { month: MONTH_NAMES[best], count: byMonth[best] };
}

/**
 * The story, in order, leaving out any card with nothing to show. The first card always stays
 * and so does the last (the share card), so even a quiet year has something to open and close on.
 */
export function buildCards(r: YearInReview): WrappedCard[] {
  const cards: WrappedCard[] = [];
  const plans = r.plansFinished.map((p) => p.title);
  const hasMoney = r.money.incomeMinor > 0 || r.money.spentMinor > 0;

  const facts: string[] = [];
  if (r.tasksDone > 0) facts.push(`finished ${plural(r.tasksDone, "task")}`);
  if (plans.length > 0) facts.push(`finished ${plural(plans.length, "plan")}`);
  if (r.journal.days > 0) facts.push(`wrote ${plural(r.journal.days, "journal day")}`);
  if (hasMoney) facts.push("kept track of your money");
  cards.push({ kind: "intro", year: r.year, facts });

  if (r.tasksDone > 0) {
    cards.push({ kind: "tasks", done: r.tasksDone, busiest: busiestMonth(r.tasksByMonth), plans });
  } else if (plans.length > 0) {
    cards.push({ kind: "plans", plans });
  }
  if (r.routine) cards.push({ kind: "routine", ...r.routine });
  if (hasMoney) {
    cards.push({
      kind: "money",
      incomeMinor: r.money.incomeMinor,
      spentMinor: r.money.spentMinor,
      investedMinor: r.money.investedMinor,
    });
  }
  if (r.money.savingsRateByMonth.some((v) => v !== null)) {
    cards.push({
      kind: "savings",
      yearRate: r.money.savingsRate,
      byMonth: r.money.savingsRateByMonth,
    });
  }
  if (r.topCategories.length > 0) cards.push({ kind: "categories", rows: r.topCategories });
  const nw = r.needWant.needMinor + r.needWant.wantMinor;
  if (nw > 0) {
    const needPct = Math.round(percentOf(r.needWant.needMinor, nw) ?? 0);
    cards.push({
      kind: "needwant",
      ...r.needWant,
      needPct,
      wantPct: 100 - needPct,
    });
  }
  if (r.journal.days > 0) {
    cards.push({
      kind: "journal",
      days: r.journal.days,
      avgMood: r.journal.avgMood,
      byMonth: r.journal.moodByMonth,
    });
  }
  cards.push({ kind: "share" });
  return cards;
}

export type ShareRow = { label: string; value: string };

/**
 * The lines on the share card. With amounts hidden (the default) only counts and percentages
 * appear, so the picture is safe to post.
 */
export function shareRows(
  r: YearInReview,
  showAmounts: boolean,
  formatMoney: (minor: number) => string,
): ShareRow[] {
  const rows: ShareRow[] = [];
  if (r.tasksDone > 0)
    rows.push({ label: "Tasks done", value: r.tasksDone.toLocaleString("en-IN") });
  const busy = busiestMonth(r.tasksByMonth);
  if (busy) rows.push({ label: "Busiest month", value: busy.month });
  if (r.routine) rows.push({ label: "Longest routine streak", value: `${r.routine.days} days` });
  if (r.money.savingsRate !== null) {
    rows.push({ label: "Savings rate", value: `${Math.round(r.money.savingsRate)}%` });
  }
  if (showAmounts && (r.money.incomeMinor > 0 || r.money.spentMinor > 0)) {
    rows.push({ label: "Money in", value: formatMoney(r.money.incomeMinor) });
    rows.push({ label: "Money out", value: formatMoney(r.money.spentMinor) });
  }
  const top = r.topCategories[0];
  if (top) {
    rows.push({
      label: "Top spending",
      value: showAmounts
        ? `${top.category} · ${formatMoney(top.amountMinor)}`
        : `${top.category} · ${Math.round(top.sharePct)}%`,
    });
  }
  const nw = r.needWant.needMinor + r.needWant.wantMinor;
  if (nw > 0) {
    rows.push({
      label: "Needs vs wants",
      value: `${Math.round(percentOf(r.needWant.needMinor, nw) ?? 0)}% needs`,
    });
  }
  if (r.plansFinished.length > 0) {
    rows.push({ label: "Plans finished", value: String(r.plansFinished.length) });
  }
  if (r.journal.days > 0) rows.push({ label: "Journal days", value: String(r.journal.days) });
  return rows.slice(0, 7);
}
