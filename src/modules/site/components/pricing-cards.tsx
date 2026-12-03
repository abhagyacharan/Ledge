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

function Check() {
  return (
    <span className="ck">
      <Ico name="check" />
    </span>
  );
}

/**
 * The Free and Premium cards with the Monthly / Yearly switch above them (O, 2026-12-03). The switch
 * is the install page's dark one; Yearly shows ₹799 with the monthly
 * figure underlined in orange beside it (O, 2026-12-03).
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
      <div className="price3 rv">
        <div className="pc3 free">
          <div className="pc3-h">
            <h3 className="nm">Free</h3>
          </div>
          <p className="aud">For running your day, your money and your journal.</p>
          <div className="pr">
            <span className="big">₹0</span>
            <span className="per">
              per month
              <br />
              free forever
            </span>
          </div>
          <a className="pbtn line" href={SITE_LINKS.start}>
            Start now
            <span className="pa">
              <Ico name="arrowRight" size="s" />
            </span>
          </a>
          <ul className="feat">
            {[
              "Tasks, plans, money and journal",
              "Reminders on your phone",
              "Voice in 11 languages",
              `${PRICING.freePlans} AI plans a month`,
              `${PRICING.freeVoice} voice captures a month`,
              "Export everything, any time",
            ].map((f) => (
              <li key={f}>
                <Check />
                {f}
              </li>
            ))}
          </ul>
        </div>
        <div className="pc3 prem" data-theme="dark">
          <div className="dz" aria-hidden="true">
            <Dither pattern="corner" dot={4} opacity={0.45} speed={0.4} intensity={0.8} />
          </div>
          <div className="pc3-h">
            <h3 className="nm">Premium</h3>
            <span className="badge">For daily AI use</span>
          </div>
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
                <span className="mo">{PRICING.yearlyPerMonth} a month</span>, billed yearly
              </span>
            ) : (
              <span className="per" key="m">
                per month
                <br />
                billed monthly
              </span>
            )}
          </div>
          <a className="pbtn fill" href={SITE_LINKS.upgrade}>
            Upgrade to Premium
            <span className="pa">
              <Ico name="arrowRight" size="s" />
            </span>
          </a>
          <p className="feat-h">Everything in Free, plus</p>
          <ul className="feat">
            {[
              "No monthly cap on AI plans",
              "No monthly cap on voice captures",
              `A fair-use limit of ${PRICING.dailyGuard} AI requests a day`,
              "Cancel any time from Settings",
            ].map((f) => (
              <li key={f}>
                <Check />
                {f}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </>
  );
}
