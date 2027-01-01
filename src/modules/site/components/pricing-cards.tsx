"use client";

import NumberFlow from "@number-flow/react";
import { useState, type CSSProperties } from "react";
import { PRICING, SITE_LINKS } from "../content";
import { Dither } from "./dither";
import { Ico } from "./icons";

type Bill = "monthly" | "yearly";

const RUPEES = { style: "currency", currency: "INR", maximumFractionDigits: 0 } as const;
// The app's money figures roll with the same curve (src/modules/expenses/components/money-flow.tsx).
const ROLL = {
  transformTiming: { duration: 550, easing: "cubic-bezier(0.23, 1, 0.32, 1)" },
  spinTiming: { duration: 550, easing: "cubic-bezier(0.23, 1, 0.32, 1)" },
  opacityTiming: { duration: 250, easing: "ease-out" },
} as const;

function Features({ items }: { items: readonly string[] }) {
  return (
    <ul className="feat">
      {items.map((f) => (
        <li key={f}>
          <span className="ck">
            <Ico name="check" />
          </span>
          {f}
        </li>
      ))}
    </ul>
  );
}

/** The label steps aside on hover and an arrow follows it in. */
function Go({ href, label, hot }: { href: string; label: string; hot?: boolean }) {
  return (
    <a className={hot ? "pbtn hot" : "pbtn"} href={href}>
      <span>
        {label}
        <Ico name="arrowRight" size="s" />
      </span>
    </a>
  );
}

/**
 * The Monthly / Yearly switch with the Free and Premium cards under it: tall cards, centred, read
 * from top to bottom (O, 2026-12-03, and again 2027-01-01 after trying wide ones). The switch is the
 * install page's dark one; Yearly shows ₹799 with the monthly figure underlined in orange beside it.
 * The name, line, price and button have the same heights in both cards, so they line up.
 */
export function PricingCards() {
  const [bill, setBill] = useState<Bill>("monthly");
  const yearly = bill === "yearly";

  return (
    <>
      <div className="bill-row">
        <div
          className="seg slide"
          data-theme="dark"
          role="radiogroup"
          aria-label="Billing"
          style={{ "--n": 2, "--i": yearly ? 1 : 0 } as CSSProperties}
        >
          <span className="knob" aria-hidden="true" />
          {(["monthly", "yearly"] as const).map((b) => (
            <button
              key={b}
              type="button"
              role="radio"
              aria-checked={bill === b}
              className={bill === b ? "on" : ""}
              onClick={() => setBill(b)}
            >
              {b === "monthly" ? "Monthly" : "Yearly"}
            </button>
          ))}
        </div>
      </div>
      <div className="price3">
        <div className="pc3">
          <h3 className="nm">Free</h3>
          <p className="aud">For running your day, your money and your journal.</p>
          <div className="pr">
            <span className="big">₹0</span>
            <span className="per">
              per month
              <br />
              free forever
            </span>
          </div>
          <Go href={SITE_LINKS.start} label="Start free" hot />
          <p className="feat-h">What you get</p>
          <Features
            items={[
              "Tasks, plans, money and journal",
              "Reminders on your phone",
              "Voice in 11 languages",
              `${PRICING.freePlans} AI plans a month`,
              `${PRICING.freeVoice} voice captures a month`,
              "Export everything, any time",
            ]}
          />
        </div>
        <div className="pc3 prem" data-theme="dark">
          <div className="dz" aria-hidden="true">
            <Dither pattern="corner" dot={4} opacity={0.6} speed={0.4} intensity={0.8} />
          </div>
          <h3 className="nm">Premium</h3>
          <p className="aud">For people who lean on voice and Plans every day.</p>
          <div className="pr" aria-live="polite">
            <NumberFlow
              className="big"
              value={yearly ? PRICING.yearlyRs : PRICING.premiumRs}
              locales="en-IN"
              format={RUPEES}
              {...ROLL}
            />
            {yearly ? (
              <span className="per" key="y">
                per year
                <br />
                <span className="mo">{PRICING.yearlyPerMonth} a month</span>
              </span>
            ) : (
              <span className="per" key="m">
                per month
                <br />
                billed monthly
              </span>
            )}
          </div>
          <Go href={SITE_LINKS.upgrade} label="Upgrade to Premium" />
          <p className="feat-h">Everything in Free, plus</p>
          <Features
            items={[
              "No monthly cap on AI plans",
              "No monthly cap on voice captures",
              "Cancel any time from Settings",
            ]}
          />
        </div>
      </div>
    </>
  );
}
