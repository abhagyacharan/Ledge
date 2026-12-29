"use client";

import Image from "next/image";
import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type ReactNode,
  type TouchEvent,
} from "react";
import { INSTALL, type InstallStep, type Platform } from "../content";
import { Ico } from "./icons";

const PLATFORMS: readonly Platform[] = ["android", "ios"];
const STORAGE_KEY = "ledge-install-platform";
const LAST = 4;

const noSubscribe = () => () => {};

/** The visitor's last choice, else their device: iPhone (and iPad) for iOS, Android otherwise. */
function detectPlatform(): Platform {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === "ios" || saved === "android") return saved;
  } catch {
    // Storage blocked (private mode): fall back to the device.
  }
  const ua = navigator.userAgent;
  const isIos =
    /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  return isIos ? "ios" : "android";
}

/**
 * The page's heading with the Android / iPhone switch beside it, then for the chosen phone a numbered list beside
 * a phone frame (wide screens) or one card per step under the frame with dots, Back and Next and a
 * swipe (phones). Both platforms share one grid cell, so switching never changes the page height.
 *
 * The frame shows O's real screenshot for each step once it is in (content.ts `src`), with an orange
 * ring where to tap. Until then it shows a plainly drawn card (the step's icon and name), never
 * anything made to look like a real screen.
 */
