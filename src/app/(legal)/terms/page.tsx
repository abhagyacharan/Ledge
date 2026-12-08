import type { Metadata } from "next";
import Link from "next/link";
import { LEGAL, PREMIUM_PRICE, PREMIUM_YEARLY_PRICE } from "@/config/legal";
import { List, PageTitle, Section } from "../prose";

// Draft in plain English for O to read before going live. Not legal advice.
export const metadata: Metadata = { title: "Terms of use" };

export default function TermsPage() {
  return (
    <>
      <PageTitle title="Terms of use" updated={LEGAL.lastUpdated} />
      <p className="leading-relaxed">
        These are the rules for using Ledge. Ledge is run by {LEGAL.ownerName} in {LEGAL.city},{" "}
        {LEGAL.country}. By creating an account you agree to them and to the{" "}
        <Link href="/privacy" className="underline">
          Privacy policy
        </Link>
        .
      </p>

      <Section title="Your account">
        <p>
          You need to be 18 or older, and to sign up with an email address and a password, or a
          Google account. Keep your sign-in details safe. You are responsible for what happens under
          your account. Please give us a real email so we can reach you about your account.
        </p>
      </Section>

      <Section title="What Ledge is">
        <p>
          Ledge is a personal app for tasks, money, a journal and plans. It is a record-keeping
          tool. It does not give financial, tax or legal advice, and the plans that AI writes for
          you are suggestions, not promises.
        </p>
      </Section>

      <Section title="Your content">
        <p>
          What you put into Ledge is yours. We store it so the app can show it back to you. You can
          export all of it or delete your account at any time in Settings.
        </p>
      </Section>

      <Section title="Fair use">
        <p>Please do not:</p>
        <List>
          <li>try to break into other people&apos;s accounts or reach their data;</li>
          <li>overload the service or try to get around its limits;</li>
          <li>use Ledge for anything unlawful.</li>
        </List>
        <p>We may suspend an account that does any of this.</p>
      </Section>

      <Section title="Plans and payment">
        <p>
          Free is free. Premium costs {PREMIUM_PRICE} a month or {PREMIUM_YEARLY_PRICE} a year,
          charged in Indian rupees through Razorpay. It renews every month or year until you cancel
          in Settings. If the price changes, we will tell you before your next renewal, and you can
          cancel before it applies. See{" "}
          <Link href="/pricing" className="underline">
            Pricing
          </Link>{" "}
          and{" "}
          <Link href="/refunds" className="underline">
            Refunds
          </Link>
          .
        </p>
      </Section>

      <Section title="Availability">
        <p>
          We try to keep Ledge running and backed up, but we cannot promise it will never be down or
          lose data. Keep your own export of anything important. Ledge is provided as it is, and to
          the extent the law allows we are not liable for losses that come from using it.
        </p>
      </Section>

      <Section title="Closing an account">
        <p>
          You can delete your account at any time in Settings. We may close an account that breaks
          these terms; if it has Premium, we will refund the time it has not used.
        </p>
      </Section>

      <Section title="Law">
        <p>These terms follow the laws of India. Any dispute goes to the courts in {LEGAL.city}.</p>
      </Section>

      <Section title="Changes">
        <p>
          We may change these terms or the app. If a change matters, we will tell you by email or in
          the app. Using Ledge after a change means you accept it.
        </p>
      </Section>

      <Section title="Questions">
        <p>
          Write to{" "}
          <Link href="/contact" className="underline">
            {LEGAL.contactEmail}
          </Link>
          .
        </p>
      </Section>
    </>
  );
}
