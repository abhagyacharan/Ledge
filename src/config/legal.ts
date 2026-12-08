/**
 * Details shown on the public pages (/pricing, /terms, /privacy, /refunds, /contact).
 *
 * TODO(O): replace every "[...]" placeholder below and read the drafted pages before going live.
 * The pages are plain-English drafts, not legal advice.
 */
export const LEGAL = {
  ownerName: "Bhagya Charan Aela",
  contactEmail: "a.bhagyacharan@gmail.com",
  city: "Hyderabad",
  country: "India",
  /** Shown as "Last updated" on Terms, Privacy and Refunds. */
  lastUpdated: "2 December 2026",
  /** What people can expect when they write in. */
  responseTime: "within 2 working days",
} as const;

export const PREMIUM_PRICE = "₹89";
export const PREMIUM_YEARLY_PRICE = "₹799";
export const FREE_PLANS_PER_MONTH = 3;
export const FREE_VOICE_PER_MONTH = 30;
export const DAILY_AI_GUARD = 30;
