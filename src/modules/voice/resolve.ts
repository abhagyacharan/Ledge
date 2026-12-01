import { addDaysIso, isIsoDate, isIsoTime, isoWeekday } from "@/lib/dates";
import { formatRule, MAX_INTERVAL, ruleFor, WEEKDAYS, type Freq } from "@/lib/recurrence";
import { formatMoney, parseMoney } from "@/lib/money";
import { CATEGORIES_BY_KIND, PAYMENT_METHODS } from "@/modules/expenses/categories";
import { applyRules, type RuleLike } from "@/modules/expenses/rules";
import { REMINDER_OFFSET_MINUTES } from "@/modules/reminders/schema";
import {
  MAX_VOICE_ACTIONS,
  type ModelAction,
  type ModelReply,
  type PlanItem,
  type PlanReminder,
  PRIORITY_WORDS,
  type ReminderWord,
} from "./schema";

/**
 * Turns the model's reply into the plan the review sheet shows (docs/specs/voice.md §6, "the
 * resolver"). Pure: the server passes in the user's lists and unpaid EMIs. The model never sees
 * ids; anything it returns that does not match the user's real data falls back to a default or
 * asks O to choose. Nothing here saves; `applyVoicePlanAction` checks everything again.
 */

export type ResolveList = { id: string; name: string; isInbox: boolean };
export type ResolveEmi = {
  ref: string;
  id: string;
  title: string;
  category: string;
  amountMinor: number;
  entryDate: string;
};
export type ResolveContext = {
  today: string;
  currency: string;
  locale: string;
  lists: ResolveList[];
  emis: ResolveEmi[];
  lastPaymentMethod?: string | null;
  /** The user's learned rules (category and Need/Want by name), applied before the model's guess. */
  rules?: readonly RuleLike[];
};

/** A spoken reminder word as a reminder choice, or null for none. Exported for tests. */
export function reminderFrom(word: ReminderWord | null): PlanReminder | null {
  if (word === null) return null;
  if (word === "at_due") return { kind: "at_due" };
  const minutes = Number(word.slice("before_".length));
  return (REMINDER_OFFSET_MINUTES as readonly number[]).includes(minutes)
    ? { kind: "before", offsetMinutes: minutes }
    : null;
}

const DEFAULT_CATEGORY = {
  expense: "Miscellaneous",
  income: "Other income",
  investment: "Other",
} as const;

/** How far from today a spoken date may be before it is treated as a mishearing. */
const DATE_WINDOW_DAYS = 366;

const fold = (text: string) => text.normalize("NFKD").replace(/[̀-ͯ]/g, "").trim().toLowerCase();

function dateWithin(value: string | null, today: string): string | null {
  if (!value || !isIsoDate(value)) return null;
  if (value < addDaysIso(today, -DATE_WINDOW_DAYS) || value > addDaysIso(today, DATE_WINDOW_DAYS)) {
    return null;
  }
  return value;
}

function hhmm(value: string | null): string | null {
  if (!value || !isIsoTime(value)) return null;
  return value.slice(0, 5);
}

function amountFrom(text: string | null, currency: string): number | null {
  if (!text) return null;
  const parsed = parseMoney(text, currency);
  return parsed.ok && parsed.minor > 0 ? parsed.minor : null;
}

function currencySymbol(currency: string, locale: string): string {
  const part = new Intl.NumberFormat(locale, { style: "currency", currency })
    .formatToParts(0)
    .find((p) => p.type === "currency");
  return part?.value ?? currency;
}

const RUPEE_WORDS = new Set(["rupee", "rupees", "rs", "inr", "₹", "rupaye", "rupiya"]);

type ModelTask = Extract<ModelAction, { type: "create_task" }>;

const FREQ_OF: Record<Exclude<ModelTask["repeatEvery"], "none">, Freq> = {
  day: "daily",
  week: "weekly",
  month: "monthly",
  year: "yearly",
};

/**
 * A spoken repeat ("every day", "every Wednesday", "every 2 weeks until 31 Dec") as the stored
 * rule. A repeat needs a date: without one it starts today, or on the first of the named weekdays
 * from today. An end before the start is dropped. Exported for tests.
 */
