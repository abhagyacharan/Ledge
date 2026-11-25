"use client";

import { useState } from "react";
import { DashButton } from "@/components/dash/dash-button";
import { suggestTaskChangeAction } from "../../actions";
import type { ChangeKind } from "../../change";
import type { DraftTask } from "../../schema";
import { AskLedgeChips } from "../shared/ask-ledge-chips";
import type { FlowDates } from "../flow/types";
import { rowMeta, suggestionHeading, suggestionNote } from "./review-logic";

type Suggestion = { kind: ChangeKind; tasks: DraftTask[] };

/**
 * "Ask Ledge to change this" for one review task (screens 10i, 10j): the four chips, and under
 * them Ledge's reply as "Split in two: Ledge suggests" with the replacement(s), Use these and Keep
 * mine. Nothing is saved until Use these; only this task is sent. Mount it with `key={task.key}`
 * so a reply never lands on another task.
 */
export function ChangeAsk({
  planId,
  task,
  takenKeys,
  dates,
  aiAvailable,
  onUse,
}: {
  planId: string;
  task: DraftTask;
  takenKeys: string[];
  dates: FlowDates;
  aiAvailable: boolean;
  onUse: (replacements: DraftTask[]) => void;
}) {
  const [suggestion, setSuggestion] = useState<Suggestion | null>(null);

  async function ask(kind: ChangeKind): Promise<string | null> {
    setSuggestion(null);
    const result = await suggestTaskChangeAction({ planId, kind, task, takenKeys });
    if (!result.ok) return result.error;
    if (result.data.tasks.length === 0) return "Ledge had no change to suggest. Try another one.";
    setSuggestion({ kind, tasks: result.data.tasks });
    return null;
  }

  return (
    <div className="flex flex-col gap-3">
      {suggestion ? (
        <section
          aria-label="Ledge's suggestion"
          className="flex flex-col gap-3 rounded-2xl bg-dash-well p-3.5 shadow-[inset_0_0_0_1px_var(--dash-edge)]"
        >
          <h3 className="text-[13px] font-semibold text-dash-ink">
            {suggestionHeading(suggestion.kind)}
          </h3>
          <ol className="flex flex-col gap-2.5">
            {suggestion.tasks.map((t) => (
              <li key={t.key} className="flex flex-col gap-0.5">
                <span className="text-[15px] leading-snug font-medium text-dash-ink">
                  {t.title}
                </span>
                <span className="font-mono text-xs text-dash-ink-soft">
                  {[
                    rowMeta(t, dates.today, dates.locale),
                    t.subtasks.length > 0
                      ? `${t.subtasks.length} ${t.subtasks.length === 1 ? "subtask" : "subtasks"}`
                      : null,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              </li>
            ))}
          </ol>
          <p className="text-xs leading-snug text-dash-ink-soft">
            {suggestionNote(suggestion.kind, task, suggestion.tasks)}
          </p>
          <div className="flex gap-2">
            <DashButton
              onClick={() => {
                onUse(suggestion.tasks);
                setSuggestion(null);
              }}
            >
              {suggestion.tasks.length === 1 ? "Use this" : "Use these"}
            </DashButton>
            <DashButton variant="well" onClick={() => setSuggestion(null)}>
              Keep mine
            </DashButton>
          </div>
        </section>
      ) : null}
      <AskLedgeChips
        onAsk={ask}
        disabled={!aiAvailable}
        repeating={task.repeat !== "none"}
        heading="Ask Ledge to change this"
      />
    </div>
  );
}
