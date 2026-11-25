import { describe, expect, it } from "vitest";
import { agoWords, draftStepShort, exampleHref } from "./home-ago";

const now = new Date("2026-12-03T12:00:00Z");
const ago = (ms: number) => new Date(now.getTime() - ms);
const HOUR = 3_600_000;

describe("agoWords", () => {
  it("counts minutes, hours, days, weeks and months", () => {
    expect(agoWords(ago(10_000), now)).toBe("just now");
    expect(agoWords(ago(5 * 60_000), now)).toBe("5 minutes ago");
    expect(agoWords(ago(HOUR), now)).toBe("1 hour ago");
    expect(agoWords(ago(48 * HOUR), now)).toBe("2 days ago");
    expect(agoWords(ago(21 * 24 * HOUR), now)).toBe("3 weeks ago");
    expect(agoWords(ago(90 * 24 * HOUR), now)).toBe("3 months ago");
  });
});

describe("draftStepShort", () => {
  it("drops the Draft prefix", () => {
    expect(draftStepShort("Draft · question 3 of 5")).toBe("question 3 of 5");
    expect(draftStepShort("question 3 of 5")).toBe("question 3 of 5");
  });
});

describe("exampleHref", () => {
  it("encodes the goal", () => {
    expect(exampleHref("Run a 5k in 8 weeks")).toBe(
      "/plans/new?goal=Run%20a%205k%20in%208%20weeks",
    );
  });
});
