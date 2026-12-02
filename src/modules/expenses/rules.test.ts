import { describe, expect, it } from "vitest";
import { applyRules, normalizeKey, type RuleLike } from "./rules";

describe("normalizeKey", () => {
  it("lower-cases and trims", () => {
    expect(normalizeKey("  Swiggy ")).toBe("swiggy");
    expect(normalizeKey("SWIGGY")).toBe("swiggy");
  });

  it("makes runs of spaces, tabs and new lines one space", () => {
    expect(normalizeKey("Swiggy   Instamart")).toBe("swiggy instamart");
    expect(normalizeKey("Swiggy\t\nInstamart")).toBe("swiggy instamart");
  });

  it("is empty for a blank name", () => {
    expect(normalizeKey("")).toBe("");
    expect(normalizeKey("   \t ")).toBe("");
  });

  it("normalises look-alike Unicode forms", () => {
    // Full-width letters and a non-breaking space read as their plain forms.
    expect(normalizeKey("ＮＥＴＦＬＩＸ")).toBe("netflix");
    expect(normalizeKey("Big Basket")).toBe("big basket");
  });

  it("keeps words in other scripts", () => {
    expect(normalizeKey(" चाय ")).toBe("चाय");
  });

  it("caps the key at 200 characters, without a trailing space", () => {
    const long = `${"a".repeat(199)} b${"c".repeat(50)}`;
    const key = normalizeKey(long);
    expect(key.length).toBeLessThanOrEqual(200);
    expect(key.endsWith(" ")).toBe(false);
  });
});

describe("applyRules", () => {
  const rules: RuleLike[] = [
    { kind: "expense", matchKey: "swiggy", category: "Food & dining", spendLabel: "want" },
    { kind: "expense", matchKey: "rent", category: "Housing", spendLabel: null },
    { kind: "expense", matchKey: "milk", category: null, spendLabel: "need" },
    { kind: "income", matchKey: "swiggy", category: "Refund", spendLabel: null },
  ];

  it("fills category and Need/Want for an exact match after normalising", () => {
    expect(applyRules(rules, { kind: "expense", title: "  SWIGGY " })).toEqual({
      category: "Food & dining",
      spendLabel: "want",
    });
  });

  it("leaves out what the rule does not set", () => {
    expect(applyRules(rules, { kind: "expense", title: "Rent" })).toEqual({ category: "Housing" });
    expect(applyRules(rules, { kind: "expense", title: "milk" })).toEqual({ spendLabel: "need" });
  });

  it("matches per kind", () => {
    expect(applyRules(rules, { kind: "income", title: "Swiggy" })).toEqual({ category: "Refund" });
    expect(applyRules(rules, { kind: "investment", title: "Swiggy" })).toEqual({});
  });

  it("does not match parts of a name", () => {
    expect(applyRules(rules, { kind: "expense", title: "Swiggy Instamart" })).toEqual({});
    expect(applyRules(rules, { kind: "expense", title: "Swig" })).toEqual({});
  });

  it("is empty for a blank title or no rules", () => {
    expect(applyRules(rules, { kind: "expense", title: "  " })).toEqual({});
    expect(applyRules([], { kind: "expense", title: "Swiggy" })).toEqual({});
  });

  it("never gives Need/Want to a kind other than expense", () => {
    const odd: RuleLike[] = [
      { kind: "income", matchKey: "bonus", category: "Bonus", spendLabel: "need" },
    ];
    expect(applyRules(odd, { kind: "income", title: "Bonus" })).toEqual({ category: "Bonus" });
  });
});
