# Phase details (Phases 0 to 17)

Moved from CLAUDE.md §14 to keep that file short: Phases 0 to 8 on 2026-11-24 (all done), Phases 9 to 17 on 2026-12-01 (built, some items open). The phase table and the open items stay in §14.

### Phase 0: Scaffold

Goal: an empty app that runs, with all tooling in place.

- [x] Repo skeleton: folders per §4, `docs/`, `.env.example`, `.gitignore`, README stub (2026-11-10)
- [x] `git init` and first commit (Conventional Commits) (2026-11-10)
- [x] Next.js (App Router) + TypeScript strict. If `create-next-app` refuses the non-empty folder, scaffold in a temp folder and move the files in; merge its `.gitignore` with ours, keeping `.env` ignored (2026-11-10)
- [x] Tailwind CSS + shadcn/ui initialised; design tokens as CSS variables; light and dark theme (2026-11-10)
- [x] Lint and format tooling (ESLint + Prettier or Biome; log the choice in `docs/decisions.md`) (2026-11-10)
- [x] Vitest configured with one real passing test; Playwright installed and configured (2026-11-10)
- [x] `docker-compose.yml` with Postgres (pinned major, named volume, healthcheck). Local development needs DB access: decide how (for example a dev-only override bound to `127.0.0.1`) and log it; the production compose never publishes the DB port (2026-11-10)
- [x] All §10 scripts exist in `package.json` (stubs allowed, marked "(not yet wired)") (2026-11-10)
- [x] `.env.example` matches §11; README setup section is accurate (2026-11-10)
- [x] Exact versions recorded in §3 and the status snapshot (2026-11-10)

Exit: `pnpm dev` serves a page; `pnpm typecheck && pnpm lint && pnpm test` pass; `docker compose up -d` brings up a healthy Postgres.

### Phase 1: Auth

Goal: only a signed-in user reaches the app shell.

- [x] Drizzle client and `drizzle-kit` config; connection from `DATABASE_URL` (2026-11-10)
- [x] Better Auth configured (`src/server/auth.ts`); its tables generated with its CLI, not hand-written; first migration applied (2026-11-10)
- [x] Sign-up and sign-in pages; sign out; clear errors; no account-enumeration hints; password minimum 10 (2026-11-10)
- [x] `ALLOW_SIGNUP` flag honoured on server (not just hidden in UI) (2026-11-10)
- [x] Rate limiting on sign-in and sign-up (2026-11-10)
- [x] `requireUser()` in `src/server/session.ts`; protected `(app)` routes (2026-11-10)
- [x] App shell: collapsible sidebar (sheet on mobile) rendered from `src/config/modules.ts` (2026-11-10)
- [x] Ownership test scaffold: real test database, two-user fixture. The list and task assertions land with Phases 2 and 3 once those tables exist (logged in `docs/decisions.md`) (2026-11-10)

Exit: sign up, sign in, sign out work in a browser on desktop and phone width; protected routes redirect when signed out; cookies are `httpOnly`, `secure` (over HTTPS), `sameSite=lax`.

### Phase 2: Data model

Goal: the full §6.3 schema, migrated and seedable.

