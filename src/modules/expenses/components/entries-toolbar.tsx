"use client";

import { CalendarDays, Check, Search, X } from "lucide-react";
import { useEffect, useOptimistic, useRef, useState, type FormEvent } from "react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { formatDayHeading } from "@/lib/dates";
import { cn } from "@/lib/utils";
import type { EntryKind } from "@/server/db/schema";
import { SORT_LABELS, SORTS, type EntrySort } from "../schema";
import { SPEND_LABEL_NAMES } from "../categories";
import { usePending, useQueryUpdate } from "./pending";
import type { Filters } from "./entries-view";

/** Toolbar for an entries tab: search, sort and the category chips. Every choice lives in the address. */

const ALL_CATEGORIES = "__all";
const chipClass =
  "inline-flex h-11 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-medium whitespace-nowrap outline-none transition-[transform,background-color,color] duration-150 ease-snap focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.97] md:h-9";
const chipOn = "bg-dash-ink font-semibold text-dash-card";
const chipOff = "bg-dash-well text-dash-ink hover:bg-dash-edge";

export function Toolbar({
  kind,
  filters,
  today,
  locale,
  showLabels,
  categories,
  result,
}: {
  kind: EntryKind;
  filters: Filters;
  today: string;
  locale: string;
  showLabels: boolean;
  categories: string[];
  result: string | null;
}) {
  const update = useQueryUpdate();
  const { pending } = usePending();
  const [q, setQ] = useState(filters.q);
  // The chips and the sort answer at once; the list follows when the server does.
  const [category, setCategory] = useOptimistic(filters.category);
  const [sort, setSort] = useOptimistic(filters.sort);
  const [spendLabel, setSpendLabel] = useOptimistic(filters.label);
  const lastSent = useRef(filters.q);
  const updateRef = useRef(update);
  useEffect(() => {
    updateRef.current = update;
  });

  // Search as you type, a moment after the last key.
  useEffect(() => {
    const text = q.trim();
    if (text === lastSent.current) return;
    const timer = setTimeout(() => {
      lastSent.current = text;
      updateRef.current({ q: text || null });
    }, 300);
    return () => clearTimeout(timer);
  }, [q]);

  function submit(event: FormEvent) {
    event.preventDefault();
    const text = q.trim();
    lastSent.current = text;
    update({ q: text || null });
  }

  function clearAll() {
    setQ("");
    lastSent.current = "";
    update({ q: null, cat: null, label: null, day: null }, () => {
      setCategory(null);
      setSpendLabel(null);
    });
  }

  const anyLabel = kind === "investment" ? "All types" : "All";

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <form role="search" onSubmit={submit} className="relative min-w-0 flex-1">
          <label htmlFor="entries-search" className="sr-only">
            Search
          </label>
          <Search
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-dash-ink-soft"
          />
          <input
            id="entries-search"
            type="search"
            enterKeyHint="search"
            autoComplete="off"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search items and notes"
            maxLength={100}
            className="h-11 w-full rounded-full bg-dash-well pr-10 pl-10 text-base text-dash-ink outline-none placeholder:text-dash-ink-soft focus-visible:ring-3 focus-visible:ring-ring/50 md:h-9 md:text-sm [&::-webkit-search-cancel-button]:hidden"
          />
          {q ? (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => {
                setQ("");
                lastSent.current = "";
                update({ q: null });
              }}
              className="absolute top-1/2 right-0 grid size-11 -translate-y-1/2 place-items-center rounded-full text-dash-ink-soft outline-none hover:text-dash-ink focus-visible:ring-3 focus-visible:ring-ring/50 md:size-9"
            >
              <X className="size-4" />
            </button>
          ) : null}
        </form>
      </div>

      {filters.day ? (
        <div className="flex">
          <button
            type="button"
            onClick={() => update({ day: null })}
            aria-label={`Showing ${formatDayHeading(filters.day, today, locale)} only. Show the whole period`}
            className="inline-flex h-11 items-center gap-2 rounded-full bg-dash-ink pr-2.5 pl-3.5 text-[13px] font-medium text-dash-card outline-none transition-transform duration-150 ease-snap focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.97] md:h-8"
          >
            <CalendarDays aria-hidden className="size-3.5" />
            {formatDayHeading(filters.day, today, locale)}
            <X aria-hidden className="size-3.5" />
          </button>
        </div>
      ) : null}

      <div className="no-scrollbar -mx-4 flex items-center gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">
        {showLabels
          ? ([null, "need", "want"] as const).map((l) => {
              const active = spendLabel === l;
              return (
                <button
                  key={l ?? "any"}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    if (active) return;
                    update({ label: l }, () => setSpendLabel(l));
                  }}
                  className={cn(chipClass, active ? chipOn : chipOff)}
                >
                  {active ? <Check aria-hidden className="size-3.5" strokeWidth={2.5} /> : null}
                  {l ? SPEND_LABEL_NAMES[l].plural : "All"}
                </button>
              );
            })
          : null}
        {kind === "investment" && (categories.length > 1 || category)
          ? [null, ...categories].map((c) => {
              const active = category === c;
              return (
                <button
                  key={c ?? "all"}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    if (active) return;
                    update({ cat: c }, () => setCategory(c));
                  }}
                  className={cn(chipClass, active ? chipOn : chipOff)}
                >
                  {active ? <Check aria-hidden className="size-3.5" strokeWidth={2.5} /> : null}
                  {c ?? "All types"}
                </button>
              );
            })
          : null}
        {kind !== "investment" && (categories.length > 1 || category) ? (
          <Select
            value={category ?? ALL_CATEGORIES}
            onValueChange={(v) => {
              const next = v === ALL_CATEGORIES ? null : v;
              update({ cat: next }, () => setCategory(next));
            }}
          >
            <SelectTrigger
              aria-label="Category"
              className={cn(
                "h-11! shrink-0 gap-1.5 rounded-full px-3.5 text-[13px] font-medium md:h-9!",
                category
                  ? "border-dash-ink bg-dash-well text-dash-ink"
                  : "border-dash-edge bg-dash-card text-dash-ink dark:bg-dash-card",
              )}
            >
              <SelectValue>{category ?? "Category"}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL_CATEGORIES}>{anyLabel}</SelectItem>
              {categories.map((c) => (
                <SelectItem key={c} value={c}>
                  {c}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        ) : null}
        <Select
          value={sort}
          onValueChange={(v) => {
            const next = v as EntrySort;
            update({ sort: next === "newest" ? null : next }, () => setSort(next));
          }}
        >
          <SelectTrigger
            aria-label="Sort by"
            className="h-11! shrink-0 gap-1.5 rounded-full border-dash-edge bg-dash-card px-3.5 text-[13px] font-medium text-dash-ink md:h-9! dark:bg-dash-card"
          >
            <SelectValue>{SORT_LABELS[sort]}</SelectValue>
          </SelectTrigger>
          <SelectContent align="end">
            {SORTS.map((s) => (
              <SelectItem key={s} value={s}>
                {SORT_LABELS[s]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div aria-live="polite" className="min-h-0 text-[13px] text-dash-ink-soft empty:hidden">
        {result ? (
          <p className="flex flex-wrap items-center justify-between gap-x-3">
            <span>
              {result}
              {pending ? <span className="sr-only"> (updating)</span> : null}
            </span>
            <button
              type="button"
              onClick={clearAll}
              className="min-h-11 rounded-full font-medium text-dash-ink underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50 md:min-h-0"
            >
              Clear filters
            </button>
          </p>
        ) : null}
      </div>
    </div>
  );
}
