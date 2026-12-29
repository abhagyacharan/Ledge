import { INSTALL_AFTER, INSTALL_TROUBLE, SITE_LINKS } from "../content";
import { Dither } from "./dither";
import { FaqList } from "./faq-list";
import { Ico } from "./icons";
import { InstallSteps } from "./install-steps";
import { SiteFooter } from "./site-footer";
import { SiteMotion } from "./site-motion";
import { SiteNav } from "./site-nav";

/**
 * Install Ledge (/install, public): how to put Ledge on a phone's home screen. The heading with the
 * Android / iPhone switch and the steps, what changes once it's installed, Trouble?, a call to
 * action and the footer. The section links in the nav and footer go back to /welcome. Layout rules:
 * docs/design/site.md.
 */
export function InstallPage() {
  return (
    <div className="lg" data-theme="light">
      <SiteMotion />
      <SiteNav base="/welcome" current="install" />
      <InstallSteps
        intro={
          <>
            <h1 className="h-sec">
              Ledge on your home screen. <br />
              Thirty seconds.
            </h1>
            <p className="lead ins-lead">
              No app store and nothing to set up again. Same account, and it opens like an app.
            </p>
          </>
        }
      />
      {/* Phones: the line under the heading moves below the phone and the steps, so the switch, the
          phone and the first step fit on the first screen (O, 2026-12-03). */}
      <p className="lead ins-lead-m">
        No app store and nothing to set up again. Same account, and it opens like an app.
      </p>
      <section className="sec" aria-labelledby="h-in">
        <div className="wrap">
          <h2 className="h-sec" id="h-in">
            Once it&apos;s on your phone.
          </h2>
          <ul className="trust three">
            {INSTALL_AFTER.map((c) => (
              <li key={c.title}>
                <Ico name={c.icon} size="l" />
                <h3>{c.title}</h3>
                <p>{c.text}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>
      <section className="sec" aria-labelledby="h-trouble">
        <div className="wrap margin-grid">
          <div className="margin-h">
            <h2 className="h-sec" id="h-trouble">
              If a step looks different.
            </h2>
          </div>
          <FaqList items={INSTALL_TROUBLE} />
        </div>
      </section>
      <section className="band" aria-labelledby="h-band">
        <div className="dz" aria-hidden="true">
          <Dither pattern="corner" at="br" dot={5} opacity={0.5} speed={0.5} intensity={0.95} />
        </div>
        <div className="wrap">
          <h2 className="h-hero" id="h-band">
            Don&apos;t have an account yet?
          </h2>
          <div className="ctas">
            <a className="cta" href={SITE_LINKS.start}>
              Start free
              <span className="arr">
                <Ico name="arrowUpRight" />
              </span>
            </a>
            <a className="lnk" href={SITE_LINKS.app}>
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
