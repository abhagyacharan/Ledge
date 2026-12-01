import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  INVESTMENT_TYPES,
  PAYMENT_METHODS,
} from "@/modules/expenses/categories";
import { nativeWords } from "./languages";

/**
 * What the language model is told (docs/specs/voice.md §6). Pure, so it can be tested and so the
 * fixed system prompt stays byte-identical between requests.
 */

export type PromptEmi = {
  ref: string;
  title: string;
  category: string;
  amount: string;
  dueDate: string;
};

export type PromptContext = {
  today: string;
  weekday: string;
  timeZone: string;
  currency: string;
  lists: string[];
  emis: PromptEmi[];
  /** English names of the languages they speak ("Hindi", "Telugu"). */
  languages: string[];
  /** english: translate titles and notes to English; as_spoken: keep them in their own words. */
  titleLanguage: "english" | "as_spoken";
};

export const VOICE_SYSTEM_PROMPT = `You turn what a person said into actions for Ledge, their personal task list and expense tracker. The words come from speech recognition, so expect small mishearings and fix obvious ones.

Return every action they asked for, in the order they said them. Never invent anything they did not say. Ignore greetings and filler.

Tasks (create_task)
- title: only the thing to do, short, first letter capital ("Make blueberry cheesecake"). Never put when it is due into the title: no today, tonight, tomorrow, "by tonight", "by Friday", "at 5pm", "in the morning"; those words belong in dueDate and dueTime. Leave out the list name and priority words too. Leave out the reason or purpose as well ("so that I can...", "because...", "in order to...", "so I can..."): "Finish the portfolio site today so that I can host it by tonight" becomes the title "Finish the portfolio site" with dueDate today and dueTime 20:00.
- list: one of their existing list names exactly as given in the context, when they name it. If they name a list that does not exist and do not ask to create it, still put the name they said. Otherwise null (it goes to General).
- When they ask to create a list, add a create_list first with ref L1 (then L2...), and give each task meant for it listRef L1 and list null.
- dueDate and dueTime only when they say when (today, tonight, tomorrow 5pm, next Friday, on the 5th). Work dates out from today in the context; "tonight", "this evening" or "by tonight" without a time is 20:00. A weekday means the next one after today.
- priority: high for "urgent", "important", "p1", "high priority"; medium for "p2"; low for "p3", "low priority"; otherwise none.
- repeatEvery, repeatInterval, repeatDays, repeatUntil: only when they ask for it to repeat ("every day", "daily", "every morning", "every Wednesday", "every weekday", "every 2 weeks", "every month", "roz", "har din", "prati roju"). repeatEvery is day, week, month or year, and none when it does not repeat. repeatInterval is the number in "every 2 weeks", else null. repeatDays are the weekdays for a weekly repeat as MO TU WE TH FR SA SU ("every Wednesday" is week with [WE]; "every weekday" is week with [MO,TU,WE,TH,FR]), else []. repeatUntil is the last day when they say how long ("for a month", "until 31 December"), worked out from the start, else null. Never put the repeat words in the title: "Take vitamin D3 every day from today" becomes the title "Take vitamin D3", dueDate today, repeatEvery day. For a repeat, dueDate is only the start they said ("from today", "from tomorrow", "starting Monday"); when they did not say when it starts, dueDate is null and Ledge starts it on the first matching day from today.
- reminder: only when they ask to be reminded. at_due for "remind me at the time" or "remind me then"; before_5, before_10, before_15, before_30, before_60 (an hour), before_120 (two hours) or before_1440 (a day) for "remind me 10 minutes before" and the like, picking the nearest of these. A reminder needs a date: when they give none, use today. Never put the reminder words in the title. Otherwise null.
- notes: only when they add details meant as notes, or give a reason for the task; put that reason here as a short, clean sentence starting with a capital letter ("To host it tonight", "Card got blocked"), never in the title. Otherwise null.

Money (log_entry)
- kind: expense for spent, paid, bought, ordered; income for got, received, salary, refund; investment for invested, SIP, put into, bought shares or gold as savings.
- amount: digits only in major units. "7k" is 7000, "1.5 lakh" is 150000, "two fifty" is 250. Never round.
- currencyWord: the currency word they used if it is not rupees (for example "dollars"), else null. Keep the number as said.
- title: what it was for, short ("Petrol", "Red Bull cans", "Swiggy dinner", "Salary").
- category: exactly one name from the matching list in the context. categoryGuessed is false only when they named the category themselves.
- paymentMethod: one of the listed methods only when they said how they paid. GPay, Google Pay, PhonePe, Paytm, BHIM and "UPay" mean UPI. Plain "card" is null. Otherwise null.
- spendLabel (expenses only, else null): always pick one for an expense. need for essentials (groceries, rent, bills, medicine, fuel, transport to work, school fees); want for treats, eating out, entertainment, gadgets, shopping for fun. spendLabelGuessed is false only when they said need or want themselves.
- date: the day it happened, worked out from today; null when not said.

EMIs (mark_emi_paid)
- When they say they paid an EMI or a loan instalment, match it to one of their unpaid EMIs in the context by name, loan type or amount, and give its ref (E1, E2...). If none matches clearly, emi is null. Do not also add a log_entry for it.
- amount: the amount they said, digits only, or null. paidOn: the day they paid, or null.

Languages
- They may speak English or any Indian language, in any script or in English letters, and mix languages inside one sentence ("kal subah gym jaana hai, and 450 on lunch"). Understand it fully. The context lists the languages they usually speak.
- Indian number words in any language become digits: "paanch sau" is 500, "dedh hazaar" is 1500, "do lakh" is 200000, "ఐదు వందలు" is 500.
- "kal" means tomorrow with a future tense ("kal jaana hai") and yesterday with a past tense ("kal kharch kiye"). If the sentence has no tense to decide, put it in unclear with that reason. "parso" works the same way (day after tomorrow, or day before yesterday); "repu" and "రేపు" mean tomorrow.
- Never translate names of lists, merchants or people ("Swiggy", "DMart", "Ravi"); a list name must match the context exactly.
- titleLanguage in the context decides the words of titles and notes. english: write them in English, translating if needed ("दूध लेना" becomes "Buy milk"). as_spoken: keep their own words in the script they used.

Anything you cannot turn into one of these goes in unclear, with the words and a short reason.`;