export function InstallSteps({ intro }: { intro: ReactNode }) {
  const detected = useSyncExternalStore(noSubscribe, detectPlatform, () => "android" as const);
  const host = useSyncExternalStore(
    noSubscribe,
    () => window.location.host,
    () => null,
  );
  const [chosen, setChosen] = useState<Platform | null>(null);
  const plat = chosen ?? detected;
  const [step, setStep] = useState<Record<Platform, number>>({ android: 0, ios: 0 });
  const clickedAt = useRef(0);
  const touchX = useRef<number | null>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const platRef = useRef(plat);

  useEffect(() => {
    platRef.current = plat;
  }, [plat]);

  const go = (k: Platform, i: number) =>
    setStep((s) => ({ ...s, [k]: Math.max(0, Math.min(LAST, i)) }));

  const pick = (k: Platform) => {
    setChosen(k);
    try {
      window.localStorage.setItem(STORAGE_KEY, k);
    } catch {
      // Storage blocked: the choice lasts for this visit only.
    }
  };

  // Scrolling past a step makes it the active one (the wide list only; the hidden one never meets
  // the middle band). A click wins for a moment, so the list doesn't jump back under the pointer.
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage || !("IntersectionObserver" in window)) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (Date.now() - clickedAt.current < 900) return;
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          const el = e.target as HTMLElement;
          const k = el.dataset.plat as Platform;
          if (k === platRef.current) go(k, Number(el.dataset.i));
        }
      },
      { rootMargin: "-45% 0px -45% 0px" },
    );
    stage.querySelectorAll("li[data-plat]").forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  const fill = (text: string) => text.replace("{url}", host ?? "Ledge's address");

  const onTouchStart = (e: TouchEvent) => {
    touchX.current = e.touches[0]?.clientX ?? null;
  };
  const onTouchEnd = (k: Platform) => (e: TouchEvent) => {
    const start = touchX.current;
    const end = e.changedTouches[0]?.clientX;
    touchX.current = null;
    if (start == null || end == null) return;
    const dx = end - start;
    if (Math.abs(dx) > 40) go(k, step[k] + (dx < 0 ? 1 : -1));
  };

  return (
    <>
      <header className="wrap ins-head hd" id="top">
        <div className="hd-t">{intro}</div>
        <div className="hd-c">
          <div
            className="seg slide"
            data-theme="dark"
            role="tablist"
            aria-label="Your phone"
            style={{ "--n": 2, "--i": PLATFORMS.indexOf(plat) } as CSSProperties}
          >
            <span className="knob" aria-hidden="true" />
            {PLATFORMS.map((k) => (
              <button
                key={k}
                type="button"
                role="tab"
                id={`ins-tab-${k}`}
                aria-controls={`ins-pane-${k}`}
                aria-selected={plat === k}
                className={plat === k ? "on" : ""}
                onClick={() => pick(k)}
              >
                {INSTALL[k].label}
              </button>
            ))}
          </div>
        </div>
      </header>

      <section className="wrap" aria-label="Steps">
        <div className="ins-stage" ref={stageRef}>
          {PLATFORMS.map((k) => {
            const d = INSTALL[k];
            const cur = step[k];
            const on = plat === k;
            const current = d.steps[cur] as InstallStep;
            const prog = `Step ${cur + 1} of ${d.steps.length}`;
            return (
              <div
                key={k}
                id={`ins-pane-${k}`}
                className={`ins-pane${on ? " on" : ""}`}
                role="tabpanel"
                aria-labelledby={`ins-tab-${k}`}
                aria-hidden={!on}
                inert={!on}
              >
                <div>
                  <div className="ins-list">
                    <p className="ins-prog" aria-live="polite">
                      {prog}
                    </p>
                    <ol className="ins-steps">
                      {d.steps.map((st, i) => (
                        <li key={st.title} data-plat={k} data-i={i}>
                          <button
                            type="button"
                            className={`ins-step${i === cur ? " on" : i < cur ? " done" : ""}`}
                            aria-current={i === cur ? "step" : undefined}
                            onClick={() => {
                              clickedAt.current = Date.now();
                              go(k, i);
                            }}
                          >
                            <span className="n">{i + 1}</span>
                            <span className="t">{st.title}</span>
                            <span className="d">{fill(st.detail)}</span>
                          </button>
                        </li>
                      ))}
                    </ol>
                    <Note text={d.note} />
                  </div>
                  <div className="ins-mob">
                    <div className="mcard" aria-live="polite">
                      <span className="mp">{prog}</span>
                      <p className="mt">{current.title}</p>
                      <p className="md">{fill(current.detail)}</p>
                      <div className="mnav">
                        <button
                          type="button"
                          className="btn-line btn-ico"
                          aria-label="Previous step"
                          disabled={cur === 0}
                          onClick={() => go(k, cur - 1)}
                        >
                          <Ico name="chevronLeft" size="s" />
                        </button>
                        <span className="dots" aria-hidden="true">
                          {d.steps.map((st, i) => (
                            <i key={st.title} className={i === cur ? "on" : undefined} />
                          ))}
                        </span>
                        <button
                          type="button"
                          className="btn-ink"
                          onClick={() => go(k, cur === LAST ? 0 : cur + 1)}
                        >
                          {cur === LAST ? "Start again" : "Next"}
                        </button>
                      </div>
                    </div>
                    <Note text={d.note} />
                  </div>
                </div>

                <div className="ins-dev" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd(k)}>
                  <div
                    className={`dev ${k === "ios" ? "ios" : "and"}`}
                    role="img"
                    aria-label={`${d.label}, step ${cur + 1}: ${current.shot}`}
                  >
                    <div className="scr">
                      <span className={k === "ios" ? "island" : "hole"} aria-hidden="true" />
                      {d.steps.map((st, i) => (
                        <Shot key={st.title} step={st} n={i + 1} on={i === cur} />
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </>
  );
}

function Note({ text }: { text: string }) {
  return (
    <p className="ins-note">
      <Ico name="info" size="s" />
      <span>{text}</span>
    </p>
  );
}

function Shot({ step, n, on }: { step: InstallStep; n: number; on: boolean }) {
  return (
    <div className={`shot${on ? " on" : ""}`}>
      {step.src ? (
        <>
          <Image className="shot-img" src={step.src} alt="" fill sizes="340px" />
          <span
            className="tap"
            style={{ left: `${step.tap.x}%`, top: `${step.tap.y}%` }}
            aria-hidden="true"
          />
        </>
      ) : (
        <div className="ph">
          {step.icon === "app" ? (
            <Image className="app-ic" src="/icons/ledge-192.png" alt="" width={72} height={72} />
          ) : (
            <span className="big-ic">
              <Ico name={step.icon} size="l" />
            </span>
          )}
          <b>{step.title}</b>
          <span>Step {n} of 5</span>
        </div>
      )}
    </div>
  );
}
