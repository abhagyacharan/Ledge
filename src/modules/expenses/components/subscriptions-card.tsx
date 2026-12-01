"use client";

import { ChevronRight, Pause, Pencil, Play, Repeat, Trash2 } from "lucide-react";
import { useState, useTransition } from "react";
import { DashButton } from "@/components/dash/dash-button";
import { Sheet, SheetBody, SheetHeader } from "@/components/dash/sheet";
import { minorToInput } from "@/lib/money";
import { cn } from "@/lib/utils";
import { run } from "@/modules/todos/components/run-action";
import type { FinanceRecurring } from "@/server/db/schema";
import {
  deleteRecurringAction,
  pauseRecurringAction,
  setRecurringAmountAction,
} from "../recurring-actions";
import { ordinalDay } from "../recurring-text";
import { money } from "./summary-sum";

export type SubscriptionItem = Pick<
  FinanceRecurring,
  "id" | "kind" | "title" | "category" | "amountMinor" | "dayOfMonth" | "paused" | "endsOn"
>;

type Fmt = { currency: string; locale: string };

/** Running means making entries: not paused and not past its end date. */
const isRunning = (t: SubscriptionItem, today: string) =>
  !t.paused && (t.endsOn === null || t.endsOn >= today);

/**
 * "Subscriptions · 4 · ₹9,480 a year": the repeating expenses that are running (a year is twelve
 * months of each). Tap it for the list of everything that repeats (expenses, then income and
 * investments in their own small groups) with pause or resume, edit amount and delete. Place it on
 * the Summary page with `listRecurring(userId)`; renders nothing when nothing repeats.
 */
export function SubscriptionsCard({
  templates,
  currency,
  locale,
  today,
}: {
  templates: readonly SubscriptionItem[];
  currency: string;
  locale: string;
  /** The user's today (YYYY-MM-DD), to tell a finished repeat from a running one. */
  today: string;
}) {
  const [open, setOpen] = useState(false);
  const fmt = { currency, locale };
  if (templates.length === 0) return null;

  const running = templates.filter((t) => t.kind === "expense" && isRunning(t, today));
  const yearly = running.reduce((sum, t) => sum + t.amountMinor * 12, 0);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        className="dash group/sub flex min-h-16 w-full items-center gap-3 rounded-2xl border border-dash-edge bg-dash-card px-4 py-3 text-left text-dash-ink shadow-(--dash-card-shadow) outline-none transition-[transform,background-color] duration-150 ease-snap hover:bg-dash-well/60 focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.99] sm:p-5 md:rounded-3xl"
      >
        <span
          aria-hidden
          className="grid size-10 shrink-0 place-items-center rounded-full bg-dash-well text-dash-ink"
        >
          <Repeat className="size-[18px]" strokeWidth={1.75} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[13px] text-dash-ink-soft">Subscriptions</span>
          <span className="block truncate text-[15px] font-medium md:text-sm">
            {running.length === 0 ? (
              "None running"
            ) : (
              <>
                {running.length} ·{" "}
                <span className="font-mono tabular-nums">{money(yearly, fmt)}</span> a year
              </>
            )}
          </span>
        </span>
        <ChevronRight aria-hidden className="size-4 shrink-0 text-dash-ink-soft" />
      </button>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetHeader
          title="Repeating money"
          description="Ledge adds these each month for you to confirm."
        />
        <SheetBody>
          <div className="flex flex-col gap-5 pb-2">
            <Group
              title="Subscriptions"
              items={templates.filter((t) => t.kind === "expense")}
              fmt={fmt}
              today={today}
              empty="No repeating expenses."
            />
            <Group
              title="Income"
              items={templates.filter((t) => t.kind === "income")}
              fmt={fmt}
              today={today}
            />
            <Group
              title="Investments"
              items={templates.filter((t) => t.kind === "investment")}
              fmt={fmt}
              today={today}
            />
          </div>
        </SheetBody>
      </Sheet>
    </>
  );
}

function Group({
  title,
  items,
  fmt,
  today,
  empty,
}: {
  title: string;
  items: SubscriptionItem[];
  fmt: Fmt;
  today: string;
  empty?: string;
}) {
  if (items.length === 0 && !empty) return null;
  return (
    <section aria-label={title}>
      <h3 className="pb-1 text-[13px] font-semibold text-dash-ink">{title}</h3>
      {items.length === 0 ? (
        <p className="text-sm text-dash-ink-soft">{empty}</p>
      ) : (
        <ul className="divide-y divide-dash-edge">
          {items.map((t) => (
            <TemplateRow key={t.id} item={t} fmt={fmt} today={today} />
          ))}
        </ul>
      )}
    </section>
  );
}

