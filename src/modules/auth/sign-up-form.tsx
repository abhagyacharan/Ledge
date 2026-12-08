"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";
import { FormField } from "./form-field";
import { GoogleButton, OrDivider } from "./google-button";
import { PasswordRule } from "./password-rule";
import { ResendVerification, VERIFY_CALLBACK } from "./resend-verification";
import { fieldErrors, signUpSchema } from "./schema";

/** Sign-up: the email form, then "or" and Sign up with Google when Google is set up. */
export function SignUpForm({ google }: { google: boolean }) {
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [passwordLength, setPasswordLength] = useState(0);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    const parsed = signUpSchema.safeParse(Object.fromEntries(new FormData(event.currentTarget)));
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error));
      return;
    }
    setErrors({});
    setPending(true);
    const { error } = await authClient.signUp.email({
      ...parsed.data,
      callbackURL: VERIFY_CALLBACK,
    });
    setPending(false);
    if (error) {
      // Deliberately vague: never reveal whether an email is already registered.
      if (error.status === 403) setFormError("Sign-ups are closed.");
      else if (error.status === 503)
        setFormError("Email sign-up isn't available on this server yet. Try Google instead.");
      else if (error.status === 429)
        setFormError("Too many attempts. Wait a minute and try again.");
      else setFormError("We couldn't create that account. Check your details and try again.");
      return;
    }
    // No session yet: the account is entered once the emailed link is opened.
    setSentTo(parsed.data.email);
  }

  if (sentTo) {
    return (
      <div className="flex flex-col gap-4">
        <h2 className="text-xl font-semibold tracking-tight">Check your inbox</h2>
        <p className="text-sm text-muted-foreground">
          We sent a link to <span className="font-medium text-foreground">{sentTo}</span>. Open it
          to confirm your email and start using Ledge. It works for an hour.
        </p>
        <ResendVerification email={sentTo} />
        <p className="text-center text-sm text-muted-foreground">
          Wrong address?{" "}
          <button
            type="button"
            onClick={() => setSentTo(null)}
            className="font-medium text-foreground underline underline-offset-4"
          >
            Start again
          </button>
        </p>
      </div>
    );
  }

  return (
    <>
      <form method="post" onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
        <FormField id="name" label="Name" autoComplete="name" autoFocus error={errors.name} />
        <FormField
          id="email"
          label="Email"
          type="email"
          autoComplete="email"
          inputMode="email"
          error={errors.email}
        />
        <FormField
          id="password"
          label="Password"
          type="password"
          autoComplete="new-password"
          error={errors.password}
          onChange={(e) => setPasswordLength(e.target.value.length)}
          aria-describedby="password-rule"
        />
        <PasswordRule id="password-rule" length={passwordLength} />
        {formError ? (
          <p role="alert" className="text-sm text-destructive">
            {formError}
          </p>
        ) : null}
        <Button type="submit" className="h-11" disabled={pending}>
          {pending ? "Creating account…" : "Create account"}
        </Button>
      </form>
      <p className="mt-4 text-center text-xs text-muted-foreground">
        By creating an account you agree to the{" "}
        <Link href="/terms" className="underline underline-offset-4">
          Terms
        </Link>{" "}
        and{" "}
        <Link href="/privacy" className="underline underline-offset-4">
          Privacy policy
        </Link>
        .
      </p>
      {google ? (
        <div className="mt-4 flex flex-col gap-4">
          <OrDivider />
          <GoogleButton label="Sign up with Google" />
        </div>
      ) : null}
      <p className="mt-6 text-center text-sm text-muted-foreground">
        Already have an account?{" "}
        <Link href="/sign-in" className="font-medium text-foreground underline underline-offset-4">
          Sign in
        </Link>
      </p>
    </>
  );
}
