import "server-only";
import { and, count, eq, gte, lt } from "drizzle-orm";
import { addMonthsIso, todayIn } from "@/lib/dates";
import { db } from "@/server/db/client";
import { aiUsage, plans, user } from "@/server/db/schema";
import { getSubscription, premiumState } from "@/server/data/billing";
import { getUserSettings } from "@/server/data/settings";
import { billingConfig, ownerEmail } from "@/server/env";

/** Free and Premium plans (docs/specs/going-public.md §2). Counted on the server only. */

export type Tier = "unlimited" | "owner" | "free" | "premium";

export const FREE_PLANS_PER_MONTH = 3;
export const FREE_VOICE_PER_MONTH = 30;

export type Entitlement = {
  tier: Tier;
  plansUsed: number;
  /** null: no monthly cap. */
  plansLimit: number | null;
  voiceUsed: number;
  voiceLimit: number | null;
  /** First moment of next month in the person's time zone (when the counts reset). */
  periodEnd: Date;
  /** Premium only: when the paid period ends or renews. */
  premiumUntil?: Date | null;
  /** Premium only: it renews by itself (false once cancelled, while the paid time runs out). */
  premiumRenews?: boolean;
  /** Free only: Premium ended during this month, and the counts started then, not on the 1st. */
  countedSince?: Date | null;
};

export type AllowanceResult = { ok: true } | { ok: false; reason: "limit_month" };

/** Pure tier rule: no billing means unlimited; then owner; then a live subscription; else free. */
export function resolveTier(input: {
  billingConfigured: boolean;
  email: string;
  ownerEmail: string | null;
  premium: boolean;
}): Tier {
  if (!input.billingConfigured) return "unlimited";
  const owner = input.ownerEmail?.trim().toLowerCase();
  if (owner && input.email.trim().toLowerCase() === owner) return "owner";
  return input.premium ? "premium" : "free";
}

/** The UTC instant of midnight at the start of `iso` (YYYY-MM-DD) in `timeZone`. */
export function zonedMidnight(iso: string, timeZone: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  const guess = Date.UTC(y, m - 1, d);
  let result = guess - offsetMs(new Date(guess), timeZone);
  // A second pass settles days where the offset changes (daylight saving).
  result = guess - offsetMs(new Date(result), timeZone);
  return new Date(result);
}

function offsetMs(at: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(at);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  const asUtc = Date.UTC(
    get("year"),
    get("month") - 1,
    get("day"),
    get("hour"),
    get("minute"),
    get("second"),
  );
  return asUtc - Math.floor(at.getTime() / 1000) * 1000;
}

/**
 * When this month's Free counts start: the 1st, or the moment Premium ended if that was later in
 * the month (docs/specs/going-public.md §2), so time on Premium never uses up the Free allowance.
 */
export function countingStart(monthStart: Date, premiumEndedAt: Date | null, now: Date): Date {
  if (!premiumEndedAt) return monthStart;
  const t = premiumEndedAt.getTime();
  return t > monthStart.getTime() && t <= now.getTime() ? premiumEndedAt : monthStart;
}

/** This calendar month in `timeZone`, as UTC instants [start, end). */
export function monthWindow(timeZone: string, now: Date = new Date()): { start: Date; end: Date } {
  const first = `${todayIn(timeZone, now).slice(0, 7)}-01`;
  return {
    start: zonedMidnight(first, timeZone),
    end: zonedMidnight(addMonthsIso(first, 1), timeZone),
  };
}

async function monthCounts(userId: string, start: Date, end: Date) {
  const [[planRow], [voiceRow]] = await Promise.all([
    // Soft-deleted plans still count, so deleting does not reset the allowance.
    db
      .select({ n: count() })
      .from(plans)
      .where(and(eq(plans.userId, userId), gte(plans.createdAt, start), lt(plans.createdAt, end))),
    db
      .select({ n: count() })
      .from(aiUsage)
      .where(
        and(
          eq(aiUsage.userId, userId),
          eq(aiUsage.feature, "voice_understand"),
          gte(aiUsage.createdAt, start),
          lt(aiUsage.createdAt, end),
        ),
      ),
  ]);
  return { plansUsed: planRow?.n ?? 0, voiceUsed: voiceRow?.n ?? 0 };
}

export async function getEntitlement(userId: string, now: Date = new Date()): Promise<Entitlement> {
  const settings = await getUserSettings(userId);
  const { start, end } = monthWindow(settings.timezone, now);
  const configured = billingConfig() !== null;
  let email = "";
  let state = premiumState(null, now);
  if (configured) {
    const [row] = await db.select({ email: user.email }).from(user).where(eq(user.id, userId));
    email = row?.email ?? "";
    state = premiumState(await getSubscription(userId), now);
  }
  const premium = state.premium;
  const tier = resolveTier({
    billingConfigured: configured,
    email,
    ownerEmail: ownerEmail(),
    premium,
  });
  const free = tier === "free";
  const since = free ? countingStart(start, state.endedAt, now) : start;
  const counts = await monthCounts(userId, since, end);
  return {
    tier,
    ...counts,
    plansLimit: free ? FREE_PLANS_PER_MONTH : null,
    voiceLimit: free ? FREE_VOICE_PER_MONTH : null,
    periodEnd: end,
    ...(tier === "premium" ? { premiumUntil: state.until, premiumRenews: state.renewing } : {}),
    ...(free && since.getTime() !== start.getTime() ? { countedSince: since } : {}),
  };
}

export type PlanBadge = { premium: false } | { premium: true; until: Date | null; renews: boolean };

/**
 * For the Premium label in the sidebar and on the settings home: one query, no usage counts. The
 * owner and servers without billing show no label.
 */
export async function planBadge(
  userId: string,
  email: string,
  now: Date = new Date(),
): Promise<PlanBadge> {
  if (!billingConfig()) return { premium: false };
  const owner = ownerEmail()?.trim().toLowerCase();
  if (owner && email.trim().toLowerCase() === owner) return { premium: false };
  const state = premiumState(await getSubscription(userId), now);
  return state.premium
    ? { premium: true, until: state.until, renews: state.renewing }
    : { premium: false };
}

/** The label's words: "Premium", or "Premium until 8 Jan 2027" once cancelled. */
export function planBadgeText(badge: PlanBadge, untilOn: string | null): string | null {
  if (!badge.premium) return null;
  return !badge.renews && untilOn ? `Premium until ${untilOn}` : "Premium";
}

/** Whether one more plan or voice capture fits this month. Call before Groq. */
export async function checkAllowance(
  userId: string,
  kind: "plan" | "voice",
  now: Date = new Date(),
): Promise<AllowanceResult> {
  const e = await getEntitlement(userId, now);
  const used = kind === "plan" ? e.plansUsed : e.voiceUsed;
  const limit = kind === "plan" ? e.plansLimit : e.voiceLimit;
  return limit === null || used < limit ? { ok: true } : { ok: false, reason: "limit_month" };
}
