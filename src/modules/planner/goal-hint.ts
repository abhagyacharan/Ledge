/**
 * Does quick-add text read like a goal rather than a task (docs/specs/plans-redesign.md §1)? Then
 * quick add offers "Make this a plan?". Pure and local: no AI. It errs on the side of silence, so
 * an ordinary task ("buy milk tomorrow", "call mum 5pm") never shows the hint.
 */

const MONTHS =
  "jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?";
const NUMBER_WORDS = "a|an|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve";

/** Signs of a near, single moment: a task, not a goal. */
const NEAR = new RegExp(
  [
    "\\b(today|tonight|tomorrow|tmrw|tmr|yesterday)\\b",
    "\\bthis (morning|afternoon|evening)\\b",
    "\\b(next |this )?(mon|tues|wednes|thurs|fri|satur|sun)day\\b",
    "\\bat \\d",
    "\\b\\d{1,2}(:\\d{2})?\\s?(am|pm)\\b",
    "\\b\\d{1,2}:\\d{2}\\b",
    "\\bin (an? |\\d+ )?(minutes?|mins?|hours?|hrs?)\\b",
  ].join("|"),
);

/** Wanting something: "I want to ...", "My goal is ...". */
const WISH =
  /^(i\s+(really\s+)?(want|wish|hope|need|plan|aim)\s+to\b|i('d|\s+would)\s+(really\s+)?(like|love)\s+to\b|my goal is\b|goal:|this year i\b)/;

/** Phrases that only goals use. */
const STRONG: RegExp[] = [
  /\bget (better|good|stronger|faster) at\b/,
  /\btrain(ing)? for\b/,
  /\bsav(e|ing)( up)? for\b/,
  /\bbecome (a|an|more)\b/,
  /\b(get|be|stay|become) (fit|fluent|healthier|in shape|stronger)\b/,
  new RegExp(
    `\\b(in|within|over the next|for|in the next)\\s+(\\d+|${NUMBER_WORDS})\\s+(weeks?|months?|years?)\\b`,
  ),
  new RegExp(`\\bby (the )?(end of |mid[- ])?(${MONTHS})\\b`),
  /\bby (the )?end of (the |this |next )?(year|month|summer|spring|autumn|fall|winter|semester|term)\b/,
  /\bby (next )?(summer|spring|autumn|fall|winter|christmas|diwali|new year)\b/,
  /\b(this|next) year\b/,
  /\b(half )?marathon\b|\b(5|10|21)\s?k\b/,
  /\b(lose|gain) \d+\s?(kg|kgs|kilos?|pounds?|lbs?)\b/,
  /\bfrom scratch\b/,
];

/** Goal verbs at the very start ("learn ...", "improve ..."). */
const GOAL_START =
  /^(learn(ing)?|study|master|improve|practi[cs]e|get into|start (a|an|my|freelancing|learning|running|a business)|build (a|an|my) (habit|portfolio|business|career|side project|audience)|read \d+ books|write (a|my) (book|novel)|grow (my|a))\b/;

/** "for 30 days", "in 21 days": two weeks or more reads like a challenge, not a chore. */
const LONG_DAYS = /\b(in|within|for|over the next|in the next)\s+(\d+)\s+days\b/;

/** Quick-add syntax that is not words: "#home", "p1". */
const SYNTAX = /(^|\s)(#\S+|p[1-3])(?=\s|$)/g;

export function looksLikeGoal(text: string): boolean {
  const t = text.toLowerCase().replace(SYNTAX, " ").replace(/\s+/g, " ").trim();
  if (t.split(" ").filter(Boolean).length < 2) return false;
  if (NEAR.test(t)) return false;
  if (WISH.test(t)) return true;
  if (STRONG.some((r) => r.test(t))) return true;
  const days = LONG_DAYS.exec(t);
  if (days && Number(days[2]) >= 14) return true;
  return GOAL_START.test(t);
}