export function repeatFrom(
  action: Pick<ModelTask, "repeatEvery" | "repeatInterval" | "repeatDays" | "repeatUntil">,
  dueDate: string | null,
  today: string,
): { dueDate: string; rule: string; until: string | null } | null {
  if (action.repeatEvery === "none") return null;
  const days = WEEKDAYS.filter((d) => action.repeatDays.includes(d));
  // "Every Wednesday" sometimes comes back as every day on Wednesday: that is a weekly repeat.
  const freq: Freq =
    days.length > 0 && action.repeatEvery === "day" ? "weekly" : FREQ_OF[action.repeatEvery];
  const interval = Math.min(MAX_INTERVAL, Math.max(1, Math.round(action.repeatInterval ?? 1)));
  let start = dueDate;
  if (!start) {
    start = today;
    if (freq === "weekly" && days.length > 0) {
      for (let n = 0; n < 7; n++) {
        const day = addDaysIso(today, n);
        if (days.includes(WEEKDAYS[isoWeekday(day) - 1])) {
          start = day;
          break;
        }
      }
    }
  }
  const rule = ruleFor(freq, start, interval);
  if (freq === "weekly" && days.length > 0) rule.byDay = days;
  const until =
    action.repeatUntil && isIsoDate(action.repeatUntil) && action.repeatUntil >= start
      ? action.repeatUntil
      : null;
  return { dueDate: start, rule: formatRule(rule), until };
}

