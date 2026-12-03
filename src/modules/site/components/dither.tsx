"use client";

import { useEffect, useRef } from "react";

type Pattern = "blob" | "corner";
type Corner = "br" | "tr";

/** 8 × 8 Bayer threshold matrix: ordered dithering. */
const BAYER = [
  0, 32, 8, 40, 2, 34, 10, 42, 48, 16, 56, 24, 50, 18, 58, 26, 12, 44, 4, 36, 14, 46, 6, 38, 60, 28,
  52, 20, 62, 30, 54, 22, 3, 35, 11, 43, 1, 33, 9, 41, 51, 19, 59, 27, 49, 17, 57, 25, 15, 47, 7,
  39, 13, 45, 5, 37, 63, 31, 55, 23, 61, 29, 53, 21,
];

function hash(x: number, y: number) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

function noise(x: number, y: number) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash(ix, iy);
  const b = hash(ix + 1, iy);
  const c = hash(ix, iy + 1);
  const d = hash(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

/**
 * The design's dithered orange accent: a field of square dots thresholded by a Bayer matrix, so it
 * reads as print, not as a gradient. "blob" wanders behind the hero phone; "corner" stays in one
 * corner of a dark panel while its edge churns. Draws at most 25 frames a second, only while on
 * screen; with reduced motion it draws one still frame. Fills its positioned parent (`.dz`).
 */
export function Dither({
  pattern,
  at = "br",
  dot = 4,
  opacity = 1,
  speed = 0.6,
  intensity = 0.85,
  pulse = false,
}: {
  pattern: Pattern;
  at?: Corner;
  dot?: number;
  opacity?: number;
  speed?: number;
  intensity?: number;
  pulse?: boolean;
}) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const rate = still ? 0 : speed;
    const t0 = performance.now();
    let ctx: CanvasRenderingContext2D | null = null;
    let w = 0;
    let h = 0;
    let color = "#f26b21";
    let raf = 0;
    let last = 0;
    let visible = true;
    let dead = false;

    const field = (u: number, v: number, t: number) => {
      const a = w / Math.max(1, h);
      let b: number;
      if (pattern === "blob") {
        // An organic glow whose centre wanders and whose edge breathes.
        const cx = 0.5 + 0.09 * Math.sin(t * 0.6) + 0.035 * Math.sin(t * 1.7);
        const cy = 0.5 + 0.08 * Math.cos(t * 0.5) + 0.03 * Math.cos(t * 1.3);
        const dx = (u - cx) * a;
        const dy = v - cy;
        const dd = Math.sqrt(dx * dx + dy * dy) / (0.42 * Math.min(a, 1));
        const ang = Math.atan2(dy, dx);
        const wob =
          (noise(Math.cos(ang) * 1.6 + t * 0.5, Math.sin(ang) * 1.6 - t * 0.4) - 0.5) * 0.5;
        b = intensity * (1 - dd * (1 + wob)) + 0.14 * (noise(u * 7 * a + t, v * 7 - t * 0.8) - 0.5);
        // Fade to nothing well before the edges, so the layer's box never shows.
        const edge = Math.min(u, 1 - u, v, 1 - v);
        const f = Math.max(0, Math.min(1, (edge - 0.04) / 0.2));
        b *= f * f * (3 - 2 * f);
      } else {
        // Anchored in its corner, but the edge drifts and churns.
        const cu = at.includes("r") ? 1 - u : u;
        const cv = at.includes("b") ? 1 - v : v;
        const dx = cu * a;
        const dd = (Math.sqrt(dx * dx + cv * cv) / Math.sqrt(a * a + 1)) * 1.5;
        const n = noise(u * 6 * a + t * 0.45, v * 6 - t * 0.35) - 0.5;
        b = intensity * (1 - dd) + 0.28 * n + 0.04 * Math.sin(dd * 14 - t * 1.2);
        // Fade out towards the two inner edges, so it never stops at a hard line.
        const fu = Math.max(0, Math.min(1, (1 - cu) / 0.35));
        const fv = Math.max(0, Math.min(1, (1 - cv) / 0.35));
        b *= fu * fu * (3 - 2 * fu) * (fv * fv * (3 - 2 * fv));
      }
      if (pulse) b *= 0.55 + 0.45 * (0.5 + 0.5 * Math.sin(t * 4));
      return b;
    };

    const time = () => ((performance.now() - t0) / 1000) * rate;

    const draw = (t: number) => {
      if (!ctx || !w || !h) return;
      const s = Math.max(2, dot);
      const cols = Math.ceil(w / s);
      const rows = Math.ceil(h / s);
      const gap = s >= 4 ? 1 : 0;
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = color;
      for (let y = 0; y < rows; y++) {
        const v = (y + 0.5) / rows;
        for (let x = 0; x < cols; x++) {
          const thr = (BAYER[(y % 8) * 8 + (x % 8)] + 0.5) / 64;
          if (field((x + 0.5) / cols, v, t) > thr) ctx.fillRect(x * s, y * s, s - gap, s - gap);
        }
      }
    };

    const resize = () => {
      const r = canvas.getBoundingClientRect();
      const d = Math.min(2, window.devicePixelRatio || 1);
      w = r.width;
      h = r.height;
      canvas.width = Math.max(1, Math.round(r.width * d));
      canvas.height = Math.max(1, Math.round(r.height * d));
      ctx = canvas.getContext("2d");
      ctx?.setTransform(d, 0, 0, d, 0, 0);
      color = getComputedStyle(canvas).getPropertyValue("--accent").trim() || color;
      draw(time());
    };

    const loop = () => {
      if (dead || !visible || rate === 0) return;
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame((now) => {
        if (now - last > 40) {
          last = now;
          draw(time());
        }
        loop();
      });
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    const io = new IntersectionObserver((entries) => {
      visible = entries.some((e) => e.isIntersecting);
      if (visible) loop();
    });
    io.observe(canvas);
    loop();

    return () => {
      dead = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
    };
  }, [pattern, at, dot, speed, intensity, pulse]);

  return (
    <canvas
      ref={ref}
      aria-hidden="true"
      style={{ display: "block", width: "100%", height: "100%", opacity }}
    />
  );
}
