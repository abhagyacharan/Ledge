import type { CSSProperties } from "react";
import { SITE_LINKS } from "../content";

/**
 * The footer, the same on every public page: a big "Ledge." in type with its baseline on the line
 * (its letters rise and the orange full stop drops in and bounces to a stop the first time it
 * scrolls into view; O asked to keep this from the earlier page, 2026-12-03),
 * three link columns beside it (the legal pages stay clearly visible; payment providers check for
 * them), then the tagline, who built and maintains it (centred) and the copyright line. Phones drop
 * the tagline and show the copyright, then who built it, centred under the big word; the link
 * columns stay centred as a group with their words left aligned (O, 2026-12-03).
 *
 * `base` is "" on the home page and "/welcome" elsewhere, so the section links always land on the
 * home page's sections.
 */
export function SiteFooter({ base = "" }: { base?: string }) {
  return (
    <footer className="foot" data-theme="dark">
      <div className="wrap">
        <div className="foot-mark">
          <div className="wm-clip">
            <span className="wm" aria-hidden="true">
              {"Ledge".split("").map((ch, i) => (
                <span key={i} className="ch" style={{ "--d": `${i * 0.06}s` } as CSSProperties}>
                  {ch}
                </span>
              ))}
              <b>.</b>
            </span>
          </div>
          <nav className="fcols" aria-label="Footer">
            <div>
              <h4>Product</h4>
              <a href={`${base}#tour`}>Tour</a>
              <a href={`${base}#capture`}>Capture</a>
              <a href={`${base}#pricing`}>Pricing</a>
              <a href={`${base}#next`}>What&apos;s next</a>
              <a href={SITE_LINKS.install}>Install</a>
            </div>
            <div>
              <h4>Legal</h4>
              <a href={SITE_LINKS.terms}>Terms</a>
              <a href={SITE_LINKS.privacy}>Privacy</a>
              <a href={SITE_LINKS.refunds}>Refunds</a>
            </div>
            <div>
              <h4>Ledge</h4>
              <a href={SITE_LINKS.contact}>Contact</a>
              <a href={SITE_LINKS.github}>GitHub</a>
              <a href={SITE_LINKS.signIn}>Sign in</a>
            </div>
          </nav>
        </div>
        <div className="foot-row3">
          <span className="tg">The everyday ledger.</span>
          <span className="by">
            Built and maintained by <a href={SITE_LINKS.portfolio}>{SITE_LINKS.builtBy}</a>
          </span>
          <span className="cr">© 2026 Ledge. All rights reserved.</span>
        </div>
      </div>
    </footer>
  );
}
