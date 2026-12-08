import { describe, expect, it } from "vitest";
import { FEEDBACK_MAX, feedbackEmail, feedbackSchema } from "./feedback-email";

describe("feedbackSchema", () => {
  it("trims, and refuses empty or overlong messages", () => {
    expect(feedbackSchema.parse({ message: "  Love it  " }).message).toBe("Love it");
    expect(feedbackSchema.safeParse({ message: "   " }).success).toBe(false);
    expect(feedbackSchema.safeParse({ message: "x".repeat(FEEDBACK_MAX + 1) }).success).toBe(false);
    expect(feedbackSchema.safeParse({ message: "x".repeat(FEEDBACK_MAX) }).success).toBe(true);
  });
});

describe("feedbackEmail", () => {
  const base = { name: "Asha Rao", email: "asha@example.com", version: "1.0.0" };

  it("names the sender in the subject and keeps the words", () => {
    const mail = feedbackEmail({ ...base, message: "The budget card is great.\nMore charts?" });
    expect(mail.subject).toBe("Ledge feedback from Asha Rao");
    expect(mail.text).toContain("From: Asha Rao <asha@example.com>");
    expect(mail.text).toContain("The budget card is great.\nMore charts?");
  });

  it("falls back to the email when there is no name", () => {
    expect(feedbackEmail({ ...base, name: " ", message: "Hi" }).subject).toBe(
      "Ledge feedback from asha@example.com",
    );
  });

  it("escapes what the person typed in the HTML part", () => {
    const mail = feedbackEmail({ ...base, message: '<img src=x onerror="alert(1)">' });
    expect(mail.html).not.toContain("<img");
    expect(mail.html).toContain("&lt;img src=x onerror=&quot;alert(1)&quot;&gt;");
  });
});
