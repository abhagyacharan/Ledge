# CLAUDE.md: Ledge

> **This file is a living document.** Claude keeps it accurate as part of the work (see §17). Stale instructions are worse than none.

## Status snapshot

_Updated by Claude per §17. If this block disagrees with the repo (git log, file tree, `package.json`), the repo wins: fix this block and tell O._

- **Last updated:** 2026-12-09
- **Current phase:** **Phase 10: P1 items.** Phases 0 to 8 done. Phases 9 and 11 to 18 are built and merged into `main` (Phase 18, money first, merged 2026-12-02 as PR #13); Sprint 2 (Phase 19, going public: email verification, Free and Premium limits, Razorpay, public legal pages, `/admin`, an Oracle guide, Premium at ₹89 a month or ₹799 a year, India only) ships as **v1.0.0** (spec `docs/specs/going-public.md`) and was merged into `main` as PR #16 on 2026-12-09; the rebuilt public site (`/welcome`, `/install`: dark mode, Monthly / Yearly pricing, link previews) follows as PR #15; what each still needs (O's server steps, phone checks, real Groq speech, e2e runs) is listed under §14. The site is live at the URL in README.
- **Start date:** 2026-11-10 (Phase 0 began; the §14 stop line is relative to it)
- **Versions in use:** see §3
- **Last verified test run:** 2026-12-09 (e2e suite back to green, branch `test/e2e-green` on top of `fix/security-alerts`): `typecheck` and `lint` clean, Prettier clean on every changed file, all 1,423 Vitest tests pass. E2E, both projects, one full run: 170 passed, 1 skipped, 3 failed. Two of the three (the weekly repeat in `recurrence.spec.ts` and the shortcuts test in `safety.spec.ts`) pass every time on their own (twice each) and fail only under the full run's load (CI retries once). The third is real and left for O: the Journal's 14 dots for the last 14 days are 24 px on a phone, under the 44 px rule (they meet WCAG's 24 px; 14 × 44 px does not fit across a phone). Specs were brought up to date with the app, and real app bugs the run found were fixed (focus after switching kind in the money sheet, `e` not focusing the textarea title, a repeating task staying ticked in All tasks, j/k/x/e on the All tasks table, the Expense Tracker sidebar losing the period, light-mode Beta tag contrast, accessible names that left out visible words, the Sort menu hiding the page, phone tap targets under 44 px). Not checked: a real phone, real Groq. Older runs: `docs/reference/test-runs.md`.
- **Open blockers:** none
- **Enabled modules:** expenses ("Expense Tracker": summary, income, EMIs and loans, expenses, investments); todos ("Tasks": overview, today, upcoming, all, completed, lists); journal ("Journal": one page per day with the day's facts, mood, day picker; optional PIN lock); voice capture (app-wide, hold + to speak, eleven languages; needs `GROQ_API_KEY`); plans ("Plans": saved plans with history, new-plan flow, card review, plan pages; needs `GROQ_API_KEY`); AI usage card in Settings; Settings in sections (account with optional photo, sign-in and devices, appearance, voice and AI, journal lock, tasks, reports and export, delete account); task reminders (Web Push; Settings › Notifications, a Reminder row on tasks; needs the three `VAPID_*` keys); Google sign-in (needs `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`) and forgot password (needs `RESEND_API_KEY` in production); salary cycle view in the Expense Tracker (optional, Settings › Money or the period picker); since Phase 18: a monthly budget with safe to spend until salary (Summary card, Home money row), repeating money entries made unconfirmed on their day with a subscription finder and Subscriptions card, rules that learn category and Need/Want (Settings › Money), bill and EMI reminders and grouped day nudges, Ledge Wrapped (`/wrapped`), encrypted backups (needs `BACKUP_AGE_RECIPIENT` on the server); since 2026-12-09: Home asks once per device to turn reminders on, Settings › Send feedback (emailed to the owner; needs Resend)

**Reference files** (moved out of this file to keep it short; read the one that matches your task):

- `docs/reference/test-runs.md`: every earlier verified test run, with what was and was not checked
- `docs/reference/completed-phases.md`: goals, checklists and exit criteria of Phases 0 to 17
- `docs/reference/claude-md-changelog.md`: the §18 change log of this file

---

## 1. What we are building

A self-hosted personal life-management app that the owner (O) will use daily for a year or more. Version 0.1 covers **auth, a to-do/task manager, and an expense tracker**. Later modules might include a calendar, notes, a goals dashboard, and a public portfolio, so the architecture must make adding modules cheap.

**Quality bar:** a proper app O is happy to use every day, not a throwaway MVP. Scope is deliberately small so it can be finished _well_ in about 5 days.

### v0.1 scope

> The public launch (Sprint 2, Phase 19) is **v1.0.0** (`package.json`, Settings › About). The v0.1 headings here describe the first build's scope and are kept as history. Since Sprint 2, billing (Free and Premium through Razorpay, `docs/specs/going-public.md`) is in scope; it is no longer a non-goal (O, 2026-12-02).

1. **Auth**: sign up, sign in, sign out, sessions, protected routes (§5).
2. **To-do tracker**: the main deliverable, specified in §6.
3. **Expense tracker**: income, EMIs and loans, expenses and investments with a monthly and yearly summary, modelled on O's Google Sheet. Specified in `docs/specs/expenses.md`; built in Phase 7 (§7).
4. **Journal** (added at O's request, 2026-11-12): one private page per day with plain facts about the day from Tasks and Expenses, an optional mood and a day picker. Specified in `docs/specs/journal.md`; built in Phase 11.

### Non-goals for v0.1 (do not build, even if tempting)

Social features, blogs (posting journal entries publicly is parked in `docs/ideas.md`), public profile or portfolio (the one public page about Ledge itself, `/welcome`, was built at O's request on 2026-11-21), calendar sync, email notifications, push notifications other than task reminders (O asked for reminders on his phone on 2026-11-23, `docs/specs/reminders.md`), native mobile app, real-time collaboration, AI features beyond voice capture and the goal planner (O chose Groq for voice on 2026-11-15, `docs/specs/voice.md`, and asked for the planner and multilingual voice on 2026-11-22, `docs/specs/planner.md`; the journal's AI ideas stay parked), file attachments, i18n, rich-text editor, team or shared workspaces, billing.

Park any new idea in `docs/ideas.md` instead of building it.

---

## 2. Working agreement (how Claude should work in this repo)

1. At the start of each session, read this file and `docs/decisions.md`, then check the status snapshot against the repo (§17.5).
2. **Plan before big changes.** List the files you will create or touch, then proceed. For a new feature or a large multi-file fix, O may run `/build-feature` (Opus plans, Sonnet `implementer` agents build, an Opus `reviewer` checks; `docs/guides/agentic-workflow.md`). Small fixes stay in one session.
3. Work in small, reviewable steps. Before saying a task is done, run `pnpm typecheck && pnpm lint && pnpm test` and report the result honestly.
4. **Do not invent library APIs.** Libraries move fast. Check the current official docs before using an API you are not sure about. Use the latest stable versions, pinned in `package.json`.
5. Do not add a dependency without saying why. Prefer fewer dependencies.
6. When something is ambiguous (especially anything beyond `docs/specs/expenses.md`), **ask**. Do not guess.
7. Do not expand scope. Anything not in §1 or §6 goes to `docs/ideas.md`.
8. When a decision is made or changed, append it to `docs/decisions.md` (date, decision, reason).
9. Keep `README.md` accurate: setup, env vars, run, deploy, backup and restore.
10. Never commit secrets. `.env` is gitignored; `.env.example` is committed and kept current.
11. **Keep this file true.** When something important to the project changes, update this file in the same change, following §17. Report what you changed in it when you finish.
12. Work phase by phase (§14). Do not start phase N+1 until phase N's exit criteria are met, except where §14 says otherwise.
13. **Keep the plain-English docs in step.** `docs/plain-english/` explains the project to a non-programmer, phase by phase, plus a glossary. Whenever you finish a phase or change anything those write-ups describe (a feature, a decision, a limit, a command, a setting), update the matching file in the same change. Write in short sentences and everyday words, explain each technical term the first time, say why as well as what, leave no detail out, and be honest about what is unfinished or unchecked. Rules and status table: `docs/plain-english/README.md`.

---

## 3. Tech stack (decided; do not swap without logging a reason)

| Concern                   | Choice                                                                                               | Why                                                                              |
| ------------------------- | ---------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| Framework                 | **Next.js** (App Router) + **TypeScript (strict)**                                                   | Same stack as O's other projects, so this doubles as practice                    |
| Styling                   | **Tailwind CSS** + **shadcn/ui** (Radix primitives)                                                  | Fast, accessible, easy to restyle                                                |
| Database                  | **PostgreSQL**                                                                                       | Reliable, and works with pgvector later                                          |
| ORM / migrations          | **Drizzle ORM** + drizzle-kit                                                                        | Typed, SQL-close, light                                                          |
| Auth                      | **Better Auth** (email and password, DB sessions)                                                    | Do not hand-roll auth                                                            |
| Validation                | **Zod** at every boundary                                                                            | One schema for client and server                                                 |
| Data fetching / mutations | Server Components + Server Actions; TanStack Query only where optimistic client state needs it       | Keep it simple                                                                   |
| Dates                     | **date-fns** + **chrono-node** (natural-language dates)                                              | Avoid hand-written date math                                                     |
| Drag and drop             | **dnd-kit**                                                                                          | Accessible reordering                                                            |
| Command palette           | **cmdk**                                                                                             | Standard                                                                         |
| Sheets, motion, numbers   | **Base UI** Drawer (swipe sheets), **Motion** (enter/exit, layout), **NumberFlow** (rolling figures) | From Emil Kowalski's curated list (2026-11-11); Radix stays for other primitives |
| Ordering                  | **fractional-indexing** (string `position` column)                                                   | Reorder without rewriting rows                                                   |
| Tests                     | **Vitest** (unit and integration), **Playwright** (3 to 5 critical flows)                            |                                                                                  |
| Package manager           | **pnpm**                                                                                             |                                                                                  |
| Deploy                    | **Docker Compose** on the home server, exposed via **Cloudflare Tunnel or Tailscale**                | Cookies need HTTPS                                                               |

Next.js and Better Auth APIs change between versions. **Verify against current docs before writing code.**

**Versions in use** (recorded 2026-11-10; update on any major bump): Node 26.2.0, pnpm 12.18.0, Next.js 16.4.5, React 19.3.0, TypeScript 5.9.3, Tailwind 4.3.5, shadcn CLI 4.23.0 (style `radix-nova`, Radix primitives, `cn` package for class merging), Better Auth 1.7.18, Drizzle ORM 0.45.4 + drizzle-kit 0.31.11, `pg` 8.23.1, Zod 4.6.7, date-fns 4.4.0, fractional-indexing 4.0.0, dnd-kit core 6.3.1 + sortable 10.0.0, cmdk 1.1.1, Base UI 1.9.0 (`@base-ui/react`, Drawer only), Motion 14.6.0, NumberFlow 0.6.2 (`@number-flow/react`), Vitest 5.1.0, Playwright 1.65.0, PostgreSQL 18.

**Next.js 16 notes** (verified in `node_modules/next/dist/docs/`; `AGENTS.md` says to read them before writing Next code): `middleware` is now `proxy` (`src/proxy.ts`); `LayoutProps<"/">` types come from `next typegen`, which `pnpm typecheck` runs first; Cache Components is off (see `docs/decisions.md`).

---

## 4. Project structure

```
.env.example  .gitignore  README.md  CLAUDE.md  AGENTS.md (Next.js agent notes)  PRODUCT.md (product brief for the impeccable design skill)
package.json  pnpm-workspace.yaml  .npmrc  next.config.ts  eslint.config.mjs  .prettierrc.json
vitest.config.mts  playwright.config.ts  drizzle.config.ts  components.json
docker-compose.yml  docker-compose.dev.yml   # prod-like db / dev-only DB port override
Dockerfile  .dockerignore  .gitattributes    # multi-stage image: base, deps, builder, migrator, runner, backup (postgres + age)
.env.production.example                      # the server's settings template (compose reads .env)
.github/                                     # workflows/ci.yml (typecheck, lint, format:check, test against Postgres 18), dependabot.yml, PR and issue templates
scripts/                                     # seed.ts, backup.sh (nightly dump), restore.sh, deploy.sh (one-command server update)
src/
  proxy.ts                  # optimistic cookie redirect only (not real auth); lets sw.js, offline.html, manifest, icons, /welcome, /install and /site/ through; signed-out / shows /welcome
  hooks/                    # shared React hooks (shadcn)
  app/                      # routes (App Router)
    (auth)/sign-in, sign-up, forgot-password, reset-password   # Google button and reset flow: docs/specs/auth-google-reset.md
    (site)/                 # public pages (no sign-in): layout.tsx (site.css, Instrument Serif), welcome (signed-out visitors see it at /), install (how to add Ledge to a home screen); design briefs: docs/design/prompts/site-redesign.md, site-install.md
    (app)/                  # authenticated shell (sidebar + content); page.tsx is Home at / (sign-in lands here; docs/design/new-design.md screens 1a, 1e)
      inbox, today, upcoming, completed, all
      (tasks)/              # route group: shared Tasks header; tasks (Overview), today, upcoming, all, completed, lists/[listId], search
      inbox                 # redirects to /tasks (Inbox became the General list)
      expenses/             # layout (tabs + period picker), page (summary), income, emis, spending, investments (§7); loading.tsx skeleton in each
      journal/              # one page per day (?d=), loading.tsx skeleton; see docs/specs/journal.md
      wrapped/                # Ledge Wrapped, the year in review story (?y=); loading.tsx skeleton (Phase 18)
      settings/               # layout (settings column), page (phone home / desktop Account), account, security, appearance, money (salary cycle), voice, journal-lock, tasks, notifications, feedback, export, delete, about; loading.tsx skeletons (screens 9a to 9p)
      plan/                   # redirects to /plans/new (the old one-page planner)
      plans/                  # Plans module (docs/specs/plans-module.md, redesign: docs/specs/plans-redesign.md): home, new/ (?goal= prefills), [id] (plan page), [id]/setup (draft steps and review), [id]/more (Add more tasks); loading.tsx skeletons
    api/journal/lock        # removes the journal unlock (sendBeacon when the page is hidden)
    api/voice/transcribe, api/voice/understand  # voice capture: audio to words, words to a plan (docs/specs/voice.md)
    api/avatar              # your own profile photo (bytes from user_avatars)
    api/reminders/[taskId]/done, snooze, api/reminders/subscription   # the service worker's calls (session, origin and ownership checked; outside the proxy so they answer 401, not a redirect)
    api/reminders/bill/[entryId]/paid, snooze   # bill and EMI reminder actions (same checks; Phase 18)
    api/health, api/export  # health check; export/expense-breakdown and export/cash-flow (PDF reports); export/everything (JSON) and export/tasks (CSV)
  modules/
    auth/                   # sign-in/up, forgot and reset forms, Google button, oauth-errors.ts, reset-email.ts (pure, tested), Zod schemas (client side of auth)
    todos/                  # components/ (list screen, views, task row, drawer, quick add, drag board, Trash, palette, shortcuts), actions/ (server actions), schema.ts (Zod), view-logic.ts, day-views.ts, view-settings.ts (pure, tested)
    expenses/               # components/ (tab bar and period picker, pending state, transaction launcher, summary sections, cash-flow chart, entries overview, toolbar and list, entry sheet and its fields, money-flow, skeletons), actions.ts, schema.ts (Zod), categories.ts, category-icons.ts, periods.ts, summary.ts, entries-logic.ts, emi-series.ts, context.ts (pure maths tested), report-pdf.ts and reports.ts (PDF reports); salary cycle (docs/specs/salary-cycle.md): salary-cycle.ts and cycle-text.ts (pure, tested), money-period.ts (server: range, label and totals for month or cycle view), cycle-schema.ts, cycle-actions.ts, components/count-by-switch.tsx and salary-cycle-sheet.tsx; see docs/specs/expenses.md
    site/                   # the public site (redesign 2026-12-03): site.css (scoped under .lg; drawn at 0.8 scale on laptops), content.ts (all copy, links, prices, FAQ, install steps), components/ (site-page and install-page, nav, footer with the typed "Ledge." word, tour, pricing cards with the Monthly / Yearly switch, capture demo using the real quick-add parser, status bar over phone pictures, flow-dither (the sign-in pages' moving, pointer-following dots), Before/With, FAQ list, install steps, dither canvas, icons, scroll reveals in site-motion.tsx, theme-switch.tsx (the nav's sun and moon button), themed-shot.tsx (light or dark app picture)), share-meta.ts (link previews: Open Graph and X cards with public/site/share.png); follows the app's theme (next-themes `.dark`; dark tokens in site.css); app pictures in public/site/ (each with a `-dark.png` twin) come from `SITE_SHOTS=1 pnpm exec playwright test tests/e2e/site-shots.spec.ts --project=desktop` (before 5 pm IST); install pictures are O's real phone screenshots in public/site/install/ (2026-12-09), with an orange ring where to tap
    home/                   # hints.ts (greeting, task sentence; pure, tested), home-actions.tsx (Add a task, Log a transaction, Jump to anything)
    feedback/               # Settings › Send feedback: feedback-email.ts (Zod schema and the email; pure, tested), actions.ts (emails OWNER_EMAIL with Reply-To, five a day via src/server/feedback-limit.ts), components/feedback-form.tsx
    account/                # Settings: actions.ts (preferences, name, photo, devices, Google, delete, set password), schema.ts, sections.ts, avatar.ts and devices.ts (pure, tested), settings-data.ts, account-content.tsx, ai-usage-card.tsx, components/ (ui.tsx building blocks, settings nav and phone home, one file per section, crop sheet, password fields, skeleton)
    planner/                # Plans module (docs/specs/plans-module.md, docs/specs/plans-redesign.md): plan-status.ts (health, week, Up next, load, streak, timeline), plan-edit.ts, change.ts (Ask Ledge to change), goal-hint.ts, plan-page.ts (pure, tested), components/shared/ (timeline, status pill, Ask Ledge chips), schema.ts, json-schema.ts, prompt.ts, resolve.ts, fake.ts, estimate.ts, resources.ts, reschedule.ts, phase-label.ts, plan-view.ts (pure, tested), actions.ts (drafts, questions, follow-ups, make, review, add all or nothing, undo, more tasks, rename, status, reschedule, delete, resources), components/ (plans/: home and plan page, flow/: new-plan steps, review/: cards and list)
    voice/                  # voice capture: schema.ts (Zod), json-schema.ts (Groq strict schema), prompt.ts, resolve.ts, fake.ts, languages.ts (pure, tested), actions.ts (save and Undo), components/ (voice sheet, review cards, recorder, hold-to-talk, mic button)
    reminders/              # task reminders (docs/specs/reminders.md): schema.ts (Zod, push-host allowlist), reminder-time.ts (moments, quiet hours, round keys; pure, tested), push-support.ts (browser checks; pure, tested), notification-actions.ts (subscribe, devices, test, settings), components/ (this-device switch, device list)
    journal/                # components/ (day control, journal day: facts, mood, autosaving page; journal-lock: lock screens and auto-lock; pin-pad; journal-lock-settings), actions.ts, lock-actions.ts (turn on or off, unlock by PIN or password, reset, change, lock again), schema.ts (Zod), limits.ts, day-facts.ts and calendar.ts (pure, tested); see docs/specs/journal.md
    wrapped/                # Ledge Wrapped (Phase 18): cards.ts, streak.ts, home-window.ts, share-image.ts (pure, tested), actions.ts (dismiss), components/ (story, card views, share card, Home card)
  server/
    db/ (client, schema/, migrations)   # schema/auth.ts is generated by the Better Auth CLI
    auth.ts                 # Better Auth config (email and password, Google, reset email, linking)
    email.ts                # sendEmail(): Resend over fetch, or an in-memory outbox in development and tests
    env.ts                  # Zod-validated environment
    session.ts              # getSession() / requireUser() helpers
    version.ts              # APP_VERSION from package.json (Settings › About)
    user-defaults.ts        # ensureUserDefaults(): settings row + General (the default list, stored as the inbox), run on sign-up
    journal-lock.ts         # journal lock: scrypt PIN hash, signed unlock cookie tied to the sign-in, escalating pauses, password check
    groq.ts, voice.ts, voice-limit.ts   # Groq client (fetch + Zod), voice service (context, fake mode), per-user voice rate limit
    planner.ts              # planner service: key and rate limit (shared with voice), context, Groq or fake, resolve, usage recorded
    ai-prices.ts            # Groq prices (checked 2026-11-23) over src/lib/ai-cost.ts; usage rows in data/ai-usage.ts
    push.ts                 # Web Push sender over `web-push` (VAPID, TTL 1 h, prunes dead subscriptions)
    reminders.ts, reminder-route.ts   # the 30-second reminder tick (claims so nothing sends twice, late and quiet rules, snooze), started from src/instrumentation.ts; shared checks for the reminder routes
    day-reminders.ts        # the tick's grouped morning and evening nudges for date-only tasks and the bill and EMI reminders (Phase 18; data in data/day-nudges.ts, data/bill-reminders.ts)
    data/plan-page.ts       # a plan's own list as its page (active plans only), streak rounds, cut count
    action-guard.ts         # guarded(): requireUser + Zod + typed result + revalidate, shared by todo and expense actions
    data/                   # data functions (lists, views, settings, finance, journal, trash, sign-in-methods, avatars, devices, reminders; tasks/ and plans/ are folders split by concern, re-exported from their index.ts): every one takes userId
  components/
    ui/                     # shadcn primitives
    shell/                  # app sidebar, empty state, theme toggle, sign out, phone tab bar and its filled icons (tab-icons.tsx)
    dash/                   # dashboard look (docs/design/dashboard-design.md): StatTile, DeltaPill, DashButton, Sheet (Base UI Drawer); tokens under .dash in globals.css
  config/
    app.ts                  # app name, defaults
    modules.ts              # module registry (nav items, routes, icons)
  lib/                      # shared utils: dates.ts (floating dates), money.ts (integer paise), ordering.ts (fractional index), pdf.ts (tiny PDF writer), result.ts, utils.ts
docs/                       # map of everything: docs/README.md
  decisions.md  ideas.md    # decision log (append only); parked ideas and roadmap
  specs/                    # one spec per feature, each opening with a Status line (expenses, journal, voice, voice-multilingual, pwa, planner (replaced), plans-module, plans-redesign, reminders, salary-cycle, auth-google-reset; proposals: work, android-app)
  design/                   # new-design.md (O's Claude Design spec; wins), dashboard-design.md ("dashboard cards"), prompts/ (Claude Design briefs), screens/ (exported screens, kept as exported)
  guides/                   # deploy.md (home server with Cloudflare Tunnel), agentic-workflow.md (big features with agents)
  reference/                # history moved out of this file: completed-phases.md, test-runs.md, claude-md-changelog.md
  plain-english/            # layman write-up per phase + glossary (kept in step with the project, §2 item 13)
  brand/                    # logo: logo-prompt.md (brief), concepts.html (all four), logo.html (chosen B), usage.md (rules); SVGs in public/brand/, home-screen PNGs in public/icons/ (scripts/make-icons.py; src/app/manifest.ts lists them)
.agents/skills/             # third-party agent skills from `npx skills add` (skills-lock.json; Prettier ignores them)
.claude/agents/            # implementer.md (Sonnet: builds one work package), reviewer.md (Opus, read-only review)
.claude/skills/            # build-feature/ (the agentic workflow, docs/guides/agentic-workflow.md); svg-logo-designer (third party)
.claude/worktrees/         # agent worktrees, ignored by git, ESLint, TypeScript and Prettier
tests/ e2e/ (journal-pin.ts: PIN helper)  integration/  helpers/ (fast-users.ts, users.ts, action-session.ts: shared session and cookie stand-in for action tests)  setup/  stubs/
```

**Module registry:** every feature module registers itself in `src/config/modules.ts` (id, label, icon, route, enabled). The sidebar renders from this registry. Adding a module later should not require touching the shell.

**Skeleton note:** empty folders are kept in git with a `.gitkeep`. Delete the `.gitkeep` when a real file lands in that folder.

---

## 5. Auth spec

- Email and password sign-up and sign-in via Better Auth. Passwords hashed by the library; never store or log them.
- **Continue with Google** (O, 2026-11-23; a black button with Google's G **under** the email form, after an "or" rule; "Sign up with Google" on Create account; `docs/specs/auth-google-reset.md`): shown only when `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` are set. It follows `ALLOW_SIGNUP` (a `user.create.before` hook refuses new users when closed) and links to an existing account with the same email only when that email is verified; a completed password reset verifies it.
- **Forgot password**: a one-time link (60 minutes) emailed through Resend; the same answer whether or not the email exists; a reset ends every session. Without `RESEND_API_KEY` in production, Forgot password? is hidden. Accounts made with Google set a password in Settings › Security; the journal lock needs one.
- Password forms use `method="post"`, so a submit before hydration never puts a password in the URL.
- Sessions are server-side, in `httpOnly`, `secure`, `sameSite=lax` cookies. A signed session cookie cache (5 minutes) saves the database lookup on most requests (O's OK, 2026-11-13); signing out on another device can take up to 5 minutes to apply here.
- Env flag `ALLOW_SIGNUP=true|false`. O will create his account, then set it to `false` on the server.
- Rate-limit sign-in and sign-up attempts.
- Minimum password length 10; show clear errors; no account-enumeration hints.
- On first sign-up, create: `user_settings` row (defaults below) and the default list, **General** (stored with `is_inbox`; it was called Inbox until 2026-11-11).
- Sign out clears the session. Settings › Sign-in & security (2026-11-23) lists the signed-in devices: sign out one, or everywhere else (this device stays); other devices notice within the 5-minute cookie cache. Change password there signs out other devices by default. Delete account needs the typed phrase and the password, or for an account with only Google a Google sign-in in the last 10 minutes.
- Better Auth owns its tables (`user`, `session`, `account`, `verification`). **Generate them with its CLI; do not hand-write them.**
- **Authorization rule (critical):** every data function in `src/server` and every server action takes the authenticated `userId` and filters by it. **Never trust an id from the client without checking ownership.** Do not rely only on middleware or a proxy for protection; call `requireUser()` in every action and data function.
- Write an integration test proving user B cannot read, update, or delete user A's lists or tasks.

---

## 6. To-do tracker spec

The reference points are Todoist, Things, TickTick, and Notion tasks: fast capture, clear views, keyboard-first, calm UI. Priorities: **P0 = must ship v0.1, P1 = should ship v0.1 if time allows, P2 = later (do not build now).**

### 6.1 Core objects

- **Task**: title, notes, priority, due date and optional time, subtasks, recurrence, list.
- **List**: a named container (color, emoji icon, description). Every user has an undeletable default list, **General** (formerly Inbox). A list may have an optional `target_date` and description; **this is how goals are modeled in v0.1** (for example the list "Open source", "Freelance").
- ~~Section~~ and ~~Tag~~: removed at O's request (2026-11-11) to keep the app simple. Their tables stay in the database, unused; do not rebuild without asking.

### 6.2 Features

**Capture**

- P0: Quick-add input always reachable (button and `q` shortcut). Enter creates the task, and the field stays open for the next one. On `/expenses` screens the round button is "Log a transaction" instead (O, 2026-11-11); `q` still opens task quick add there.
- P0: Inline add at the bottom of any list and view.
- P1: **Natural-language parsing** in quick-add: "pay rent tomorrow 5pm #home p1". Date and time via chrono-node, `#list`, `p1` to `p3` (p1 = high, p2 = medium, p3 = low). Show parsed tokens as removable chips before submit.

**Task fields and detail**

- P0: Title (1 to 500 chars), notes (plain text or basic markdown rendering), priority (none, low, medium, high), due date, optional due time, list.
- P0: Complete and uncomplete with a checkbox. Completing sets `completed_at`.
- P0: Click a task to open a **detail drawer** (right side on desktop, full-screen sheet on mobile) with all fields editable. Autosave on blur, no Save button. The URL reflects the open task (`?task=<id>`).
- P0: **Subtasks**, one level deep only (enforce in code and DB constraint). Progress "2/5" shown on the parent. Completing all subtasks does NOT auto-complete the parent.
- P1: Duplicate task (built 2026-11-15, copies subtasks). Move task to another list.
- P1: Task count and "completed this week" in the Today header.

**Lists**

- P0: Create, rename, recolor, reorder, archive, and delete lists. Deleting a list with tasks requires confirmation and moves tasks to Trash.
- P1: List progress bar (done and total).

**Views (sidebar)**

- P0: **Overview** (the Tasks home: due today, overdue, next 7 days, done this week, lists with progress; it replaced Inbox on 2026-11-11), **Today** (overdue block first, then today, sorted by time then priority), **Upcoming** (next 14 days grouped by day, with undated tasks excluded), **All tasks**, **Completed** (grouped by completion day), each **List**, each **Tag**.
- P0: **List view** (default) for every list.
- ~~P1: Board view per list~~ Built, then removed at O's request (2026-11-11): not useful enough. Do not rebuild without asking.
- P1: **Search** (title and notes) via Postgres full-text search, reachable with `/`. Since 2026-11-11 it also searches Expense Tracker entries (O's request) and lives at the app level, not inside Tasks.
- P2: Calendar (week and month) view. Do not build.

**Organization**

- P0: Manual ordering by drag and drop in list view (fractional-index `position`).
- P0: Sort options: manual, due date, priority, created. Group by: none, due date, priority. Filter: priority, has due date, show or hide completed. Store these per list in `lists.view_settings` (jsonb).
- P1: Bulk select (shift-click or checkbox mode) with bulk complete, move, set date, delete.
- P2: Saved filters, custom views.

**Dates, reminders, recurrence**

- P0: Date picker with quick options (Today, Tomorrow, Next week, No date) and a typed-date field.
- P0: Overdue tasks are visually distinct (color and label, never color alone).
- P1: **Recurring tasks**: daily, weekly (choose weekdays), monthly, yearly, "every N days/weeks/months". Two modes: `fixed` (next date follows the schedule) and `after_completion` (next date counts from completion). On completing a recurring task: insert a completed snapshot (`status=done`, `recurrence_origin_id` points to the original) and advance the original's due date. A repeat can have an optional end date (`recurrence_until`, added 2026-11-13 at O's request: Never, After 1 week, 1 month or 3 months, or a date): once the next date would pass it, ticking the task finishes it like a normal task. Frequent repeats (every day, every 2 to 6 days, or weekly on two or more days) are routines (O, 2026-11-22): Today keeps them in a Repeating card under the day's tasks ("2 of 3 done", folding to one line when all are done), and Upcoming lists each once in a Repeating card at the top instead of on every day. Weekly, monthly and yearly repeats stay on their day, with each later date of a `fixed` one as a read-only preview. A repeat can be ticked only on its day or once it is late, never ahead; unticking its finished copy undoes that round.
- P1: **Reminders** (O, 2026-11-23; `docs/specs/reminders.md`, Phase 16): one per task (at due time, 5 min to 1 day before, or a custom time), sent as Web Push notifications to every device where reminders are on, even with Ledge closed. Date-only tasks remind at a morning time (09:00). A Settings default applies to new tasks with a time; repeating tasks remind every round; optional quiet hours hold them. Notifications open the task; Done and Snooze 10 min on Android and desktop. iPhone needs Ledge on the Home Screen (iOS 16.4+). Needs the VAPID keys.

**Safety and ergonomics**

- P0: **Undo toast** (6 seconds, docs/design/new-design.md §1) after complete, delete, and move. Quick add confirms in the sheet itself, with Undo.
- P0: Delete moves to **Trash** (soft delete, `deleted_at`). A Trash view allows restore or delete forever. Auto-purge after 30 days via a scheduled job or on-load cleanup.
- P0: Optimistic UI for toggling complete, reordering, and inline edits, with rollback and a toast on failure.
- P1: **Export** all data as JSON and tasks as CSV (Settings). O will keep a year of data and should be able to leave at any time. Built 2026-11-15 (`/api/export/everything`, `/api/export/tasks`).
- P1: Delete account (with a typed confirmation) removes all data. Built 2026-11-15: type "delete my ledge"; cascades remove everything. Since 2026-11-23 it also needs the password (or a fresh Google sign-in for an account without one).

**Keyboard and command palette**

- P0: `Cmd/Ctrl+K` command palette (jump to a page or list; run actions). `?` opens the shortcuts help.
- P0: `q` quick add, `/` search, `j`/`k` or arrow keys move selection, `Enter` open detail, `x` toggle complete, `e` edit title, `Esc` close drawer or dialog.
- P1: `d` set due date, `p` set priority, `g` then `i`, `t`, or `u` go to Overview, Today, or Upcoming.
- P1: In inline edit, `Enter` creates a new task below, `Tab` makes it a subtask, `Shift+Tab` outdents.

### 6.3 Data model (reference; adapt in Drizzle)

All tables have `id` (uuid), `created_at`, `updated_at`. All user-owned tables have `user_id` (indexed, FK, cascade delete).

- `user_settings`: `user_id` (pk), `timezone` (default `Asia/Kolkata`), `week_starts_on` (default Monday), `theme` (system/light/dark), `currency` (default `INR`), `locale` (default `en-IN`)
- `lists`: `name`, `color`, `icon` (emoji), `description`, `target_date` (nullable), `is_inbox`, `is_archived`, `position`, `view_mode` (`list`|`board`), `view_settings` (jsonb)
- `sections`: `list_id`, `name`, `position` (unused since 2026-11-11; kept so nothing is deleted)
- `tasks`: `list_id` (not null), `section_id` (nullable), `parent_id` (nullable, max depth 1), `title`, `notes`, `status` (`open`|`done`), `priority` (0 to 3), `due_date` (date, nullable), `due_time` (time, nullable; both are "floating" and interpreted in the user's timezone, which avoids DST bugs), `recurrence_rule` (text, RRULE subset, nullable), `recurrence_mode` (`fixed`|`after_completion`), `recurrence_until` (date, nullable, only with a rule), `recurrence_origin_id` (nullable), `completed_at`, `position` (text, fractional index), `deleted_at`, `search` (generated tsvector over title and notes)
- `tags`, `task_tags`: unused since 2026-11-11 (tags were removed); kept so nothing is deleted

Indexes: `(user_id, list_id, position)`, `(user_id, due_date)` where not deleted and open, GIN on `search`, `(user_id, completed_at)`.

---

## 7. Expense tracker (built in Phase 7)

Full spec: **`docs/specs/expenses.md`**. In short:

- One **Expenses** entry in the sidebar; inside it tabs **Summary · Income · EMIs & loans · Expenses · Investments**, and a month or year picker kept in the URL (`?y=&m=`).
- Money is stored as **integer minor units** (paise for INR), never floats. `src/lib/money.ts` formats, parses and does percentages with integer maths. Currency and locale come from `user_settings`.
- One table, `finance_entries` (`kind` + kind-specific nullable columns, CHECK constraints), soft delete through the same Trash as tasks. Fixed category lists live in `src/modules/expenses/categories.ts` (custom categories are parked in `docs/ideas.md`).
- Summary maths (net savings, savings rate, EMIs counted by due date) is pure code in `summary.ts`, unit tested; every data function takes `userId`; ownership is integration-tested.
- Anything beyond the spec (budgets, import, recurring entries, custom categories) goes to `docs/ideas.md` first; ask O before building it.

---

## 8. UI and UX guidelines

- **Feel:** calm, fast, minimal; closer to Linear, Notion, or Things than to a busy dashboard. Content first, chrome second.
- **Layout:** (docs/design/new-design.md §3, draft, O 2026-11-15; sidebar and tab bar reworked O 2026-12-02) light sidebar from tablet width up, an edge-to-edge see-through tab bar with a blur on the bottom of phones (Home, then up to three pinned modules: Tasks, Money, Journal, then Search (money-first sprint, O 2026-12-01); Trash and Settings are tiles on Home, the header Search button shows on phones, Theme and Sign out are in Settings; the lists sit in a Lists menu on the phone Tasks header), task details as a sheet over the page from the right (blurred behind, never docked). Sidebar: Home, Tasks, Expense Tracker and Journal in one short list, a line, then the views of the module you are in (Tasks: its views, Plans and your lists; Expense Tracker: its tabs; nothing on Home or Journal), a line, then Search (Ctrl K), Trash, Settings and the account. One round orange + button: above the tab bar on the right on phones, bottom right with a mouse. Log a transaction on Expense Tracker pages, Add a task elsewhere; on Journal, Search and Trash it shows on phones only. Settings has no tab bar and no + on phones (O, 2026-11-23): a settings home with "‹ Home", and each section its own screen with "‹ Settings"; with a mouse a settings column beside the content. Home is the landing page (`/`): greeting, task sentence, Add a task and Log a transaction (opens the sheet in place; `t` on Home), one live hint per module. Plans lives inside Tasks (O, 2026-11-26, screens 10q to 10t): the first line of the sidebar's Tasks section, the Plans section of the phone Tasks Overview and a Plans button in its header, plan lists first under Lists, and Plan as a third type in the + sheet; the + button hides inside the new-plan flow and review.
- **Design tokens** as CSS variables (colors, radius, spacing). 4/8px spacing scale. No colour emojis anywhere: minimal line icons only (docs/design/dashboard-design.md §8). Three typefaces with clear jobs (Phase 8): Geist for body text, Bricolage Grotesque for page titles and big figures, IBM Plex Mono for money, dates and column heads. Light and dark themes, dark by default (O, 2026-12-07), with System and Light in Settings.
- **Responsive:** mobile-first. Tap targets at least 44px. Usable one-handed on a phone, since O will use it on his phone daily.
- **Accessibility:** WCAG AA contrast, visible focus rings, full keyboard operation, ARIA for drag and drop (dnd-kit keyboard sensor), respect `prefers-reduced-motion`. Never convey state by color alone.
- **States:** every view has a designed empty state (one sentence and one action), skeleton loaders (no layout shift), and friendly error states.
- **Motion:** subtle (150 to 200ms): completion check, drawer slide, list reorder. No decorative animation. A ticked task keeps its tick and strike-through for half a second, then fades and folds away while the rows below glide up (O, 2026-11-16). Switching light and dark spreads the new colours from the clicked button in a circle (View Transitions, `src/lib/theme-transition.ts`; instant with reduced motion; O, 2026-11-23).
- **Copy:** short, plain, human. Sentence case.
- **Dashboard look:** the whole expense tracker (Summary and the four entry tabs) uses the second design language in `docs/design/dashboard-design.md` (white rounded cards, grey wells, one orange, sheets, chips, skeletons, motion rules in its §9). Other screens move to it only when O asks (rollout is in that file); do not mix it with the Phase 8 look inside one card.

---

## 9. Code conventions

- TypeScript strict. No `any` (use `unknown` and narrow). No non-null assertions without a comment.
- Validate all external input (forms, actions, route params, query strings) with Zod. Share schemas between client and server.
- Server-only code lives in `src/server` and `*.server.ts` with `import "server-only"`.
- Prefer Server Components. Add `"use client"` only for interactivity.
- Server Actions return a typed result (`{ ok: true, data } | { ok: false, error }`); do not throw for expected failures.
- Timestamps are `timestamptz` in UTC. Due dates and times are floating (see §6.3). Convert using the user's `timezone` setting. Never use `new Date()` string parsing for user dates.
- IDs are UUIDs. Never expose sequential ids.
- Small files, small functions, named exports. Colocate tests as `*.test.ts`.
- Commits follow **Conventional Commits** (`feat:`, `fix:`, `chore:`, `docs:`, `test:`, `refactor:`). One logical change per commit. **No `Co-Authored-By` or other attribution lines** in commit messages (O's explicit preference).
- **No pull request for small changes** (O, 2026-12-01: he is the only developer and reviewer). Run `pnpm typecheck && pnpm lint && pnpm test`, then commit to `main` and push. Open a PR only for a big change where one is needed (for example a `/build-feature` run).
- Lint and format with ESLint and Prettier (or Biome if chosen; log it in `docs/decisions.md`).

---

## 10. Commands

```
pnpm dev               # run locally
pnpm build && pnpm start
pnpm typecheck         # next typegen && tsc --noEmit
pnpm lint
pnpm format            # prettier --write . (format:check to verify)
pnpm test              # vitest (needs the dev DB: pnpm db:up)
pnpm test:e2e          # playwright (desktop and phone projects, axe audit): own DB (ledge_e2e), server on port 3100, installed Chrome; needs `pnpm db:up`
pnpm db:up             # start Postgres on 127.0.0.1:5433 (compose + dev override)
pnpm db:generate       # drizzle-kit generate migration
pnpm db:migrate        # apply migrations
pnpm db:studio         # drizzle studio
pnpm db:seed           # demo user demo@ledge.test with sample data (dev only; refuses in production)
docker compose up -d --build   # prod stack: db, migrate (one-shot), app, backup; add `--profile tunnel` for cloudflared (docs/guides/deploy.md)
sh scripts/restore.sh <backup.sql.gz> [--live]   # restore a backup (scratch database by default)
sh scripts/deploy.sh [--skip-backup]   # on the server: backup, git pull --ff-only, rebuild, health check, prune
```

Add a `db:seed` script that creates a demo user with realistic lists, subtasks, and overdue and recurring tasks, so every view can be checked quickly. **Seed must refuse to run when `NODE_ENV=production`.**

_Commands listed above are the intended set. Mark any not yet working as "(not yet wired)" until its phase lands, and keep this list equal to the real `package.json` scripts (§17)._

---

## 11. Environment variables (`.env.example` must list all of these)

```
DATABASE_URL=postgres://user:pass@localhost:5432/ledge
BETTER_AUTH_SECRET=             # long random string
BETTER_AUTH_URL=http://localhost:3000
ALLOW_SIGNUP=true
TZ=Asia/Kolkata
CLIENT_IP_HEADER=               # optional: cf-connecting-ip behind Cloudflare Tunnel
GOOGLE_CLIENT_ID=               # optional, with GOOGLE_CLIENT_SECRET: Continue with Google
GOOGLE_CLIENT_SECRET=
RESEND_API_KEY=                 # optional, with EMAIL_FROM: password-reset emails (dev without it: printed in the console)
EMAIL_FROM=
GROQ_API_KEY=                   # optional: turns voice capture on (docs/specs/voice.md)
VOICE_FAKE=                     # optional: 1 = answer voice from built-in rules, no Groq (tests, trials)
# GROQ_TRANSCRIBE_MODEL, GROQ_PARSE_MODEL, VOICE_DAILY_LIMIT (default 30 a day): optional overrides
VAPID_PUBLIC_KEY=               # optional, all three or none: task reminders as push notifications (docs/specs/reminders.md); `pnpm push:keys` makes a pair
VAPID_PRIVATE_KEY=
VAPID_SUBJECT=                  # mailto: or https: contact for the push services
OWNER_EMAIL=                    # optional: this account has no monthly limits and sees /admin
RAZORPAY_KEY_ID=                # optional, all four or none: Premium through Razorpay (docs/specs/going-public.md); without them nobody has limits
RAZORPAY_KEY_SECRET=
RAZORPAY_WEBHOOK_SECRET=
RAZORPAY_PLAN_ID=
RAZORPAY_PLAN_ID_YEARLY=        # optional: the ₹799 yearly plan; without it only monthly is offered
```

The server uses `.env.production.example` (adds `TUNNEL_TOKEN`, `BACKUP_UID`, `BACKUP_GID`, optional `BACKUP_AT`, `APP_PORT`, optional `BACKUP_AGE_RECIPIENT` to encrypt backups with `age`); compose builds `DATABASE_URL` itself.

Also listed in `.env.example` for the Postgres container: `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` (must match `DATABASE_URL`). Local `DATABASE_URL` uses port 5433. Tests use `TEST_DATABASE_URL` if set, else `ledge_test` on the same server.

---

## 12. Deployment, backup, security

**Deploy (home server)** (decided 2026-11-11: **Cloudflare Tunnel**; step-by-step guide: `docs/guides/deploy.md`)

- Multi-stage `Dockerfile` (stages base, deps, builder, migrator, runner) using Next.js standalone output; the runner is `node:26-alpine` as the non-root user `ledge`.
- `docker-compose.yml`: `db` (Postgres 18, named volume, healthcheck, port **not** published), `migrate` (one-shot, `service_completed_successfully` before `app` and `backup`), `app` (port bound to `127.0.0.1` only), `cloudflared` (profile `tunnel`, `TUNNEL_TOKEN`; only for a machine without its own tunnel), `backup` (sidecar, nightly).
- Expose via Cloudflare Tunnel, never by opening router ports. HTTPS is required because cookies are `secure`. O's home server already runs a Cloudflare tunnel for other sites; Ledge is one more route on it (one tunnel per machine), with service URL `http://localhost:3000` if cloudflared is a system service or `http://app:3000` if it is a container joined to `ledge_default` (guide step 6). The bundled `cloudflared` service also uses `http://app:3000`. Rate limits read the visitor address from `CLIENT_IP_HEADER` (`cf-connecting-ip`), which is safe only because the app port is not reachable except through the tunnel.
- `GET /api/health` returns 200 only if the DB is reachable (503 otherwise); it is public and uncached.
- Migrations run as the one-shot `migrate` service on every `docker compose up`, never on web requests.
- Security headers are set in `next.config.ts` (CSP with `'unsafe-inline'` scripts because Next inlines small scripts, `nosniff`, `Referrer-Policy`, `X-Frame-Options`, COOP, Permissions-Policy, HSTS in production).

**Backup**

- `scripts/backup.sh` (run by the `backup` container): `pg_dump` plain SQL, gzip, dated filename, verified (`gzip -t`, minimum size), into `./backups/daily` (newest 14 kept) and, on Sundays, `./backups/weekly` (newest 8 kept). Runs at 21:00 UTC (02:30 IST) and once at first start.
- Copy dumps **off the machine** (second disk, `rclone`, or a cloud bucket). A backup on the same disk is not a backup. Documented in the guide; **O sets it up** (the repo cannot know the destination).
- Restore: `scripts/restore.sh <file> [--live]` (README and guide). Tested on a development machine (scratch and live paths); O repeats the scratch restore once on the server.

**Security checklist**

- Ownership check on every query (§5). Tested.
- Zod validation on every action and route.
- Security headers (CSP, `X-Content-Type-Options`, `Referrer-Policy`), and no secrets in client bundles (only `NEXT_PUBLIC_*` is public).
- Never log request bodies containing passwords or tokens.
- Rate-limit auth endpoints.
- Dependencies: `pnpm audit` before each deploy. Avoid abandoned packages.

---

## 13. Testing

- **Unit (Vitest):** natural-language parser, recurrence next-date logic, fractional ordering helpers, `money.ts`, date and timezone helpers (include DST and month-end cases).
- **Integration:** ownership and authorization tests; task and list CRUD against a real test database (not mocks).
- **E2E (Playwright), 3 to 5 flows:** sign up and sign in; quick-add a task and complete it with undo; create a list and drag-reorder; open a task in the drawer and edit; Today view shows overdue and today correctly.

---

## 14. Phases and build order (stop line: Sunday night)

This is the canonical plan. It expands the original suggested build order into phases with deliverables and exit criteria. Status markers: `[ ]` not started, `[~]` in progress, `[x]` done (add the date). Claude updates the markers and the status snapshot as work happens (§17).

**Phase gate:** a phase is done only when every deliverable is ticked, its exit criteria hold, the §15 definition of done is met, and `pnpm typecheck && pnpm lint && pnpm test` pass. Then set the next phase as current. If a phase reveals a spec problem, log it in `docs/decisions.md` and ask O; do not silently change scope.

**Stop line:** if it is Saturday evening and P0 is not done, drop all P1 work. If it is Sunday night, deploy what exists and freeze. After that, maintenance is capped at about 2 hours per week so the main plan is not starved. When the stop line triggers, record it in the status snapshot.

| #   | Phase                           | Status                        |
| --- | ------------------------------- | ----------------------------- |
| 0   | Scaffold                        | `[x]` done 2026-11-10         |
| 1   | Auth                            | `[x]` done 2026-11-10         |
| 2   | Data model                      | `[x]` done 2026-11-10         |
| 3   | Lists, tasks, tags CRUD (P0)    | `[x]` done 2026-11-10         |
| 4   | Views (P0)                      | `[x]` done 2026-11-10         |
| 5   | Safety (P0)                     | `[x]` done 2026-11-10         |
| 6   | Polish                          | `[x]` done 2026-11-10         |
| 7   | Expense tracker (§7)            | `[x]` done 2026-11-11         |
| 8   | Frontend redesign               | `[x]` done 2026-11-11         |
| 9   | Deploy and backup               | `[~]` built; O deploys        |
| 10  | P1 items (only if time remains) | `[~]`                         |
| 11  | Journal                         | `[~]` built; e2e passes       |
| 12  | Voice capture                   | `[~]` built; Groq untried     |
| 13  | Installable app (PWA)           | `[~]` built; phone untried    |
| 14  | Planner and multilingual voice  | `[~]` built; speech untried   |
| 15  | Plans module                    | `[~]` redesigned; e2e passing |
| 16  | Task reminders                  | `[~]` built; phone untried    |
| 17  | Salary cycle                    | `[~]` built; merged           |
| 18  | Money first (sprint 1)          | `[~]` merged; phone untried   |
| 19  | Going public (sprint 2)         | `[~]` live; e2e passes        |

**Phases 0 to 8** (scaffold, auth, data model, CRUD, views, safety, polish, expense tracker, frontend redesign) are done; their deliverables and exit criteria are in `docs/reference/completed-phases.md`. Read it when you need what a finished phase promised or how it was checked.

**Phases 9 to 17** are built; their goals, full checklists and exit criteria are in `docs/reference/completed-phases.md`. What is still open:

- **Phase 9 (Deploy and backup):** (O) Cloudflare Tunnel configured on the real server; HTTPS working
- **Phase 9 (Deploy and backup):** (O) Restore tested once on the server; O creates his account, then `ALLOW_SIGNUP=false`
- **Phase 10 (P1 items):** Bulk actions
- **Phase 10 (P1 items):** Remaining P1 items as chosen by O
- **Phase 11 (Journal):** the e2e specs pass (2026-12-09), except the phone tap-target check on `/journal`: the 14 dots for the last 14 days are 24 px on a phone. O to choose: larger dots in fewer days, a strip that scrolls, or accept 24 px (WCAG's minimum) as an exception to §8
- **Phase 12 (Voice capture):** 12.2 Eval set of 60+ real sentences run against Groq (needs O's key)
- **Phase 12 (Voice capture):** 12.5 Hardening: error states, docs and e2e spec written; the e2e spec passes with `VOICE_FAKE` (2026-12-09); real microphone and real Groq not yet tried
- **Phase 13 (Installable app):** (O) Installed and tried on his phone over the tunnel; offline page seen with the network off
- **Phase 14 (Goal planner and multilingual voice):** Real speech in Hindi, Telugu and the other languages, and the per-language eval (needs O's microphone and clips)
- **Phase 15 (Plans module):** Tried on a phone with the real Groq key (`planner.spec.ts` was rewritten for the redesign and passes, 2026-12-09)
- **Phase 16 (Task reminders):** (O) Tried on his phone over the tunnel: a real notification on Android (Done, Snooze) and on an installed iPhone; the server's `.env` needs the three VAPID keys
- **Phase 16 (Task reminders):** e2e spec
- **Phase 17 (Salary cycle):** Light mode, a real phone and an e2e spec
- **Phase 18 (Money first, `docs/specs/money-first-roadmap.md`):** real push on his phone (the white badge, one logo, Paid and Snooze, the morning and evening nudges); an `age` key on the server (`BACKUP_AGE_RECIPIENT`, guide §9.2a); then the next items in the roadmap's order (cloud server, payments, SMS forwarding and import, Share into Ledge, net worth, daily plan and habits, journal additions, Play Store)

- **Phase 19 (Going public, `docs/specs/going-public.md`):** live since 2026-12-10 (Razorpay approved, live keys, plans and webhook; a real ₹89 payment turned Premium on). Still open: Google branding verification (domain verified in Search Console 2026-12-10; retry after 24 hours), a restore test on the server, light mode (the axe audit now passes in light on the app screens), and payments from outside India (only Indian payments work; options in chat 2026-12-10)

### After the phases: O's roadmap (plan only, 2026-11-13)

Not phases yet; do not build any of it without a spec and O's go-ahead. Order: fix small bugs, deploy by hand (Phase 9), automatic deploys on push, then one at a time and each live before the next: glass redesign (looks only), smarter search (pgvector, then RAG; needs a model provider), a phone app sharing the same data (PWA first), and last open source plus public hosting. Details, options and risks: `docs/ideas.md` ("Roadmap after deployment"). **Voice capture** (hold + to speak tasks and expenses; Groq Whisper and a Groq language model, chosen by O on 2026-11-15) is now Phase 12 above.

---

## 15. Definition of done (every feature)

- Works on desktop and a phone-sized viewport, in light and dark mode.
- Fully operable by keyboard; focus order is sensible.
- Empty, loading, and error states exist.
- Inputs validated with Zod; ownership enforced.
- Unit or integration test for any non-trivial logic.
- `typecheck`, `lint`, and `test` pass.
- README or `docs/decisions.md` updated if behavior or setup changed.
- This file updated if anything in the §17 trigger table applies.
- `docs/plain-english/` updated for what changed (§2 item 13), in simple language, with nothing left out.

---

## 16. Open questions for O (answer when ready; Claude should not guess)

Format when answered: replace the question's status with `ANSWERED YYYY-MM-DD: <answer>`, then apply the answer everywhere it matters (§17).

1. Expense tracker spec (categories, accounts, budgets, recurring expenses, reports, import from bank or UPI exports?). **ANSWERED 2026-11-10:** O described it from his Google Sheet (tabs: summary, income, EMIs and loans, expenses, investments; month and year views); written up in `docs/specs/expenses.md` and built in Phase 7. Budgets, recurring entries, custom categories and import are parked in `docs/ideas.md`.
2. Domain or hostname for the home server, and Cloudflare Tunnel vs Tailscale. **PARTLY ANSWERED 2026-11-11:** Cloudflare Tunnel. The hostname is still O's to choose (it goes in `.env` as `BETTER_AUTH_URL`; see `docs/guides/deploy.md`).
3. Is this multi-user from day one, or single-user with `ALLOW_SIGNUP=false` after the first account? **PARTLY ANSWERED 2026-11-12:** O wants other people to be able to use it one day, hosted on his server; for now it stays single-user. What that needs (sign-up, privacy wording, backups) is parked in `docs/ideas.md`.
4. Final app name and branding. **OPEN** (working name: Ledge)

---

## 17. Self-maintenance protocol (how this file rewrites itself)

### 17.1 Principle

This file is the project's source of truth for future sessions. Claude updates it in the same change that makes it stale, not later. Keep it short, factual and current.

### 17.2 Triggers: when to update this file

When any of these happens, update the listed places before finishing the task.

| Event                                                                                                                 | Update                                                                                                                                                               |
| --------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A deliverable is finished, or a phase starts or ends                                                                  | Tick the box in §14, update the phase table and the status snapshot (date, current phase)                                                                            |
| A test run is made at the end of a task                                                                               | Status snapshot: "Last verified test run" (date and result; move the previous one to `docs/reference/test-runs.md`)                                                  |
| A decision is made or changed (library, pattern, convention, behaviour)                                               | Append to `docs/decisions.md`; fix any section here that it contradicts                                                                                              |
| The stack changes or a major version is bumped                                                                        | §3 table and "Versions in use"; `docs/decisions.md` (needs O's OK, §17.3)                                                                                            |
| A script is added, renamed or removed                                                                                 | §10 (keep equal to `package.json`)                                                                                                                                   |
| An env var is added, renamed or removed                                                                               | §11, `.env.example`, README                                                                                                                                          |
| A folder or file layout in §4 changes, or a module is added                                                           | §4 (and the module registry note)                                                                                                                                    |
| A module is enabled or disabled                                                                                       | Status snapshot "Enabled modules"; §7 if it is expenses                                                                                                              |
| An open question in §16 is answered                                                                                   | Mark it `ANSWERED` with date; propagate (for example the expense spec becomes `docs/specs/expenses.md` plus a new phase in §14; the hostname goes to §12 and README) |
| O corrects Claude's behaviour or states a lasting preference                                                          | Add it as a rule in §2 or §9, with the reason if known                                                                                                               |
| A rule here turns out wrong, impossible or outdated (for example an API changed)                                      | Fix the rule; record why in `docs/decisions.md`                                                                                                                      |
| The stop line triggers, or a priority changes (P1 dropped, P2 pulled in)                                              | Status snapshot and §14                                                                                                                                              |
| Scope would change (new feature, new non-goal)                                                                        | Do not build it. Put the idea in `docs/ideas.md`; change §1 or §6 only with O's OK                                                                                   |
| Deployment facts become known (host, tunnel, backup location)                                                         | §12 and README                                                                                                                                                       |
| A phase is finished, or anything changes that a phase write-up describes (feature, decision, limit, command, setting) | The matching `docs/plain-english/phase-N-*.md` (create it when the phase ends), the status table in `docs/plain-english/README.md`; follow the writing rules there   |
| A technical term appears that a beginner would not know                                                               | `docs/plain-english/glossary.md`                                                                                                                                     |

### 17.3 Who may change what

- **Claude may edit freely** (facts and status): the status snapshot, §14 checkboxes and phase table, §3 "Versions in use", §4 layout, §10 commands, §11 env vars, §16 answered markers, §18 changelog, and everything under `docs/plain-english/` (the plain-English write-ups and glossary).
- **Claude must get O's explicit OK first** (propose the exact change in chat): §1 scope and non-goals, §3 stack choices, §5 auth rules, §6 spec and priorities, §8 UX principles, §12 security checklist, the order or scope of phases in §14, the stop line, and this §17. Never silently delete or weaken a P0 item or a security rule.
- A change O dictates in chat counts as OK. Record it as a decision.

### 17.4 How to rewrite

- Edit in place with small, targeted edits. Do not regenerate the whole file.
- Keep section numbers stable (other docs and code comments refer to them). Add new sections at the end or as sub-sections; do not renumber.
- Put the _why_ in `docs/decisions.md`; keep this file to the current rules and state.
- Add one line to the change log (§18, in `docs/reference/claude-md-changelog.md`) for every non-trivial edit: date, what changed, why.
- Commit the file change together with the code change that caused it, or as `docs:`.
- Do not record: transient task notes, things readable from the code, secrets, personal data, or guesses.
- Keep it lean. If this file passes roughly 500 lines or a section is rarely needed, ask O before moving detail to `docs/` with the `compact-context` skill, leaving a one-line pointer behind.

### 17.5 Session start and end checks

- **Start:** read this file and `docs/decisions.md`. Compare the status snapshot with reality (file tree, `package.json` scripts, git log). If they disagree, correct the snapshot and tell O.
- **End:** walk the §17.2 table, apply what is due, and say in the final message what changed in this file (or that nothing needed to).

---

## 18. Change log for this file

One line per non-trivial edit (date, change, why), kept in `docs/reference/claude-md-changelog.md`. Append there, not here.
