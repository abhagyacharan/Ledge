"use client";

import { CheckCircle2, Plus, Trash2 } from "lucide-react";
import { useEffect, useRef, useState, useTransition, type FormEvent } from "react";
import { toast } from "sonner";
import { DashButton } from "@/components/dash/dash-button";
import { Sheet, SheetBody, SheetFooter, SheetHeader } from "@/components/dash/sheet";
import { addDaysIso } from "@/lib/dates";
import { minorToInput } from "@/lib/money";
import { cn } from "@/lib/utils";
import type { EntryKind, FinanceEntry, SpendLabel } from "@/server/db/schema";
import { createEntryAction, updateEntryAction } from "../actions";
import { EntryTypeRow, type EntryTypeOption, type TypeHandoff } from "./entry-type-row";
import {
  CATEGORIES_BY_KIND,
  CATEGORY_LABELS,
  DATE_LABELS,
  EMI_STATUS_LABELS,
  EMI_TYPES,
  KIND_LABELS,
  PAYMENT_METHODS,
  TITLE_LABELS,
  SPEND_LABEL_NAMES,
  SPEND_LABEL_OPTIONS,
} from "../categories";
import { MicButton } from "@/modules/voice/components/mic-button";
import { MAX_EXTRA_MONTHS } from "../emi-series";
import { QUICK_ADD_EVENT } from "@/modules/todos/components/quick-add-button";
import { CaptureTypeRow, PLAN_CAPTURE_EVENT } from "@/modules/todos/components/capture-type-row";
import { ChoiceGroup, DatePill, Field, FieldError, QuickDate, Stepper } from "./entry-fields";
import { Switch } from "@/modules/account/components/ui";
import { applyRules, type RuleLike } from "../rules";
import { repeatsOnText } from "../recurring-text";

export type EntryFormContext = {
  currency: string;
  today: string;
  /** What Ledge remembers (small): fills an untouched category and Need/Want from the name. */
  rules?: readonly RuleLike[];
};

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  kind: EntryKind;
  /** Pass an entry to edit it; omit to add a new one. */
  entry?: FinanceEntry;
  context: EntryFormContext;
  onDelete?: (entry: FinanceEntry) => void;
  onMarkPaid?: (entry: FinanceEntry) => void;
  /** A button for the "Added" toast (such as "View" when the entry lands elsewhere), given its date and category. */
  addedAction?: (
    entryDate: string,
    category: string,
  ) => { label: string; onClick: () => void } | undefined;
  /** Changes whenever the form should start over (a new entry, or another entry to edit). */
  formKey: string;
  /** New entries: the type row at the top switches kind, or hands over to quick add (Task). */
  onKindChange?: (kind: EntryKind) => void;
  /** New entries start on this day instead of today. */
  defaultDate?: string;
};

/**
 * The second row inside Transaction (docs/design/new-design.md screen 1c): the money kinds. Task and
 * Plan sit in the type row above it (screen 10t).
 */
const TYPES: EntryTypeOption[] = [
  { value: "expense", label: "Expense" },
  { value: "income", label: "Income" },
  { value: "emi", label: "EMI or loan" },
  { value: "investment", label: "Investment" },
];

/** The last category and payment method used, per kind, on this device (a convenience only). */
function readLast(kind: EntryKind): { category?: string; paymentMethod?: string } {
  try {
    const raw = window.localStorage.getItem(`ledge:last-${kind}`);
    const parsed: unknown = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === "object" ? (parsed as Record<string, string>) : {};
  } catch {
    return {};
  }
}
function writeLast(kind: EntryKind, value: { category: string; paymentMethod: string }) {
  try {
    window.localStorage.setItem(`ledge:last-${kind}`, JSON.stringify(value));
  } catch {
    // Storage blocked: nothing to remember.
  }
}

