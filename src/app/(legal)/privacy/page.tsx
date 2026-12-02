import type { Metadata } from "next";
import Link from "next/link";
import { LEGAL } from "@/config/legal";
import { List, PageTitle, Section } from "../prose";

// Draft in plain English for O to read before going live. Not legal advice.
export const metadata: Metadata = { title: "Privacy policy" };

export default function PrivacyPage() {
  return (
    <>
      <PageTitle title="Privacy policy" updated={LEGAL.lastUpdated} />
      <p className="leading-relaxed">
        Ledge is run by {LEGAL.ownerName} in {LEGAL.city}, {LEGAL.country}. This page says what we
        keep about you, where it goes and what you can do about it.
      </p>

      <Section title="What we store">
        <List>
          <li>Your account: name, email address and a hashed password (or your Google sign-in).</li>
          <li>What you add: tasks, money entries, journal pages and plans.</li>
          <li>Your settings and, if you turn them on, your reminder devices.</li>
          <li>How much of the AI features you used, as counts and estimated cost.</li>
        </List>
        <p>All of it is kept on Ledge&apos;s own server.</p>
      </Section>

      <Section title="Who can see it">
        <p>
          The owner of Ledge can see account emails and usage counts, so the service can be run and
          limits can be applied. As the person who runs the server and its backups, the owner could
          technically open the database; the owner does not read your tasks, money entries, journal
          or plans. Backups are encrypted when the server is set up to do so.
        </p>
      </Section>

      <Section title="AI features">
        <p>
          When you use voice capture or the plan maker, the text of that request (or the audio of a
          voice recording) is sent to Groq, our AI provider, to get an answer, together with a
          little context it needs, such as your list names and recent entries. Nothing is sent
          unless you use these features.
        </p>
      </Section>

      <Section title="Payments">
        <p>
          Payments for Premium are handled by Razorpay. Your card or UPI details go to Razorpay and
          never reach Ledge. We keep only the subscription&apos;s status and dates.
        </p>
      </Section>

      <Section title="Email">
        <p>
          We send email through Resend, for example to confirm your address or reset your password.
          We do not send marketing email.
        </p>
      </Section>

      <Section title="Cookies">
        <p>
          Ledge uses cookies only to keep you signed in. There is no advertising and no tracking
          across other sites.
        </p>
      </Section>

      <Section title="Your choices">
        <List>
          <li>Export everything as a file in Settings.</li>
          <li>Delete your account in Settings. That removes all your data from Ledge.</li>
          <li>
            Ask a question or a correction at{" "}
            <Link href="/contact" className="underline">
              {LEGAL.contactEmail}
            </Link>
            .
          </li>
        </List>
        <p>
          Backups of the database are kept for a short time, so a deleted account can remain in an
          older backup until that backup is replaced.
        </p>
      </Section>

      <Section title="Changes">
        <p>If this page changes in a way that matters, we will tell you by email or in the app.</p>
      </Section>
    </>
  );
}
