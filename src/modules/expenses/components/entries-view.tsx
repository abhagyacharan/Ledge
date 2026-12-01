"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useOptimistic, useState, useTransition } from "react";
import { formatDayHeading } from "@/lib/dates";
import type { EntryKind, FinanceEntry } from "@/server/db/schema";
import { run, undoToast } from "@/modules/todos/components/run-action";
import { markEmiPaidAction, restoreEntryAction, trashEntryAction } from "../actions";
import { confirmEntryAction } from "../recurring-actions";
import { CATEGORIES_BY_KIND, KIND_LABELS } from "../categories";
import { groupsByDay, presentCategories } from "../entries-logic";
import type { ParsedEntryFilters } from "../schema";
import { EntriesBreakdown, EntriesOverview, type Breakdown } from "./entries-overview";
import { EntrySheet } from "./entry-sheet";
import { money } from "./summary-sum";
import { useLogTransaction } from "./transaction-launcher";
import { Toolbar } from "./entries-toolbar";
import { EmptyState, EntryList } from "./entries-list";

export type { Breakdown };

export type Filters = ParsedEntryFilters;
export type Fmt = { currency: string; locale: string };

export type EntriesViewProps = {
  kind: EntryKind;
  entries: FinanceEntry[];
  /** "November 2026" */
  periodLabel: string;
  /** "y=2026&m=11": changes when the period does. */
  periodKey: string;
  currency: string;
  locale: string;
  today: string;
  filters: Filters;
  breakdown: Breakdown;
  /** Total and count of every entry in the period, before filters. */
  periodTotalMinor: number;
  periodCount: number;
  /** Income: up or down against the month before. */
  change?: { diffMinor: number; month: number; cycle?: boolean } | null;
  /** Investments: the period's net savings and what is left after investing. */
  savings?: { netSavingsMinor: number; leftMinor: number } | null;
  /** Categories that appear in the period (for the filter chips). */
  categoriesUsed: string[];
  /** Whether any expense in the period has a need or want label (shows the label chips). */
  labelsUsed: boolean;
};

type Change =
  | { type: "remove"; id: string }
  | { type: "paid"; id: string; today: string }
  | { type: "confirm"; id: string };

/**
 * One entries tab (docs/specs/expenses.md, docs/design/dashboard-design.md): an overview card with the period's
 * total, and one list card with search, sort, category chips and the entries. Tapping a row opens
 * it in a sheet; on wide screens a quiet menu on each row offers edit, mark paid and delete.
 */
