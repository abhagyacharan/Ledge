import "server-only";
import { and, count, eq, gte, lt, sum } from "drizzle-orm";
import { estimateCostMicros } from "@/lib/ai-cost";
import { db } from "@/server/db/client";
import { aiUsage, billingSubscriptions, user } from "@/server/db/schema";
import { premiumState } from "@/server/data/billing";
import { getUserSettings } from "@/server/data/settings";
import { monthWindow, resolveTier, type Tier } from "@/server/entitlements";
import { billingConfig, ownerEmail } from "@/server/env";

/**
 * The owner's view of Ledge (docs/specs/going-public.md §6). Counts only: never tasks, money,
 * journal or AI text. Only the `OWNER_EMAIL` account gets anything; `getAdminOverview` returns
 * null for everyone else.
 */

export type AdminAccount = {
  email: string;
  joinedAt: Date;
  tier: Tier;
  aiRequests: number;
  aiCostMicros: number;
};

export type AdminOverview = {
  accounts: number;
  signUpsLast30Days: number;
  free: number;
  premium: number;
  billingConfigured: boolean;
  rows: AdminAccount[];
};

export async function getAdminOverview(
  userId: string,
  now: Date = new Date(),
): Promise<AdminOverview | null> {
  const owner = ownerEmail();
  const [me] = await db.select({ email: user.email }).from(user).where(eq(user.id, userId));
  if (!owner || !me || me.email.trim().toLowerCase() !== owner) return null;

  const settings = await getUserSettings(userId);
  const { start, end } = monthWindow(settings.timezone, now);
  const since = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  const configured = billingConfig() !== null;

  const [users, subs, usage] = await Promise.all([
    db.select({ id: user.id, email: user.email, createdAt: user.createdAt }).from(user),
    db
      .select({
        userId: billingSubscriptions.userId,
        status: billingSubscriptions.status,
        currentEnd: billingSubscriptions.currentEnd,
        paidUntil: billingSubscriptions.paidUntil,
      })
      .from(billingSubscriptions),
    db
      .select({
        userId: aiUsage.userId,
        model: aiUsage.model,
        requests: count(),
        inputTokens: sum(aiUsage.inputTokens),
        outputTokens: sum(aiUsage.outputTokens),
        audioSeconds: sum(aiUsage.audioSeconds),
        webSearches: sum(aiUsage.webSearches),
      })
      .from(aiUsage)
      .where(and(gte(aiUsage.createdAt, start), lt(aiUsage.createdAt, end)))
      .groupBy(aiUsage.userId, aiUsage.model),
  ]);

  const premiumIds = new Set(subs.filter((s) => premiumState(s, now).premium).map((s) => s.userId));

  const rows: AdminAccount[] = users.map((u) => {
    const mine = usage.filter((r) => r.userId === u.id);
    return {
      email: u.email,
      joinedAt: u.createdAt,
      tier: resolveTier({
        billingConfigured: configured,
        email: u.email,
        ownerEmail: owner,
        premium: premiumIds.has(u.id),
      }),
      aiRequests: mine.reduce((n, r) => n + r.requests, 0),
      aiCostMicros: estimateCostMicros(
        mine.map((r) => ({
          model: r.model,
          inputTokens: Number(r.inputTokens ?? 0),
          outputTokens: Number(r.outputTokens ?? 0),
          audioSeconds: Number(r.audioSeconds ?? 0),
          webSearches: Number(r.webSearches ?? 0),
        })),
      ),
    };
  });
  rows.sort((a, b) => b.joinedAt.getTime() - a.joinedAt.getTime());

  return {
    accounts: rows.length,
    signUpsLast30Days: rows.filter((r) => r.joinedAt >= since).length,
    free: rows.filter((r) => r.tier === "free").length,
    premium: rows.filter((r) => r.tier === "premium").length,
    billingConfigured: configured,
    rows,
  };
}
