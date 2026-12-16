import type { NextConfig } from "next";

const isProduction = process.env.NODE_ENV === "production";

/**
 * Content Security Policy. Next.js puts small inline scripts in every page (it passes data to the
 * browser that way), so `script-src` needs 'unsafe-inline'; a per-request nonce would remove that
 * and is parked in docs/ideas.md. Everything else is locked to this site: no framing, no plugins,
 * no other origins for scripts, fonts, images or requests. Development also needs eval and a
 * websocket for hot reload.
 */
const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' https://checkout.razorpay.com${isProduction ? "" : " 'unsafe-eval'"}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://*.razorpay.com",
  "font-src 'self' data:",
  `connect-src 'self' https://api.razorpay.com https://lumberjack.razorpay.com${isProduction ? "" : " ws: wss:"}`,
  // Razorpay Checkout opens in an iframe from these hosts (Settings › Plan and billing only).
  "frame-src https://api.razorpay.com https://checkout.razorpay.com",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: contentSecurityPolicy },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(self), geolocation=(), payment=(), usb=()",
  },
  // Browsers ignore this over plain http, so it only takes effect behind the HTTPS tunnel.
  ...(isProduction ? [{ key: "Strict-Transport-Security", value: "max-age=15552000" }] : []),
];

const nextConfig: NextConfig = {
  // The end-to-end tests run their own dev server next to yours, so they build into another folder.
  distDir: process.env.NEXT_DIST_DIR ?? ".next",
  // The e2e server hides the Next.js dev tools button: it is not part of the app, and its name
  // ("Open Next.js Dev Tools") would clash with the app's own buttons in the tests.
  ...(process.env.LEDGE_E2E === "1" ? { devIndicators: false as const } : {}),
  // Development only: 127.0.0.1 keeps its own cookies apart from localhost, handy for trying the
  // signed-out pages while signed in on localhost. Without this, Next blocks its dev scripts there
  // and nothing hydrates. Better Auth trusts 127.0.0.1 in development too (src/server/auth.ts).
  allowedDevOrigins: ["127.0.0.1"],
  // A self-contained server (server.js plus only the files it needs) for the Docker image.
  output: "standalone",
  poweredByHeader: false,
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      // The browser must re-check the worker on every launch, or an update would wait for the HTTP cache.
      {
        source: "/sw.js",
        headers: [
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Content-Type", value: "text/javascript; charset=utf-8" },
        ],
      },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