/** Text fields in the dashboard look. 16px text on phones so iOS does not zoom in. */
const field =
  "h-11 w-full rounded-xl border border-dash-edge bg-dash-card px-3.5 text-base text-dash-ink outline-none transition-[border-color,box-shadow] duration-150 placeholder:text-dash-ink-soft focus-visible:border-dash-ink/40 focus-visible:ring-3 focus-visible:ring-ring/40 aria-invalid:border-dash-bad md:h-10 md:text-sm";

/**
 * Add or edit one entry, in a sheet (docs/specs/expenses.md for the fields per kind). The amount
 * comes first and large, because it is what you type most; choices are chips you tap, not menus.
 */
export function EntrySheet({
  open,
  onOpenChange,
  kind,
  entry,
  context,
  onDelete,
  onMarkPaid,
  addedAction,
  formKey,
  onKindChange,
  defaultDate,
}: Props) {
  const amountRef = useRef<HTMLInputElement>(null);
  const [typeHandoff, setTypeHandoff] = useState<TypeHandoff | null>(null);
  const editing = Boolean(entry);
  const label = KIND_LABELS[kind].singular;
  // Switching kind in the type row remounts the form (a new formKey), which would drop focus to
  // the page. Put it back on the amount, as when the sheet first opens.
  const switchedKind = useRef(false);
  useEffect(() => {
    if (!switchedKind.current) return;
    switchedKind.current = false;
    amountRef.current?.focus();
  }, [formKey]);
  const changeKind = onKindChange
    ? (next: EntryKind) => {
        switchedKind.current = true;
        onKindChange(next);
      }
    : undefined;
  return (
    // A new entry keeps one tall sheet on phones, so switching type in the row doesn't jump the
    // sheet up and down (O, 2026-11-30); the body scrolls instead.
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      initialFocus={editing ? true : amountRef}
      tall={!editing}
    >
      <EntryForm
        key={formKey}
        kind={kind}
        entry={entry}
        context={context}
        amountRef={amountRef}
        close={() => onOpenChange(false)}
        title={`${editing ? "Edit" : "Add"} ${label}`}
        onDelete={onDelete}
        onMarkPaid={onMarkPaid}
        addedAction={addedAction}
        onKindChange={editing ? undefined : changeKind}
        typeHandoff={typeHandoff}
        onTypeHandoff={setTypeHandoff}
        defaultDate={defaultDate}
      />
    </Sheet>
  );
}

