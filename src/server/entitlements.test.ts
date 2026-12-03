import { describe, expect, it } from "vitest";
import { isPremiumStatus } from "@/server/data/billing";
import { monthWindow, resolveTier, zonedMidnight } from "./entitlements";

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
