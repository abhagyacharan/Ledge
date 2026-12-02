import Image from "next/image";
import type { ReactNode } from "react";
import { BrandTile } from "@/components/shell/brand";
import { AFTER_THAT, FAQS, HERO_CALLOUTS, NEXT_UP, PRICING, SITE_LINKS, TRUST } from "../content";
import { BeforeWith } from "./before-with";
import { CaptureDemo } from "./capture-demo";
import { Dither } from "./dither";
import { FaqList } from "./faq-list";
import { Ico, type IconName } from "./icons";
import { SiteFooter } from "./site-footer";
import { SiteMotion } from "./site-motion";
import { SiteNav } from "./site-nav";
import { Tour } from "./tour";

/**
 * The public page about Ledge, built from O's Claude Design canvas "Ledge site" (redesign,
 * 2026-12-02). Order: hero, the problem (Before / With), the product tour, capture, the bento grid,
 * what's next, pricing, private by design, FAQ, the final call to action and the footer.
 * Styles: ../site.css. Copy and facts: ../content.ts.
 */
export function SitePage() {
  return (
    <div className="lg" data-theme="light">
      <SiteMotion />
      <SiteNav />
      <Hero />
      <Problem />
      <section className="panel" data-theme="dark" id="tour" aria-labelledby="h-tour">
        <div className="dz tr" aria-hidden="true">
          <Dither pattern="corner" at="tr" dot={4} opacity={0.44} speed={0.6} intensity={0.95} />
        </div>
        <div className="wrap sec center">
          <span className="eyebrow">The product</span>
          <h2 className="h-sec" id="h-tour">
            Plan it. Pay it. <span className="ser">Write</span> it down.
          </h2>
          <p className="lead">
            Three parts that are good on their own, and better because they share your day.
          </p>
          <Tour />
        </div>
      </section>
      <Capture />
      <Bento />
      <WhatsNext />
      <Pricing />
      <Trust />
      <section className="sec center" id="faq" aria-labelledby="h-faq">
        <div className="wrap">
          <span className="eyebrow">FAQ</span>
          <h2 className="h-sec" id="h-faq">
            Questions, <span className="ser">answered</span>.
          </h2>
          <FaqList items={FAQS} className="rv" />
        </div>
      </section>
      <section className="band" aria-labelledby="h-band">
        <div className="wrap">
          <h2 className="h-sec" id="h-band">
            Start tonight. <span className="ser">Thank yourself tomorrow.</span>
          </h2>
          <p className="small">Free to start. Works in your browser, installs on your phone.</p>
          <div className="ctas">
            <Cta href={SITE_LINKS.start}>Start now</Cta>
            <InstallLink />
          </div>
        </div>
      </section>
      <SiteFooter />
    </div>
  );
}

function Cta({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a className="cta" href={href}>
      {children}
      <span className="arr">
        <Ico name="arrowUpRight" />
      </span>
    </a>
  );
}

function InstallLink() {
  return (
    <a className="install-link" href={SITE_LINKS.install}>
      <Ico name="phone" size="s" />
      How to install
    </a>
  );
}

function Hero() {
  const { reminder, safeToSpend } = HERO_CALLOUTS;
  return (
    <header className="hero" id="top">
      <div className="wrap hero-grid">
        <div className="hero-l">
          <h1 className="h-hero">
            Your day and your money, in one <span className="ser">calm</span> place.
          </h1>
          <p className="lead">
            Tasks, plans, money and a daily journal that already know about each other.
          </p>
          <div className="ctas">
            <a className="cta down" href="#tour">
              See how it works
              <span className="arr">
                <Ico name="arrowDown" />
              </span>
            </a>
            <InstallLink />
          </div>
          <p className="small">Free to start. Works in your browser, installs on your phone.</p>
        </div>
        <div className="hero-r">
          <div className="dz" aria-hidden="true">
            <Dither pattern="blob" dot={5} opacity={0.36} speed={0.72} intensity={0.95} />
          </div>
          <div className="phone">
            <div className="screen">
              <Image
                className="shot-img"
                src="/site/phone-home.png"
                alt="Ledge's Home on a phone: a greeting, what's due today, money safe to spend until salary, the plan's next step and today's journal"
                width={390}
                height={844}
                sizes="340px"
                priority
              />
            </div>
          </div>
          <div className="co co-a" aria-hidden="true">
            <div className="notif">
              <BrandTile className="app" />
              <span className="who">
                <span>Ledge · Reminder</span>
                <span>now</span>
              </span>
              <span className="what">{reminder.title}</span>
              <div className="acts">
                {reminder.actions.map((a) => (
                  <span key={a}>{a}</span>
                ))}
              </div>
            </div>
          </div>
          <div className="co co-b" aria-hidden="true">
            <p className="eb">Safe to spend</p>
            <p className="big">
              <span className="money">{safeToSpend.perDay}</span> a day
            </p>
            <p className="sub">
              until salary · <span className="money">{safeToSpend.left}</span> left
            </p>
          </div>
        </div>
      </div>
    </header>
  );
}

