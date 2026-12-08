/**
 * Details shown on the public pages (/pricing, /terms, /privacy, /refunds, /contact).
 *
 * The pages are plain-English drafts, reviewed 9 December 2026, not legal advice.
 */
export const LEGAL = {
  ownerName: "Bhagya Charan Aela",
  contactEmail: "a.bhagyacharan@gmail.com",
  city: "Hyderabad",
  country: "India",
  /** Shown as "Last updated" on Terms, Privacy and Refunds. */
  lastUpdated: "9 December 2026",
  /** What people can expect when they write in. */
  responseTime: "within 2 working days",
} as const;

export const PREMIUM_PRICE = "₹89";
export const PREMIUM_YEARLY_PRICE = "₹799";
/** Shown wherever prices are (O, 2026-12-09): Razorpay here takes Indian payments only. */
export const PREMIUM_REGION_NOTE =
  "Premium is paid in Indian rupees, through Razorpay, for now from India only.";
export const FREE_PLANS_PER_MONTH = 3;
export const FREE_VOICE_PER_MONTH = 30;
export const DAILY_AI_GUARD = 30;
