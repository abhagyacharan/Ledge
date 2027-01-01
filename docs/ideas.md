# Ideas parking lot

Anything not in CLAUDE.md §1 or §6 goes here instead of being built. Add a line with the date and a short note. O decides what graduates into the spec.

## Voice capture (specced 2026-11-15)

Hold the + button and speak tasks and expenses; Groq Whisper plus a Groq language model; always reviewed before saving. Built as Phase 12 on 2026-11-15 (`docs/specs/voice.md`). Its "later" list (voice for existing tasks, new EMIs, journal dictation, spoken questions, auto-save, Hinglish, local Whisper) stays parked here until then.

## Roadmap after deployment (O's plan, 2026-11-13)

**Status (2026-12-09):** this November plan is history. Done or settled: deploying (home server, then Oracle Cloud), the phone app (as the installable PWA, Phase 13), the glass look (tried and removed), public hosting (v1.0.0 with sign-up and Premium). Still open: automatic deploys on push (item 3), smarter search (item 5, on hold), and a licence for the public repository (item 7). The current list of open work is in CLAUDE.md §14.

Nothing here is built or scheduled yet. This is the order O wants once the app is running on the home server, so that each big change can be tried on his own phone while it is being built. Each item needs its own spec and O's go-ahead before work starts. The remaining Phase 10 items (export, bulk actions) are not placed in this order; O decides where they go.

**Order**

1. Fix the small bugs O finds while using the app.
2. Deploy by hand to the home server (Phase 9, `docs/guides/deploy.md`) and check it works there.
3. Automatic deploys: a push to `main` updates the server.
4. Glass redesign (looks only).
5. Smarter search (meaning-based search, then questions over your own data).
6. A phone app that shares the same data as the website.
7. Open source the project and host it publicly.

**Update (2026-11-14):** O put items 5 and 6 on hold. Smarter search does not pay off for a database as small as one person's, and a phone app is a lot of work he is still thinking about. Item 4 (glass) was tried and removed. The app stays as it is for now, apart from new ideas parked below.

### 3. Automatic deploys (CI/CD)

- **Goal:** push to GitHub, the home server rebuilds and restarts by itself.
- **Catch:** the server is not reachable from the internet except through the Cloudflare Tunnel to the app, so GitHub cannot simply SSH in.
- **Options:**
  - **Self-hosted GitHub Actions runner** on the server: the runner connects out to GitHub, and on each push runs `git pull` and `docker compose up -d --build`. Checks (typecheck, lint, tests) can run first on GitHub's machines, so a broken push never deploys. Recommended.
  - **Pull script on a timer** (cron or a systemd timer every few minutes): simplest, no GitHub set-up, but no checks before deploying and a short delay.
  - **Build the image on GitHub, push to GHCR, server pulls it** (Watchtower or a timer): fastest on a weak server because the server does not build, but the most set-up.
- **Must keep:** migrations stay the one-shot `migrate` service; a backup is taken before any deploy that has a migration; a failed health check should leave the old version running or at least alert O.
- **Blocked on:** the first manual deploy.

### 4. Glass redesign (glassmorphism or "liquid glass")

**Status (2026-11-13): tried and removed.** An app-wide glass switch (`liquid-glass-design` skill), a glass phone tab bar and glass across the whole app (`glassmorphism` skill) were each built and then removed at O's request. Only the floating pill shape of the phone tab bar stayed (`docs/design/dashboard-design.md` §5e). The notes below are the original plan.

- **What:** frosted, translucent surfaces (blurred backgrounds, soft highlights, depth) across the app. No new functions; a look change large enough to count as a version (for example 0.2).
- **Skill O wants to try:** `npx skills add https://github.com/affaan-m/ecc --skill liquid-glass-design` (from skills.sh). Not installed or read yet. Before using it: read the skill file (a third-party skill is instructions an agent will follow), and check it is written for web CSS. If it targets Apple's native SwiftUI Liquid Glass, it can inspire but not drive a Tailwind app. Fallback: plain glassmorphism by our own rules (`backdrop-filter`, translucent tokens), which O trusts.
- **Risks to design for:**
  - **Readability:** text on a blurred, see-through surface easily fails WCAG AA contrast (§8). Every glass surface needs a tint strong enough to pass in light and dark; the axe audit stays the gate.
  - **Phone speed:** `backdrop-filter` blur is costly, most of all on long scrolling lists and on cheaper Android phones. Use it on few, small, mostly fixed surfaces (tab bar, sheets, headers, cards over a still background), not on every row.
  - **Something to blur:** glass over a flat white page looks like plain grey. It needs a background with colour or a gradient behind it, which is a design decision of its own.
  - **Settings to respect:** `prefers-reduced-transparency` and `prefers-reduced-motion` need a solid fallback.
