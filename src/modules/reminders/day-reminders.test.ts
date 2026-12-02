import { describe, expect, it } from "vitest";
import {
  billSentKey,
  billSnoozeKey,
  billText,
  billUrl,
  dayDecision,
  dayMoment,
  isOpenBill,
  NUDGE_LATE_LIMIT_MS,
  nudgeText,
  readBillKey,
  slotTime,
} from "./day-reminders";

const H = 3_600_000;
const M = 60_000;

describe("dayMoment", () => {
  const base = {
    date: "2026-12-01",
    time: "09:00",
    timeZone: "Asia/Kolkata",
    quietStart: null,
    quietEnd: null,
  };

  it("reads the time on the user's day in their timezone", () => {
    expect(dayMoment(base)).toEqual({ at: new Date("2026-12-01T03:30:00Z"), held: false });
    expect(dayMoment({ ...base, time: "20:00:00" }).at.toISOString()).toBe(
      "2026-12-01T14:30:00.000Z",
    );
    expect(dayMoment({ ...base, time: "10:53" }).at.toISOString()).toBe("2026-12-01T05:23:00.000Z");
  });

  it("follows another timezone, across a clock change", () => {
    // New York: EST (UTC-5) in December, EDT (UTC-4) in July.
    expect(dayMoment({ ...base, timeZone: "America/New_York" }).at.toISOString()).toBe(
      "2026-12-01T14:00:00.000Z",
    );
    expect(
      dayMoment({ ...base, date: "2026-07-01", timeZone: "America/New_York" }).at.toISOString(),
    ).toBe("2026-07-01T13:00:00.000Z");
  });

  it("holds a slot inside quiet hours until they end", () => {
    const held = dayMoment({ ...base, quietStart: "08:00", quietEnd: "10:00" });
    expect(held).toEqual({ at: new Date("2026-12-01T04:30:00Z"), held: true });
    const evening = dayMoment({ ...base, time: "20:00", quietStart: "19:30", quietEnd: "07:00" });
    // Held overnight: released the next morning (the tick drops it, being another day).
    expect(evening).toEqual({ at: new Date("2026-12-02T01:30:00Z"), held: true });
    expect(dayMoment({ ...base, quietStart: "22:00", quietEnd: "07:00" }).held).toBe(false);
  });
});

describe("slotTime", () => {
  it("picks the morning or evening time", () => {
    expect(slotTime("morning", "09:00", "20:00")).toBe("09:00");
    expect(slotTime("evening", "09:00", "20:00")).toBe("20:00");
  });
});

describe("dayDecision", () => {
  const at = new Date("2026-12-01T03:30:00Z");
  const plus = (ms: number) => new Date(at.getTime() + ms);

  it("waits, sends up to two hours late, then skips", () => {
    expect(dayDecision(plus(-1000), at, NUDGE_LATE_LIMIT_MS)).toBe("wait");
    expect(dayDecision(at, at, NUDGE_LATE_LIMIT_MS)).toBe("send");
    expect(dayDecision(plus(2 * H), at, NUDGE_LATE_LIMIT_MS)).toBe("send");
    expect(dayDecision(plus(2 * H + M), at, NUDGE_LATE_LIMIT_MS)).toBe("skip");
  });
});

describe("nudgeText", () => {
  it("counts the tasks and names the first two", () => {
    expect(nudgeText(["Pay rent", "Call bank", "Buy milk"])).toEqual({
      title: "3 tasks for today",
      body: "Pay rent, Call bank, +1",
    });
    expect(nudgeText(["Pay rent", "Call bank"])).toEqual({
      title: "2 tasks for today",
      body: "Pay rent, Call bank",
    });
    expect(nudgeText(["Pay rent"])).toEqual({ title: "1 task for today", body: "Pay rent" });
    expect(nudgeText(["a", "b", "c", "d", "e"]).body).toBe("a, b, +3");
  });
});

describe("bill text and link", () => {
  it("names the bill and its amount in the user's currency", () => {
    expect(
      billText({
        title: "Home loan",
        amountMinor: 1_250_000,
        currency: "INR",
        locale: "en-IN",
        held: false,
      }),
    ).toEqual({ title: "Bill due today", body: "Home loan · ₹12,500.00" });
    expect(
      billText({ title: "Rent", amountMinor: 50_000, currency: "INR", locale: "en-IN", held: true })
        .body,
    ).toBe("Rent · ₹500.00 · Held during quiet hours");
  });

  it("links to the entry's tab at its month", () => {
    expect(billUrl("emi", "2026-12-05")).toBe("/expenses/emis?y=2026&m=12");
    expect(billUrl("expense", "2027-01-31")).toBe("/expenses/spending?y=2027&m=1");
    expect(billUrl("income", "2026-03-01")).toBe("/expenses/income?y=2026&m=3");
  });
});

describe("bill keys", () => {
  const date = "2026-12-01";
  const until = new Date("2026-12-01T03:40:00Z");

  it("reads unsent, sent and snoozed", () => {
    expect(readBillKey(null, date)).toEqual({ state: "unsent" });
    expect(readBillKey(billSentKey(date), date)).toEqual({ state: "sent" });
    expect(readBillKey(billSnoozeKey(date, until), date)).toEqual({ state: "snoozed", until });
  });

  it("treats a key for another date as unsent, and a broken snooze as sent", () => {
    expect(readBillKey("2026-11-01", date)).toEqual({ state: "unsent" });
    expect(readBillKey(billSnoozeKey("2026-11-01", until), date)).toEqual({ state: "unsent" });
    expect(readBillKey(`${date}|snooze|soon`, date)).toEqual({ state: "sent" });
  });
});

describe("isOpenBill", () => {
  it("never treats repeating income or investments as bills", () => {
    expect(isOpenBill({ kind: "income", status: null, confirmed: false })).toBe(false);
    expect(isOpenBill({ kind: "investment", status: null, confirmed: false })).toBe(false);
  });

  it("is a scheduled EMI or an unconfirmed expense", () => {
    expect(isOpenBill({ kind: "emi", status: "scheduled", confirmed: true })).toBe(true);
    expect(isOpenBill({ kind: "emi", status: "paid", confirmed: true })).toBe(false);
    expect(isOpenBill({ kind: "expense", status: null, confirmed: false })).toBe(true);
    expect(isOpenBill({ kind: "expense", status: null, confirmed: true })).toBe(false);
  });
});
