import { Brand } from "@/components/shell/brand";
import { SITE_LINKS } from "../content";
import { LockupArt } from "./lockup-art";

/**
 * The footer, the same on every public page: the Ledge logo large with its baseline on the line,
 * three link columns beside it (the legal pages stay clearly visible; payment providers check for
 * them), then the tagline, who built it and the copyright line.
 *
 * `base` is "" on the home page and "/welcome" elsewhere, so the section links always land on the
 * home page's sections.
 */
export function SiteFooter({ base = "" }: { base?: string }) {
  return (
    <footer className="foot" data-theme="dark">
      <div className="wrap">
        <div className="foot-mark">
          <LockupArt className="wm" />
          <nav className="fcols" aria-label="Footer">
            <div>
              <h4>Product</h4>
              <a href={`${base}#tour`}>Tour</a>
              <a href={`${base}#capture`}>Capture</a>
              <a href={`${base}#pricing`}>Pricing</a>
              <a href={`${base}#next`}>What&apos;s next</a>
              <a href={SITE_LINKS.install}>Install on your phone</a>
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
          <span className="tg">
            <a className="brand" href={base ? "/" : "#top"} aria-label="Ledge, back to the top">
              <Brand />
            </a>
            <span>The everyday ledger.</span>
          </span>
          <span>
            Built by <a href={SITE_LINKS.portfolio}>{SITE_LINKS.builtBy}</a>
          </span>
          <span>© 2026 Ledge</span>
        </div>
      </div>
    </footer>
  );
}