- **How to try it cheaply:** every colour is already a token in `src/app/globals.css`, and the sheet backdrop already blurs. Do it on a branch, one screen first (suggest the phone tab bar, the sheets and the Expense Summary), look at it on the real phone, then decide whether to roll on. The floating pill tab bar idea below fits here.
- **Docs when it happens:** `docs/design/dashboard-design.md` would get a third design language or be rewritten; CLAUDE.md §8 changes need O's OK.

### 5. Smarter search (vectors and RAG)

- **How search works today (so the starting point is clear):**
  - **Tasks:** Postgres full-text search. The database keeps a hidden indexed column of each task's title and notes (`tasks.search`, a GIN index), matches whole and half words, and ranks results. This is an index lookup, not brute force, and stays fast into the hundreds of thousands of rows.
  - **Expense entries:** a plain "contains this text" match (`ILIKE`) over title, notes, lender, platform and category. This one does read every row of yours, which is fine for some thousands of entries.
  - **Journal:** not searched yet (already parked under Journal, later additions).
- **Honest sizing:** one person's data for years is tens of thousands of rows. Speed will not be the problem. What plain search cannot do is match by **meaning** ("doctor" finding "dentist appointment", "that trip in winter" finding a journal page) or **answer questions** ("how much did I spend on eating out in March?"). That is the real reason to do this.
- **Words:** a **vector database** stores each piece of text as a list of numbers (an embedding) so that similar meanings sit close together. In Ledge this would be the **pgvector** extension inside the existing Postgres, not a second database. **RAG** means: find the most relevant pieces, hand them to a language model, and let it write an answer. Meaning-based search needs only the first half.
- **Suggested steps, each useful on its own:**
  1. **Cheap fixes first (no AI):** give expense entries and journal pages the same full-text index as tasks, and add `pg_trgm` for typo tolerance. This removes the "reads every row" part.
  2. **Meaning-based search:** an `embedding` column (pgvector) on tasks, entries and journal pages, filled when a row is saved, and results that blend keyword and meaning matches (hybrid search).
  3. **Ask your data (the RAG part):** a question box that answers with links to the rows it used. Money questions must be answered by real SQL sums (the model picks the query, the database does the maths), never by a model adding up text.
- **The decision that blocks it:** which model makes the embeddings and answers.
  - **Local** (for example Ollama on the home server): nothing leaves the house; needs enough RAM and CPU; slower; small models give weaker answers.
  - **API** (for example the Claude API for answers plus a hosted embedding model): better and faster; costs a little per use; tasks, spending and journal text leave the server.
  - AI features are a v0.1 non-goal until O picks a provider (CLAUDE.md §1), the same open choice as the Journal's AI ideas.
- **Other things to settle:** every vector query still filters by `userId` (§5); embeddings must be deleted with their rows (Trash, delete account); embeddings are tied to one model, so changing the model means recomputing them; backups grow a little.
- **Difficulty:** step 1 is small (a migration and two queries). Step 2 is medium (extension in the Postgres image, a background fill, a ranking blend, tests). Step 3 is the big one (provider, prompts, cost, wrong-answer handling).

### 6. Phone app sharing the same data

- **Update (2026-11-21):** route 1 (installable web app) was built as Phase 13 (`docs/specs/pwa.md`). Routes 2 and 3 stay parked.

- **Short answer:** the data already lives in one place, the home server. Any app is just another window onto that same server and database, so the website and the app can never drift apart. No second database. It can live in this repo.
- **Three routes, smallest first:**
  1. **Installable web app (PWA):** add a web app manifest, icons and a small service worker. "Add to Home screen" then gives an icon, a full-screen window with no browser bars and its own entry in the app switcher, on Android and iPhone. Same code, same repo, same deploys; an update on the server is an update of the app. Needs HTTPS, which the tunnel provides. A few days of work at most. Limits: no app store listing, and offline use needs extra work.
  2. **Store wrapper around the website:** a Trusted Web Activity (Play Store) or Capacitor shell that opens the hosted site. Gives a store listing and some native features (share target, widgets with more work). Still one codebase; a small extra folder in this repo. The iPhone App Store tends to reject thin wrappers and needs a paid developer account.
  3. **A real native app (React Native with Expo):** a second front end. It can sit in this repo as a workspace (pnpm workspaces: `apps/web`, `apps/mobile`, shared `packages/` for the Zod schemas, money and date code). It needs things that do not exist yet: a proper HTTP API (today the screens call Server Actions, which are not a public API), token sign-in for the app (Better Auth has an Expo integration; check its current docs), and every screen rebuilt in native components. Weeks of work, and every later feature is built twice.
