import type { Metadata } from "next";
import Link from "next/link";
import { LEGAL, PREMIUM_PRICE, PREMIUM_YEARLY_PRICE } from "@/config/legal";
import { List, PageTitle, Section } from "../prose";

// Draft in plain English for O to read before going live. Not legal advice.
export const metadata: Metadata = { title: "Refunds and cancellation" };

export default function RefundsPage() {
  return (
    <>
      <PageTitle title="Refunds and cancellation" updated={LEGAL.lastUpdated} />
      <p className="leading-relaxed">
        Premium costs {PREMIUM_PRICE} a month or {PREMIUM_YEARLY_PRICE} a year. Here is how
        cancelling and refunds work.
      </p>

      <Section title="Cancel any time">
        <p>
          Cancel in Settings under Plan and billing. There is no notice period and no fee. Premium
          stays on until the end of the month or year you have already paid for, then your account
          moves to Free. Your data is kept. You will not be charged again.
        </p>
      </Section>

      <Section title="Changed your mind?">
        <p>
          You can resume Premium on the same page before or after it ends. If your paid time has not
          run out, the next charge waits until it does. Razorpay may hold ₹5 for a moment to check
          your card or UPI; that is given back automatically.
        </p>
      </Section>

      <Section title="Refunds">
        <List>
          <li>We do not give partial refunds for a month or year that has started.</li>
          <li>
            If we charged you by mistake, tell us within 7 days of the charge and we will refund it
            in full.
          </li>
        </List>
        <p>
          To ask, write to{" "}
          <Link href="/contact" className="underline">
            {LEGAL.contactEmail}
          </Link>{" "}
          from the email on your account and say which charge it was. Refunds go back to the
          original payment method through Razorpay and usually arrive within 5 to 7 working days.
        </p>
      </Section>
    </>
  );
}