type Mode = "view" | "amount" | "delete";

function TemplateRow({ item, fmt, today }: { item: SubscriptionItem; fmt: Fmt; today: string }) {
  const [mode, setMode] = useState<Mode>("view");
  const [amount, setAmount] = useState("");
  const [pending, startTransition] = useTransition();
  const running = isRunning(item, today);

  function pause() {
    startTransition(async () => {
      await run(pauseRecurringAction({ id: item.id, paused: !item.paused }), {
        success: item.paused ? `Resumed "${item.title}"` : `Paused "${item.title}"`,
      });
    });
  }

  function saveAmount() {
    startTransition(async () => {
      const result = await run(setRecurringAmountAction({ id: item.id, amount }), {
        success: "Amount changed for the next ones",
      });
      if (result.ok) setMode("view");
    });
  }

  function remove() {
    startTransition(async () => {
      await run(deleteRecurringAction({ id: item.id }), {
        success: `"${item.title}" no longer repeats`,
      });
    });
  }

  return (
    <li className="py-3">
      <div className="flex items-start gap-3">
        <div className={cn("min-w-0 flex-1", !running && "opacity-70")}>
          <p className="truncate text-[15px] font-medium md:text-sm">{item.title}</p>
          <p className="text-[13px] text-dash-ink-soft">
            The {ordinalDay(item.dayOfMonth)} of each month
            {item.paused ? " · Paused" : !running ? " · Ended" : ""}
          </p>
        </div>
        <span className="font-mono text-sm font-medium tabular-nums">
          {money(item.amountMinor, fmt)}
        </span>
      </div>

      {mode === "view" ? (
        <div className="mt-1.5 flex flex-wrap gap-1">
          <DashButton variant="ghost" size="sm" disabled={pending} onClick={pause}>
            {item.paused ? <Play /> : <Pause />}
            {item.paused ? "Resume" : "Pause"}
          </DashButton>
          <DashButton
            variant="ghost"
            size="sm"
            disabled={pending}
            onClick={() => {
              setAmount(minorToInput(item.amountMinor, fmt.currency));
              setMode("amount");
            }}
          >
            <Pencil />
            Edit amount
          </DashButton>
          <DashButton
            variant="danger"
            size="sm"
            disabled={pending}
            aria-label={`Delete ${item.title}`}
            onClick={() => setMode("delete")}
          >
            <Trash2 />
            Delete
          </DashButton>
        </div>
      ) : null}

      {mode === "amount" ? (
        <form
          className="mt-2 flex items-center gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            saveAmount();
          }}
        >
          <label htmlFor={`amount-${item.id}`} className="sr-only">
            New amount for {item.title}
          </label>
          <input
            id={`amount-${item.id}`}
            inputMode="decimal"
            autoComplete="off"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="h-11 min-w-0 flex-1 rounded-xl border border-dash-edge bg-dash-card px-3.5 font-mono text-base text-dash-ink tabular-nums outline-none focus-visible:border-dash-ink/40 focus-visible:ring-3 focus-visible:ring-ring/40 md:h-10 md:text-sm"
          />
          <DashButton type="submit" disabled={pending}>
            Save
          </DashButton>
          <DashButton variant="secondary" disabled={pending} onClick={() => setMode("view")}>
            Cancel
          </DashButton>
        </form>
      ) : null}

      {mode === "delete" ? (
        <div role="group" aria-label={`Delete ${item.title}?`} className="mt-2 flex flex-col gap-2">
          <p className="text-[13px] text-dash-ink-soft">
            Stop repeating &ldquo;{item.title}&rdquo;? Entries already made stay.
          </p>
          <div className="flex gap-2">
            <DashButton variant="secondary" disabled={pending} onClick={() => setMode("view")}>
              Keep it
            </DashButton>
            <DashButton variant="danger" disabled={pending} onClick={remove}>
              <Trash2 />
              Delete
            </DashButton>
          </div>
        </div>
      ) : null}
    </li>
  );
}