- **The hard part, in any route, is offline:** "works like Notion" with edits made offline and merged later means a local copy of the data on the phone and a sync engine with conflict rules. That is a project of its own. Online-only, the PWA already behaves like one session across phone and web today.
- **Recommendation:** do route 1 right after deployment (it is small enough to come before the glass redesign, and it makes testing on the phone nicer). Use it daily for a while. Move to route 3 only if something concrete is missing (offline, widgets, push notifications, the share sheet).
- **Related parked items:** reminders and notifications (P2) are the usual reason to want a native app; web push works on installed PWAs on both platforms but is a non-goal for now.

### 7. Open source and public hosting

- **Before making the repo public:** scan the whole git history for secrets and personal data (the seed data mirrors O's sheet; check it is made up), choose a licence (MIT is the simple default; AGPL if hosted copies must share changes), write a contributor-friendly README, and decide what CLAUDE.md and `docs/` should say to strangers.
- **Public hosting** is the "other people using Ledge" item below: sign-up policy, email (verification and password reset), privacy wording, per-user limits, and backups that hold other people's finances. Needs a decision on §16 Q3.

## Parked

- 2026-12-01: **Several emotions on a journal day** (O: later, not in the money-first sprint): pick any number from a fixed list besides the one mood score; would feed the weekly review and Wrapped. Needs a column on `journal_entries`.
- 2026-12-02: **Journal end-to-end encryption** (O: not now). Entries locked in the browser so the server stores only scrambled text. Parked because O is the only user and runs the server himself: Oracle's disks are encrypted at rest, backups are encrypted with `age`, and the PIN lock covers an unlocked phone. Revisit if other people start using Ledge, and then use a separate long passphrase (a 4 to 6 digit PIN can be guessed in seconds from a copied database), a recovery key, and browser-side search; mood and which days were written can stay readable so Wrapped keeps working. A forgotten passphrase loses the entries for good. Pros and cons: `docs/specs/money-first-roadmap.md` §16.
- 2026-12-01: **Telegram capture bot** (O to decide): a private bot that takes "chai 20" or "pay rent tomorrow 5pm", parses it with the voice parser and replies with Undo. Details: `docs/specs/money-first-roadmap.md`.

- 2026-11-30: **Salary cycle for the Expense Tracker** (O): salary arrives on the second-last working day of the month, but money is counted calendar month by calendar month, so a month's spending is split across two salaries. Ask when salary comes (optional), then show a "salary cycle" view (payday to the day before the next payday) beside the plain month view, the way CRED tracks a pay cycle. Needs a spec before building; open questions: what counts as a working day (weekends only, or bank holidays too, which need a holiday list); a payday rule (a fixed date, "last working day", "second-last working day") or learned from the Salary income entries; whether the cycle replaces the month view or is a switch in the period picker; how EMIs (counted by due date), the Summary tiles, the yearly chart, PDF reports and the Journal's spending facts follow a cycle; and what happens when a salary comes early or late.

- 2026-11-23: **Sign-in extras left out of Google sign-in and forgot password** (`docs/specs/auth-google-reset.md`): (1) unlock or reset the journal PIN by signing in with Google again, instead of a password (O: "later, we can add the confirm with Google"); (2) change the password while signed in and (3) connect or disconnect Google from Settings, **both built 2026-11-23 with the Settings redesign**; (4) verify email at sign-up, which would let Google link to an existing account without a reset first.

- 2026-11-22: **AI planner (goal to tasks)**: O describes a goal in plain words ("learn photography in 2 weeks, to beginner level, practising every day"). The planner asks a few multiple-choice questions (which kind: people, nature, vehicles; how much time a day), then proposes a set of tasks with dates, priorities, a new list for the goal and daily practice as a repeat ("Take 5 candid portraits on the street"). O edits, removes or adds tasks, then adds them all at once. **Built 2026-11-22 as Phase 14** (`docs/specs/planner.md`). The notes from before it was built:
  - **Reuses what exists:** the review-before-saving cards and the all-or-nothing save with one Undo from voice capture (`docs/specs/voice.md`), lists as goals (a list's target date), routines for daily practice, and Groq, already chosen for voice.
  - **Scope to settle:** one-off plan or a plan that adjusts as tasks get done or slip; how many questions at most; how far ahead it may schedule; whether it suggests learning resources (overlaps the Work page idea, `docs/specs/work.md`, which could become one feature).
  - **Guardrails:** never saves without review; dates checked in code, not trusted from the model; a cap on tasks per plan so Today is not flooded; only the goal text and answers leave the server, not existing tasks.
  - **Needs:** O's go-ahead (AI beyond voice is a §1 non-goal) and a spec like the others.
- 2026-11-22: **Multilingual voice**: speak in any of about ten Indian languages, or a mix (Hinglish, Telugu with English), and still get the right tasks and entries. Full proposal with open questions: `docs/specs/voice-multilingual.md`. **First stage built 2026-11-22 (Phase 14)** on Groq Whisper; an Indian speech service stays a later option.
- 2026-11-14: **Work (daily briefings)**: a page where O names what he is working on ("System design") and gets a short briefing of real links each morning, resources or news, any of which can become a task. Full proposal with open questions: `docs/specs/work.md`. Not built; needs a model provider with web search and O's go-ahead, because AI features are a §1 non-goal. It doubles as a cheap test of O's separate Odyssey idea (a learning app).
- 2026-11-14: **If many people used Ledge** (O asked what it would become at 1,000 to 100,000 users). Ideas only: capture without typing (plain sentence, voice, receipt photo, bank statement or UPI import, a Telegram or WhatsApp bot); categories that learn from corrections; "ask your data" where a model calls the existing data functions as tools (not RAG); weekly and monthly reviews written over figures the code computes; forecasts and warnings from plain statistics (safe to spend, unusual spending, subscriptions, EMI end dates); goals that join money and tasks; shared spaces; an MCP server so O's own assistant can read and add entries. Underneath: an append-only event log, a job queue inside Postgres, staged imports, and evals for anything AI. The hard part at scale is trust and privacy, not load.
- 2026-11-11: **Blog** (O mentioned it as a possible later module, after the expense tracker, redesign and deployment). Needs its own spec: public or private, markdown editor, drafts, images. The placeholder page it had on 2026-11-12 was replaced the same day by the Journal; posting a journal entry as a blog post is the planned route (see Journal, later additions).
- 2026-11-12: **Journal, later additions** (O chose these for after the first version; the first version is one page per day with a day-facts strip, Need/Want expense labels, mood and a past-days calendar):
  - **AI reflection card**: a short read of the day from its tasks, spending and entry. Provider not chosen yet (Claude API or a local model); the day's data would leave the server with the Claude API.
  - **AI weekly look-back**: patterns over the last 7 days.
  - **AI prompts to answer** and **AI first draft** of an entry: offered to O, not chosen; revisit when AI is added.
  - **On this day**: the same date a month and a year ago (entry, tasks, spending). **Moved to the roadmap 2026-12-01** (`docs/specs/money-first-roadmap.md` §12).
  - **Weekly review page**: computed summary of the week with space to write; AI can sit on top later. **Moved to the roadmap 2026-12-01** (§14 there).
  - **Journal in search and export**: journal pages in the app-wide search and in the JSON export (the export is a Phase 10 item).
  - **Post to blog**: a "Post" button that copies an entry into a separate draft post (never flips the private entry public), edited and then published. Open question: public pages inside Ledge (new unauthenticated surface on the same server as the finances) or export as Markdown to a separate static blog.
- 2026-11-11: **Custom expense categories** (add, rename, recolor, retire) instead of the fixed lists in `src/modules/expenses/categories.ts`. Stored as text already, so no migration is needed to start.
- 2026-11-11: **Monthly budgets per category**, with over-budget warnings on the summary. **Started 2026-12-01:** one total budget with safe to spend (Phase 18); per-category budgets still parked.
- 2026-11-11: **Recurring income and expenses** (rent, salary, subscriptions) created automatically, and editing a whole EMI series at once. Today only EMIs can be repeated, once, when added. **Started 2026-12-01:** monthly repeating entries and a subscription finder (Phase 18); editing a whole EMI series still parked.
- 2026-11-11: **Import from bank or UPI statements** (CSV or PDF), with duplicate detection. **Moved to the roadmap 2026-12-01** (§6 and §8 there: SMS forwarding, then CSV and Excel import).
- 2026-11-11: **Investments: current value and returns** (gain or loss, XIRR), not only money put in. **Moved to the roadmap 2026-12-01** (net worth, §9 there; returns and XIRR still parked).
- 2026-11-11: **Multi-currency** entries and conversion (today one currency per user, from Settings).
- 2026-11-11: **More expense charts** (category trends over time, payment-method split) beyond the one cash-flow bar chart.
- 2026-11-11: **Export expense data** as CSV and JSON. Fits the P1 export item (Phase 10).
- 2026-11-11: **Password reset** for the single owner: a command-line script (`docker compose exec app ...`) that sets a new password, since there is no email service. Needed if the password is ever lost.
- 2026-11-11: **Nonce-based Content Security Policy** (drop `'unsafe-inline'` for scripts) by generating a nonce per request in `proxy.ts` and passing it to the theme provider.
- 2026-11-11: **Automatic off-site backups** built into the stack (an `rclone` sidecar) once O has chosen where they go.
- 2026-11-11, **backup reports built and a guide written 2027-01-01** (`docs/guides/deploy.md` 9.5; O makes the account): **Uptime alert**: ping `/api/health` from outside (Cloudflare Health Checks, UptimeRobot or Healthchecks.io) and notify O when it fails or when the nightly backup stops.
- 2026-11-11: **Pin `cloudflared` and other image versions** in `docker-compose.yml` after the first successful deploy (the compose file uses `latest` for cloudflared).
- 2026-11-12, **built 2026-11-13** (solid pill, `docs/design/dashboard-design.md` §5e): **Floating pill tab bar on phones**: make the bottom navigation a pill-shaped bar that floats above the bottom edge (rounded ends, a little gap from the screen edges and the home bar) instead of the full-width solid bar. O's idea for later; check the 44px tap targets, the safe area, and that the round + button still clears it.
- 2027-01-01: **Draw only the rows on screen** in very long lists. With 1,200 open tasks on a slow phone, clearing the title filter in All tasks still takes 3 to 5 seconds, nearly all of it drawing rows. Lists of a few hundred are fine.

## P2 items already named in the spec (do not build now)

- Calendar view (week and month)
- Saved filters, custom views
- Reminders and notifications

## Later modules mentioned in the spec

- Calendar, notes, goals dashboard, public portfolio
- 2026-11-21: **Public showcase site for Ledge** (a landing page, separate from the app). O made two drafts in Claude Design; the merged brief, design system and reference crops are in `docs/design/screens/site/` (`claude-design-prompt.md`, `design-system.md`, `refs/`). **Built 2026-11-21** at `/welcome` (signed-out `/` shows it; see `docs/decisions.md`). Still open: where else to link it from, and what Open Ledge should do once sign-up is off (today it goes to sign-in).
- 2026-11-12: **Reminders** and **Health** (health data pulled from tracking devices), named by O as where Ledge is heading, with the Journal (built the same day as Phase 11). The sign-in page listed them as "Later"; on 2026-11-23 O took Reminders off it and put Plans there as "Soon". Neither Reminders nor Health is specced or built.
- 2026-11-12: **Other people using Ledge** on O's server (accounts for others, so not "self-hosted" from their point of view). O's stated direction; it touches §16 Q3, sign-up, privacy wording and backups, so it needs a decision before anything is built.

## Prices in dollars outside India (O, 2026-12-04; parked)

- **What:** Indian visitors see and pay ₹ (₹89 a month, ₹799 a year); everyone else sees and pays **$3 a month or $29 a year** (O's choice). Show by Cloudflare's `CF-IPCountry` header with a "Prices in ₹ / $" switch; charge by the plan's currency (one Razorpay plan per currency and period), so faking a country gets nothing cheaper.
- **Before building:** pick how to take foreign payments. Razorpay international cards need its approval and do not collect EU, UK or US sales tax; a merchant of record (Paddle or Lemon Squeezy, about 5% plus a fee) does. Ask a CA about GST on exports (LUT).
- **Site side:** `PRICING` in `src/modules/site/content.ts` and the NumberFlow price format need a currency input; the FAQ mentions ₹.
