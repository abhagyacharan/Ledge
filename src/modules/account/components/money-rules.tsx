"use client";

import { Trash2 } from "lucide-react";
import { useState, useTransition } from "react";
import { deleteRuleAction } from "@/modules/expenses/recurring-actions";
import { SPEND_LABEL_NAMES } from "@/modules/expenses/categories";
import { run } from "@/modules/todos/components/run-action";
import type { EntryKind, SpendLabel } from "@/server/db/schema";
import { GroupLabel, rowClass, settingsCard, Sub } from "./ui";

export type MoneyRule = {
  id: string;
  kind: EntryKind;
  matchKey: string;
  category: string | null;
  spendLabel: SpendLabel | null;
};

const KIND_WORDS: Record<EntryKind, string> = {
  expense: "Expense",
  income: "Income",
  investment: "Investment",
  emi: "EMI",
};

/** "Food · Need": what Ledge fills in for the name. */
function describe(rule: MoneyRule): string {
  return [rule.category, rule.spendLabel ? SPEND_LABEL_NAMES[rule.spendLabel].one : null]
    .filter(Boolean)
    .join(" · ");
}

/**
 * "Ledge remembers": the names whose category and Need/Want Ledge fills in for you, each with a
 * Remove button. For Settings › Money; pass the user's rules from `listRules`.
 */
export function MoneyRules({ rules }: { rules: readonly MoneyRule[] }) {
  const [removed, setRemoved] = useState<ReadonlySet<string>>(new Set());
  const [pending, startTransition] = useTransition();
  const shown = rules.filter((r) => !removed.has(r.id));

  function remove(rule: MoneyRule) {
    startTransition(async () => {
      const result = await run(deleteRuleAction({ id: rule.id }), {
        success: "Ledge will not fill that in any more",
      });
      if (result.ok) setRemoved((prev) => new Set(prev).add(rule.id));
    });
  }

  return (
    <section aria-labelledby="money-rules-title" className="flex flex-col gap-1">
      <GroupLabel id="money-rules-title">Ledge remembers</GroupLabel>
      <div className={settingsCard}>
        {shown.length === 0 ? (
          <p className="px-4 py-4 text-[14px] text-dash-ink-soft">
            Nothing yet. When you pick a category for a name, Ledge fills it in next time.
          </p>
        ) : (
          <ul>
            {shown.map((rule) => (
              <li key={rule.id} className={rowClass}>
                <span className="min-w-0 flex-1">
                  <span className="block truncate capitalize">{rule.matchKey}</span>
                  <Sub>
                    {[describe(rule), rule.kind === "expense" ? null : KIND_WORDS[rule.kind]]
                      .filter(Boolean)
                      .join(" · ") || KIND_WORDS[rule.kind]}
                  </Sub>
                </span>
                <button
                  type="button"
                  disabled={pending}
                  aria-label={`Remove ${rule.matchKey}`}
                  onClick={() => remove(rule)}
                  className="inline-flex h-11 shrink-0 items-center gap-1.5 rounded-full px-3 text-[13px] font-semibold text-dash-bad outline-none transition-colors duration-150 hover:bg-dash-bad-bg focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50 md:h-9"
                >
                  <Trash2 aria-hidden className="size-4" />
                  Remove
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
