import { describe, expect, it } from "vitest";
import { verifyEmailEmail, verifyErrorMessage } from "./verify-email";

describe("verifyEmailEmail", () => {
  const url = "https://ledge.example.com/api/auth/verify-email?token=abc&callbackURL=%2Fsign-in";

  it("greets by first name and carries the link in both parts", () => {
    const email = verifyEmailEmail({ name: "Asha Rao", url });
    expect(email.subject).toBe("Confirm your email for Ledge");
    expect(email.text).toContain("Hi Asha,");
    expect(email.text).toContain(url);
    expect(email.html).toContain(url.replaceAll("&", "&amp;"));
  });

  it("falls back to 'there' and escapes HTML in the name", () => {
    expect(verifyEmailEmail({ name: " ", url }).text).toContain("Hi there,");
    const { html } = verifyEmailEmail({ name: "<b>x</b>", url });
    expect(html).not.toContain("<b>x");
  });
});

describe("verifyErrorMessage", () => {
  it("explains expired and invalid links, and ignores anything else", () => {
    expect(verifyErrorMessage("TOKEN_EXPIRED")).toMatch(/expired/);
    expect(verifyErrorMessage("INVALID_TOKEN")).toMatch(/isn't valid/);
    expect(verifyErrorMessage("<script>")).toBeNull();
    expect(verifyErrorMessage(undefined)).toBeNull();
  });
});