export function EntriesView(props: EntriesViewProps) {
  const { kind, entries, periodLabel, currency, locale, today, filters } = props;
  const fmt = { currency, locale };
  const label = KIND_LABELS[kind];
  // The sheet here edits; adding goes through the shared "Log a transaction" launcher.
  const [sheet, setSheet] = useState<{ open: boolean; entry?: FinanceEntry }>({ open: false });
  const launcher = useLogTransaction();
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();
  const [, startTransition] = useTransition();
  // Deletes and "mark paid" show at once; the server's answer replaces them a moment later.
  const [shown, change] = useOptimistic(entries, (list, c: Change) =>
    c.type === "remove"
      ? list.filter((e) => e.id !== c.id)
      : c.type === "confirm"
        ? list.map((e) => (e.id === c.id ? { ...e, confirmed: true } : e))
        : list.map((e) =>
            e.id === c.id ? { ...e, status: "paid" as const, paidOn: e.paidOn ?? c.today } : e,
          ),
  );

  const filtered = Boolean(filters.category || filters.q || filters.label || filters.day);
  const shownTotal = shown.reduce((sum, e) => (e.confirmed ? sum + e.amountMinor : sum), 0);

  const openNew = () => launcher.open(kind);
  const openEntry = (entry: FinanceEntry) => setSheet({ open: true, entry });

  function remove(entry: FinanceEntry) {
    startTransition(async () => {
      change({ type: "remove", id: entry.id });
      const result = await run(trashEntryAction({ id: entry.id }));
      if (!result.ok) return;
      undoToast(`Deleted "${entry.title}"`, () => void run(restoreEntryAction({ id: entry.id })));
    });
  }

  function markPaid(entry: FinanceEntry) {
    startTransition(async () => {
      change({ type: "paid", id: entry.id, today });
      await run(markEmiPaidAction({ id: entry.id, paidOn: today }), {
        success: `Marked "${entry.title}" as paid`,
      });
    });
  }

  function confirm(entry: FinanceEntry) {
    startTransition(async () => {
      change({ type: "confirm", id: entry.id });
      await run(confirmEntryAction({ id: entry.id }), { success: `Confirmed "${entry.title}"` });
    });
  }

  return (
    // Phone order: total, list, breakdown. Wide screens: total and breakdown on the left, list on the right.
    <div className="dash grid gap-3 pb-20 md:gap-4 xl:grid-cols-12 xl:grid-rows-[auto_1fr] xl:items-start">
      <h2 className="sr-only">
        {label.tab} in {periodLabel}
      </h2>

      <EntriesOverview
        kind={kind}
        periodLabel={periodLabel}
        totalMinor={props.periodTotalMinor}
        count={props.periodCount}
        change={props.change ?? null}
        savings={props.savings ?? null}
        fmt={fmt}
        onAdd={openNew}
        className="xl:col-span-4 xl:row-start-1"
      />

      <EntriesBreakdown
        kind={kind}
        breakdown={props.breakdown}
        fmt={fmt}
        className="xl:col-span-4 xl:row-start-2"
      />

      <section
        aria-labelledby="entries-title"
        className="min-w-0 rounded-2xl border border-dash-edge bg-dash-card px-4 py-4 shadow-(--dash-card-shadow) sm:p-5 md:rounded-3xl text-dash-ink xl:col-span-8 xl:col-start-5 xl:row-span-2 xl:row-start-1"
      >
        <h3 id="entries-title" className="sr-only">
          Entries
        </h3>
        <Toolbar
          kind={kind}
          filters={filters}
          today={today}
          locale={locale}
          showLabels={kind === "expense" && (props.labelsUsed || filters.label !== null)}
          categories={presentCategories(
            props.categoriesUsed,
            CATEGORIES_BY_KIND[kind],
            filters.category,
          )}
          result={
            filtered
              ? `${shown.length} of ${props.periodCount} shown · ${money(shownTotal, fmt)}`
              : null
          }
        />

        {shown.length === 0 ? (
          <EmptyState
            kind={kind}
            filtered={filtered}
            dayOnly={
              filters.day && !filters.category && !filters.q && !filters.label
                ? formatDayHeading(filters.day, today, locale)
                : null
            }
            periodLabel={periodLabel}
            onAdd={() => launcher.open(kind, filters.day ?? undefined)}
            onClearDay={() => {
              const query = new URLSearchParams(search.toString());
              query.delete("day");
              router.replace(`${pathname}?${query.toString()}`, { scroll: false });
            }}
          />
        ) : (
          // A new period or filter is a new list: it appears without replaying row animations.
          <EntryList
            key={`${props.periodKey}|${filters.sort}|${filters.category}|${filters.q}|${filters.label}|${filters.day}`}
            kind={kind}
            entries={shown}
            grouped={kind === "expense" && groupsByDay(filters.sort)}
            today={today}
            fmt={fmt}
            onOpen={openEntry}
            onDelete={remove}
            onMarkPaid={markPaid}
            onConfirm={confirm}
          />
        )}
      </section>

      <EntrySheet
        formKey={sheet.entry?.id ?? "none"}
        open={sheet.open}
        onOpenChange={(open) => setSheet((s) => ({ ...s, open }))}
        kind={kind}
        entry={sheet.entry}
        context={{ currency, today }}
        onDelete={(entry) => {
          setSheet((s) => ({ ...s, open: false }));
          remove(entry);
        }}
        onMarkPaid={(entry) => {
          setSheet((s) => ({ ...s, open: false }));
          markPaid(entry);
        }}
      />
    </div>
  );
}