- [x] Drizzle schema for `user_settings`, `lists`, `sections`, `tasks`, `tags`, `task_tags` with the indexes in §6.3 (2026-11-10)
- [x] DB constraint enforcing subtask depth of 1; case-insensitive unique tag names per user (2026-11-10)
- [x] Generated `search` tsvector column and GIN index (2026-11-10)
- [x] Migrations generated with `pnpm db:generate` and applied with `pnpm db:migrate` (2026-11-10)
- [x] On first sign-up: create `user_settings` (defaults) and an undeletable Inbox list (2026-11-10)
- [x] `pnpm db:seed`: demo user, lists, tags, subtasks, overdue and recurring tasks; refuses when `NODE_ENV=production` (2026-11-10)
- [x] Ownership integration test (user B cannot read, update or delete user A's lists or tasks) against a real database (2026-11-10)

Exit: fresh database migrates cleanly; sign-up creates settings and Inbox; seed runs; ownership test passes.

### Phase 3: Lists, tasks, tags CRUD (P0)

_Later change (2026-11-11): tags and sections were removed and Inbox became General plus a Tasks overview, at O's request. The ticks below are kept as history._

Goal: you can capture and manage tasks end to end.

- [x] Every server action and data function calls `requireUser()`, takes `userId`, validates with Zod, returns a typed result (2026-11-10)
- [x] Lists: create, rename, recolor, reorder, archive, delete (confirmation; tasks go to Trash) (2026-11-10)
- [x] Sections: create, rename, reorder, delete (tasks move to "no section") (2026-11-10)
- [x] Tags: create inline while editing, rename, delete, color (2026-11-10)
- [x] Tasks: quick-add (`q`, field stays open), inline add, complete and uncomplete (`completed_at`), edit all fields (2026-11-10)
- [x] Detail drawer (right side desktop, full-screen sheet mobile) with autosave on blur and `?task=<id>` in the URL (2026-11-10)
- [x] Subtasks, one level, with "2/5" progress; completing all subtasks does not complete the parent (2026-11-10)
- [x] Date picker with quick options and typed-date field; overdue shown with color and label (2026-11-10)
- [x] Unit tests: date and timezone helpers (DST, month-end); fractional ordering helpers (2026-11-10)
- [x] Integration tests: list and task CRUD against a real database (2026-11-10)

Exit: all P0 items under "Capture", "Task fields and detail", "Lists, sections, tags" and "Dates" in §6.2 work; tests pass.

### Phase 4: Views (P0)

Goal: every view in §6.2 renders correctly.

- [x] Inbox, Today (overdue block, then today, by time then priority), Upcoming (next 14 days by day, undated excluded), All, Completed (grouped by completion day) (2026-11-10)
- [x] List view and Tag view (2026-11-10)
- [x] Sort (manual, due date, priority, created), group by (none, due date, priority, tag), filters; stored per list in `lists.view_settings` (2026-11-10)
- [x] Drag-and-drop manual ordering with fractional index and dnd-kit keyboard sensor (2026-11-10)
- [x] Empty, loading (skeleton) and error state for each view (2026-11-10)
- [x] E2E: create a list and drag-reorder; Today view shows overdue and today correctly (2026-11-10)

Exit: every P0 view is correct against the seed data; reorder survives reload.

### Phase 5: Safety (P0)

Goal: nothing is lost by accident; the app feels instant.

- [x] Undo toast (about 5 seconds) after complete, delete, move (2026-11-10)
- [x] Soft delete (`deleted_at`), Trash view with restore and delete forever, 30-day auto-purge (scheduled job or on-load cleanup) (2026-11-10)
- [x] Optimistic UI for toggle complete, reorder, inline edits, with rollback and toast on failure (2026-11-10)
- [x] Keyboard: `Cmd/Ctrl+K` palette, `?` help, `q`, `/`, `j`/`k` and arrows, `Enter`, `x`, `e`, `Esc` (2026-11-10)
- [x] E2E: quick-add a task and complete it with undo; open a task in the drawer and edit (2026-11-10)

Exit: all P0 items under "Safety and ergonomics" and "Keyboard and command palette" work; all P0 in §6.2 is done.

**P0 checkpoint:** when Phase 5 exits, all of P0 is complete. If this is after the Saturday-evening stop line, P1 is dropped (see Stop line above).

### Phase 6: Polish

Goal: it is pleasant to use daily.

- [x] Empty, loading and error states reviewed everywhere (2026-11-10)
- [x] Responsive pass at phone width (tap targets at least 44px, one-handed use) (2026-11-10)
- [x] Dark mode pass; WCAG AA contrast (2026-11-10)
- [x] Accessibility pass: focus rings, keyboard-only run-through, ARIA for drag and drop, `prefers-reduced-motion` (2026-11-10)
- [x] Motion limited to 150 to 200ms purposeful transitions (2026-11-10)
- [x] Sign-up and sign-in E2E flow (2026-11-10)

Exit: the §15 definition of done holds for every shipped feature; all five E2E flows in §13 pass.

### Phase 7: Expense tracker

Goal: O's Google Sheet, replaced by a proper module (spec: `docs/specs/expenses.md`).

- [x] Spec written from O's description and sheet screenshot: `docs/specs/expenses.md` (2026-11-11)
- [x] `src/lib/money.ts` (format, parse, percent in integer maths) with tests (2026-11-11)
- [x] `finance_entries` table, enums, CHECK constraints, indexes; migration 0006 (2026-11-11)
- [x] Data functions and server actions (income, EMI, expense, investment) with Zod, ownership and typed results; EMI "repeat monthly" series (2026-11-11)
- [x] Entries go to Trash, restore, delete forever and 30-day clean-up with tasks (2026-11-11)
- [x] Summary tab: five tiles, invested and left-after-investing, expense breakdown, annual Jan to Dec trend with full-year total (2026-11-11)
- [x] Income, EMIs and loans, Expenses and Investments tabs: add and edit dialog, delete with Undo, filter, sort, search, totals, empty states (2026-11-11)
- [x] Period picker (month, whole year, arrows) in the URL (2026-11-11)
- [x] Sidebar entry, command palette routes, seed data matching the sheet (2026-11-11)
- [x] Unit, integration (incl. ownership) and Playwright tests; axe audit and phone checks of every new screen (2026-11-11)

Exit: every tab works end to end; summary numbers equal the sheet for the same data; ownership test passes; the §15 definition of done holds.

### Phase 8: Frontend redesign

Goal: the whole app looks designed and intentional, not default. Used the `frontend-design` skill (Anthropic). Behaviour, data and keyboard flows did not change. Direction: a modern account book (see `docs/decisions.md`, 2026-11-11).

- [x] Audit the current look (stock grey shadcn theme) and choose a direction (2026-11-11)
- [x] Design tokens, typography and spacing refreshed in one place (`src/app/globals.css`, fonts in `src/app/layout.tsx`), light and dark (2026-11-11)
- [x] Sign-in and sign-up pages redesigned (book cover panel on wide screens, brand bar on phones) (2026-11-11)
- [x] App shell (green spine sidebar, brand mark), task screens and expense screens restyled; empty and loading states inherit the tokens (2026-11-11)
- [x] All earlier tests (typecheck, lint, unit, e2e incl. axe and phone checks) still pass; contrast re-verified in both themes (2026-11-11)

Exit: O has looked at it in a browser and approved the direction (O: please review; changes are cheap because every colour is a token); no regression in the §15 definition of done.

---

## Phases 9 to 17 (moved from CLAUDE.md §14 on 2026-12-01)

Built, with some items still open. The open items are repeated in CLAUDE.md §14; tick them in both places.

### Phase 9: Deploy and backup

Goal: running on the home server, backed up, restorable. **Status: built and verified locally (2026-11-11); O began deploying by hand with `docs/guides/deploy.md` on 2026-11-12 (route added to his existing tunnel; the account, the off-site backup copy and the restore test are still to do).** O chose to do the server steps himself, so the items marked (O) cannot be ticked by Claude.

- [x] Multi-stage `Dockerfile` (standalone output, non-root) (2026-11-11)
- [x] Production `docker-compose.yml` (DB not published, healthcheck, named volume) (2026-11-11)
- [x] `GET /api/health` returns 200 only when the DB is reachable (2026-11-11)
- [x] Migrations run as a one-shot step on deploy (2026-11-11)
- [x] Cloudflare Tunnel service in compose and a step-by-step guide; hostname and Cloudflare account are O's (§16 Q2 answered: Cloudflare Tunnel) (2026-11-11)
- [ ] (O) Cloudflare Tunnel configured on the real server; HTTPS working
- [x] Security headers; `pnpm audit --prod` clean (the `shadcn` CLI moved to dev dependencies; 3 dev-tooling advisories reviewed, none ship) (2026-11-11)
- [x] Nightly `pg_dump` (14 daily, 8 weekly) with verification (2026-11-11)
- [ ] (O) Backups copied off the machine (guide step 9.2)
- [x] Restore tested against a real dump, scratch and live paths, locally; restore commands in README (2026-11-11)
- [ ] (O) Restore tested once on the server; O creates his account, then `ALLOW_SIGNUP=false`

Exit: app reachable over HTTPS; a backup was restored successfully into a scratch database. (Verified locally over http on a production build; HTTPS and the tunnel are verified only when O deploys.)

### Phase 10: P1 items (only if time remains)

Do in this order, one at a time, each with tests and §15 done: natural-language quick add, board view, search, recurrence, export, bulk actions. Other P1 items in §6.2 (duplicate, move, list progress, extra shortcuts, sign out everywhere, delete account, Today header counts) may be slotted in after these, in O's order of preference. Exporting the expense data (JSON and CSV) belongs with the export item.

- [x] Natural-language quick add (chrono-node; chips; parser unit tests) (2026-11-11)
- [-] Board view: built, then removed at O's request (2026-11-11)
- [x] Search (Postgres full-text, `/`) (2026-11-11)
- [x] Recurrence (fixed and after_completion; next-date unit tests) (2026-11-11)
- [x] Export (JSON of everything, CSV of tasks; expense entries are in the JSON) (2026-11-15)
- [ ] Bulk actions
- [ ] Remaining P1 items as chosen by O

Exit: each shipped P1 item meets §15; unshipped ones are noted in `docs/ideas.md` or the status snapshot.

### Phase 11: Journal

Goal: a private journal page per day, with the day's facts from Tasks and Expenses (spec: `docs/specs/journal.md`). Added by O on 2026-11-12 in place of the Blog placeholder and built ahead of the open Phase 10 items. Numbered 11 so the existing phase numbers stay stable.

- [x] Spec agreed with O in chat (questions, phone and desktop sketches) and written to `docs/specs/journal.md` (2026-11-12)
- [x] `journal_entries` table and `finance_entries.spend_label`; migration 0009 (2026-11-12)
- [x] Data functions (page, month dots, day facts) and server actions with Zod, ownership and typed results (2026-11-12)
- [x] Journal page: day picker, facts strip that folds, mood, autosaving page, loading skeleton; Blog placeholder replaced (2026-11-12)
- [x] Need or want label on expenses (sheet chips, row details, filter chips) and `?day=` filters on the entries tabs and Completed (2026-11-12)
- [x] Unit tests (facts wording, calendar, input), integration tests (pages, privacy, day facts, label constraint), e2e spec written (2026-11-12)
- [x] Journal lock (O, 2026-11-16; screens 7a to 7h): optional 4- or 6-digit PIN, server-enforced signed unlock cookie, keypad on phones and boxes on desktop, pauses of 5, 15 then 60 minutes, unlock or reset with the account password, change or turn off with the current PIN, "Lock again" choices, Lock now, Locked on Home and the sidebar; migrations 0012 and 0013; integration tests (2026-11-16)
- [ ] e2e run (`journal.spec.ts` incl. the PIN lock test, and the updated sidebar, phone and a11y specs): not run yet (pnpm runs again as of 2026-11-24)

Exit: a day's page saves and reloads; facts match the day's tasks and money; another user cannot read or change a page; the §15 definition of done holds (desktop and phone, light and dark, keyboard, empty and loading states).

### Phase 12: Voice capture

Goal: hold + (or press `v`) and speak to add tasks and money, reviewed before saving (spec: `docs/specs/voice.md`). O chose Groq and said "start building" on 2026-11-15, which approved the spec; §13 open questions use the spec's recommendations until O says otherwise (always review, English, new lists created in the plan, 300 a day, `v`).

- [x] 12.1 Foundations: env vars, Groq client (`src/server/groq.ts`, fetch + Zod), `user_settings.voice_enabled` (migration 0011) and the Settings switch, `microphone=(self)`, per-user rate limit (2026-11-15)
- [x] 12.2 Understanding: schema, strict JSON schema, prompt, resolver, `POST /api/voice/understand`, fake mode; unit tests (2026-11-15)
- [ ] 12.2 Eval set of 60+ real sentences run against Groq (needs O's key)
- [x] 12.3 Recording: recorder hook, long-press on both + buttons, voice sheet, `POST /api/voice/transcribe`, desktop mic button, `v`, palette entry, Type instead (2026-11-15)
- [x] 12.4 Review and save: cards, guessed marks, EMI picker, `applyVoicePlanAction` (all or nothing by taking back on failure), one Undo; integration tests (2026-11-15)
- [~] 12.5 Hardening: error states, docs and e2e spec written; e2e not run (pnpm); real microphone and real Groq not yet tried

Exit: on O's phone over the tunnel, the §1 example commands go from voice to saved items correctly and Undo reverses each; the §15 definition of done holds.

### Phase 13: Installable app (PWA)

Goal: "Add to Home screen" gives Ledge its own icon and a full-screen window on Android and iPhone; same code, server and data (spec: `docs/specs/pwa.md`). O asked for it on 2026-11-21 ("spec the PWA and start building"). A native app stays parked.

- [x] Spec written: `docs/specs/pwa.md` (2026-11-21)
- [x] Service worker `public/sw.js` (static files only, never pages or data; offline page `public/offline.html`), `ServiceWorkerRegister` (production only), `/sw.js` no-cache header, proxy lets both through signed out (2026-11-21)
- [x] Manifest shortcuts, orientation, categories; `appleWebApp` metadata (2026-11-21)
- [x] `src/proxy.test.ts`: matcher and the worker's privacy rule (2026-11-21)
- [ ] (O) Installed and tried on his phone over the tunnel; offline page seen with the network off

Exit: installable over HTTPS; offline navigation shows the offline page; nothing from the database is in Cache Storage; the §15 definition of done holds for what is visible (offline page: phone width, light and dark).

### Phase 14: Goal planner and multilingual voice

Goal: describe a goal and get a reviewed plan of tasks (spec: `docs/specs/planner.md`); speak to voice capture in eleven languages and mixes (spec: `docs/specs/voice-multilingual.md`, first stage). O asked on 2026-11-22: "Plan and implement the 2 features", planned by Opus and coded by Sonnet subagents. Both stay on Groq; no new provider.

- [x] Specs: `docs/specs/planner.md` written; build decisions added to `docs/specs/voice-multilingual.md` (2026-11-22)
- [x] Planner: `/plan` (goal, up to 4 tap-to-answer questions, review cards, Add all with one Undo), `src/modules/planner`, `src/server/planner.ts`, Tasks header button and palette entry; unit and integration tests; e2e spec written (2026-11-22)
- [x] Planner tried with the real Groq key; prompts fixed so it asks questions and gives a goal its own list, never General by itself (2026-11-22)
- [x] Multilingual voice: `voice_languages` and `voice_title_language` (migration 0014), Settings chips, Whisper language chosen from them, multilingual system prompt, `dir="auto"` on heard words, Hindi and Telugu fake examples; tests (2026-11-22)
- [ ] Real speech in Hindi, Telugu and the other languages, and the per-language eval (needs O's microphone and clips)
- [ ] e2e run (`planner.spec.ts`)

Exit: a goal becomes a saved list of tasks that Undo removes; a Hindi or Telugu command becomes the right plan on O's phone; the §15 definition of done holds.

### Phase 15: Plans module

Goal: plans become a module with history (spec: `docs/specs/plans-module.md`, build plan in its §11; screens: `docs/design/screens/plans/plans-screens.dc.html`, O's 8a to 8n). O asked on 2026-11-23 for the whole feature, planned by Opus and coded by Sonnet subagents. Web first; phone polish after.

- [x] 15.A Data and usage: `plans` table, `tasks.plan_id` and `plan_phase`, `ai_usage`, `user_settings.usd_to_inr` (migration 0015), `plans.milestone_task_ids` (0016), plans in Trash, purge and export, usage recorded for voice and the planner (2026-11-23)
- [x] 15.B Planner engine: basics, four question kinds, one follow-up round, phases, subtasks, estimates, milestones, resources (search links only), drafts that resume, Add plan all or nothing with Undo, Add more tasks, reschedule, archive, done, delete and restore; one retry after a rate limit (2026-11-23)
- [x] 15.C Pages: Plans home, plan page with live task rows, menus and sheets, Home card, sidebar count, Settings AI usage card and rupee rate, Trash, palette, Tasks header link, task detail plan chip (2026-11-23)
- [x] 15.D Flow: goal (with a speak button), basics, one question per screen, follow-ups, making and error, card review (keys, swipe, cut tray, summary), list review with side panel, Add more tasks (2026-11-23)
- [x] 15.E Tried end to end with the real Groq key on desktop, dark and light (2026-11-23)
- [x] 15.F Redesign from O's screens 10a to 10v (`docs/specs/plans-redesign.md`): Plans inside Tasks (sidebar Tasks section, Tasks Overview and header, Lists menu), a plan's own list is the plan page, status in words, timeline, Up next, behind banner, kept-by-default review with outline, load strip and phone skim, Ask Ledge to change this (migration 0021), start date and weekdays, Plan what's next, Plans home with Today across your plans, capture-sheet Plan and the quick-add goal hint (2026-11-26)
- [ ] Tried on a phone with the real Groq key, and the e2e run (`planner.spec.ts`, needs updating for the redesign)

Exit: a goal becomes a saved plan whose page, tasks and history stay; Undo, delete and restore work; the §15 definition of done holds on desktop, then on a phone.

### Phase 16: Task reminders

Goal: a task's reminder arrives on O's phone as a notification at the set time, even with Ledge closed (spec: `docs/specs/reminders.md`, build plan in its §13). O asked on 2026-11-23 and accepted every proposal on 2026-11-24; built with the build-feature workflow (four packages, an Opus review, two fix packages).

- [x] 16.A Data and push: `push_subscriptions`, `task_reminders`, reminder settings (migrations 0018, 0019), VAPID env, `web-push` sender, export (2026-11-24)
- [x] 16.B Scheduler: 30-second tick in `instrumentation.ts`, moments worked out each tick from the floating due date and timezone, claims, late and quiet rules, snooze, Done and Snooze routes with session, origin and round checks (2026-11-24)
- [x] 16.C Settings › Notifications and the service worker's push, click, Done, Snooze and subscription-change handling (2026-11-24)
- [x] 16.D Reminder row in the task drawer and quick add, bell on rows (2026-11-24)
- [ ] (O) Tried on his phone over the tunnel: a real notification on Android (Done, Snooze) and on an installed iPhone; the server's `.env` needs the three VAPID keys
- [ ] e2e spec

Exit: a task with a reminder makes a notification arrive on time on a phone with Ledge closed; Done and Snooze work on Android; a signed-out device gets nothing; another user cannot touch the reminders; the §15 definition of done holds.

### Phase 17: Salary cycle

Goal: count Expense Tracker money from one payday to the day before the next, instead of by calendar month (spec: `docs/specs/salary-cycle.md`, build plan at its end). O asked on 2026-11-30 and approved the spec as written; built with the build-feature workflow (wp1 Opus, wp2 and wp3 Sonnet in parallel worktrees, an Opus review, a fix package).

- [x] wp1 Data and maths: `money_view`, `salary_payday`, `salary_day` (migration 0020), `salary-cycle.ts`, `salaryDates` and `dailyKindTotals`, `money-period.ts`, `cycle-actions.ts`; unit, property and integration tests (2026-11-30)
- [x] wp2 Summary, entry tabs, transaction launcher, PDF reports and the Home hint follow the view (2026-11-30)
- [x] wp3 Count-by switch in the period popover, setup sheet with a live preview, Settings › Money and its phone row (2026-11-30)
- [x] Review fixes: links from Search, Journal, Trash and Tasks open the right cycle (`periodOf`), Settings reports follow the view, launcher counts a just-saved salary, stepper debounce, month view untouched (2026-11-30)
- [x] O tried it on local dev; committed, PR #8 (2026-11-30)
- [ ] Light mode, a real phone and an e2e spec

Exit: with cycles on, every Expense Tracker figure, list, link and PDF covers the right cycle; month view is unchanged; the §15 definition of done holds.
