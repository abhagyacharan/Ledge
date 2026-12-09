# Claude Design prompt: Ledge system design diagram

For the README (2026-12-09). Drawn in Claude Design from this prompt and exported as `docs/design/system-design.png` (light) and `docs/design/system-design-dark.png` (dark), both shown in the README's "How it works" section. To redraw after an architecture change, paste everything below the line into Claude Design and re-export both at 2x. Template for other projects: `playbook/skills/kickoff/templates/system-design-prompt.md`.

---

Design a single system architecture diagram for **Ledge**, "the everyday ledger": a phone-first web app for tasks, money, a daily journal and goal plans, with voice capture, push reminders and a paid Premium plan. It goes at the top of a GitHub README, so it must read well at 1200 px wide. Make a light version and a dark version.

**Style**

- Clean, technical, calm, like a diagram in Linear's or Stripe's docs. Flat shapes, 1.5 px strokes, rounded rectangles (12 px), generous spacing. No 3D, no gradients, no clip-art people, no glass.
- Colours. Light: page `#eceee9`, cards white, ink `#141816`, hairlines a soft grey. Dark: page `#121514`, cards a step lighter, ink near white. One accent, Ledge orange `#f26b21` (`#f58445` in dark), used only for the main request path and the logo. Outside services in a muted grey-green tone. Dashed borders for anything optional or scheduled.
- Type: Geist for labels, IBM Plex Mono for routes, ports, table names and schedules, Bricolage Grotesque (semibold) for the title.
- Every box has a small Lucide-style line icon and a two-line label: the name, then what it does in six words or fewer.
- Title top left: "How Ledge works". Small Ledge wordmark top right (the word "Ledge" with an orange full stop).

**Layout, left to right, in four lanes**

1. **People and devices**
   - "Phone" (icon: smartphone): "Installed web app (PWA), push notifications".
   - "Laptop" (icon: laptop): "Browser, keyboard shortcuts, Ctrl K".
   - "Owner" (icon: shield): "/admin: counts only, never content".
2. **Edge**
   - "Cloudflare" (icon: cloud): "DNS and HTTPS".
   - "Cloudflare Tunnel" (icon: plug): "Outbound-only link from the server".
3. **Server**: one large rounded container labelled "Oracle Cloud Always Free · ARM · Docker Compose", holding:
   - "app" (the largest box, icon: layers): "Next.js 16, Node, non-root". Inside it, small chips in mono: `pages`, `server actions`, `/api/billing/webhook`, `/api/voice/*`, `/api/reminders/*`, `/api/export/*`, `/api/health`, and a chip with a clock icon: `reminder tick · every 30 s`.
   - "migrate" (dashed, icon: arrow up into database): "One-shot, runs on each deploy".
   - "db" (icon: database): "PostgreSQL 18, port not published". Below it, table names in mono, two columns: `user · session`, `tasks · lists`, `finance_entries · budgets`, `journal_entries`, `plans`, `task_reminders · push_subscriptions`, `billing_subscriptions`, `ai_usage`.
   - "backup" (dashed, icon: archive): "Nightly pg_dump, encrypted with age".
   - Outside the server container, to its lower right: "Off-site storage" (icon: hard drive): "rclone copy, every night".
4. **Outside services** (stacked on the right, muted tone)
   - "Groq" (icon: audio wave): "Whisper speech to text, language model".
   - "Resend" (icon: mail): "Verification, reset, feedback emails".
   - "Razorpay" (icon: credit card): "Checkout, subscriptions, India only".
   - "Google" (icon: key): "Sign in with Google".
   - "Push services" (icon: bell): "FCM, Apple, Mozilla".

**Arrows** (labels short, in mono)

- Phone and Laptop → Cloudflare → Tunnel → app: `HTTPS` (accent colour, the main path, slightly thicker).
- app ↔ db: `SQL · Drizzle`.
- migrate → db and backup → db: dashed.
- backup → Off-site storage: `encrypted copy`, dashed.
- app → Groq: `audio, text (never ids)`.
- app → Resend: `email`.
- app → Razorpay: `create subscription`; Razorpay → app (curving back to the `/api/billing/webhook` chip): `signed webhook`.
- app ↔ Google: `OAuth`.
- reminder tick chip → Push services → Phone: `Web Push · VAPID`.
- Owner → Cloudflare: joins the same HTTPS path.
- A thin grey arrow from a small "GitHub" box (icon: git branch) at the bottom to the server container: `git pull · deploy.sh`.

**Also include**

- A small legend bottom left: solid = always on; dashed = optional or scheduled; orange = a person's request.
- Two short notes, placed near what they describe, in a muted callout style:
  - Near the Tunnel: "No inbound ports. Only the tunnel reaches the app."
  - Near the db: "Every query is filtered by the signed-in user; the database enforces it too."
- A footer strip in mono: `Next.js 16 · TypeScript · Tailwind · Postgres 18 · Drizzle · Better Auth · Zod · Docker Compose · Cloudflare Tunnel`.

Do not add services, numbers, users or traffic figures that are not listed here.
