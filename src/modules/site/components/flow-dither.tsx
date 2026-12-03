"use client";

import { useEffect, useRef } from "react";

/** 8 × 8 Bayer threshold matrix: ordered dithering, as in dither.tsx. */
const BAYER = [
  0, 32, 8, 40, 2, 34, 10, 42, 48, 16, 56, 24, 50, 18, 58, 26, 12, 44, 4, 36, 14, 46, 6, 38, 60, 28,
  52, 20, 62, 30, 54, 22, 3, 35, 11, 43, 1, 33, 9, 41, 51, 19, 59, 27, 49, 17, 57, 25, 15, 47, 7,
  39, 13, 45, 5, 37, 63, 31, 55, 23, 61, 29, 53, 21,
];

/** A fixed shuffled table for value noise (fast: no Math.sin per sample). */
const PERM = (() => {
  const p = Array.from({ length: 256 }, (_, i) => i);
  let seed = 7;
  for (let i = 255; i > 0; i--) {
    seed = (seed * 16807) % 2147483647;
    const j = seed % (i + 1);
    [p[i], p[j]] = [p[j], p[i]];
  }
  return Uint8Array.from([...p, ...p]);
})();

function noise(x: number, y: number) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const xi = ix & 255;
  const yi = iy & 255;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = PERM[PERM[xi] + yi] / 255;
  const b = PERM[PERM[xi + 1] + yi] / 255;
  const c = PERM[PERM[xi] + yi + 1] / 255;
  const d = PERM[PERM[xi + 1] + yi + 1] / 255;
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function fbm(x: number, y: number) {
  return (
    0.55 * noise(x, y) +
    0.3 * noise(x * 2.03 + 17, y * 2.03 - 9) +
    0.15 * noise(x * 4.1 - 5, y * 4.1 + 31)
  );
}

type Ripple = { x: number; y: number; t: number };

/**
 * A full-bleed dithered field for the sign-in pages (O, 2026-12-03): domain-warped noise that keeps
 * flowing and folding into new shapes (blobs, bands, rings), drawn as square dots through a Bayer
 * matrix. The pointer pushes the field around it into a swirl with a bright halo, and moving or
 * clicking sends out rings. Draws about 30 frames a second, only while on screen; with reduced
 * motion it draws one still frame and ignores the pointer. Fills its positioned parent.
 */
