import { describe, expect, it } from "vitest";
import { isPremiumStatus, paidThrough, premiumState } from "@/server/data/billing";
import {
  countingStart,
  monthWindow,
  planBadgeText,
  resolveTier,
  zonedMidnight,
} from "./entitlements";

describe("resolveTier", () => {
  const base = { email: "me@example.com", ownerEmail: null, premium: false };

  it("is unlimited when billing is not configured, even for the owner or Premium", () => {
    expect(resolveTier({ ...base, billingConfigured: false })).toBe("unlimited");
    expect(
      resolveTier({
        billingConfigured: false,
        email: "o@x.com",
        ownerEmail: "o@x.com",
        premium: true,
      }),
    ).toBe("unlimited");
  });

  it("matches the owner email ignoring case and spaces", () => {
    expect(
      resolveTier({ ...base, billingConfigured: true, email: " O@X.com", ownerEmail: "o@x.com" }),
    ).toBe("owner");
  });

  it("is premium with a live subscription, else free", () => {
    expect(resolveTier({ ...base, billingConfigured: true, premium: true })).toBe("premium");
    expect(resolveTier({ ...base, billingConfigured: true })).toBe("free");
    expect(resolveTier({ ...base, billingConfigured: true, ownerEmail: "other@x.com" })).toBe(
      "free",
    );
  });
});

describe("isPremiumStatus", () => {
  const now = new Date("2026-12-02T10:00:00Z");
  const later = new Date("2026-12-20T00:00:00Z");
  const earlier = new Date("2026-11-20T00:00:00Z");

  it("is premium for authenticated, active and pending", () => {
    for (const s of ["authenticated", "active", "pending"]) {
      expect(isPremiumStatus(s, null, now)).toBe(true);
    }
  });

  it("keeps cancelled premium only until current_end", () => {
    expect(isPremiumStatus("cancelled", later, now)).toBe(true);
    expect(isPremiumStatus("cancelled", earlier, now)).toBe(false);
    expect(isPremiumStatus("cancelled", now, now)).toBe(false);
    expect(isPremiumStatus("cancelled", null, now)).toBe(false);
  });

  it("is free for every other status", () => {
    for (const s of ["created", "halted", "paused", "expired", "completed", "weird"]) {
      expect(isPremiumStatus(s, later, now)).toBe(false);
    }
  });
});

describe("premiumState", () => {
  const now = new Date("2026-12-08T10:00:00Z");
  const jan8 = new Date("2027-01-08T07:40:00Z");
  const nov8 = new Date("2026-11-08T07:40:00Z");
  const row = (status: string, currentEnd: Date | null, paidUntil: Date | null = null) => ({
    status,
    currentEnd,
    paidUntil,
  });

  it("is Free with no subscription", () => {
    expect(premiumState(null, now)).toEqual({
      premium: false,
      renewing: false,
      until: null,
      endedAt: null,
    });
  });

  it("renews while active, until current_end", () => {
    expect(premiumState(row("active", jan8), now)).toEqual({
      premium: true,
      renewing: true,
      until: jan8,
      endedAt: null,
    });
  });

  it("a resumed subscription not yet started renews on the carried paid_until", () => {
    expect(premiumState(row("authenticated", null, jan8), now)).toMatchObject({
      premium: true,
      renewing: true,
      until: jan8,
    });
  });

  it("cancelled at once keeps Premium until paid_until, even if Razorpay cleared current_end", () => {
    expect(premiumState(row("cancelled", null, jan8), now)).toEqual({
      premium: true,
      renewing: false,
      until: jan8,
      endedAt: null,
    });
  });

  it("an unpaid resume keeps the carried Premium but does not renew", () => {
    expect(premiumState(row("created", null, jan8), now)).toMatchObject({
      premium: true,
      renewing: false,
      until: jan8,
    });
  });

  it("after the paid time, Free with the moment it ended", () => {
    expect(premiumState(row("cancelled", null, nov8), now)).toEqual({
      premium: false,
      renewing: false,
      until: null,
      endedAt: nov8,
    });
  });

  it("ended by the owner wins over everything, from that moment", () => {
    const ended = new Date("2026-12-08T09:00:00Z");
    expect(premiumState({ ...row("active", jan8, jan8), endedByOwnerAt: ended }, now)).toEqual({
      premium: false,
      renewing: false,
      until: null,
      endedAt: ended,
    });
  });

  it("a never-paid subscription has no end", () => {
    expect(premiumState(row("created", null), now).endedAt).toBeNull();
  });
});

