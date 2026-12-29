"use client";

import NumberFlow from "@number-flow/react";
import { useState, type CSSProperties, type ReactNode } from "react";
import { PRICING, SITE_LINKS } from "../content";
import { Ico } from "./icons";

type Bill = "monthly" | "yearly";

const RUPEES = { style: "currency", currency: "INR", maximumFractionDigits: 0 } as const;
// The app's money figures roll with the same curve (src/modules/expenses/components/money-flow.tsx).
const ROLL = {
  transformTiming: { duration: 550, easing: "cubic-bezier(0.23, 1, 0.32, 1)" },
  spinTiming: { duration: 550, easing: "cubic-bezier(0.23, 1, 0.32, 1)" },
  opacityTiming: { duration: 250, easing: "ease-out" },
} as const;

/**
 * The pricing section's heading with the Monthly / Yearly switch beside it, and the Free and Premium
 * cards under them. The switch is the install page's dark one; Yearly shows ₹799 with the monthly
 * figure underlined in orange beside it (O, 2026-12-03). Each card keeps the price and the button on
 * the left and what you get on the right, so the two buttons always line up.
 */
export function PricingCards({ intro }: { intro: ReactNode }) {
  const [bill, setBill] = useState<Bill>("monthly");
  const yearly = bill === "yearly";

  return (
    <>
      <div className="hd">
        <div className="hd-t">{intro}</div>
        <div className="hd-c">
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
      </div>
      <div className="price3">
        <div className="pc3">
          <div className="pc3-l">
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
            <a className="pbtn hot" href={SITE_LINKS.start}>
              Start free
            </a>
          </div>
          <div className="pc3-r">
            <p className="feat-h">What you get</p>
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
                  <Ico name="check" size="s" />
                  {f}
                </li>
              ))}
            </ul>
          </div>
        </div>
        <div className="pc3 prem" data-theme="dark">
          <div className="pc3-l">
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
            <a className="pbtn" href={SITE_LINKS.upgrade}>
              Upgrade to Premium
            </a>
          </div>
          <div className="pc3-r">
            <p className="feat-h">Everything in Free, plus</p>
            <ul className="feat">
              {[
                "No monthly cap on AI plans",
                "No monthly cap on voice captures",
                "Cancel any time from Settings",
              ].map((f) => (
                <li key={f}>
                  <Ico name="check" size="s" />
                  {f}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </>
  );
}