export function FlowDither({ dot = 6, opacity = 1 }: { dot?: number; opacity?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const t0 = performance.now();
    let ctx: CanvasRenderingContext2D | null = null;
    let w = 0;
    let h = 0;
    let color = "#f26b21";
    let raf = 0;
    let last = 0;
    let visible = true;
    let dead = false;
    // Pointer in canvas pixels: target and a smoothed follower; strength fades in and out.
    const ptr = { x: -1e4, y: -1e4, sx: -1e4, sy: -1e4, on: 0, k: 0 };
    let lastRipple = 0;
    const ripples: Ripple[] = [];

    const now = () => (performance.now() - t0) / 1000;

    const draw = (t: number) => {
      if (!ctx || !w || !h) return;
      const s = Math.max(3, dot);
      const cols = Math.ceil(w / s);
      const rows = Math.ceil(h / s);
      const gap = 1;
      const sc = 1 / 220; // noise units per pixel
      // A slow cycle that shifts the look between soft blobs, contour bands and fine grain.
      const mode = 0.5 + 0.5 * Math.sin(t * 0.11);
      const bands = 0.5 + 0.5 * Math.sin(t * 0.07 + 2);
      const rad = 190; // pointer reach in px
      const live = ripples.filter((r) => t - r.t < 2.4);
      ripples.length = 0;
      ripples.push(...live);

      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = color;
      for (let y = 0; y < rows; y++) {
        const py = y * s + s / 2;
        for (let x = 0; x < cols; x++) {
          const px = x * s + s / 2;
          let qx = px;
          let qy = py;
          let lift = 0;

          // The pointer: swirl the space around it and light a halo.
          if (ptr.k > 0.01) {
            const dx = px - ptr.sx;
            const dy = py - ptr.sy;
            const d2 = dx * dx + dy * dy;
            if (d2 < rad * rad * 4) {
              const d = Math.sqrt(d2);
              const f = Math.exp(-(d * d) / (rad * rad)) * ptr.k;
              const ang = f * 2.2;
              const ca = Math.cos(ang);
              const sa = Math.sin(ang);
              qx = ptr.sx + dx * ca - dy * sa - dx * f * 0.35;
              qy = ptr.sy + dx * sa + dy * ca - dy * f * 0.35;
              lift += f * 0.45 + 0.35 * ptr.k * Math.exp(-((d - rad * 0.55) ** 2) / 900);
            }
          }

          // Rings sent out by moving or clicking.
          for (const r of live) {
            const age = t - r.t;
            const d = Math.hypot(px - r.x, py - r.y);
            const front = age * 260;
            const band = Math.exp(-((d - front) ** 2) / 500);
            lift += band * 0.5 * (1 - age / 2.4);
          }

          // Domain warping: the field flows through itself, so its shapes keep changing.
          const ux = qx * sc;
          const uy = qy * sc;
          const wx = fbm(ux + t * 0.12, uy - t * 0.09);
          const wy = fbm(ux - t * 0.1 + 5.2, uy + t * 0.13 + 1.3);
          const n = fbm(ux + 2.4 * wx + t * 0.05, uy + 2.4 * wy - t * 0.04);

          const soft = (n - 0.42) * 2.1 * (0.6 + 0.4 * mode);
          const ring = 0.5 + 0.5 * Math.sin(n * 26 - t * 0.9);
          let b = soft * (1 - bands * 0.55) + (ring * soft * 1.4 + ring * 0.08) * bands * 0.55;
          b += lift;
          b += (noise(px * 0.08 + t * 3, py * 0.08) - 0.5) * 0.08 * (1 - mode);

          const thr = (BAYER[(y & 7) * 8 + (x & 7)] + 0.5) / 64;
          if (b > thr) ctx.fillRect(x * s, y * s, s - gap, s - gap);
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
      draw(still ? 4 : now());
    };

    const loop = () => {
      if (dead || !visible || still) return;
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame((ts) => {
        if (ts - last > 33) {
          last = ts;
          // Ease the follower towards the pointer, and its strength towards on or off.
          ptr.sx += (ptr.x - ptr.sx) * 0.18;
          ptr.sy += (ptr.y - ptr.sy) * 0.18;
          ptr.k += (ptr.on - ptr.k) * 0.12;
          draw(now());
        }
        loop();
      });
    };

    const local = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      // The site scales itself with CSS zoom on laptops; the rect is in screen pixels either way.
      return { x: ((e.clientX - r.left) / r.width) * w, y: ((e.clientY - r.top) / r.height) * h };
    };

    const onMove = (e: PointerEvent) => {
      const p = local(e);
      const inside = p.x >= 0 && p.y >= 0 && p.x <= w && p.y <= h;
      if (ptr.k < 0.02 && inside) {
        ptr.sx = p.x;
        ptr.sy = p.y;
      }
      ptr.x = p.x;
      ptr.y = p.y;
      ptr.on = inside ? 1 : 0;
      const t = now();
      if (inside && t - lastRipple > 0.45 && Math.hypot(e.movementX, e.movementY) > 6) {
        lastRipple = t;
        ripples.push({ x: p.x, y: p.y, t });
      }
    };
    const onDown = (e: PointerEvent) => {
      const p = local(e);
      if (p.x >= 0 && p.y >= 0 && p.x <= w && p.y <= h) ripples.push({ x: p.x, y: p.y, t: now() });
    };
    const onLeave = () => {
      ptr.on = 0;
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    const io = new IntersectionObserver((entries) => {
      visible = entries.some((e) => e.isIntersecting);
      if (visible) loop();
    });
    io.observe(canvas);
    if (!still) {
      window.addEventListener("pointermove", onMove, { passive: true });
      window.addEventListener("pointerdown", onDown, { passive: true });
      document.documentElement.addEventListener("pointerleave", onLeave);
    }
    loop();

    return () => {
      dead = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onDown);
      document.documentElement.removeEventListener("pointerleave", onLeave);
    };
  }, [dot]);

  return (
    <canvas
      ref={ref}
      aria-hidden="true"
      style={{ display: "block", width: "100%", height: "100%", opacity }}
    />
  );
}
