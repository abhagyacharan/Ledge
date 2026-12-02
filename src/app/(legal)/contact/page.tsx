import type { Metadata } from "next";
import { LEGAL } from "@/config/legal";
import { PageTitle, Section } from "../prose";

export const metadata: Metadata = { title: "Contact" };

export default function ContactPage() {
  return (
    <>
      <PageTitle title="Contact" />
      <p className="leading-relaxed">
        Questions about Ledge, your account or a charge? Write to us.
      </p>

      <Section title="Email">
        <p>
          <a href={`mailto:${LEGAL.contactEmail}`} className="underline underline-offset-4">
            {LEGAL.contactEmail}
          </a>
        </p>
        <p>
          We reply {LEGAL.responseTime}. For account or billing questions, write from the email on
          your account.
        </p>
      </Section>

      <Section title="Where we are">
        <p>
          Ledge is run by {LEGAL.ownerName}, {LEGAL.city}, {LEGAL.country}.
        </p>
      </Section>
    </>
  );
}
