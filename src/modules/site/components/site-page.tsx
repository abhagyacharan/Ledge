import Image from "next/image";
import type { ReactNode } from "react";
import { BrandTile } from "@/components/shell/brand";
import { AFTER_THAT, FAQS, HERO_CALLOUTS, NEXT_UP, SITE_LINKS, TRUST } from "../content";
import { BeforeWith } from "./before-with";
import { CaptureDemo } from "./capture-demo";
import { Dither } from "./dither";
import { FaqList } from "./faq-list";
import { Ico } from "./icons";
import { PricingCards } from "./pricing-cards";
import { SiteFooter } from "./site-footer";
import { SiteMotion } from "./site-motion";
import { SiteNav } from "./site-nav";
import { StatusBar } from "./status-bar";
import { ThemedShot } from "./themed-shot";
import { Tour } from "./tour";

/**
 * The public page about Ledge. Order: hero, the problem (Before / With), the product tour, capture,
 * the small things, coming next, pricing, private by design, FAQ, the final call to action and the
 * footer. The layout rules (one column, ruled lists, one job per typeface) are in
 * docs/design/site.md. Styles: ../site.css. Copy and facts: ../content.ts.
 */
export function SitePage() {
  return (
    <div className="lg" data-theme="light">
      <SiteMotion />
      <SiteNav />
      <Hero />
      <Problem />
      <section className="panel" data-theme="dark" id="tour" aria-labelledby="h-tour">
        <div className="wrap">
          <Tour
            intro={
              <>
                <h2 className="h-sec" id="h-tour">
                  Plan it. Pay it. <span className="ser">Write</span> it down.
                </h2>
                <p className="lead">
                  Three parts that are good on their own, and better because they share your day.
                </p>
              </>
            }
          />
        </div>
      </section>
      <Capture />
      <SmallThings />
      <ComingNext />
      <section className="sec" id="pricing" aria-labelledby="h-price">
        <div className="wrap">
          <PricingCards
            intro={
              <>
                <h2 className="h-sec" id="h-price">
                  Free to start. Cheap to keep.
                </h2>
                <p className="lead">
                  Everything in Ledge is free. Premium takes the monthly caps off the AI.
                </p>
              </>
            }
          />
          <p className="p-under">
            Payments by Razorpay; your card and UPI details never reach Ledge. Paid in Indian
            rupees, for now from India only.
          </p>
        </div>
      </section>
      <Trust />
      <section className="sec" id="faq" aria-labelledby="h-faq">
        <div className="wrap margin-grid">
          <div className="margin-h">
            <h2 className="h-sec" id="h-faq">
              Questions, answered.
            </h2>
            <a className="lnk" href={SITE_LINKS.contact}>
              Ask something else
              <Ico name="arrowRight" size="s" />
            </a>
          </div>
          <FaqList items={FAQS} />
        </div>
      </section>
      <section className="band" aria-labelledby="h-band">
        <div className="dz" aria-hidden="true">
          <Dither pattern="corner" at="br" dot={5} opacity={0.5} speed={0.5} intensity={0.95} />
        </div>
        <div className="wrap">
          <h2 className="h-hero" id="h-band">
            Start today. <span className="ser">Thank yourself tomorrow.</span>
          </h2>
          <div className="ctas">
            <Cta href={SITE_LINKS.start}>Start free</Cta>
            <a className="lnk" href={SITE_LINKS.install}>
              How to install
              <Ico name="arrowRight" size="s" />
            </a>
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

function Hero() {
  return (
    <header className="hero" id="top">
      {/* Three pieces so phones can put the phone right under the heading (O, 2026-12-03); wide
          screens keep the heading and the words together on the left. */}
      <div className="wrap hero-grid">
        <h1 className="h-hero hero-t">
          Your day and your money, in one <span className="ser">calm</span> place.
        </h1>
        <HeroPhone />
        <div className="hero-b">
          <p className="lead">
            Tasks, plans, money and a daily journal that already know about each other.
          </p>
          <div className="ctas">
            <Cta href={SITE_LINKS.start}>Start free</Cta>
            <a className="lnk" href="#tour">
              See how it works
              <Ico name="arrowDown" size="s" />
            </a>
          </div>
        </div>
      </div>
    </header>
  );
}

/**
 * The app's Home with two cards beside it. Each card sits where the picture is empty, or level with
 * the row it explains, so neither covers anything worth reading.
 */
function HeroPhone() {
  const { reminder, safeToSpend } = HERO_CALLOUTS;
  return (
    <div className="hero-r">
      <div className="hero-dev">
        <div className="dz" aria-hidden="true">
          <Dither pattern="blob" dot={5} opacity={0.42} speed={0.72} intensity={0.95} />
        </div>
        <div className="phone">
          <div className="screen">
            <StatusBar />
            <ThemedShot
              className="shot-img"
              src="/site/phone-home.png"
              alt="Ledge's Home on a phone: a greeting, what's due today, money safe to spend until salary, the plan's next step and today's journal"
              width={390}
              height={844}
              sizes="(max-width: 720px) 260px, 380px"
              priority
            />
          </div>
        </div>
        <div className="co co-a" aria-hidden="true">
          <Notif label="Reminder" time="now" what={reminder.title} actions={reminder.actions} />
        </div>
        <div className="co co-b" aria-hidden="true">
          <p className="k">Safe to spend</p>
          <p className="big">{safeToSpend.perDay} a day</p>
          <p className="sub">{safeToSpend.left} left until salary</p>
        </div>
      </div>
    </div>
  );
}

function Problem() {
  return (
    <section className="sec" id="problem" aria-labelledby="h-problem">
      <div className="wrap">
        <h2 className="h-sec" id="h-problem">
          Your life is in <span className="hl">four</span> places. <br />
          None of them talk.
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
                <span className="side">Friday evening</span>
              </div>
              <div className="scrap tilt1">
                <Ico name="bell" size="s" />
                <span>
                  <b>To-do app</b> · 14 tasks overdue
                </span>
                <span className="side">ignored</span>
              </div>
              <div className="scrap block tilt2">
                <div className="row">
                  <Ico name="sheet" size="s" />
                  <b>Expenses 2026.xlsx</b>
                  <span className="side">last edited 19 days ago</span>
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
                <span className="side">last entry in September</span>
              </div>
              <div className="scrap tilt4">
                <Ico name="file" size="s" />
                <span>
                  <b>Notes app</b> · “learn freelancing”
                </span>
                <span className="side">last opened in March</span>
              </div>
              <p className="cap">Each tool knows one thing. Nobody knows how the day went.</p>
            </>
          }
          after={
            <>
              <div className="bw-h">
                <h3>With Ledge</h3>
                <span className="side">Journal · Fri, 27 Nov</span>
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
    <section className="sec" id="capture" aria-labelledby="h-say">
      <div className="wrap say-grid">
        <div className="say-t">
          <h2 className="h-sec" id="h-say">
            Say it. <br />
            Or type it.
          </h2>
          <p className="lead">
            Hold the + button and talk, or type one line. Ledge turns it into tasks, expenses and
            EMIs, and shows you exactly what it understood.
          </p>
          <ol className="steps">
            <li>Hold + for half a second</li>
            <li>Check the cards, then add</li>
            <li>One Undo takes it all back</li>
          </ol>
          <p className="note">
            Nothing is saved until you tap Add. Speak in English, Hindi, Telugu, Tamil and seven
            more languages.
          </p>
        </div>
        <CaptureDemo />
      </div>
    </section>
  );
}

function Card({
  title,
  className,
  children,
  visual,
}: {
  title: string;
  className?: string;
  children: ReactNode;
  visual?: ReactNode;
}) {
  return (
    <div className={["bc", className].filter(Boolean).join(" ")}>
      <div className="bc-t">
        <h3>{title}</h3>
        <p>{children}</p>
      </div>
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
  actions?: readonly string[];
}) {
  return (
    <div className="notif">
      <BrandTile className="app" />
      <span className="who">
        <span>{label}</span>
        <span>{time}</span>
      </span>
      <span className="what">{what}</span>
      {actions && (
        <div className="acts">
          {actions.map((a) => (
            <span key={a}>{a}</span>
          ))}
        </div>
      )}
    </div>
  );
}

/** Six things the rest of the page doesn't already say, each shown rather than given an icon. */
function SmallThings() {
  return (
    <section className="sec" id="everything" aria-labelledby="h-bento">
      <div className="wrap">
        <h2 className="h-sec" id="h-bento">
          The small things, done properly.
        </h2>
        <div className="bento">
          <Card
            title="Reminders, even with Ledge closed"
            className="rem"
            visual={
              <div className="stack rv" aria-hidden="true">
                <Notif
                  label="Reminder"
                  time="5:00 pm"
                  what="Pay rent"
                  actions={["Done", "Snooze"]}
                />
                <Notif
                  label="EMI due today"
                  time="9:00 am"
                  what={
                    <>
                      Bike loan · <span className="money">₹7,000</span>
                    </>
                  }
                  actions={["Paid", "Snooze"]}
                />
                <Notif
                  label="This morning"
                  time="9:00 am"
                  what="3 tasks today: Gym, Call mom, Water plants"
                />
              </div>
            }
          >
            Done, Snooze and Paid right in the notification. Quiet hours, and a morning nudge for
            tasks with a date but no time.
          </Card>
          <Card
            title="Ledge Wrapped"
            className="wr"
            visual={
              <Image
                className="wrapped"
                src="/site/wrapped-card.png"
                alt="A Ledge Wrapped share card: the year in tasks done, streaks, savings rate and journal days, with no amounts"
                width={1080}
                height={1350}
                sizes="280px"
              />
            }
          >
            Your year as a story: tasks done, longest streak, savings rate and moods. The share card
            shows no amounts unless you turn them on.
          </Card>
          <Card
            title="Installs like an app"
            visual={
              <a className="lnk mv" href={SITE_LINKS.install}>
                How to install
                <Ico name="arrowRight" size="s" />
              </a>
            }
          >
            Add it to your home screen, no app store needed. It opens full screen.
          </Card>
          <Card
            title="Light and dark"
            className="half"
            visual={
              <div className="mv mv-theme" aria-hidden="true">
                <span className="lt">
                  <Ico name="sun" size="s" />
                </span>
                <span className="dkk">
                  <Ico name="moon" size="s" />
                </span>
              </div>
            }
          >
            Follows your phone&apos;s setting, or pick one. Calm colours either way.
          </Card>
          <Card
            title="Undo and Trash"
            className="half"
            visual={
              <div className="mv mv-undo" aria-hidden="true">
                <span>Deleted</span>
                <span className="undo">Undo</span>
              </div>
            }
          >
            Undo on every delete. Trash keeps things for 30 days.
          </Card>
          <Card
            title="Ctrl K for everything"
            className="keys"
            visual={
              <div className="mv mv-keys" aria-hidden="true">
                <kbd>Ctrl</kbd>
                <kbd>K</kbd>
              </div>
            }
          >
            Jump to any page, or find any task or payment, without leaving the keyboard.
          </Card>
        </div>
      </div>
    </section>
  );
}

function ComingNext() {
  return (
    <section className="sec" id="next" aria-labelledby="h-next">
      <div className="wrap margin-grid">
        <div className="margin-h">
          <h2 className="h-sec" id="h-next">
            Coming next.
          </h2>
        </div>
        <dl className="rows">
          {NEXT_UP.map((item) => (
            <div key={item.title}>
              <dt>{item.title}</dt>
              <dd>{item.text}</dd>
            </div>
          ))}
        </dl>
      </div>
      <div className="wrap margin-grid after">
        <h3>After that</h3>
        <dl className="rows quiet">
          {AFTER_THAT.map((item) => (
            <div key={item.title}>
              <dt>{item.title}</dt>
              <dd>{item.text}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

function Trust() {
  return (
    <section className="sec" aria-labelledby="h-trust">
      <div className="wrap">
        <h2 className="h-sec" id="h-trust">
          Yours, and only yours.
        </h2>
        <ul className="trust">
          {TRUST.map((t) => (
            <li key={t.text}>
              <Ico name={t.icon} size="l" />
              {t.text}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