function Problem() {
  return (
    <section className="sec center" id="problem" aria-labelledby="h-problem">
      <div className="wrap">
        <span className="eyebrow">The problem</span>
        <h2 className="h-sec" id="h-problem">
          Your life is in <span className="hl">four</span> places. None of them talk.
        </h2>
        <p className="lead">
          A to-do app, a spreadsheet you forget to update, a journal nobody opens and a goal in a
          note. Ledge puts them on one page, so each day adds up.
        </p>
        <BeforeWith
          before={
            <>
              <div className="bw-h">
                <h3>Before</h3>
                <span className="p-eb">a Thursday evening</span>
              </div>
              <div className="scrap tilt1">
                <Ico name="bell" size="s" />
                <span>
                  <b>To-do app</b> · 14 tasks overdue
                </span>
                <span className="p-eb">ignored</span>
              </div>
              <div className="scrap block tilt2">
                <div className="row">
                  <Ico name="sheet" size="s" />
                  <b>Expenses 2026.xlsx</b>
                  <span className="p-eb">last edited 19 days ago</span>
                </div>
                <div className="xls" aria-hidden="true">
                  <span>01/11</span>
                  <span>uber??</span>
                  <span>3500</span>
                  <span />
                  <span>#REF!</span>
                  <span />
                </div>
              </div>
              <div className="scrap tilt3">
                <Ico name="book" size="s" />
                <span>
                  <b>Notes app</b> · Journal 2026
                </span>
                <span className="p-eb">last entry in September</span>
              </div>
              <div className="scrap tilt4">
                <Ico name="file" size="s" />
                <span>
                  <b>Notes app</b> · “learn freelancing”
                </span>
                <span className="p-eb">last opened in March</span>
              </div>
              <p className="cap">Each tool knows one thing. Nobody knows how the day went.</p>
            </>
          }
          after={
            <>
              <div className="bw-h">
                <h3>With Ledge</h3>
                <span className="p-eb">Journal · Fri, 27 Nov</span>
              </div>
              <div className="fact">
                <Ico name="circleCheck" />
                <span>4 done · General 2, Freelance 2</span>
                <Ico name="arrowUpRight" className="go" />
              </div>
              <div className="fact">
                <Ico name="rupee" />
                <span>
                  <span className="money">₹175</span> a day until salary ·{" "}
                  <span className="money">₹5,258</span> left
                </span>
                <Ico name="arrowUpRight" className="go" />
              </div>
              <div className="fact">
                <Ico name="target" />
                <span>Start freelancing · 4 of 18 · next: Write your pitch</span>
                <Ico name="arrowUpRight" className="go" />
              </div>
              <div className="moods" aria-label="Mood: Good">
                <span className="mood">Okay</span>
                <span className="mood on">
                  <Ico name="check" size="xs" />
                  Good
                </span>
                <span className="mood">Great</span>
              </div>
              <p className="jtext">
                Long walk after work, then cooked dal at home instead of ordering in. Picked my
                offer for the freelancing plan.
              </p>
              <p className="cap">
                <span className="saved">
                  <Ico name="check" size="xs" />
                  Saved 9:52 pm
                </span>
              </p>
            </>
          }
        />
      </div>
    </section>
  );
}

function Capture() {
  return (
    <section className="say inset" data-theme="dark" id="capture" aria-labelledby="h-say">
      <div className="dz br" aria-hidden="true">
        <Dither pattern="corner" at="br" dot={4} opacity={0.42} speed={0.6} intensity={0.85} />
      </div>
      <div className="wrap say-grid">
        <div>
          <span className="eyebrow">Try it, right here</span>
          <h2 className="h-sec" id="h-say">
            Say it. Or <span className="ser">type</span> it.
          </h2>
          <p className="lead">
            Hold the + button and talk, or type one line. Ledge turns it into tasks, expenses and
            EMIs, and shows you exactly what it understood.
          </p>
          <ul className="points">
            <li>
              <span className="n">01</span>Hold + for half a second
            </li>
            <li>
              <span className="n">02</span>Check the cards, then add
            </li>
            <li>
              <span className="n">03</span>One Undo takes it all back
            </li>
          </ul>
          <p className="note">
            <Ico name="lock" size="s" />
            Nothing is saved until you tap Add.
          </p>
        </div>
        <div>
          <CaptureDemo />
          <p className="langs">
            <Ico name="globe" size="s" />
            Speak in English, Hindi, Telugu, Tamil and seven more languages.
          </p>
        </div>
      </div>
    </section>
  );
}

