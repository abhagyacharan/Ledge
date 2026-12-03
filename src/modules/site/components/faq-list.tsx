"use client";

import { useId, useState } from "react";
import type { Faq } from "../content";
import { Ico, PlusMinus } from "./icons";

/**
 * The FAQ accordion (also the install page's Trouble list). One answer open at a time, the first
 * open to start; the answer folds open with a grid-rows transition and stays in the page for
 * search engines and find-in-page.
 */
export function FaqList({ items, className = "" }: { items: readonly Faq[]; className?: string }) {
  const [open, setOpen] = useState(0);
  const id = useId();
  return (
    <div className={`faq-list ${className}`.trim()}>
      {items.map((item, i) => {
        const isOpen = open === i;
        return (
          <div key={item.q} className={`faq${isOpen ? " open" : ""}`}>
            <h3>
              <button
                type="button"
                className="faq-q"
                aria-expanded={isOpen}
                aria-controls={`${id}-${i}`}
                onClick={() => setOpen(isOpen ? -1 : i)}
              >
                {item.q}
                <span className="faq-ic" aria-hidden="true">
                  <PlusMinus />
                </span>
              </button>
            </h3>
            <div className="faq-wrap" id={`${id}-${i}`}>
              <div className="faq-in">
                <p className="faq-a">
                  {item.a}
                  {item.link ? (
                    <a className="faq-link" href={item.link.href}>
                      {item.link.label}
                      <Ico name="arrowRight" size="s" />
                    </a>
                  ) : null}
                </p>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
