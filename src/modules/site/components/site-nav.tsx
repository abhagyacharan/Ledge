"use client";

import { useEffect, useRef, useState, type MouseEvent } from "react";
import { Brand } from "@/components/shell/brand";
import { NAV_SECTIONS, SITE_LINKS } from "../content";
import { Ico } from "./icons";
import { ThemeSwitch } from "./theme-switch";

/**
 * The site's nav, no pill (O's design, 2026-12-02): the logo on the left, the links floating as
 * plain text in the middle, the light and dark button, Sign in and Start free on the right. Sign in
 * is plain text, so Start free is the one button. On hover Sign in gets the logo's orange rule and
 * Start free opens a dark circle with an arrow, the hero button's colours swapped. Transparent at the top of the page; once the page
 * scrolls it gets the canvas colour and a hairline under it. It slides away while you scroll down
 * to read and comes back on the first scroll up. On phones the links move into a full-width sheet
 * behind a menu button.
 */
export function SiteNav({ base = "", current }: { base?: string; current?: "install" }) {
  const [scrolled, setScrolled] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [open, setOpen] = useState(false);
  const openRef = useRef(open);

  useEffect(() => {
    openRef.current = open;
  }, [open]);

  useEffect(() => {
    let lastY = window.scrollY;
    let frame = 0;
    const update = () => {
      frame = 0;
      const y = window.scrollY;
      setScrolled(y > 8);
      if (y > lastY + 6 && y > 160 && !openRef.current) setHidden(true);
      else if (y < lastY - 6) setHidden(false);
      lastY = y;
    };
    const onScroll = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, []);

  // Escape closes the phone menu.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  /** On the home page a section link scrolls in place and keeps the address tidy. */
  const jump = (id: string) => (e: MouseEvent<HTMLAnchorElement>) => {
    setOpen(false);
    if (base) return;
    const el = document.getElementById(id);
    if (!el) return;
    e.preventDefault();
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const top = el.getBoundingClientRect().top + window.scrollY - 80;
    window.scrollTo({ top: Math.max(0, top), behavior: still ? "auto" : "smooth" });
    history.replaceState(null, "", `#${id}`);
  };

  const barClass = `nbar${scrolled ? " scrolled" : ""}${open ? " open" : ""}`;

  return (
    <div className={`navwrap${hidden ? " hide" : ""}`}>
      <div className={barClass}>
        <div className="nbar-in">
          <a className="brand" href={base ? "/" : "#top"} aria-label="Ledge, home">
            <Brand />
          </a>
          <nav className="nlinks2" aria-label="Main">
            {NAV_SECTIONS.map((s) => (
              <a key={s.id} href={`${base}#${s.id}`} onClick={jump(s.id)}>
                {s.label}
              </a>
            ))}
            <a href={SITE_LINKS.install} aria-current={current === "install" ? "page" : undefined}>
              Install
            </a>
          </nav>
          <div className="nright2">
            <ThemeSwitch />
            <a className="signin" href={SITE_LINKS.signIn}>
              <span>Sign in</span>
            </a>
            <a className="startbtn" href={SITE_LINKS.start}>
              <span>Start free</span>
              <span className="go" aria-hidden="true">
                <Ico name="arrowRight" size="s" />
              </span>
            </a>
            <button
              className="menubtn2"
              type="button"
              aria-label={open ? "Close menu" : "Menu"}
              aria-expanded={open}
              aria-controls="site-menu"
              onClick={() => setOpen((o) => !o)}
            >
              <Ico name={open ? "close" : "menu"} />
            </button>
          </div>
        </div>
        {open ? (
          <nav className="sheet" id="site-menu" aria-label="Menu">
            {NAV_SECTIONS.map((s) => (
              <a key={s.id} className="lk" href={`${base}#${s.id}`} onClick={jump(s.id)}>
                {s.label}
                <Ico name="chevronRight" size="s" />
              </a>
            ))}
            <a
              className="lk"
              href={SITE_LINKS.install}
              aria-current={current === "install" ? "page" : undefined}
              onClick={() => setOpen(false)}
            >
              Install
              <Ico name="chevronRight" size="s" />
            </a>
            <a className="cta" href={SITE_LINKS.start}>
              Start free
              <span className="arr">
                <Ico name="arrowUpRight" />
              </span>
            </a>
          </nav>
        ) : null}
      </div>
    </div>
  );
}