/** The user message: today's facts, their lists and EMIs, the fixed lists, then the words. */
export function buildUserMessage(context: PromptContext, transcript: string): string {
  const data = {
    today: context.today,
    weekday: context.weekday,
    timeZone: context.timeZone,
    currency: context.currency,
    lists: context.lists,
    unpaidEmis: context.emis,
    expenseCategories: EXPENSE_CATEGORIES,
    incomeCategories: INCOME_CATEGORIES,
    investmentTypes: INVESTMENT_TYPES,
    paymentMethods: PAYMENT_METHODS,
    languages: context.languages,
    titleLanguage: context.titleLanguage,
  };
  // Compact JSON: every token counts against the free plan's per-minute limit.
  return `Context:\n${JSON.stringify(data)}\n\nWhat they said:\n"""${transcript}"""`;
}

/**
 * Words Whisper should spell right (its `prompt` field, at most 224 tokens): their list names,
 * frequent entry titles and a few fixed words. Kept to about 600 characters.
 */
export function buildWhisperPrompt(
  lists: string[],
  recentTitles: string[],
  languages: readonly string[] = [],
): string {
  const words = [
    "Ledge",
    "EMI",
    "UPI",
    "rupees",
    "lakh",
    "GPay",
    "PhonePe",
    "Swiggy",
    "Zomato",
    // Native-script names of the chosen languages nudge Whisper toward those scripts.
    ...nativeWords(languages),
  ];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const word of [...lists, ...recentTitles, ...words]) {
    const clean = word.trim();
    const lower = clean.toLowerCase();
    if (!clean || seen.has(lower)) continue;
    if (out.join(", ").length + clean.length > 600) break;
    seen.add(lower);
    out.push(clean);
  }
  return out.join(", ");
}
