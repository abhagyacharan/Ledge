"use client";

import { useEffect, useEffectEvent, useMemo, useRef, useState, type CSSProperties } from "react";
import { parseQuickAdd, tokenKey, type TokenKind } from "@/modules/todos/quick-add-parser";
import {
  DEMO_LISTS,
  DEMO_TODAY,
  TYPE_EXAMPLES,
  VOICE_EXAMPLES,
  type VoiceCardType,
} from "../content";
import { Ico, type IconName } from "./icons";

type Stage = "idle" | "hold" | "listen" | "review" | "added" | "undone";

const HOLD_MS = 500; // the app's hold time (docs/specs/voice.md §3)
const CARD_ICONS: Record<VoiceCardType, IconName> = {
  expense: "fuel",
  emi: "bank",
  list: "listPlus",
  task: "circleCheck",
};
const TOKEN_ICONS: Record<TokenKind, IconName> = {
  date: "calendar",
  list: "folder",
  priority: "flag",
};

/**
 * "Say it. Or type it.": a pretend voice capture that plays the app's real flow (hold +, listen,
 * review cards, Add, one Undo) in a loop, and a Type tab that runs the app's own quick-add parser.
 * The card has a fixed height and its layers swap in place, so nothing on the page moves. Nothing
 * leaves the page: no microphone, no network. With reduced motion it shows the first example's
 * cards and never plays by itself.
 */