function Card({
  icon,
  title,
  big,
  className,
  children,
  visual,
}: {
  icon: IconName;
  title: string;
  big?: boolean;
  /** A hook for the phone layout (site.css), e.g. "wr" for Wrapped. */
  className?: string;
  children: ReactNode;
  visual?: ReactNode;
}) {
  return (
    <div className={["bc", big && "big", className].filter(Boolean).join(" ")}>
      <span className="ic">
        <Ico name={icon} />
      </span>
      <h3>{title}</h3>
      <p>{children}</p>
      {visual}
    </div>
  );
}

function Notif({
  label,
  time,
  what,
  actions,
}: {
  label: string;
  time: string;
  what: ReactNode;
  actions: [string, string];
}) {
  return (
    <div className="notif">
      <BrandTile className="app" />
      <span className="who">
        <span>{label}</span>
        <span>{time}</span>
      </span>
      <span className="what">{what}</span>
      <div className="acts">
        <span>{actions[0]}</span>
        <span>{actions[1]}</span>
      </div>
    </div>
  );
}

function Bento() {
  return (
    <section className="sec center" id="everything" aria-labelledby="h-bento">
      <div className="wrap">
        <span className="eyebrow">Everywhere in Ledge</span>
        <h2 className="h-sec" id="h-bento">
          The small things, done <span className="ser">properly</span>.
        </h2>
        <div className="bento rv">
          <Card
            icon="sparkle"
            title="Ledge Wrapped"
            big
            className="wr"
            visual={
              <div className="bc-vis">
                <Image
                  className="wrapped"
                  src="/site/wrapped-card.png"
                  alt="A Ledge Wrapped share card: the year in tasks done, streaks, savings rate and journal days, with no amounts"
                  width={1080}
                  height={1350}
                  sizes="300px"
                />
              </div>
            }
          >
            Your year as a story: tasks done, busiest month, longest streak, savings rate, top
            categories, journal days and moods. The share card shows no amounts unless you turn them
            on.
          </Card>
          <Card
            icon="mic"
            title="Voice in 11 languages"
            visual={
              <div className="mv" aria-hidden="true">
                <div className="meter mv-meter">
                  {Array.from({ length: 14 }, (_, i) => (
                    <i key={i} />
                  ))}
                </div>
              </div>
            }
          >
            Hold + to speak tasks, expenses, EMIs and lists. The audio is never stored.
          </Card>
          <Card
            icon="home"
            title="One calm Home"
            visual={
              <div className="mv" aria-hidden="true">
                <div className="mv-home">
                  <span className="g">Good evening</span>
                  <span className="r">
                    <i className="a" />2 tasks due today
                  </span>
                  <span className="r">
                    <i />
                    <span className="money">₹5,258</span> left this month
                  </span>
                  <span className="r">
                    <i />
                    Journal · not written yet
                  </span>
                </div>
              </div>
            }
          >
            A greeting, what&apos;s due, money left and today&apos;s journal.
          </Card>
          <div className="bc">
            <span className="ic">
              <Ico name="phone" />
            </span>
            <h3>Installs like an app</h3>
            <p>
              Add it to your home screen: full screen, with an offline page. iPhone reminders need
              iOS 16.4+.
            </p>
            <div className="mv mv-install" aria-hidden="true">
              <span className="chip ring">Share</span>
              <Ico name="arrowRight" size="s" />
              <span className="chip ring hot">Add to Home Screen</span>
            </div>
            <a className="bc-link" href={SITE_LINKS.install}>
              How to install
              <Ico name="arrowRight" size="s" />
            </a>
          </div>
          <Card
            icon="moon"
            title="Light and dark"
            visual={
              <div className="mv" aria-hidden="true">
                <div className="mv-theme">
                  <div className="half">
                    <i />
                    <i />
                    <i />
                  </div>
                  <div className="half dk2">
                    <i />
                    <i />
                    <i />
                  </div>
                </div>
              </div>
            }
          >
            Follows your phone&apos;s setting, with the same calm colours either way.
          </Card>
          <Card
            icon="signIn"
            title="Email or Google"
            visual={
              <div className="mv mv-auth" aria-hidden="true">
                <span>
                  <Ico name="mail" size="s" />
                  Continue with email
                </span>
                <span>
                  <Ico name="user" size="s" />
                  Continue with Google
                </span>
              </div>
            }
          >
            Sign in either way, on any device.
          </Card>
          <Card
            icon="download"
            title="Your data, your exit"
            visual={
              <div className="mv mv-data" aria-hidden="true">
                <span className="chip ring">JSON</span>
                <span className="chip ring">CSV</span>
                <span className="chip ring">PDF</span>
                <span className="dl">
                  <Ico name="arrowDownShort" size="s" />
                </span>
              </div>
            }
          >
            Export everything. Delete your account in Settings.
          </Card>
          <Card
            icon="bell"
            title="Reminders, even with Ledge closed"
            big
            className="rem"
            visual={
              <div className="bc-vis" aria-hidden="true">
                <div className="stack">
                  <Notif
                    label="Ledge · Reminder"
                    time="5:00 pm"
                    what="Pay rent"
                    actions={["Done", "Snooze"]}
                  />
                  <Notif
                    label="Ledge · EMI due today"
                    time="9:00 am"
                    what={
                      <>
                        Bike loan · <span className="money">₹7,000</span>
                      </>
                    }
                    actions={["Paid", "Snooze"]}
                  />
                </div>
              </div>
            }
          >
            Done, Snooze and Paid right in the notification. Quiet hours, and a morning nudge for
            tasks with a date but no time.
          </Card>
          <Card
            icon="undo"
            title="Undo and Trash"
            visual={
              <div className="mv mv-undo" aria-hidden="true">
                <span className="toast">
                  <span>Task deleted</span>
                  <span className="undo">Undo</span>
                </span>
                <span className="cd">
                  <i />
                </span>
              </div>
            }
          >
            Undo on every delete. Trash keeps things for 30 days.
          </Card>
          <Card
            icon="command"
            title="Ctrl K for everything"
            visual={
              <div className="mv mv-keys" aria-hidden="true">
                <span className="key">Ctrl</span>
                <span className="key k2">K</span>
                <span className="lbl">Search everything</span>
              </div>
            }
          >
            Jump anywhere, search tasks and money, keyboard shortcuts.
          </Card>
        </div>
      </div>
    </section>
  );
}

