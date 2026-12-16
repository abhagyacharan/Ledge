"use client";

import {
  AlertTriangle,
  Check,
  CalendarClock,
  CheckCircle2,
  Clock,
  Ellipsis,
  Leaf,
  Pencil,
  Search,
  StickyNote,
  Trash2,
} from "lucide-react";
import { AnimatePresence, motion, type Transition } from "motion/react";
import { DashButton, dashButton } from "@/components/dash/dash-button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { formatDayHeading, formatDueDate, formatRowDay } from "@/lib/dates";
import { cn } from "@/lib/utils";
import type { EntryKind, FinanceEntry } from "@/server/db/schema";
import { KIND_LABELS } from "../categories";
import { CategoryIcon } from "../category-icons";
import { emiState, groupByDay, type EmiState } from "../entries-logic";
import { SPEND_LABEL_NAMES } from "../categories";
import { money } from "./summary-sum";
import type { Fmt } from "./entries-view";

/** The entries list: rows with their menus, the EMI status pill and the empty state. */

/** Rows fold away when deleted and unfold when added (or brought back with Undo). */
const ROW_MOTION: Transition = { duration: 0.22, ease: [0.23, 1, 0.32, 1] };

type RowActions = {
  onOpen: (entry: FinanceEntry) => void;
  onDelete: (entry: FinanceEntry) => void;
  onMarkPaid: (entry: FinanceEntry) => void;
  /** Ticks an expected entry (made by a repeat) so it counts. */
  onConfirm: (entry: FinanceEntry) => void;
};

export function EntryList({
  kind,
  entries,
  grouped,
  today,
  fmt,
  ...actions
}: {
  kind: EntryKind;
  entries: FinanceEntry[];
  grouped: boolean;
  today: string;
  fmt: Fmt;
} & RowActions) {
  const row = (entry: FinanceEntry, showDate: boolean) => (
    <motion.li
      key={entry.id}
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: "auto" }}
      exit={{ opacity: 0, height: 0 }}
      transition={ROW_MOTION}
      className="overflow-hidden"
    >
      <EntryRow
        kind={kind}
        entry={entry}
        showDate={showDate}
        today={today}
        fmt={fmt}
        {...actions}
      />
    </motion.li>
  );

  if (!grouped) {
    return (
      <ul className="mt-2 -mb-2">
        <AnimatePresence initial={false}>{entries.map((e) => row(e, true))}</AnimatePresence>
      </ul>
    );
  }

  return (
    <div className="mt-1 -mb-2">
      <AnimatePresence initial={false}>
        {groupByDay(entries).map((group) => (
          <motion.section
            key={group.date}
            aria-label={formatDayHeading(group.date, today, fmt.locale)}
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={ROW_MOTION}
            className="overflow-hidden"
          >
            <h4 className="pt-4 pb-1 text-[13px] font-semibold text-dash-ink">
              {formatRowDay(group.date, today, fmt.locale)}
            </h4>
            <ul>
              <AnimatePresence initial={false}>
                {group.entries.map((e) => row(e, false))}
              </AnimatePresence>
            </ul>
          </motion.section>
        ))}
      </AnimatePresence>
    </div>
  );
}

