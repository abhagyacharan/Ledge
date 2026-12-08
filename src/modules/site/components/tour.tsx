"use client";

import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { TOUR } from "../content";
import { Ico } from "./icons";
import { StatusBar } from "./status-bar";
import { ThemedShot } from "./themed-shot";

const AUTOPLAY_MS = 7000;

/**
 * The product tour's three tabs (Tasks & Plans, Money, Journal) (O, 2026-12-03): the section's
 * heading top left and the tabs top right; below, the tab's words on the left and its laptop and
 * phone screens side by side on the right. The words and the screens each share one grid cell per
 * tab, so switching crossfades; the words' box eases to the open tab's height, so a shorter tab
 * pulls the screens up instead of leaving a gap. It moves on by itself every 7 seconds while the
 * pointer is away, until the visitor picks a tab; with reduced motion it never moves.
 */
export function Tour({ intro }: { intro: ReactNode }) {
  const [tab, setTab] = useState(0);
  const auto = useRef(true);
  const hover = useRef(false);
  const texts = useRef<HTMLDivElement>(null);
  const [textH, setTextH] = useState<number | null>(null);

  // Follow the open tab's height (and any later change to it, such as a resize).
  useLayoutEffect(() => {
    const pane = texts.current?.children[tab];
    if (!(pane instanceof HTMLElement)) return;
    const measure = () => setTextH(pane.offsetHeight);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(pane);
    return () => ro.disconnect();
  }, [tab]);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(() => {
      if (auto.current && !hover.current && document.visibilityState === "visible") {
        setTab((t) => (t + 1) % TOUR.length);
      }
    }, AUTOPLAY_MS);
    return () => window.clearInterval(timer);
  }, []);

  const pick = (i: number) => {
    auto.current = false;
    setTab(i);
  };

  return (
    <div
      className="tour"
      onMouseEnter={() => (hover.current = true)}
      onMouseLeave={() => (hover.current = false)}
      onFocus={() => (auto.current = false)}
    >
      <div className="tour-head">
        <div className="tour-copy">{intro}</div>
        <div className="tour-tabs">
          <div
            className="seg slide"
            role="tablist"
            aria-label="Product tour"
            style={{ "--n": TOUR.length, "--i": tab } as CSSProperties}
          >
            <span className="knob" aria-hidden="true" />
            {TOUR.map((t, i) => (
              <button
                key={t.label}
                type="button"
                role="tab"
                id={`tour-tab-${i}`}
                aria-controls={`tour-pane-${i}`}
                aria-selected={tab === i}
                tabIndex={tab === i ? 0 : -1}
                className={tab === i ? "on" : ""}
                onClick={() => pick(i)}
                onKeyDown={(e) => {
                  const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
                  if (!step) return;
                  e.preventDefault();
                  const next = (i + step + TOUR.length) % TOUR.length;
                  pick(next);
                  document.getElementById(`tour-tab-${next}`)?.focus();
                }}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="tour-grid">
        <div
          className="tour-texts"
          ref={texts}
          style={textH === null ? undefined : { height: textH }}
        >
          {TOUR.map((t, i) => (
            <div
              key={t.label}
              id={`tour-pane-${i}`}
              className={`tpane${tab === i ? " on" : ""}`}
              role="tabpanel"
              aria-labelledby={`tour-tab-${i}`}
              aria-hidden={tab !== i}
              inert={tab !== i}
            >
              <h3 className="tp-h">
                {t.heading[0]}
                <span className="ser">{t.heading[1]}</span>
                {t.heading[2]}
              </h3>
              <p className="tp-line">{t.line}</p>
              <ul className="tp-points">
                {t.points.map((p) => (
                  <li key={p.text}>
                    <span className="ic">
                      <Ico name={p.icon} size="s" />
                    </span>
                    {p.text}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="tour-stage rv">
          {TOUR.map((t, i) => (
            <div
              key={t.label}
              className={`tpane tp-shots${tab === i ? " on" : ""}`}
              aria-hidden={tab !== i}
              inert={tab !== i}
            >
              <div className="dk tp-l">
                <div className="dk-bar" aria-hidden="true">
                  <span className="d" />
                  <span className="d" />
                  <span className="d" />
                  <span className="url">{t.url}</span>
                </div>
                <div className="dk-shot">
                  <ThemedShot
                    className="shot-img"
                    src={t.laptop.src}
                    alt={t.laptop.alt}
                    width={1440}
                    height={900}
                    sizes="(max-width: 720px) 1px, (max-width: 1080px) 70vw, 900px"
                  />
                </div>
              </div>
              <div className="tp-m">
                <div className="phone mini">
                  <div className="screen">
                    <StatusBar />
                    <ThemedShot
                      className="shot-img"
                      src={t.phone.src}
                      alt={t.phone.alt}
                      width={390}
                      height={844}
                      sizes="(max-width: 720px) 240px, 280px"
                    />
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