function WhatsNext() {
  return (
    <section className="wrap next" id="next" aria-labelledby="h-next">
      <span className="eyebrow">What&apos;s next</span>
      <h2 className="h-sm" id="h-next">
        Being built <span className="ser">now</span>.
      </h2>
      <div className="ng rv">
        <h3 className="ng-lab">Next up</h3>
        <ul className="ngrid">
          {NEXT_UP.map((item) => (
            <li key={item.title} className="nc now">
              <div className="dz" aria-hidden="true">
                <Dither
                  pattern="corner"
                  at="tr"
                  pulse
                  dot={4}
                  opacity={0.5}
                  speed={0.8}
                  intensity={0.7}
                />
              </div>
              <span className="soon now">Building now</span>
              <b>{item.title}</b>
              <span>{item.text}</span>
            </li>
          ))}
        </ul>
      </div>
      <div className="ng rv">
        <h3 className="ng-lab">After that</h3>
        <ul className="ngrid five">
          {AFTER_THAT.map((item) => (
            <li key={item.title} className="nc">
              <span className="soon later">Coming soon</span>
              <b>{item.title}</b>
              <span>{item.text}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function Check() {
  return (
    <span className="ck">
      <Ico name="check" />
    </span>
  );
}

function Pricing() {
  return (
    <section
      className="sec center"
      id="pricing"
      aria-labelledby="h-price"
      style={{ paddingTop: 0 }}
    >
      <div className="wrap">
        <span className="eyebrow">Pricing</span>
        <h2 className="h-sec" id="h-price">
          Free to start. <span className="ser">Cheap</span> to keep.
        </h2>
        <p className="lead">
          Everything in Ledge is free. Premium takes the monthly caps off the AI.
        </p>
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
            <div className="pr">
              <span className="big">{PRICING.premium}</span>
              <span className="per">
                per month
                <br />
                billed monthly
              </span>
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
                `Fair-use guard of ${PRICING.dailyGuard} AI requests a day`,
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
        <div className="p-under">
          <span>
            Cancel any time. Payments by Razorpay; your card and UPI details never reach Ledge.
          </span>
          <a href={SITE_LINKS.pricing}>
            See the full pricing page
            <Ico name="arrowRight" size="s" />
          </a>
        </div>
      </div>
    </section>
  );
}

function Trust() {
  return (
    <section className="wrap" aria-labelledby="h-trust">
      <div className="trust-wrap">
        <div>
          <span className="eyebrow">Private by design</span>
          <h2 className="h-sm" id="h-trust">
            Yours, and only yours.
          </h2>
        </div>
        <ul className="trust rv">
          {TRUST.map((t) => (
            <li key={t.text} className="tru-i">
              <span className="ic">
                <Ico name={t.icon} />
              </span>
              <span>{t.text}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
