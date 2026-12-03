import { INSTALL_AFTER, INSTALL_TROUBLE, SITE_LINKS } from "../content";
import { FaqList } from "./faq-list";
import { Ico } from "./icons";
import { InstallSteps } from "./install-steps";
import { SiteFooter } from "./site-footer";
import { SiteMotion } from "./site-motion";
import { SiteNav } from "./site-nav";

/**
 * Install Ledge (/install, public): how to put Ledge on a phone's home screen, from O's Claude
 * Design canvas. Header, the Android / iPhone steps, what changes once it's installed, Trouble?, a
 * call to action and the footer. The section links in the nav and footer go back to /welcome.
 */
export function InstallPage() {
  return (
    <div className="lg" data-theme="light">
      <SiteMotion />
      <SiteNav base="/welcome" current="install" />
      <header className="ins-head" id="top">
        <div className="wrap">
          <span className="eyebrow">Install</span>
          <h1 className="h-hero">
            Ledge on your home screen. <span className="ser">Thirty</span> seconds.
          </h1>
          <p className="lead ins-lead">
            No app store and nothing to set up again. Same account, and it opens like an app.
          </p>
        </div>
      </header>
      <InstallSteps />
      {/* Phones: the line under the heading moves below the phone and the steps, so the switch, the
          phone and the first step fit on the first screen (O, 2026-12-03). */}
      <p className="lead ins-lead-m">
        No app store and nothing to set up again. Same account, and it opens like an app.
      </p>
      <section className="sec center ins-sec" aria-labelledby="h-in">
        <div className="wrap">
          <span className="eyebrow">You&apos;re in</span>
          <h2 className="h-sm" id="h-in">
            Once it&apos;s on your <span className="ser">phone</span>.
          </h2>
          <ul className="ins-in">
            {INSTALL_AFTER.map((c) => (
              <li key={c.title} className="bc">
                <span className="ic">
                  <Ico name={c.icon} />
                </span>
                <h3>{c.title}</h3>
                <p>{c.text}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>
      <section className="sec center ins-sec" aria-labelledby="h-trouble" style={{ paddingTop: 0 }}>
        <div className="wrap">
          <span className="eyebrow">Trouble?</span>
          <h2 className="h-sm" id="h-trouble">
            If a step <span className="ser">looks</span> different.
          </h2>
          <FaqList items={INSTALL_TROUBLE} />
        </div>
      </section>
      <section className="band" aria-labelledby="h-band">
        <div className="wrap">
          <h2 className="h-sec" id="h-band">
            Don&apos;t have an account{" "}
            <span className="ser" style={{ display: "inline" }}>
              yet?
            </span>
          </h2>
          <div className="ctas" style={{ marginTop: 32 }}>
            <a className="cta" href={SITE_LINKS.start}>
              Start free
              <span className="arr">
                <Ico name="arrowUpRight" />
              </span>
            </a>
            <a className="install-link" href={SITE_LINKS.app}>
              Already signed up? Open Ledge
              <Ico name="arrowRight" size="s" />
            </a>
          </div>
        </div>
      </section>
      <SiteFooter base="/welcome" />
    </div>
  );
}
