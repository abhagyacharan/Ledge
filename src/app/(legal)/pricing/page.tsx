import type { Metadata } from "next";
import Link from "next/link";
import {
  DAILY_AI_GUARD,
  FREE_PLANS_PER_MONTH,
  FREE_VOICE_PER_MONTH,
  PREMIUM_PRICE,
  PREMIUM_REGION_NOTE,
  PREMIUM_YEARLY_PRICE,
} from "@/config/legal";
import { PageTitle } from "../prose";

export const metadata: Metadata = { title: "Pricing" };

const FREE = [
  "Everything in Ledge: tasks, money, journal and plans",
  `${FREE_PLANS_PER_MONTH} AI plans a month`,
  `${FREE_VOICE_PER_MONTH} voice captures a month`,
];
const PREMIUM = [
  "Everything in Free",
  "No monthly cap on AI plans or voice captures",
  `A fair-use guard of ${DAILY_AI_GUARD} AI requests a day`,
];

function Card({
  name,
  price,
  note,
  items,
  children,
}: {
  name: string;
  price: string;
  note: string;
  items: string[];
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-border bg-card p-6 text-card-foreground">
      <h2 className="font-display text-xl font-semibold">{name}</h2>
      <p className="mt-2">
        <span className="font-display text-4xl font-semibold">{price}</span>{" "}
        <span className="text-sm text-muted-foreground">{note}</span>
      </p>
      <ul className="mt-5 list-disc space-y-2 pl-5">
        {items.map((i) => (
          <li key={i}>{i}</li>
        ))}
      </ul>
      <div className="mt-6">{children}</div>
    </section>
  );
}

export default function PricingPage() {
  return (
    <>
      <PageTitle title="Pricing" />
      <p className="mb-8 leading-relaxed">
        Ledge is free to use. Premium removes the monthly caps on the two features that cost money
        to run: AI plans and voice capture.
      </p>
      <div className="grid gap-6 md:grid-cols-2">
        <Card name="Free" price="₹0" note="always" items={FREE}>
          <Link
            href="/sign-up"
            className="inline-flex min-h-11 items-center rounded-full bg-primary px-5 text-sm font-medium text-primary-foreground"
          >
            Start free
          </Link>
        </Card>
        <Card
          name="Premium"
          price={PREMIUM_PRICE}
          note={`a month, or ${PREMIUM_YEARLY_PRICE} a year`}
          items={PREMIUM}
        >
          <p className="text-sm">Upgrade any time in Settings.</p>
        </Card>
      </div>
      <p className="mt-8 text-sm text-muted-foreground">
        {PREMIUM_REGION_NOTE} Pay monthly or yearly and cancel any time. See{" "}
        <Link href="/refunds" className="underline">
          Refunds
        </Link>{" "}
        for the details.
      </p>
    </>
  );
}
