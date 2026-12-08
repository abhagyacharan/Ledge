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
          <li>Feedback you send from Settings, which arrives as an email with your address.</li>
        </List>
        <p>
          It is kept in Ledge&apos;s database on a server rented from Oracle Cloud. Nightly backups
          are encrypted and a copy is kept with a separate storage provider, so a broken server
          doesn&apos;t lose your data.
        </p>
      </Section>

      <Section title="Who can see it">
        <p>
          The owner of Ledge can see account emails and usage counts, so the service can be run and
          limits can be applied. As the person who runs the server and its backups, the owner could
          technically open the database; the owner does not read your tasks, money entries, journal
          or plans.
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

      <Section title="Other services Ledge relies on">
        <List>
          <li>
            Cloudflare carries every visit to Ledge to the server and protects it from attacks. It
            sees your IP address, as any network does.
          </li>
          <li>
            Google, only if you choose Continue with Google: it tells Ledge your name, email and
            profile photo.
          </li>
          <li>
            Reminders, if you turn them on, travel through your browser&apos;s push service (Google
            for Chrome and Android, Apple for iPhone, Mozilla for Firefox). The message is encrypted
            on the way; the task or bill name shows on your screen when it arrives.
          </li>
        </List>
        <p>
          Some of these companies, and Groq and Resend, process data outside India. They get only
          what each job needs, and we do not sell or share your data with anyone else.
        </p>
      </Section>

      <Section title="Cookies and storage">
        <p>
          Ledge uses a cookie to keep you signed in, and your browser remembers a few small choices
          on your device, such as the theme. There is no advertising and no tracking across other
          sites.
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
          Backups are kept for up to 8 weeks, so a deleted account can remain in an older backup
          until that backup is replaced. Backups are only used to restore Ledge after a failure.
        </p>
      </Section>

      <Section title="Age">
        <p>Ledge is for people aged 18 and over.</p>
      </Section>

      <Section title="Complaints">
        <p>
          For any concern about your data, write to {LEGAL.ownerName}, who looks after privacy and
          complaints for Ledge, at{" "}
          <Link href="/contact" className="underline">
            {LEGAL.contactEmail}
          </Link>
          . We reply {LEGAL.responseTime}.
        </p>
      </Section>

      <Section title="Changes">
        <p>If this page changes in a way that matters, we will tell you by email or in the app.</p>
      </Section>
    </>
  );
}