export function resolvePlan(reply: ModelReply, context: ResolveContext): PlanItem[] {
  const items: PlanItem[] = [];
  let counter = 0;
  const nextKey = () => `v${++counter}`;

  const inbox = context.lists.find((l) => l.isInbox) ?? context.lists[0];
  const existingByName = new Map(context.lists.map((l) => [fold(l.name), l.id]));
  /** create_list refs and spoken new names, pointing at a new list's key or an existing id. */
  const listTargets = new Map<string, { listKey: string } | { listId: string }>();
  const newListByName = new Map<string, string>();

  const newList = (name: string): string => {
    const folded = fold(name);
    const known = newListByName.get(folded);
    if (known) return known;
    const key = nextKey();
    const clean = name.trim().slice(0, 100);
    // "photography" becomes "Photography", like lists made by hand.
    items.push({ type: "list", key, name: clean.charAt(0).toUpperCase() + clean.slice(1) });
    newListByName.set(folded, key);
    return key;
  };

  const actions: ModelAction[] = reply.actions.slice(0, MAX_VOICE_ACTIONS);

  for (const action of actions) {
    switch (action.type) {
      case "create_list": {
        const name = action.name.trim();
        if (!name) break;
        const existing = existingByName.get(fold(name));
        listTargets.set(action.ref, existing ? { listId: existing } : { listKey: newList(name) });
        break;
      }

      case "create_task": {
        const title = action.title.trim();
        if (!title) break;
        let listId: string | null = null;
        let listKey: string | null = null;
        const byRef = action.listRef ? listTargets.get(action.listRef) : undefined;
        if (byRef) {
          if ("listKey" in byRef) listKey = byRef.listKey;
          else listId = byRef.listId;
        } else if (action.list?.trim()) {
          const existing = existingByName.get(fold(action.list));
          if (existing) listId = existing;
          else listKey = newList(action.list);
        }
        if (!listId && !listKey) listId = inbox?.id ?? null;

        let dueDate = dateWithin(action.dueDate, context.today);
        const dueTime = hhmm(action.dueTime);
        if (dueTime && !dueDate) dueDate = context.today;
        const repeat = repeatFrom(action, dueDate, context.today);
        if (repeat) dueDate = repeat.dueDate;
        // A reminder needs a date to count from: one asked for with no date is for today.
        const reminder = reminderFrom(action.reminder);
        if (reminder && !dueDate) dueDate = context.today;
        items.push({
          type: "task",
          key: nextKey(),
          title: title.slice(0, 500),
          listId,
          listKey,
          dueDate,
          dueTime: dueDate ? dueTime : null,
          priority: Math.max(0, PRIORITY_WORDS.indexOf(action.priority)),
          notes: action.notes?.trim() || null,
          recurrenceRule: repeat?.rule ?? null,
          recurrenceMode: "fixed",
          recurrenceUntil: repeat?.until ?? null,
          reminder,
        });
        break;
      }

      case "log_entry": {
        const hints: string[] = [];
        const amountMinor = amountFrom(action.amount, context.currency);
        if (amountMinor === null) hints.push(`Couldn't read the amount ("${action.amount}")`);

        const allowed = CATEGORIES_BY_KIND[action.kind];
        // A rule learned from O's own edits beats the model's guess (money-first roadmap,
        // "Rules"); a rule naming a category that no longer exists is ignored.
        const fill = applyRules(context.rules ?? [], { kind: action.kind, title: action.title });
        const ruleCategory =
          fill.category && allowed.includes(fill.category) ? fill.category : null;
        const categoryOk = action.category !== null && allowed.includes(action.category);
        const category =
          ruleCategory ??
          (categoryOk && action.category ? action.category : DEFAULT_CATEGORY[action.kind]);

        const isExpense = action.kind === "expense";
        const spendLabel = isExpense ? (fill.spendLabel ?? action.spendLabel) : null;
        const methods: readonly string[] = PAYMENT_METHODS;
        const paymentMethod = !isExpense
          ? null
          : action.paymentMethod && methods.includes(action.paymentMethod)
            ? action.paymentMethod
            : context.lastPaymentMethod && methods.includes(context.lastPaymentMethod)
              ? context.lastPaymentMethod
              : "UPI";

        const spoken = dateWithin(action.date, context.today);
        const entryDate = spoken ?? context.today;
        if (entryDate > context.today) hints.push("This is in the future");

        const word = action.currencyWord ? fold(action.currencyWord) : null;
        if (word && !RUPEE_WORDS.has(word)) {
          hints.push(
            `Heard "${action.currencyWord}", saved as ${currencySymbol(context.currency, context.locale)}`,
          );
        }

        items.push({
          type: "entry",
          key: nextKey(),
          kind: action.kind,
          amountMinor: amountMinor ?? 0,
          title: (action.title.trim() || category).slice(0, 200),
          category,
          paymentMethod,
          spendLabel,
          entryDate,
          guessed: {
            category: ruleCategory === null && (!categoryOk || action.categoryGuessed),
            spendLabel:
              isExpense &&
              fill.spendLabel === undefined &&
              action.spendLabel !== null &&
              action.spendLabelGuessed,
          },
          hints,
        });
        break;
      }

      case "mark_emi_paid": {
        if (context.emis.length === 0) {
          items.push({
            type: "unclear",
            key: nextKey(),
            text: action.amount ? `Paid an EMI of ${action.amount}` : "Paid an EMI",
            reason: "There are no unpaid EMIs to mark paid",
          });
          break;
        }
        const hints: string[] = [];
        const heard = amountFrom(action.amount, context.currency);
        const match = action.emi ? context.emis.find((e) => e.ref === action.emi) : undefined;
        let emiId: string | null = match?.id ?? null;
        if (match && heard !== null) {
          const gap = Math.abs(heard - match.amountMinor);
          if (gap * 100 > match.amountMinor) {
            emiId = null;
            hints.push(
              `Heard ${formatMoney(heard, context.currency, context.locale)}, but ${match.title} is ${formatMoney(match.amountMinor, context.currency, context.locale)}. Pick the EMI.`,
            );
          }
        }
        if (!match) hints.push("Pick which EMI you paid");
        items.push({
          type: "emi_paid",
          key: nextKey(),
          emiId,
          paidOn: dateWithin(action.paidOn, context.today) ?? context.today,
          heardAmountMinor: heard,
          hints,
        });
        break;
      }

      case "unclear": {
        if (!action.text.trim()) break;
        items.push({
          type: "unclear",
          key: nextKey(),
          text: action.text.trim(),
          reason: action.reason.trim() || "Not sure what to do with this",
        });
        break;
      }
    }
  }

  if (reply.actions.length > MAX_VOICE_ACTIONS) {
    items.push({
      type: "unclear",
      key: nextKey(),
      text: `${reply.actions.length - MAX_VOICE_ACTIONS} more things`,
      reason: "Too many things at once; try the rest in a second go",
    });
  }

  return items;
}

/** When the model's reply is unusable, the whole transcript becomes one card. */
export function unclearPlan(transcript: string, reason: string): PlanItem[] {
  return [{ type: "unclear", key: "v1", text: transcript, reason }];
}