function EntryRow({
  kind,
  entry,
  showDate,
  today,
  fmt,
  onOpen,
  onDelete,
  onMarkPaid,
  onConfirm,
}: {
  kind: EntryKind;
  entry: FinanceEntry;
  showDate: boolean;
  today: string;
  fmt: Fmt;
} & RowActions) {
  const state = kind === "emi" ? emiState(entry, today) : null;
  const unpaid = state !== null && state !== "paid";
  const expected = !entry.confirmed;
  const date = formatDueDate(entry.entryDate, today, fmt.locale);

  const meta = [
    entry.category,
    kind === "expense" ? entry.paymentMethod : null,
    kind === "expense" && entry.spendLabel ? SPEND_LABEL_NAMES[entry.spendLabel].one : null,
    kind === "investment" ? entry.platform : null,
    kind === "emi" ? entry.lender : null,
    showDate ? (kind === "emi" ? `Due ${date}` : date) : null,
  ].filter(Boolean);

  return (
    <div className="group/row relative -mx-2 flex min-h-15 items-center gap-3 rounded-2xl px-2 py-2.5 transition-colors duration-150 has-[>button:first-child:active]:bg-dash-well hover:bg-dash-well/70">
      {/* The whole row opens the entry. Other controls sit above this button. */}
      <button
        type="button"
        aria-label={`Edit ${entry.title}`}
        onClick={() => onOpen(entry)}
        className="absolute inset-0 rounded-2xl outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
      />
      <span
        aria-hidden
        className={cn(
          "grid size-10 shrink-0 place-items-center rounded-full bg-dash-well text-dash-ink transition-colors duration-150 group-hover/row:bg-dash-card",
          expected && "opacity-60",
        )}
      >
        <CategoryIcon
          kind={kind}
          category={entry.category}
          className="size-[18px]"
          strokeWidth={1.75}
        />
      </span>

      <div className={cn("pointer-events-none min-w-0 flex-1", expected && "opacity-70")}>
        <p data-entry-title className="truncate text-[15px] font-medium md:text-sm">
          {entry.title}
        </p>
        <p className="flex items-center gap-1.5 text-[13px] text-dash-ink-soft">
          <span className="truncate">{meta.join(" · ")}</span>
          {entry.notes ? (
            <>
              <StickyNote aria-hidden className="size-3.5 shrink-0" />
              <span className="sr-only">Has a note: {entry.notes}</span>
            </>
          ) : null}
        </p>
        {expected ? (
          <span className="mt-1 flex">
            <ExpectedPill />
          </span>
        ) : state ? (
          <span className="mt-1 flex">
            <EmiStatusPill state={state} />
          </span>
        ) : null}
      </div>

      <div className="flex shrink-0 flex-col items-end gap-1.5">
        <span
          className={cn(
            "pointer-events-none font-mono text-sm font-medium tabular-nums",
            expected && "text-dash-ink-soft",
          )}
        >
          {money(entry.amountMinor, fmt)}
        </span>
        {expected ? (
          <button
            type="button"
            aria-label={`Confirm: ${entry.title}`}
            onClick={() => onConfirm(entry)}
            className="relative inline-flex h-11 items-center gap-1 rounded-full bg-dash-ink px-3 text-[12px] font-semibold text-dash-card outline-none transition-[transform,background-color] duration-150 ease-snap hover:bg-dash-ink/85 focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.97] md:h-8"
          >
            <Check aria-hidden className="size-3.5" strokeWidth={2.5} />
            Confirm
          </button>
        ) : unpaid ? (
          <button
            type="button"
            aria-label={`Mark paid: ${entry.title}`}
            onClick={() => onMarkPaid(entry)}
            className="relative inline-flex h-11 items-center gap-1 rounded-full bg-dash-ink px-3 text-[12px] font-semibold text-dash-card outline-none transition-[transform,background-color] duration-150 ease-snap hover:bg-dash-ink/85 focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.97] md:h-8"
          >
            <Check aria-hidden className="size-3.5" strokeWidth={2.5} />
            Mark paid
          </button>
        ) : null}
      </div>

      <RowMenu
        entry={entry}
        canMarkPaid={unpaid && !expected}
        onOpen={onOpen}
        onDelete={onDelete}
        onMarkPaid={onMarkPaid}
        onConfirm={onConfirm}
      />
    </div>
  );
}