export function CaptureDemo() {
  const [mode, setMode] = useState<"speak" | "type">("speak");
  const [stage, setStage] = useState<Stage>("idle");
  const [example, setExample] = useState(0);
  const [typed, setTyped] = useState(0);
  const [secs, setSecs] = useState(0);
  const [hint, setHint] = useState("Hold + for half a second");
  const [text, setText] = useState("pay rent tomorrow 5pm #home p1");
  const autoRef = useRef(true);
  const timers = useRef<number[]>([]);

  // Plain functions: they only touch refs and state setters, so a timer that calls one later is
  // never working with stale values.
  function clear() {
    timers.current.forEach((t) => {
      window.clearTimeout(t);
      window.clearInterval(t);
    });
    timers.current = [];
  }
  function later(fn: () => void, ms: number) {
    timers.current.push(window.setTimeout(fn, ms));
  }
  function addCards(ex: number) {
    clear();
    setStage("added");
    if (autoRef.current) later(() => run((ex + 1) % VOICE_EXAMPLES.length, true), 3400);
  }
  function review(ex: number) {
    clear();
    setTyped(VOICE_EXAMPLES[ex].said.length);
    setStage("review");
    if (autoRef.current) later(() => addCards(ex), 2600);
  }
  function listen(ex: number) {
    const length = VOICE_EXAMPLES[ex].said.length;
    setStage("listen");
    setTyped(0);
    setSecs(0);
    let n = 0;
    timers.current.push(window.setInterval(() => setSecs((s) => s + 1), 1000));
    timers.current.push(
      window.setInterval(() => {
        if (n < 0) return;
        n += 2;
        if (n >= length) {
          setTyped(length);
          n = -1; // stop; review() clears the interval
          later(() => review(ex), 650);
        } else {
          setTyped(n);
        }
      }, 45),
    );
  }
  function run(ex: number, auto: boolean) {
    clear();
    autoRef.current = auto;
    setMode("speak");
    setExample(ex);
    setTyped(0);
    setSecs(0);
    setStage("hold");
    later(() => listen(ex), HOLD_MS + 20);
  }

  const start = useEffectEvent(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      autoRef.current = false;
      later(() => review(0), 0);
      return;
    }
    later(() => run(0, true), 1400);
  });
  const stop = useEffectEvent(() => clear());
  useEffect(() => {
    start();
    return () => stop();
  }, []);

  const speaking = mode === "speak";
  const ex = VOICE_EXAMPLES[example];
  const onStage = stage === "idle" || stage === "hold" || stage === "listen" || stage === "undone";

  const pointerDown = () => {
    if (stage === "listen" || stage === "review") return;
    clear();
    autoRef.current = false;
    setTyped(0);
    setSecs(0);
    setStage("hold");
    later(() => listen(example), HOLD_MS);
  };
  const pointerUp = () => {
    if (stage === "hold") {
      clear();
      setStage("idle");
      setHint("Hold a little longer, half a second");
    }
  };

  return (
    <div className="demo">
      <div className="demo-h">
        <div
          className="seg slide"
          role="tablist"
          aria-label="Input method"
          style={{ "--n": 2, "--i": speaking ? 0 : 1 } as CSSProperties}
        >
          <span className="knob" aria-hidden="true" />
          <button
            type="button"
            role="tab"
            className={speaking ? "on" : ""}
            aria-selected={speaking}
            onClick={() => setMode("speak")}
          >
            <Ico name="mic" size="s" />
            Speak
          </button>
          <button
            type="button"
            role="tab"
            className={speaking ? "" : "on"}
            aria-selected={!speaking}
            onClick={() => {
              clear();
              autoRef.current = false;
              setStage("idle");
              setMode("type");
            }}
          >
            <Ico name="keyboard" size="s" />
            Type
          </button>
        </div>
        <span className="kbd">{speaking ? "Hold + · 0.5 s" : "Press Q"}</span>
      </div>

      <div className="vscreen">
        {!speaking ? (
          <TypeLayer text={text} setText={setText} />
        ) : onStage ? (
          <div className="layer vstage">
            <button
              type="button"
              className={`vbtn${stage === "hold" ? " hold" : stage === "listen" ? " live" : ""}`}
              aria-label="Hold to speak"
              onPointerDown={pointerDown}
              onPointerUp={pointerUp}
              onPointerLeave={pointerUp}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  if (stage !== "listen") run(example, false);
                }
              }}
            >
              <svg className="rg" viewBox="0 0 108 108" aria-hidden="true">
                <circle cx="54" cy="54" r="50" />
              </svg>
              <Ico name="plus" size="l" />
            </button>
            {stage === "listen" ? (
              <div className="listen">
                <b>Listening…</b>
                <div className="meter" aria-hidden="true">
                  {Array.from({ length: 12 }, (_, i) => (
                    <i key={i} />
                  ))}
                </div>
                <span>0:{String(secs).padStart(2, "0")}</span>
              </div>
            ) : (
              <p className="vhint">
                {stage === "hold"
                  ? "Keep holding…"
                  : stage === "undone"
                    ? "Undone. Everything from that command is gone."
                    : hint}
              </p>
            )}
            <p className="said" aria-live="polite">
              {stage === "listen" ? ex.said.slice(0, typed) : ""}
            </p>
            {stage === "listen" ? (
              <button
                type="button"
                className="btn-line"
                onClick={() => {
                  autoRef.current = false;
                  review(example);
                }}
              >
                Done
              </button>
            ) : null}
          </div>
        ) : (
          <div className="layer vrev">
            <p className="ua" style={{ margin: 0 }}>
              You said
            </p>
            <p className="tr-q">“{ex.said}”</p>
            {ex.cards.map((card) => (
              <div key={card.kind + card.title} className="vcard">
                <div className="vc-h">
                  <span className="vc-ic">
                    <Ico name={CARD_ICONS[card.type]} size="s" />
                  </span>
                  <div>
                    <div className="vc-k">{card.kind}</div>
                    <div className="vc-t">{card.title}</div>
                  </div>
                </div>
                <div className="vc-f">
                  {card.fields.map((f) => (
                    <span key={f.value} className="chip">
                      {f.repeat ? <Ico name="repeat" size="xs" /> : null}
                      <span>{f.value}</span>
                      {f.guessed ? <span className="gs">guessed</span> : null}
                    </span>
                  ))}
                </div>
              </div>
            ))}
            <div className="vfoot">
              {stage === "review" ? (
                <>
                  <button
                    type="button"
                    className="btn-ink"
                    onClick={() => {
                      autoRef.current = false;
                      addCards(example);
                    }}
                  >
                    {ex.addLabel}
                  </button>
                  <button
                    type="button"
                    className="btn-line"
                    onClick={() => {
                      clear();
                      autoRef.current = false;
                      setStage("idle");
                      setHint("Cancelled. Nothing was saved.");
                    }}
                  >
                    Cancel
                  </button>
                </>
              ) : (
                <span className="toast" role="status">
                  <span className="ok">
                    <Ico name="check" size="xs" />
                  </span>
                  {ex.toast}
                  <button
                    type="button"
                    className="undo"
                    onClick={() => {
                      clear();
                      autoRef.current = false;
                      setStage("undone");
                    }}
                  >
                    Undo
                  </button>
                </span>
              )}
              <span className="sp" />
              <button
                type="button"
                className="btn-line replay"
                aria-label="Replay"
                onClick={() => run(example, false)}
              >
                <Ico name="replay" size="s" />
                <span>Replay</span>
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="tries">
        <span className="lbl">{speaking ? "Try saying" : "Try typing"}</span>
        {speaking
          ? VOICE_EXAMPLES.map((e, i) => (
              <button
                key={e.said}
                type="button"
                className={`try${example === i ? " on" : ""}`}
                title={e.said}
                onClick={() => run(i, false)}
              >
                {e.short}
              </button>
            ))
          : TYPE_EXAMPLES.map((t) => (
              <button
                key={t.text}
                type="button"
                className={`try${text === t.text ? " on" : ""}`}
                title={t.text}
                onClick={() => setText(t.text)}
              >
                {t.short}
              </button>
            ))}
      </div>
    </div>
  );
}

