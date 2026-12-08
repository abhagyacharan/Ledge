import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { googleErrorMessage } from "@/modules/auth/oauth-errors";
import { SignInForm } from "@/modules/auth/sign-in-form";
import { verifyErrorMessage } from "@/modules/auth/verify-email";
import { getGoogleConfig, isPasswordResetEnabled, isSignupAllowed } from "@/server/env";
import { getSession } from "@/server/session";

export const metadata: Metadata = { title: "Sign in" };

export default async function SignInPage({ searchParams }: PageProps<"/sign-in">) {
  if (await getSession()) redirect("/");
  const { error } = await searchParams;
  const code = typeof error === "string" ? error : undefined;
  return (
    <>
      <h1 className="font-display text-3xl font-bold tracking-[-0.03em]">Sign in to Ledge</h1>
      <p className="mt-2 mb-8 text-sm text-muted-foreground">Your tasks, money and journal.</p>
      <SignInForm
        signUpOpen={isSignupAllowed()}
        google={getGoogleConfig() !== null}
        resetOpen={isPasswordResetEnabled()}
        googleError={verifyErrorMessage(code) ?? googleErrorMessage(code)}
      />
    </>
  );
}