describe("paidThrough", () => {
  const start = new Date("2026-12-08T07:40:00Z");
  const end = new Date("2027-01-08T07:40:00Z");
  const base = { currentStart: start, currentEnd: end, paidUntil: null };

  it("is current_end for an active subscription", () => {
    expect(paidThrough({ ...base, status: "active" })).toEqual(end);
  });

  it("is current_start while a renewal charge is still pending", () => {
    expect(paidThrough({ ...base, status: "pending" })).toEqual(start);
  });

  it("never moves back before time already carried", () => {
    const carried = new Date("2027-02-01T00:00:00Z");
    expect(
      paidThrough({
        status: "authenticated",
        currentStart: null,
        currentEnd: null,
        paidUntil: carried,
      }),
    ).toEqual(carried);
  });
});

describe("countingStart", () => {
  const monthStart = new Date("2026-12-31T18:30:00Z"); // 1 Jan 2027, India
  const now = new Date("2027-01-20T10:00:00Z");

  it("starts on the 1st when Premium never ended this month", () => {
    expect(countingStart(monthStart, null, now)).toEqual(monthStart);
    expect(countingStart(monthStart, new Date("2026-12-20T00:00:00Z"), now)).toEqual(monthStart);
  });

  it("starts when Premium ended, later in the month", () => {
    const ended = new Date("2027-01-08T07:40:00Z");
    expect(countingStart(monthStart, ended, now)).toEqual(ended);
  });

  it("ignores an end still in the future", () => {
    expect(countingStart(monthStart, new Date("2027-01-25T00:00:00Z"), now)).toEqual(monthStart);
  });
});

describe("planBadgeText", () => {
  it("says Premium, and the end date once cancelled", () => {
    expect(planBadgeText({ premium: false }, null)).toBeNull();
    expect(planBadgeText({ premium: true, until: null, renews: true }, "8 Jan 2027")).toBe(
      "Premium",
    );
    expect(planBadgeText({ premium: true, until: null, renews: false }, "8 Jan 2027")).toBe(
      "Premium until 8 Jan 2027",
    );
  });
});

describe("month window in Asia/Kolkata", () => {
  const tz = "Asia/Kolkata";

  it("starts at local midnight on the 1st (18:30 UTC the day before)", () => {
    const { start, end } = monthWindow(tz, new Date("2026-12-15T12:00:00Z"));
    expect(start.toISOString()).toBe("2026-11-30T18:30:00.000Z");
    expect(end.toISOString()).toBe("2026-12-31T18:30:00.000Z");
  });

  it("puts 23:59 UTC on the last day into the next local month", () => {
    // 2026-11-30T19:00Z is 00:30 on 1 December in India.
    const { start } = monthWindow(tz, new Date("2026-11-30T19:00:00Z"));
    expect(start.toISOString()).toBe("2026-11-30T18:30:00.000Z");
    const before = monthWindow(tz, new Date("2026-11-30T18:29:59Z"));
    expect(before.start.toISOString()).toBe("2026-10-31T18:30:00.000Z");
    expect(before.end.toISOString()).toBe("2026-11-30T18:30:00.000Z");
  });

  it("rolls over the year", () => {
    const { start, end } = monthWindow(tz, new Date("2026-12-31T20:00:00Z"));
    expect(start.toISOString()).toBe("2026-12-31T18:30:00.000Z");
    expect(end.toISOString()).toBe("2027-01-31T18:30:00.000Z");
  });

  it("handles a daylight-saving zone", () => {
    expect(zonedMidnight("2026-04-01", "Europe/London").toISOString()).toBe(
      "2026-03-31T23:00:00.000Z",
    );
    expect(zonedMidnight("2026-01-01", "Europe/London").toISOString()).toBe(
      "2026-01-01T00:00:00.000Z",
    );
  });
});