const NO_KEYS: ReadonlySet<string> = new Set();

/** The Type tab: the app's real quick-add parser, with chips that can be removed. */
function TypeLayer({ text, setText }: { text: string; setText: (t: string) => void }) {
  const [ignored, setIgnored] = useState<{ text: string; keys: Set<string> }>({
    text,
    keys: new Set(),
  });
  const [toast, setToast] = useState<{ title: string; previous: string } | null>(null);
  const toastTimer = useRef<number | undefined>(undefined);
  // A removed chip stays removed only while the text is the same.
  const keys = ignored.text === text ? ignored.keys : NO_KEYS;

  const parsed = useMemo(
    () =>
      parseQuickAdd(text, {
        today: DEMO_TODAY,
        timeNow: "09:00",
        locale: "en-IN",
        lists: DEMO_LISTS,
        ignored: keys,
      }),
    [text, keys],
  );

  useEffect(() => () => window.clearTimeout(toastTimer.current), []);

  const add = () => {
    if (!parsed.title) return;
    window.clearTimeout(toastTimer.current);
    setToast({ title: parsed.title, previous: text });
    setText("");
    toastTimer.current = window.setTimeout(() => setToast(null), 6000);
  };

  return (
    <div className="layer type-layer">
      <label className="qa-field">
        <Ico name="plus" />
        <span className="sr">New task</span>
        <input
          type="text"
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setToast(null);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              add();
            }
          }}
          placeholder="call mom sunday 7pm"
          autoComplete="off"
          spellCheck={false}
        />
      </label>
      <p className="ua" style={{ marginTop: 22 }}>
        Understood as
      </p>
      <p className={`qa-title${parsed.title ? "" : " empty"}`}>
        {parsed.title || "Start typing a task"}
      </p>
      <div className="chips qa-chips">
        {parsed.tokens.map((token) => (
          <span key={tokenKey(token)} className="chip">
            <Ico
              name={TOKEN_ICONS[token.kind]}
              size="s"
              className={token.kind === "priority" ? "flag" : undefined}
            />
            {token.label}
            <button
              type="button"
              className="x"
              aria-label={`Remove ${token.label}`}
              onClick={() => setIgnored({ text, keys: new Set(keys).add(tokenKey(token)) })}
            >
              <Ico name="close" size="xs" />
            </button>
          </span>
        ))}
      </div>
      <div className="vfoot">
        {toast ? (
          <span className="toast" role="status">
            <span className="ok">
              <Ico name="check" size="xs" />
            </span>
            Added “{toast.title}”
            <button
              type="button"
              className="undo"
              onClick={() => {
                window.clearTimeout(toastTimer.current);
                setText(toast.previous);
                setToast(null);
              }}
            >
              Undo
            </button>
          </span>
        ) : (
          <span className="vhint" style={{ fontSize: 13 }}>
            Stays open for the next task.
          </span>
        )}
        <span className="sp" />
        <button type="button" className="btn-ink" onClick={add}>
          Add task
        </button>
      </div>
    </div>
  );
}
