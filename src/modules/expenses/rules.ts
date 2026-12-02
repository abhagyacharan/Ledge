import type { EntryKind, FinanceRule, SpendLabel } from "@/server/db/schema";

/**
 * Rules that learn from edits (docs/specs/money-first-roadmap.md, "Rules"). Pure helpers shared by
 * the data layer (which stores rules by key), the entry sheet and voice capture (which apply them).
 */

/** Longest key kept; entry titles are at most 200 characters too. */
export const MAX_RULE_KEY_LENGTH = 200;

/**
 * The name a rule is stored under: Unicode-normalised, lower-cased, trimmed, with runs of spaces
 * made one. "  Swiggy  Instamart " and "swiggy instamart" share a rule. Empty when nothing is left.
 */
export function normalizeKey(title: string): string {
  return title
    .normalize("NFKC")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, MAX_RULE_KEY_LENGTH)
    .trim();
}

export type RuleLike = Pick<FinanceRule, "kind" | "matchKey" | "category" | "spendLabel">;

export type RuleFill = { category?: string; spendLabel?: SpendLabel };

/**
 * What the rules say about an entry with this kind and title: the category and Need/Want of the
 * rule whose key matches exactly, leaving out anything the rule does not set. Empty when no rule
 * matches. Need/Want only ever comes back for expenses.
 */
export function applyRules(
  rules: readonly RuleLike[],
  entry: { kind: EntryKind; title: string },
): RuleFill {
  const key = normalizeKey(entry.title);
  if (!key) return {};
  const rule = rules.find((r) => r.kind === entry.kind && r.matchKey === key);
  if (!rule) return {};
  const fill: RuleFill = {};
  if (rule.category) fill.category = rule.category;
  if (rule.spendLabel && entry.kind === "expense") fill.spendLabel = rule.spendLabel;
  return fill;
}