function EntryForm({
  kind,
  entry,
  context,
  amountRef,
  close,
  title: sheetTitle,
  onDelete,
  onMarkPaid,
  addedAction,
  onKindChange,
  typeHandoff,
  onTypeHandoff,
  defaultDate,
}: {
  onKindChange?: (kind: EntryKind) => void;
  typeHandoff: TypeHandoff | null;
  onTypeHandoff: (next: TypeHandoff | null) => void;
  defaultDate?: string;
  kind: EntryKind;
  entry?: FinanceEntry;
  context: EntryFormContext;
  amountRef: React.RefObject<HTMLInputElement | null>;
  close: () => void;
  title: string;
  onDelete?: (entry: FinanceEntry) => void;
  onMarkPaid?: (entry: FinanceEntry) => void;
  addedAction?: (
    entryDate: string,
    category: string,
  ) => { label: string; onClick: () => void } | undefined;
}) {
  const editing = Boolean(entry);
  const [entryDate, setEntryDate] = useState(entry?.entryDate ?? defaultDate ?? context.today);
  const [title, setTitle] = useState(entry?.title ?? "");
  const [last] = useState(() => (entry ? {} : readLast(kind)));
  const [category, setCategory] = useState(entry?.category ?? last.category ?? "");
  const [amount, setAmount] = useState(
    entry ? minorToInput(entry.amountMinor, context.currency) : "",
  );
  const [notes, setNotes] = useState(entry?.notes ?? "");
  const [paymentMethod, setPaymentMethod] = useState(
    entry?.paymentMethod ?? last.paymentMethod ?? "",
  );
  const [showNotes, setShowNotes] = useState(Boolean(entry?.notes));
  const another = useRef(false);
  const [spendLabel, setSpendLabel] = useState<string>(entry?.spendLabel ?? "");
  const [lender, setLender] = useState(entry?.lender ?? "");
  const [emiType, setEmiType] = useState(entry?.emiType ?? "");
  const [status, setStatus] = useState<string>(entry?.status ?? "scheduled");
  const [paidOn, setPaidOn] = useState(entry?.paidOn ?? "");
  const [platform, setPlatform] = useState(entry?.platform ?? "");
  const [repeat, setRepeat] = useState("0");
  const [repeatsMonthly, setRepeatsMonthly] = useState(false);
  // Rules only fill what the user has not chosen themselves.
  const touched = useRef({ category: false, spendLabel: false });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const symbol = context.currency === "INR" ? "₹" : context.currency;

  /** When the name is typed (new entries): fill an untouched category and Need/Want from rules. */
  function fillFromRules() {
    if (editing || !context.rules?.length) return;
    const fill = applyRules(context.rules, { kind, title });
    if (
      fill.category &&
      !touched.current.category &&
      CATEGORIES_BY_KIND[kind].includes(fill.category)
    ) {
      setCategory(fill.category);
    }
    if (fill.spendLabel && !touched.current.spendLabel) setSpendLabel(fill.spendLabel);
  }

  const canRepeat = !editing && (kind === "income" || kind === "expense" || kind === "investment");
  const repeatDay = Number(entryDate.slice(8, 10)) || 1;

  function payload() {
    const base = { entryDate, title, category, amount, notes };
    const repeatFlag = canRepeat && repeatsMonthly ? { repeatMonthly: true } : {};
    switch (kind) {
      case "income":
        return { kind, ...base, ...repeatFlag };
      case "expense":
        return { kind, ...base, paymentMethod, spendLabel, ...repeatFlag };
      case "investment":
        return { kind, ...base, platform, ...repeatFlag };
      case "emi":
        return {
          kind,
          ...base,
          lender,
          emiType,
          status,
          paidOn: status === "paid" ? paidOn || context.today : null,
          ...(editing ? {} : { repeatMonths: Number(repeat) || 0 }),
        };
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    setFormError(null);
    startTransition(async () => {
      try {
        const result = entry
          ? await updateEntryAction({ id: entry.id, ...payload() })
          : await createEntryAction(payload());
        if (!result.ok) {
          setErrors(result.fieldErrors ?? {});
          setFormError(result.fieldErrors ? null : result.error);
          return;
        }
        const created = !entry && result.data && "created" in result.data ? result.data.created : 1;
        const repeatsOn =
          !entry && result.data && "repeatsOn" in result.data ? result.data.repeatsOn : null;
        if (!entry) writeLast(kind, { category, paymentMethod });
        toast.success(
          entry
            ? entry.confirmed
              ? "Saved"
              : "Confirmed"
            : created > 1
              ? `Added ${created} ${KIND_LABELS.emi.plural}`
              : `Added "${title.trim()}"`,
          {
            ...(repeatsOn ? { description: repeatsOnText(repeatsOn) } : {}),
            ...(entry || !addedAction ? {} : { action: addedAction(entryDate, category) }),
          },
        );
        if (!entry && another.current) {
          // Ready for the next one: a clean form of the same type (O, 2026-11-30). Only the
          // payment method stays, since it is usually the same card or UPI.
          another.current = false;
          setAmount("");
          setTitle("");
          setNotes("");
          setShowNotes(false);
          setCategory("");
          setEntryDate(defaultDate ?? context.today);
          setSpendLabel("");
          setLender("");
          setEmiType("");
          setStatus("scheduled");
          setPaidOn("");
          setPlatform("");
          setRepeat("0");
          setRepeatsMonthly(false);
          touched.current = { category: false, spendLabel: false };
          setErrors({});
          amountRef.current?.focus();
          return;
        }
        close();
      } catch {
        setFormError("Couldn't reach the server. Check your connection and try again.");
      }
    });
  }

  const showQuickDates = kind !== "emi";
  const yesterday = addDaysIso(context.today, -1);
  const canMarkPaid = kind === "emi" && entry && entry.status !== "paid" && onMarkPaid;

  return (
    <form onSubmit={submit} noValidate className="flex min-h-0 flex-1 flex-col">
      <SheetHeader
        title={sheetTitle}
        action={editing ? undefined : <MicButton onBeforeStart={close} />}
      />

      <SheetBody>
        <div className="flex flex-col gap-5">
          {onKindChange ? (
            <>
              {/* The type row (screen 10t): Task, Transaction and Plan. */}
              <CaptureTypeRow
                current="transaction"
                onPick={(type) => {
                  if (type === "task") {
                    close();
                    window.dispatchEvent(new Event(QUICK_ADD_EVENT));
                  } else if (type === "plan") {
                    close();
                    window.dispatchEvent(new Event(PLAN_CAPTURE_EVENT));
                  }
                }}
              />
              {/* Transaction's own second row: which kind of money entry. */}
              <EntryTypeRow
                kind={kind}
                types={TYPES}
                label="Kind of transaction"
                handoff={typeHandoff}
                onHandoff={onTypeHandoff}
                onChoose={(value) => {
                  if (value === "task") {
                    close();
                    window.dispatchEvent(new Event(QUICK_ADD_EVENT));
                  } else onKindChange(value);
                }}
              />
            </>
          ) : null}

          {entry && !entry.confirmed ? (
            <p className="rounded-xl bg-dash-well px-3.5 py-2.5 text-sm text-dash-ink">
              Expected from a repeat. Change anything that is different this time, then save to
              confirm it.
            </p>
          ) : null}

          {/* The amount: the one big field, no box (screen 1c). */}
          <div>
            <label htmlFor="entry-amount" className="sr-only">
              Amount
            </label>
            <div
              className={cn(
                "flex items-baseline gap-2 rounded-2xl",
                errors.amount && "ring-2 ring-dash-bad ring-offset-4 ring-offset-dash-card",
              )}
            >
              <span aria-hidden className="font-display text-[28px] text-dash-ink-soft">
                {symbol}
              </span>
              <input
                ref={amountRef}
                id="entry-amount"
                inputMode="decimal"
                enterKeyHint="next"
                autoComplete="off"
                placeholder="0"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                aria-invalid={errors.amount ? true : undefined}
                aria-describedby={errors.amount ? "entry-amount-error" : undefined}
                className="h-16 w-full min-w-0 bg-transparent font-display text-[52px] leading-none font-semibold tracking-tight text-dash-ink tabular-nums caret-dash-accent outline-none placeholder:text-dash-ink-soft/40"
              />
            </div>
            <FieldError id="entry-amount-error" error={errors.amount} />
          </div>

          <Field id="entry-title" label={TITLE_LABELS[kind]} error={errors.title} hideLabel>
            <input
              id="entry-title"
              placeholder={TITLE_LABELS[kind]}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              onBlur={fillFromRules}
              maxLength={200}
              enterKeyHint="next"
              className={cn(field, "h-12 bg-dash-well border-transparent md:h-11")}
              aria-invalid={errors.title ? true : undefined}
              aria-describedby={errors.title ? "entry-title-error" : undefined}
            />
          </Field>

          {/* The details, one per row with a line between, like the task sheet (O, 2026-12-02). */}
          <section
            aria-label="Details"
            className="-mt-1 rounded-2xl border border-dash-edge bg-dash-card px-4 shadow-(--dash-card-shadow) md:border-0 md:px-0 md:shadow-none [&>*]:border-t [&>*]:border-dash-edge [&>*]:py-4 [&>*:first-child]:border-t-0 [&>*:first-child]:pt-2"
          >
            <ChoiceGroup
              id="entry-category"
              label={CATEGORY_LABELS[kind]}
              value={category}
              onChange={(value) => {
                touched.current.category = true;
                setCategory(value);
              }}
              options={CATEGORIES_BY_KIND[kind]}
              iconKind={kind}
              error={errors.category}
              limit={3}
            />

            {kind === "expense" ? (
              <ChoiceGroup
                id="entry-payment"
                label="Paid with"
                value={paymentMethod}
                onChange={setPaymentMethod}
                options={PAYMENT_METHODS}
                error={errors.paymentMethod}
                twoRows
              />
            ) : null}

            {kind === "expense" ? (
              // Need or want and the day share one line (O, 2026-11-15).
              <div className="flex flex-col gap-1.5">
                <div className="flex items-start gap-2">
                  <div className="min-w-0 flex-1">
                    <ChoiceGroup
                      id="entry-spend-label"
                      label="Need or want (optional, tap again to clear)"
                      value={spendLabel}
                      onChange={(value) => {
                        touched.current.spendLabel = true;
                        setSpendLabel(value);
                      }}
                      options={SPEND_LABEL_OPTIONS}
                      optionLabel={(o) => SPEND_LABEL_NAMES[o as SpendLabel].one}
                      clearable
                      segmented
                      hideLabel
                      error={errors.spendLabel}
                    />
                  </div>
                  <DatePill
                    id="entry-date"
                    label={DATE_LABELS[kind]}
                    value={entryDate}
                    today={context.today}
                    onChange={setEntryDate}
                    invalid={Boolean(errors.entryDate)}
                  />
                </div>
                <FieldError id="entry-date-error" error={errors.entryDate} />
              </div>
            ) : null}

            {kind === "emi" ? (
              <>
                <ChoiceGroup
                  id="entry-emi-type"
                  label="Type"
                  value={emiType}
                  onChange={setEmiType}
                  options={EMI_TYPES}
                  error={errors.emiType}
                />
                <Field id="entry-lender" label="Lender (optional)" error={errors.lender}>
                  <input
                    id="entry-lender"
                    value={lender}
                    onChange={(e) => setLender(e.target.value)}
                    maxLength={120}
                    className={field}
                  />
                </Field>
                <ChoiceGroup
                  id="entry-status"
                  label="Status"
                  value={status}
                  onChange={(v) => {
                    setStatus(v);
                    if (v === "paid" && !paidOn) setPaidOn(context.today);
                  }}
                  options={Object.keys(EMI_STATUS_LABELS)}
                  optionLabel={(v) => EMI_STATUS_LABELS[v as keyof typeof EMI_STATUS_LABELS]}
                  segmented
                />
                {status === "paid" ? (
                  <Field id="entry-paid-on" label="Paid on" error={errors.paidOn}>
                    <input
                      id="entry-paid-on"
                      type="date"
                      value={paidOn}
                      onChange={(e) => setPaidOn(e.target.value)}
                      className={field}
                    />
                  </Field>
                ) : null}
                {editing ? null : (
                  <Field
                    id="entry-repeat"
                    label="Also add for the next months"
                    hint={`0 adds just this one. Up to ${MAX_EXTRA_MONTHS}, each added as Scheduled.`}
                    error={errors.repeatMonths}
                  >
                    <Stepper
                      id="entry-repeat"
                      value={repeat}
                      onChange={setRepeat}
                      max={MAX_EXTRA_MONTHS}
                    />
                  </Field>
                )}
              </>
            ) : null}

            {kind === "investment" ? (
              <Field id="entry-platform" label="Platform (optional)" error={errors.platform}>
                <input
                  id="entry-platform"
                  value={platform}
                  onChange={(e) => setPlatform(e.target.value)}
                  maxLength={120}
                  placeholder="Broker or app"
                  className={field}
                />
              </Field>
            ) : null}

            {kind === "expense" ? null : (
              <Field id="entry-date" label={DATE_LABELS[kind]} error={errors.entryDate}>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    id="entry-date"
                    type="date"
                    value={entryDate}
                    onChange={(e) => setEntryDate(e.target.value)}
                    className={cn(field, "w-auto min-w-0 flex-1 basis-40")}
                    aria-invalid={errors.entryDate ? true : undefined}
                    aria-describedby={errors.entryDate ? "entry-date-error" : undefined}
                  />
                  {showQuickDates ? (
                    <div className="flex gap-2">
                      <QuickDate
                        active={entryDate === context.today}
                        onClick={() => setEntryDate(context.today)}
                      >
                        Today
                      </QuickDate>
                      <QuickDate
                        active={entryDate === yesterday}
                        onClick={() => setEntryDate(yesterday)}
                      >
                        Yesterday
                      </QuickDate>
                    </div>
                  ) : null}
                </div>
              </Field>
            )}

            {canRepeat ? (
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p id="entry-repeats-label" className="text-sm font-medium text-dash-ink">
                    Repeats monthly
                  </p>
                  <p id="entry-repeats-hint" className="text-xs text-pretty text-dash-ink-soft">
                    {repeatsMonthly
                      ? repeatsOnText(repeatDay)
                      : "Ledge adds it each month for you to confirm."}
                  </p>
                </div>
                <Switch
                  on={repeatsMonthly}
                  onChange={setRepeatsMonthly}
                  labelledBy="entry-repeats-label"
                  describedBy="entry-repeats-hint"
                />
              </div>
            ) : null}

            {!showNotes ? (
              <button
                type="button"
                onClick={() => setShowNotes(true)}
                className="flex min-h-11 w-full items-center gap-1.5 text-[13px] font-medium text-dash-ink-soft outline-none hover:text-dash-ink focus-visible:ring-3 focus-visible:ring-ring/50 md:min-h-8"
              >
                <Plus aria-hidden className="size-4" />
                Add a note
              </button>
            ) : (
              <Field id="entry-notes" label="Notes (optional)" error={errors.notes}>
                <textarea
                  id="entry-notes"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  maxLength={1000}
                  rows={2}
                  className={cn(field, "h-auto min-h-20 resize-y py-2.5 leading-relaxed")}
                />
              </Field>
            )}
          </section>

          {formError ? (
            <p
              role="alert"
              className="rounded-xl bg-dash-bad-bg px-3.5 py-2.5 text-sm text-dash-bad"
            >
              {formError}
            </p>
          ) : null}
        </div>
      </SheetBody>

      <SheetFooter>
        {entry && onDelete ? (
          <DashButton
            variant="danger"
            size="icon"
            aria-label={`Delete ${entry.title}`}
            title="Delete"
            onClick={() => onDelete(entry)}
          >
            <Trash2 />
          </DashButton>
        ) : null}
        {canMarkPaid ? (
          <DashButton variant="secondary" onClick={() => onMarkPaid?.(entry)}>
            <CheckCircle2 />
            Mark paid
          </DashButton>
        ) : null}
        <div className="hidden flex-1 md:block" />
        {editing ? (
          <DashButton variant="secondary" className="hidden md:inline-flex" onClick={close}>
            Cancel
          </DashButton>
        ) : null}
        <DashButton
          type="submit"
          disabled={pending}
          onClick={() => (another.current = false)}
          className="h-12! font-semibold max-md:flex-1 md:h-10!"
        >
          {pending ? "Saving…" : entry && !entry.confirmed ? "Save and confirm" : "Save"}
        </DashButton>
        {editing ? null : (
          <DashButton
            type="submit"
            variant="secondary"
            disabled={pending}
            onClick={() => (another.current = true)}
            className="h-12! max-md:flex-1 md:h-10!"
          >
            Save and add another
          </DashButton>
        )}
      </SheetFooter>
    </form>
  );
}
