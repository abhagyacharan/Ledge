import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { auth } from "@/server/auth";
import { db } from "@/server/db/client";
import { outbox } from "@/server/email";
import { user } from "@/server/db/schema";
import { resetAuthData, TEST_PASSWORD } from "../helpers/users";

beforeEach(async () => {
  process.env.ALLOW_SIGNUP = "true";
  await resetAuthData();
  outbox.length = 0;
});

afterEach(() => {
  process.env.ALLOW_SIGNUP = "true";
  vi.unstubAllEnvs();
});

const EMAIL = "new@example.com";
const body = { email: EMAIL, password: TEST_PASSWORD, name: "Nia Rao", callbackURL: "/sign-in" };

/** The token from the emailed link (/api/auth/verify-email?token=...). */
function emailedToken(): string | null {
  const sent = outbox.at(-1);
  const match = sent ? /verify-email\?token=([^&\s]+)/.exec(sent.text) : null;
  return match?.[1] ?? null;
}

const signIn = () =>
  auth.api.signInEmail({ body: { email: EMAIL, password: TEST_PASSWORD } }).then(
    () => "ok",
    (e: unknown) => (e as { status?: string }).status,
  );

describe("email verification", () => {
  it("sends the link on sign-up and starts no session", async () => {
    const result = await auth.api.signUpEmail({ body });
    expect(result.token).toBeNull();
    expect(outbox).toHaveLength(1);
    expect(outbox[0]).toMatchObject({ to: EMAIL, subject: "Confirm your email for Ledge" });
    expect(outbox[0].text).toContain("Hi Nia,");
    expect(emailedToken()).toBeTruthy();
    const [row] = await db.select().from(user).where(eq(user.email, EMAIL));
    expect(row.emailVerified).toBe(false);
  });

  it("refuses sign-in until the link is opened, then lets the person in", async () => {
    await auth.api.signUpEmail({ body });
    expect(await signIn()).toBe("FORBIDDEN");

    const token = emailedToken();
    expect(token).toBeTruthy();
    // With a callbackURL the endpoint answers with a redirect (thrown by the API); with
    // autoSignInAfterVerification it carries the session cookie.
    const redirect = await auth.api
      .verifyEmail({ query: { token: token ?? "", callbackURL: "/sign-in" } })
      .then(
        () => null,
        (e: { status?: string; headers: Headers }) => e,
      );
    expect(redirect?.status).toBe("FOUND");
    expect(redirect?.headers.get("location")).toBe("/sign-in");
    expect(redirect?.headers.getSetCookie().join(";")).toContain("session_token");

    const [row] = await db.select().from(user).where(eq(user.email, EMAIL));
    expect(row.emailVerified).toBe(true);
    expect(await signIn()).toBe("ok");
  });

  it("sends the link again on request", async () => {
    await auth.api.signUpEmail({ body });
    outbox.length = 0;
    await auth.api.sendVerificationEmail({ body: { email: EMAIL, callbackURL: "/sign-in" } });
    expect(outbox).toHaveLength(1);
    expect(emailedToken()).toBeTruthy();
  });

  it("does not send anything for an unknown address", async () => {
    await auth.api.sendVerificationEmail({ body: { email: "nobody@example.com" } });
    expect(outbox).toHaveLength(0);
  });

  it("leaves a user already marked verified (existing accounts) able to sign in", async () => {
    await auth.api.signUpEmail({ body });
    await db.update(user).set({ emailVerified: true }).where(eq(user.email, EMAIL));
    expect(await signIn()).toBe("ok");
  });

  it("refuses email sign-up in production without email set up", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("RESEND_API_KEY", "");
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
    await expect(auth.api.signUpEmail({ body })).rejects.toMatchObject({
      status: "SERVICE_UNAVAILABLE",
    });
    expect(error).toHaveBeenCalledWith(expect.stringContaining("Sign-up refused"));
    error.mockRestore();
    const rows = await db.select().from(user).where(eq(user.email, EMAIL));
    expect(rows).toHaveLength(0);
  });
});
