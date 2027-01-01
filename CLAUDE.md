# CLAUDE.md: Ledge

> **A living document.** Claude keeps it accurate as part of the work (§17). Stale instructions are worse than none. Every session and every subagent reads this file, so it stays short: rules and current state here, the why in `docs/decisions.md`, history in git.

## Status snapshot

_If this block disagrees with the repo (git log, file tree, `package.json`), the repo wins: fix this block and tell O._

- **Last updated:** 2027-01-01
- **State:** **v1.0.0 is live** (URL in README) on Oracle Cloud Always Free (ARM, Docker Compose) behind a Cloudflare Tunnel, with Free and Premium plans through Razorpay (₹89 a month or ₹799 a year, India only; live since 2026-12-10), email verification, Google sign-in, nightly encrypted backups copied off the machine with rclone. Phases 0 to 19 are built and merged; the project is now in **maintenance**: open items are in §14.
- **Modules:** Home; Tasks (overview, today, upcoming, all, completed, lists, Plans inside Tasks); Expense Tracker (summary, income, EMIs and loans, expenses, investments, salary cycle, monthly budget with safe to spend, repeating entries, subscription finder, rules that learn); Journal (optional PIN lock); voice capture in eleven languages; Plans (AI goal planner); task, bill and EMI reminders (Web Push); Ledge Wrapped (`/wrapped`); Settings in sections (account, sign-in and devices, appearance, money, voice and AI usage, journal lock, tasks, notifications, billing, export, feedback, delete); public site (`/welcome`, `/install`, `/pricing`, legal pages); owner view (`/admin`). Optional features switch on with their env vars (§11).
- **Last verified test run:** 2027-01-01 (the smaller speed improvements, backup alerts, the fuller CI): `typecheck` and `lint` clean, all 1,446 Vitest tests pass; e2e on Windows, both projects, final app code: 177 passed, 1 skipped, 1 failed (the Journal's 24 px day dots, §14, since marked as expected); e2e on Linux with the CI settings, in three parts: all passed, one on its second try (ran out of time; given more). The production image was built, migrated, started and backed up in an isolated copy. Not checked: the CI jobs on GitHub itself, a real phone, the live server, alerts through a real service, real Groq, light mode by eye. Earlier runs are in git history.
- **Open blockers:** none.

**Read on demand, not at session start:** `docs/decisions.md` (search it for the area you touch), `docs/reference/completed-phases.md` (what each finished phase promised), `docs/retrospective.md` (lessons from the build), `playbook/` (the reusable kit for future projects; not part of the app).

---

## 1. What we are building

A personal life-management app that O uses daily: tasks, money, a daily journal and goal plans in one calm place. It started as a self-hosted v0.1 (auth, tasks, expense tracker in about five days) and grew, at O's request, into the public **v1.0.0** (`package.json`, Settings › About) that other people can sign up for, with a paid Premium plan.

**Quality bar:** a proper app O is happy to use every day, not a throwaway MVP.

### Scope

Everything in the status snapshot's module list is in scope and specified in `CLAUDE.md` §5 and §6 (auth, tasks) or `docs/specs/` (one spec per feature). Billing (Free and Premium through Razorpay) is in scope since Sprint 2 (`docs/specs/going-public.md`).

### Non-goals (do not build, even if tempting)

Social features and shared or team workspaces, posting the journal publicly, calendar sync, a native mobile app (the PWA covers phones), real-time collaboration, file attachments, translating the interface, a rich-text editor, payments from outside India (parked in `docs/ideas.md`), and AI features beyond voice capture, the planner and plan changes (the journal's AI ideas stay parked).

Park any new idea in `docs/ideas.md` instead of building it.

---

## 2. Working agreement (how Claude works in this repo)

1. At the start of a session, read this file and check the status snapshot against the repo (§17.5). Search `docs/decisions.md` for the area you will touch; do not read it whole (it is over 40,000 tokens).
2. **Plan before big changes.** List the files you will touch, then proceed. A new feature or a large multi-file fix uses `/build-feature` (Opus plans, Sonnet `implementer` agents build, an Opus `reviewer` checks; `docs/guides/agentic-workflow.md`). Small fixes stay in one session.
3. Work in small steps. Before saying a task is done, run `pnpm typecheck && pnpm lint && pnpm test` and report the result honestly, including what you could not check.
4. **Do not invent library APIs.** Check current docs before using an API you are not sure of (Next.js: `node_modules/next/dist/docs/`, see `AGENTS.md`). Pin exact versions.
5. Do not add a dependency without saying why. Prefer fewer dependencies.
6. When something is ambiguous, **ask**. Do not guess.
7. **Do not expand scope.** A new idea goes to `docs/ideas.md` with a date. Say so when an idea arrives in the middle of other work, and build it only once O gives the go-ahead for that item.
8. When a decision is made or changed, append it to `docs/decisions.md` (date, decision, reason).
9. Keep `README.md` accurate: setup, env vars, run, deploy, backup and restore.
10. Never commit secrets. `.env` is gitignored; `.env.example` and `.env.production.example` are committed with no values. gitleaks runs in CI.
11. **Keep this file true** (§17). Say in the final message what changed in it.
12. **Feedback lists** (several tweaks in one message): do them in one session, one commit per item, so any one can be reverted.
13. **Plain-English docs** (`docs/plain-english/`) explain the project to a non-programmer. When a feature is finished or something they describe changes, update the matching file: short sentences, everyday words, each technical term explained once, honest about what is unchecked. Rules: `docs/plain-english/README.md`.

---

## 3. Tech stack (decided; do not swap without logging a reason)

| Concern                | Choice                                                                                                 |
| ---------------------- | ------------------------------------------------------------------------------------------------------ |
| Framework              | **Next.js** (App Router) + **TypeScript (strict)**                                                     |
| Styling                | **Tailwind CSS** + **shadcn/ui** (Radix primitives); **Base UI** Drawer for swipe sheets               |
| Motion, numbers        | **Motion** (enter, exit, layout), **NumberFlow** (rolling figures)                                     |
| Database, ORM          | **PostgreSQL** + **Drizzle ORM** and drizzle-kit                                                       |
| Auth                   | **Better Auth** (email and password with verification, Google, DB sessions)                            |
| Validation             | **Zod** at every boundary                                                                              |
| Data fetching          | Server Components + Server Actions; client state only where optimistic UI needs it                     |
| Dates                  | **date-fns** + **chrono-node** (typed dates)                                                           |
| Drag and drop, palette | **dnd-kit**, **cmdk**                                                                                  |
| Ordering               | **fractional-indexing** (string `position` column, `COLLATE "C"`)                                      |
| AI                     | **Groq** over `fetch` (Whisper for speech, a language model with strict JSON); no SDK                  |
| Email                  | **Resend** over `fetch`                                                                                |
| Push                   | **web-push** (VAPID) through the service worker                                                        |
| Payments               | **Razorpay** subscriptions (Checkout, signed webhooks)                                                 |
| Tests                  | **Vitest** (unit and integration on a real database), **Playwright** with axe (e2e)                    |
| Package manager        | **pnpm**                                                                                               |
| Deploy                 | **Docker Compose** behind a **Cloudflare Tunnel** (Oracle Cloud Always Free; a home server also works) |

**Versions in use** (recorded 2026-11-10; update on any major bump): Node 26.2.0, pnpm 12.18.0, Next.js 16.4.5, React 19.3.0, TypeScript 5.9.3, Tailwind 4.3.5, shadcn CLI 4.23.0 (style `radix-nova`), Better Auth 1.7.18, Drizzle ORM 0.45.4 + drizzle-kit 0.31.11, `pg` 8.23.1, Zod 4.6.7, date-fns 4.4.0, fractional-indexing 4.0.0, dnd-kit core 6.3.1 + sortable 10.0.0, cmdk 1.1.1, Base UI 1.9.0, Motion 14.6.0, NumberFlow 0.6.2, web-push 4.0.0, Vitest 5.1.0, Playwright 1.65.0, PostgreSQL 18. `package.json` is the source of truth.

**Next.js 16 notes:** `middleware` is now `proxy` (`src/proxy.ts`); `LayoutProps<"/">` types come from `next typegen`, which `pnpm typecheck` runs first; Cache Components is off (see `docs/decisions.md`).

---

## 4. Project structure

```
src/
  proxy.ts            optimistic cookie redirect only (not real auth); lets the public pages, sw.js, manifest, icons and /site/ through; signed-out / shows /welcome
  instrumentation.ts  starts the 30-second reminder tick (Node runtime only)
  app/
    (auth)/           sign-in, sign-up, forgot-password, reset-password
    (site)/           public site: welcome (signed-out / shows it), install
    (legal)/          public pages Razorpay's review needs: pricing, terms, privacy, refunds, contact
    (app)/            signed-in shell: Home (/), (tasks)/, expenses/, journal/, plans/, wrapped/, settings/, admin/, search, trash; loading.tsx skeletons
    api/              auth, health, avatar, export/*, voice/*, journal/lock, reminders/*, billing/webhook
  modules/<name>/     one folder per feature: components/, actions, schema.ts (Zod), pure logic with *.test.ts beside it
                      (auth, todos, expenses, journal, voice, planner, reminders, account, billing, home, site, wrapped, feedback)
  server/             server-only: db/ (client, schema/, migrations), auth.ts, env.ts, session.ts, action-guard.ts (guarded()),
                      data/ (every function takes userId), groq.ts, email.ts, push.ts, reminders.ts, billing and limits
  components/         ui/ (shadcn), shell/ (sidebar, tab bar, +), dash/ (dashboard cards and Sheet), load-when-idle.tsx (sheets fetched after the page)
  config/             app.ts, modules.ts (module registry), legal.ts (owner details, prices)
  lib/                dates (floating dates), money (integer paise), ordering, pdf, recurrence, result
tests/                e2e/, integration/, helpers/, setup/, stubs/
scripts/              seed.ts, backup.sh, restore.sh, deploy.sh, make-icons.py
docs/                 map of everything: docs/README.md
playbook/             reusable kit for future projects (skills, agents, runbooks); not loaded in Ledge sessions
.claude/              agents/ (implementer, reviewer), skills/ (build-feature, svg-logo-designer)
```

**Module registry:** every feature module registers itself in `src/config/modules.ts` (id, label, icon, route, enabled). The sidebar, tab bar and palette render from it; adding a module should not require touching the shell.

---

## 5. Auth spec

- Email and password via Better Auth; passwords hashed by the library, never stored or logged. Minimum length 10; clear errors; one message for unknown email and wrong password (no enumeration).
- **Email verification** is required for new email sign-ups (going public, 2026-12-02); existing and Google accounts count as verified. Without `RESEND_API_KEY` in production, sign-up is refused and Forgot password? is hidden.
- **Continue with Google** (`docs/specs/auth-google-reset.md`): a black button under the email form; shown only when `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` are set; follows `ALLOW_SIGNUP` (a `user.create.before` hook); links to an existing account only when that account's email is verified.
- **Forgot password:** a one-time link (60 minutes) through Resend; the same answer whether or not the email exists; a reset ends every session. Google-only accounts set a password in Settings › Security (the journal lock needs one).
- Password forms use `method="post"`, so a submit before hydration never puts a password in the URL. Every password field has a show or hide button.
- Sessions are server-side in `httpOnly`, `secure`, `sameSite=lax` cookies, with a signed 5-minute cookie cache (signing out elsewhere can take up to 5 minutes to apply).
- `ALLOW_SIGNUP=true|false`. Sign-in and sign-up are rate-limited (through Better Auth's HTTP routes, so the limiter applies).
- On sign-up: a `user_settings` row and the default list **General** (stored with `is_inbox`).
- Settings › Sign-in & security lists devices: sign out one, or everywhere else. Change password signs out other devices by default. Delete account needs the typed phrase and the password, or a Google sign-in in the last 10 minutes for a Google-only account.
- Better Auth owns its tables (`user`, `session`, `account`, `verification`, `rate_limit`). **Generate them with its CLI; do not hand-write them.**
- **Authorization rule (critical):** every data function in `src/server` and every server action takes the authenticated `userId` and filters by it. **Never trust an id from the client without checking ownership.** Do not rely on the proxy; call `requireUser()` in every action and data function. The only action that takes another person's id is the owner's "End Premium now" in `/admin`, which refuses anyone but `OWNER_EMAIL`.
- Integration tests prove user B cannot read, update or delete user A's data, for every user-owned table.

---

## 6. To-do tracker spec

Reference points: Todoist, Things, TickTick, Notion tasks: fast capture, clear views, keyboard-first, calm UI. Priorities: **P0 = must ship, P1 = should ship, P2 = later (do not build).**

### 6.1 Core objects

- **Task**: title, notes, priority, due date and optional time, subtasks, recurrence, list, optional reminder, optional plan.
- **List**: a named container (colour, line icon, description, optional `target_date`). Every user has an undeletable default list, **General**. Plans make their own lists.
- ~~Section~~ and ~~Tag~~: removed at O's request (2026-11-11). Their tables stay in the database, unused; do not rebuild without asking.

### 6.2 Features

**Capture**

- P0: Quick add always reachable (the + button and `q`); Enter creates the task and keeps the sheet open. One capture sheet whose first row is the type (Task, Transaction, Plan). On Expense Tracker pages the + is Log a transaction; `q` still opens task quick add.
- P0: Inline add at the bottom of any list and view.
- P1: **Natural-language parsing** ("pay rent tomorrow 5pm #home p1"): chrono-node dates and times, `#list`, `p1` to `p3`; parsed tokens shown as removable chips.

**Task fields and detail**

- P0: Title (1 to 500 chars), notes, priority (none, low, medium, high), due date, optional due time, list.
- P0: Complete and uncomplete with a checkbox (sets `completed_at`). Swipe right completes and swipe left deletes on touch, with Undo.
- P0: The task opens as a sheet over the page from the right (blurred behind, never docked); fields autosave; the URL reflects the open task (`?task=<id>`).
- P0: **Subtasks**, one level deep (enforced in code and a DB trigger); "2/5" on the parent; completing all subtasks does not complete the parent.
- P1: Duplicate (copies open subtasks); move to another list.

**Lists**

- P0: Create, rename, recolour, reorder, archive and delete lists. Deleting a list with tasks asks first; the list and its tasks go to Trash together (or its tasks move to General first).
- P1: List progress bar.

**Views**

- P0: **Overview** (due today, overdue, next 7 days, done this week, Plans, lists with progress), **Today** (overdue first, then today by time then priority), **Upcoming** (next 14 days by day; undated excluded), **All tasks**, **Completed** (by completion day), each **List**.
- ~~Board view~~: built, then removed at O's request (2026-11-11). Do not rebuild without asking.
- P1: **Search** (Postgres full-text over tasks, plus Expense Tracker entries) at `/search`, reachable with `/`; every Search button opens the Ctrl K palette.
- P2: Calendar view. Do not build.

**Organization**

- P0: Manual ordering by drag and drop (fractional-index `position`).
- P0: Sort (manual, due date, priority, created), group (none, due date, priority), filter (priority, has due date, show completed), stored per list in `lists.view_settings`.
- P1: Bulk select with bulk complete, move, set date, delete (**not built**).
- P2: Saved filters, custom views.

**Dates, reminders, recurrence**

- P0: Date picker with quick options and a typed-date field. Overdue is shown by colour and a label, never colour alone.
- P1: **Recurring tasks**: daily, weekly (chosen weekdays), monthly, yearly, every N days, weeks or months; modes `fixed` and `after_completion`; optional end (`recurrence_until`). Completing inserts a done snapshot (`recurrence_origin_id`) and advances the original. Frequent repeats (every 1 to 6 days, or weekly on two or more days) are **routines**: a Repeating card in Today ("2 of 3 done") and once at the top of Upcoming. A repeat can be ticked only on its day or once late; unticking its finished copy undoes that round.
- P1: **Reminders** (`docs/specs/reminders.md`): Web Push to every device where they are on, even with Ledge closed. A task with a date and time reminds at its due time by default; date-only tasks due today get grouped morning and evening nudges; quiet hours; Done and Snooze on Android and desktop; iPhone needs Ledge on the Home Screen. Needs the VAPID keys.

**Safety and ergonomics**

- P0: **Undo toast** (6 seconds) after complete, delete and move.
- P0: Delete moves to **Trash** (soft delete); restore or delete forever; purged after 30 days on load.
- P0: Optimistic UI with rollback and a toast on failure. A ticked task keeps its tick for half a second, then folds away.
- P1: **Export** everything as JSON and tasks as CSV; **delete account**.

**Keyboard and command palette**

- P0: `Cmd/Ctrl+K` palette; `?` shortcuts help; `q` quick add; `/` search; `j`/`k` or arrows move; `Enter` open; `x` complete; `e` edit title; `Esc` close.
- P1: `d`, `p`, `g` then `i`/`t`/`u` (not built).

### 6.3 Data model (reference; the Drizzle schema in `src/server/db/schema/` is the truth)

All tables have `id` (uuid), `created_at`, `updated_at`; user-owned tables have `user_id` (indexed, FK, cascade delete), and children reference parents through composite FKs on `(id, user_id)`.

- `user_settings`: timezone (`Asia/Kolkata`), week start, theme (dark for new accounts), currency (`INR`), locale (`en-IN`), plus money, reminder and journal-lock settings.
- `lists`: name, color, icon, description, target_date, is_inbox, is_archived, position, view_settings (jsonb), deleted_at.
- `tasks`: list_id, parent_id (depth 1), title, notes, status (`open`|`done`), priority (0 to 3), floating `due_date` and `due_time`, recurrence_rule (RRULE subset), recurrence_mode, recurrence_until, recurrence_origin_id, completed_at, position, deleted_at, plan_id, `search` (generated tsvector).
- Unused but kept: `sections`, `tags`, `task_tags`, `tasks.section_id`, `lists.view_mode`.

---

## 7. Expense tracker

Spec: **`docs/specs/expenses.md`** (salary cycle: `docs/specs/salary-cycle.md`; budgets, repeating entries, subscriptions, rules: `docs/specs/money-first-roadmap.md`).

- One **Expense Tracker** module with tabs **Summary · Income · EMIs & loans · Expenses · Investments**, and a month, salary-cycle or year period kept in the URL (`?y=&m=`).
- Money is stored as **integer minor units** (paise), never floats; `src/lib/money.ts` formats, parses and does percentages with integer maths.
- One table, `finance_entries` (`kind` plus kind-specific nullable columns, CHECK constraints), soft delete through the shared Trash. Fixed category lists in `src/modules/expenses/categories.ts`. Unconfirmed entries (made by a repeat) stay out of totals until confirmed.
- Summary maths is pure code (`summary.ts`, `money-period.ts`, `salary-cycle.ts`), unit- and property-tested.
- Still parked (`docs/ideas.md`): custom categories, per-category budgets, statement import, multi-currency, investment returns.

---

## 8. UI and UX guidelines

- **Feel:** calm, fast, minimal; closer to Linear, Notion or Things than to a busy dashboard. One clear thing per block.
- **Design sources:** `docs/design/new-design.md` (wins) and `docs/design/dashboard-design.md` (the card language used across the app). New screens are drawn in Claude Design first (`docs/design/prompts/`, `docs/design/screens/`).
- **Layout:** light sidebar from tablet width up (Home, Tasks, Expense Tracker, Journal; a line; the current module's views; a line; Search (Ctrl K), Trash, Settings, account). On phones an edge-to-edge see-through tab bar (Home, Tasks, Money, Journal, Search) and one round orange + above it on the right. Settings on phones has no tab bar and no +: a settings home with "‹ Home", each section its own screen with "‹ Settings". Task details are a sheet over the page.
- **Tokens and type:** CSS variables for colour, radius and spacing; 4/8 px scale; one orange accent. No colour emoji, only line icons. Geist for body, Bricolage Grotesque for titles and big figures, IBM Plex Mono for money, dates and column heads. Dark by default (O, 2026-12-07), with System and Light in Settings.
- **Responsive:** mobile-first; tap targets at least 44 px; one-handed on a phone.
- **Accessibility:** WCAG AA contrast in both themes, visible focus rings, full keyboard operation, ARIA for drag and drop, `prefers-reduced-motion` respected; never state by colour alone.
- **States:** every view has an empty state (one sentence, one action), skeletons with the real layout, and friendly errors.
- **Motion:** 150 to 250 ms, explaining change only. Theme switches spread in a circle from the clicked button (instant with reduced motion).
- **Copy:** short, plain, human; sentence case.

---

## 9. Code conventions

- TypeScript strict. No `any` (use `unknown` and narrow). No non-null assertions without a comment.
- Validate all external input (forms, actions, route params, query strings, webhooks) with Zod; share schemas between client and server.
- Server-only code lives in `src/server` and `*.server.ts` with `import "server-only"`.
- Prefer Server Components; `"use client"` only for interactivity.
- Server Actions go through `guarded()` and return `{ ok: true, data } | { ok: false, error }`; do not throw for expected failures.
- Timestamps are `timestamptz` in UTC. Due dates and times are floating, read in the user's timezone. Never parse user dates with `new Date(string)`.
- IDs are UUIDs. Small files, small functions, named exports. Tests beside the code as `*.test.ts`.
- **Commits:** Conventional Commits (`feat:`, `fix:`, `chore:`, `docs:`, `test:`, `refactor:`), **one topic per commit**. **No `Co-Authored-By` or other attribution lines** (O's explicit preference).
- **No pull request for small changes** (O is the only developer and reviewer): run the checks, commit to `main`, push. A PR only for a big change such as a `/build-feature` run.
- ESLint and Prettier.

---

## 10. Commands

```
pnpm dev               # run locally
pnpm build && pnpm start
pnpm typecheck         # next typegen && tsc --noEmit
pnpm lint
pnpm format            # prettier --write . (format:check to verify)
pnpm test              # vitest (needs the dev DB: pnpm db:up)
pnpm test:e2e          # playwright: own DB (ledge_e2e), server on port 3100, installed Chrome; needs pnpm db:up
pnpm db:up             # Postgres on 127.0.0.1:5433 (compose + dev override)
pnpm db:generate       # drizzle-kit generate migration
pnpm db:migrate        # apply migrations
pnpm db:studio         # drizzle studio
pnpm db:seed           # demo user demo@ledge.test (dev only; refuses in production)
pnpm push:keys         # make a VAPID key pair for reminders
docker compose up -d --build                     # prod stack: db, migrate (one-shot), app, backup (the tunnel's connector runs outside Ledge)
sh scripts/restore.sh <backup.sql.gz> [--live]   # restore a backup (scratch database by default)
sh scripts/deploy.sh [--skip-backup]             # on the server: backup, git pull --ff-only, rebuild, health check, prune
```

Keep this list equal to `package.json` scripts (§17).

---

## 11. Environment variables

`.env.example` lists every variable with a comment, and a test checks that `docker-compose.yml` passes each one to the app. In short:

- **Required:** `DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `ALLOW_SIGNUP`, `TZ`, and for the Postgres container `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` (must match `DATABASE_URL`; local port 5433).
- **Optional, each turning a feature on:** `CLIENT_IP_HEADER` (`cf-connecting-ip` behind the tunnel); `GOOGLE_CLIENT_ID` + `GOOGLE_CLIENT_SECRET`; `RESEND_API_KEY` + `EMAIL_FROM`; `GROQ_API_KEY` (and `VOICE_FAKE`, `GROQ_TRANSCRIBE_MODEL`, `GROQ_PARSE_MODEL`, `VOICE_DAILY_LIMIT`); `VAPID_PUBLIC_KEY` + `VAPID_PRIVATE_KEY` + `VAPID_SUBJECT`; `OWNER_EMAIL`; `RAZORPAY_KEY_ID` + `RAZORPAY_KEY_SECRET` + `RAZORPAY_WEBHOOK_SECRET` + `RAZORPAY_PLAN_ID` (and `RAZORPAY_PLAN_ID_YEARLY`).
- **Server only** (`.env.production.example`): `BACKUP_UID`, `BACKUP_GID`, `BACKUP_AT`, `APP_PORT`, `BACKUP_AGE_RECIPIENT`, `BACKUP_PING_URL` (alerts about the nightly backup); compose builds `DATABASE_URL` itself.
- **Tests:** `TEST_DATABASE_URL`, else `ledge_test` on the same server.

---

## 12. Deployment, backup, security

Guides: `docs/guides/deploy-oracle.md` (where it runs now), `docs/guides/deploy.md` (home server, the full reference), `docs/guides/razorpay.md` (payments).

**Deploy**

- Multi-stage `Dockerfile` (base, deps, builder, migrator, runner, backup) with Next.js standalone output; the runner is `node:26-alpine` as non-root user `ledge`. Builds natively on ARM.
- `docker-compose.yml`: `db` (Postgres 18, named volume, port **not** published), `migrate` (one-shot, must succeed before `app` and `backup`), `app` (port bound to `127.0.0.1`), `backup` (nightly sidecar). No `cloudflared` in it (removed 2026-12-14). Each service has a `mem_limit` (db 512m, migrate 256m, app 768m, backup 256m) because the VM is shared with other apps.
- Reached only through a Cloudflare Tunnel (no inbound ports; HTTPS for `secure` cookies). On the Oracle VM one connector serves every app there: it runs on its own in `~/oracle-tunnel/` with host networking, and Ledge's route is `http://localhost:3000`. Keep the `127.0.0.1:3000` mapping (a port change means changing the route too) and never start a cloudflared from Ledge. Rate limits read `CLIENT_IP_HEADER`, safe only because the app port is reachable through the tunnel alone.
- The public pages are made at build and carry `BETTER_AUTH_URL`, so a changed address needs `up -d --build`.
- `GET /api/health` returns 200 only if the database answers (503 otherwise). Migrations run as the one-shot service, never on web requests. Updates: `sh scripts/deploy.sh`.
- Security headers in `next.config.ts` (CSP with `'unsafe-inline'` scripts because Next inlines small scripts, Razorpay Checkout allowed, `nosniff`, `Referrer-Policy`, `X-Frame-Options`, COOP, Permissions-Policy, HSTS in production).

**Backup**

- `scripts/backup.sh`: `pg_dump`, gzip, verified, optionally `age`-encrypted (`BACKUP_AGE_RECIPIENT`), into `./backups/daily` (14 kept) and `./backups/weekly` (8 kept), at 21:00 UTC and on first start. Copied off the machine nightly with rclone (set up by O, 2026-12-09).
- Restore: `scripts/restore.sh <file> [--live] [--identity <key>]`; scratch database by default. A practice restore on the server is still open (§14).

**Security checklist**

- Ownership check on every query (§5), tested; ownership also enforced by composite foreign keys.
- Zod on every action, route and webhook. Razorpay webhooks: signature on the raw body, event ids deduplicated, subscription refetched before saving; Premium is never set from the browser.
- No secrets in client bundles (only `NEXT_PUBLIC_*`); gitleaks in CI over the full history.
- Never log request bodies with passwords, tokens or user content; AI usage is stored as counts only.
- Rate limits on auth, password checks, AI requests and feedback. Push endpoints allowlisted to the known push services.
- `pnpm audit --prod` before each deploy.

---

## 13. Testing

- **Unit (Vitest):** parsers, recurrence, ordering, money, dates and time zones (DST and month-end cases), salary cycles (with a property test), plan status, billing state.
- **Integration:** ownership for every user-owned table; CRUD against a real test database (not mocks); webhooks and limits.
- **E2E (Playwright):** desktop and phone projects with an axe audit. Runs in CI in three parts; the Journal's 24 px dots are marked as an expected failure (§14).
- **CI** also builds and starts the production image, migrates an empty database and makes a backup, like `deploy.sh`. It deploys nothing.

---

## 14. Phases and open items

All phases are built and merged; detail of each is in `docs/reference/completed-phases.md`. Phases 0 to 8 took two days (2026-11-10 and 11); the "Sunday night" stop line of the original five-day plan passed without being recorded while scope kept growing (see `docs/retrospective.md`). The project is now in maintenance after v1.0.0.

| #   | Phase                          | Status                          |
| --- | ------------------------------ | ------------------------------- |
| 0–8 | Scaffold to frontend redesign  | done 2026-11-10 to 2026-11-11   |
| 9   | Deploy and backup              | live (home server, then Oracle) |
| 10  | P1 items                       | open: bulk actions              |
| 11  | Journal                        | built; e2e passes               |
| 12  | Voice capture                  | built; Groq eval not done       |
| 13  | Installable app (PWA)          | built                           |
| 14  | Planner and multilingual voice | built; other languages untried  |
| 15  | Plans module (redesigned)      | built; e2e passes               |
| 16  | Task reminders                 | built; phone check pending      |
| 17  | Salary cycle                   | built                           |
| 18  | Money first (sprint 1)         | built; phone check pending      |
| 19  | Going public (sprint 2)        | live 2026-12-10                 |

**Open items**

- **Verification debt:** the new CI jobs (production image, browser tests) have not run on GitHub yet; the shortcuts test in `safety.spec.ts` fails now and then, in small runs too (`e` pressed after a tick does not open the task); light mode across Phases 17 to 19; the two reminder integration tests that fail at random in full runs.
- **Journal dots (O decides):** the 14 day dots on `/journal` are 24 px on a phone, under the 44 px rule (WCAG's minimum is 24 px). Options: larger dots for fewer days, a strip that scrolls, or accept 24 px as an exception to §8.
- **Real-device and real-API checks (O):** push notifications on Android and an installed iPhone (badge, Done, Snooze, Paid, morning and evening nudges); the voice eval set against Groq (`tests/voice/eval.json`, never made); real speech in Hindi, Telugu and the other languages.
- **Server (O):** set up the alerts for the site, the backup and the offsite copy (`docs/guides/deploy.md` 9.5; nothing alerts until then); a practice restore on the Oracle machine; Google branding verification (domain verified in Search Console 2026-12-10; retry after 24 hours).
- **Product (O decides):** bulk actions (Phase 10); payments from outside India (`docs/ideas.md`; options in `playbook/skills/go-live/runbooks/payments-international.md`); the rest of the money-first roadmap (`docs/specs/money-first-roadmap.md`).

---

## 15. Definition of done (every feature)

- Works on desktop and a phone-sized viewport, in light and dark mode; **checked on a real phone** for anything touched with a thumb, or listed as not checked.
- Fully operable by keyboard; sensible focus order.
- Empty, loading and error states exist.
- Inputs validated with Zod; ownership enforced and tested.
- Unit or integration tests for non-trivial logic; e2e specs that the change breaks are updated in the same change.
- `typecheck`, `lint` and `test` pass.
- README, `docs/decisions.md`, this file (§17) and `docs/plain-english/` updated where behaviour or setup changed.

---

## 16. Open questions for O

1. Expense tracker spec. **ANSWERED 2026-11-10:** from O's Google Sheet; `docs/specs/expenses.md`.
2. Hostname and tunnel. **ANSWERED:** Cloudflare Tunnel (2026-11-11); the public address is in README.
3. Single-user or multi-user? **ANSWERED 2026-12-02:** public sign-up with email verification, Free and Premium plans (`docs/specs/going-public.md`).
4. Final app name and branding. **ANSWERED:** launched as Ledge with logo B (`docs/brand/`).
5. Licence for the public repository. **ANSWERED 2026-12-09:** AGPL-3.0-only (`LICENSE`); the name and logo are not licensed.

---

## 17. Self-maintenance protocol

### 17.1 Principle

This file is the project's source of truth for future sessions. Claude updates it in the same change that makes it stale. Keep it short, factual and current: under about 400 lines.

### 17.2 Triggers

| Event                                                            | Update                                                                  |
| ---------------------------------------------------------------- | ----------------------------------------------------------------------- |
| A feature or phase is finished, or an open item is closed        | Status snapshot, §14                                                    |
| A test run is made at the end of a task                          | "Last verified test run" (replace it; history is in git)                |
| A decision is made or changed                                    | Append to `docs/decisions.md`; fix any section here that it contradicts |
| The stack changes or a major version is bumped                   | §3 (needs O's OK) and `docs/decisions.md`                               |
| A script, env var, folder or module is added, renamed or removed | §10, §11 (and `.env.example`, README), §4, the status snapshot          |
| An open question is answered                                     | §16, and wherever the answer matters                                    |
| O corrects Claude or states a lasting preference                 | A rule in §2 or §9                                                      |
| A rule turns out wrong or outdated                               | Fix it; record why in `docs/decisions.md`                               |
| Scope would change                                               | Do not build it: `docs/ideas.md`; change §1 or §6 only with O's OK      |
| Deployment facts change                                          | §12 and README                                                          |
| Something a plain-English write-up describes changes             | The matching `docs/plain-english/` file and its README table            |

### 17.3 Who may change what

- **Claude may edit freely** (facts and status): the status snapshot, §14, §3 "Versions in use", §4, §10, §11, §16 answered markers, and `docs/plain-english/`.
- **Claude needs O's explicit OK first** (propose the exact change in chat): §1 scope and non-goals, §3 stack choices, §5 auth rules, §6 spec and priorities, §8 UX principles, §12 security checklist, and this §17. Never silently delete or weaken a P0 item or a security rule.
- A change O dictates in chat counts as OK. Record it as a decision.

### 17.4 How to rewrite

Small, targeted edits; keep section numbers stable (other docs and code refer to them). The why goes in `docs/decisions.md`. Commit the change with the code that caused it, or as `docs:`. Do not record transient notes, things readable from the code, secrets or personal data.

### 17.5 Session start and end checks

- **Start:** read this file; compare the status snapshot with the repo (file tree, `package.json`, `git log`); correct it and tell O if they disagree.
- **End:** walk §17.2 and say in the final message what changed in this file, or that nothing needed to.

---

## 18. Change log

`git log -- CLAUDE.md`. (The separate change-log file was retired on 2026-12-09; its history is in git.)

## 19. Code graph (graphify)

A code graph of the repo lives in `graphify-out/` (gitignored, local to each machine): every file, function, type and import as nodes and edges, built from the source code alone (no LLM, no API cost). Use it to find code instead of grepping and reading whole files.

- **Run it as `python -m graphify ...`.** Windows Smart App Control blocks `graphify.exe`, so the bare `graphify` command fails here.
- Before the first grep or file read for a code question, ask the graph. Precise lookups print `file:line`: `def NAME`, `callers NAME` (add `--depth 3` for callers of callers), `callees NAME`, `chain FROM TO`, `importers FILE`, `tests NAME`, `outline FILE`. Broad "how does X work across files": `query "<question>"` (add `--budget 3000` when it says TRUNCATED). Then read only the lines it points to. Put this rule in every subagent prompt that explores code.
- `graphify-out/GRAPH_REPORT.md` is the architecture overview (god nodes, communities); read it only for a broad review.
- The graph rebuilds itself: git hooks (post-commit, checkout, merge, rewrite) run `update`. After big uncommitted edits, run `python -m graphify update .` (about a minute). `.graphifyignore` lists the folders it skips.
- PreToolUse hooks in `.claude/settings.local.json` (this machine only) remind Claude to use the graph before Grep, Read and Glob.