/** Wide screens: edit, mark paid and delete behind one quiet button (phones use the sheet). */
function RowMenu({
  entry,
  canMarkPaid,
  onOpen,
  onDelete,
  onMarkPaid,
  onConfirm,
}: { entry: FinanceEntry; canMarkPaid: boolean } & RowActions) {
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger
        aria-label={`More actions for ${entry.title}`}
        className={cn(
          dashButton({ variant: "ghost", size: "icon" }),
          "relative hidden md:inline-flex md:opacity-0 md:group-hover/row:opacity-100 md:focus-visible:opacity-100 md:data-[state=open]:opacity-100 [@media(hover:none)]:md:opacity-100",
        )}
      >
        <Ellipsis />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-44">
        <DropdownMenuItem onSelect={() => onOpen(entry)}>
          <Pencil /> Edit
        </DropdownMenuItem>
        {!entry.confirmed ? (
          <DropdownMenuItem onSelect={() => onConfirm(entry)}>
            <Check /> Confirm
          </DropdownMenuItem>
        ) : null}
        {canMarkPaid ? (
          <DropdownMenuItem onSelect={() => onMarkPaid(entry)}>
            <CheckCircle2 /> Mark paid
          </DropdownMenuItem>
        ) : null}
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" onSelect={() => onDelete(entry)}>
          <Trash2 /> Delete
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

const PILL: Record<EmiState, { label: string; icon: typeof Clock; tone: string }> = {
  paid: { label: "Paid", icon: CheckCircle2, tone: "bg-dash-good-bg text-dash-good" },
  overdue: { label: "Overdue", icon: AlertTriangle, tone: "bg-dash-bad-bg text-dash-bad" },
  delayed: { label: "Delayed", icon: AlertTriangle, tone: "bg-dash-warn-bg text-dash-warn" },
  scheduled: { label: "Scheduled", icon: Clock, tone: "bg-dash-well text-dash-ink" },
};

/** Icon and word, never colour alone (docs/design/dashboard-design.md §6). */
function EmiStatusPill({ state }: { state: EmiState }) {
  const { label, icon: Icon, tone } = PILL[state];
  return (
    <span
      className={cn(
        "inline-flex h-5 items-center gap-1 rounded-full px-2 text-[11px] font-semibold",
        tone,
      )}
    >
      <Icon className="size-3" aria-hidden />
      {label}
    </span>
  );
}

/** Icon and word: this one is made by a repeat and does not count until confirmed. */
function ExpectedPill() {
  return (
    <span className="inline-flex h-5 items-center gap-1 rounded-full bg-dash-well px-2 text-[11px] font-semibold text-dash-ink">
      <CalendarClock className="size-3" aria-hidden />
      Expected
    </span>
  );
}

export function EmptyState({
  kind,
  filtered,
  dayOnly,
  periodLabel,
  onAdd,
  onClearDay,
}: {
  kind: EntryKind;
  filtered: boolean;
  /** The day's heading when the only filter is one day (from the journal). */
  dayOnly: string | null;
  periodLabel: string;
  onAdd: () => void;
  onClearDay: () => void;
}) {
  const label = KIND_LABELS[kind];
  if (dayOnly) {
    const spending = kind === "expense";
    return (
      <div className="flex flex-col items-center px-4 py-10 text-center">
        <span
          aria-hidden
          className="mb-4 grid size-12 place-items-center rounded-full bg-dash-well text-dash-ink"
        >
          <Leaf className="size-5" strokeWidth={1.75} />
        </span>
        <p className="font-display text-xl font-semibold text-balance">
          {spending ? "No-spend day." : `Nothing on ${dayOnly}.`}
        </p>
        <p className="mt-1 max-w-xs text-sm text-pretty text-dash-ink-soft">
          {spending ? "Nothing went out. Nicely done." : `No ${label.plural} that day.`}
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          <DashButton variant="secondary" onClick={onClearDay}>
            See all of {periodLabel.endsWith(" cycle") ? periodLabel : periodLabel.split(" ")[0]}
          </DashButton>
          <DashButton onClick={onAdd}>Log for this day</DashButton>
        </div>
      </div>
    );
  }
  return (
    <div className="flex flex-col items-center px-4 py-12 text-center">
      <span
        aria-hidden
        className="mb-4 grid size-12 place-items-center rounded-full bg-dash-well text-dash-ink-soft"
      >
        {filtered ? (
          <Search className="size-5" strokeWidth={1.75} />
        ) : (
          <CategoryIcon kind={kind} category="" className="size-5" strokeWidth={1.75} />
        )}
      </span>
      <p className="font-medium text-balance">
        {filtered ? "No entries match these filters" : `No ${label.plural} in ${periodLabel}`}
      </p>
      <p className="mt-1 max-w-xs text-sm text-pretty text-dash-ink-soft">
        {filtered
          ? "Try another word or category, or clear the filters above."
          : "Add the first one and it will show up here."}
      </p>
      {filtered ? null : (
        <div className="mt-5">
          <DashButton variant="secondary" onClick={onAdd}>
            Add {label.singular}
          </DashButton>
        </div>
      )}
    </div>
  );
}
