# Money-first roadmap (brief)

**Status:** proposal, 2026-12-01. O picked these features on 2026-12-01 after comparing Ledge with Naazhi, Lunatask, YNAB, Monarch, Axio and Day One. Nothing here is built yet. O's deadline is 2 December 2026: after that Ledge stops being his main project, so the order matters more than the length of the list. Each feature gets its own spec (or a section here grows into one) before it is built.

**Why money first:** money is what no all-in-one app (Naazhi, Lunatask, Notion) does, and tasks plus money plus journal in one place is what no money app (YNAB, Monarch, Axio) does. Every feature below either deepens the money side or joins it to the rest.

**On hold** (O, 2026-12-01): several emotions in the journal (later, not this run), Plans additions (money plans, weekly check-in), bulk actions, notes, chat, calendar, integrations.

Sizes: **S** about half a day, **M** about a day, **L** two days or more (with tests and docs).

---

## Build order

| #   | Feature                                  | Size | Blocked on O?                         |
| --- | ---------------------------------------- | ---- | ------------------------------------- |
| 1   | Ledge Wrapped (year in review)           | M    | No                                    |
| 2   | Safe to spend until salary (budgets)     | M    | Two answers (below)                   |
| 3   | Recurring entries, subscription finder   | M    | No                                    |
| 4   | Bill and EMI reminders                   | S    | No                                    |
| 5   | Rules that learn from edits              | S    | No                                    |
| 6   | SMS forwarding and the To review pile    | L    | No (synthetic ICICI samples)          |
| 7   | Share into Ledge (Android share sheet)   | S    | No (builds on 6)                      |
| 8   | Statement import (CSV and Excel)         | M    | No (synthetic ICICI statement)        |
| 9   | Net worth                                | M    | One answer (below)                    |
| 10  | Daily plan (morning plan, evening close) | M    | No                                    |
| 11  | Habits view for routines                 | S    | No                                    |
| 12  | Journal: On This Day                     | S    | No                                    |
| 14  | Journal: weekly review page              | M    | No                                    |
| 15  | Play Store listing (TWA)                 | M    | **O's Play account and the hostname** |
| 16  | Encryption (backups, journal end to end) | S+M  | Which layers                          |
| 17  | Payments and plans                       | L    | Hosting, provider, price, limits      |
| —   | Telegram capture bot                     | M    | O decides whether to add it           |

**Moved up (O, 2026-12-01):** moving Ledge from the laptop to a cloud server open to other people, then payments (17), come straight after the first money features (1 to 5), before SMS forwarding.

Realistically, 1 to 5 (and 7 if 6 is unblocked) fit by tomorrow night; the rest carry on at O's slower pace afterwards, one at a time, each live before the next.

---

## 1. Ledge Wrapped

- **What:** a page at `/wrapped` (shown from about 20 December, and on Home on 31 December) that walks through the year in a few full-screen cards: tasks done and the busiest month, longest routine streak, money in and out, savings rate by month, top spending categories, need versus want, plans finished, journal days written and mood across the year. Ends with a shareable summary card with no amounts unless O switches them on.
- **Reuses:** finance summary maths (`summary.ts`), task data functions, journal entries, plan status, the dashboard look and Motion.
- **Open:** amounts on the share card, on or off by default? (Proposal: off, percentages only.)

## 2. Safe to spend until salary

- **What:** a monthly budget (one total, optionally per category) and, on Home and the Expense Tracker Summary, a line like "₹8,400 left · about ₹600 a day for 14 days until salary". Counts from the salary cycle when it is set, from the calendar month otherwise. EMIs and recurring bills still due before payday are taken off first.
- **Reuses:** salary cycle (`salary-cycle.ts`, `money-period.ts`), summary maths, EMI series.
- **New:** a `budgets` table (user, category or null for total, amount in paise), a settings section, warnings at 80% and 100%.
- **Open:** (a) one total budget only to start, or per category from day one? (Proposal: total first, categories after.) (b) Does money put into investments count as "spent"? (Proposal: no, it is set aside like EMIs.)

## 3. Recurring entries and the subscription finder

- **What:** any income or expense can repeat monthly (salary, rent, Netflix). Ledge creates the entry on its day, marked unconfirmed until O ticks it. The finder looks at the last three months and suggests "Spotify, ₹119 around the 5th, three months running: make it repeat?"
- **Reuses:** the task recurrence rules and date helpers, EMI series (already a kind of repeat).
- **New:** a `recurrence` column set on finance entries (or a small `finance_recurring` table), a daily job in the existing reminder tick, a Subscriptions list with the yearly total.

## 4. Bill and EMI reminders

- **What:** a push reminder the morning a bill, EMI or recurring payment is due, with Paid (logs it) and Snooze.
- **Reuses:** Web Push, the 30-second reminder tick, quiet hours, the notification actions (`src/server/reminders.ts`, `src/modules/reminders/`).

## 5. Rules that learn from edits

- **What:** when O changes the category or Need/Want of an entry whose name matches earlier ones ("Swiggy"), Ledge remembers it and fills it in next time, from voice, SMS, import or the entry sheet. A list in Settings shows the rules, each removable.
- **New:** a `finance_rules` table (user, match text, category, need or want), applied before the AI's guess.

## 6. SMS forwarding and the To review pile

- **What:** each bank or UPI SMS is forwarded to Ledge by the phone (iPhone: a Shortcuts automation "when a message contains debited"; Android: a free SMS forwarder app or Tasker). Ledge reads amount, payee, date, debit or credit and the UPI reference, applies the rules from 5, and puts a card in a **To review** pile on the Expense Tracker. Nothing is saved until O confirms. The same UPI reference never counts twice.
- **New:** `POST /api/ingest/sms` with a personal token (made and revoked in Settings, stored hashed, rate limited), a parser per bank with a Groq fallback, an `inbox_items` table, the review pile UI, a setup guide for both phones.
- **Samples (O, 2026-12-01):** built and tested on synthetic messages in the usual ICICI Bank and UPI formats (O banks with ICICI), not O's real ones. Any message the known-bank parser cannot read falls back to Groq and is marked in the pile, so a changed wording never loses an entry; a few real messages from O later (numbers blanked) confirm the patterns.
- **Privacy:** the messages contain balances; they go only to O's server. The Groq fallback sends one message's text; the known-bank parser sends nothing.

## 7. Share into Ledge

- **What:** on Android, once Ledge is installed, it appears in the share sheet. Sharing an SMS or any text sends it into the To review pile through the same parser as 6. Images (receipts, UPI screens) need reading text from a picture, so they come later.
- **Reuses:** the PWA manifest (`share_target`), the parser and pile from 6.

## 8. Statement import

- **What:** drop a CSV or Excel statement on the Expense Tracker; Ledge maps the columns (remembered per bank), shows the rows in the To review pile, and skips ones already there (same date, amount and reference). PDF later.
- **Samples:** a synthetic ICICI Bank statement in its usual net-banking layout (a few header rows, then date, remarks, withdrawal, deposit and balance columns). Column mapping is chosen on screen and remembered, so a different layout still imports.
- **New dependency:** a small Excel reader (to be named and justified when built).

## 9. Net worth

- **What:** a Net worth tab or card: current value of each investment (typed in by O, with the date it was updated), cash and bank balances, minus what is left on each loan (worked out from the EMI series). A line chart of net worth by month.
- **Open:** typed-in values only, or fetch mutual fund NAVs automatically? (Proposal: typed in; automatic is a later idea.)

## 10. Daily plan

- **What:** a short morning screen ("Plan today"): overdue, today's tasks and routines, each with a time estimate, and a total against the hours O has free. An evening "Close the day": tick, move to tomorrow or drop what's left, then one line for the journal.
- **Reuses:** Today view, time estimates from Plans, the journal page.

## 11. Habits view

- **What:** routines (frequent repeats) on their own screen: current and best streak, "4 of 7 this week" and a calendar heatmap of the year.
- **Reuses:** routines and their completed snapshots (`recurrence_origin_id`).

## 12. On This Day

- **What:** on a journal page, a small card with the same date a month and a year ago: the entry's first lines, mood, tasks done, money spent.
- **Reuses:** journal day facts.

## 14. Weekly review page

- **What:** every Sunday, a page for the week: tasks done and slipped, routines kept, money in and out against last week and the budget, moods, then a box to write. AI can sit on top later.
- **Reuses:** everything above; the "Weekly review page" parked in `docs/ideas.md`.

## 15. Play Store listing (TWA)

- **What:** route A in `docs/specs/android-app.md`: a Trusted Web Activity made with Bubblewrap, so Ledge is on the Play Store, opens full screen and keeps its push reminders.
- **New:** an `android/` folder, a `/.well-known/assetlinks.json` route (the proxy must let it through; that file is being edited by the public page session, so this waits until that work is committed), store listing text and screenshots.
- **Blocking:** O's Google Play developer account (one-time USD 25 fee, identity check), the final hostname, and an app signing key O keeps safe.

## 16. Encryption (O asked, 2026-12-01; proposal)

- **Layers, cheapest first:** HTTPS in transit (done, Cloudflare); the server's disk encrypted (BitLocker or LUKS, O's step); **backups encrypted** before they leave the machine (`age`, S); the journal end to end, with a key made from the journal PIN in the browser so the server stores only ciphertext (M).
- **Why not the whole app end to end:** the server could no longer read the data, so search, summaries, budgets, reminders, Wrapped, SMS reading, PDF reports and AI would all stop or move into the browser. Lunatask can do it because it does almost nothing on the server.
- **Wording:** say "encrypted" on the public page only for what really is.
- **Decision (O, 2026-12-02):** journal end-to-end encryption is parked (`docs/ideas.md`). Pros: nobody, the server's owner included, can read entries without the passphrase; a real promise if others sign up. Cons: a forgotten passphrase loses entries for good; a PIN-derived key is too weak, so it needs a long passphrase; search moves into the browser; anything reading entries on the server (exports, future AI) stops; every new device needs the passphrase. With one user who runs the server, disk encryption, encrypted backups and the PIN lock already cover the realistic risks.

## 17. Payments and plans (O asked, 2026-12-01; proposal)

- **Needs first:** public hosting for other people (§16 Q3, `docs/ideas.md`), a terms, privacy and refund page, and a provider that can pay O in India. Stripe in India has limited new sign-ups; Razorpay (UPI AutoPay, cards) is the usual choice. Check both before building.
- **Shape:** Free (everything without AI, plus a monthly AI allowance, e.g. 3 plans and 30 voice captures) and Premium (₹89 to ₹200 a month, price open). Checkout on the provider's page, never card details in Ledge.
- **Not hackable from the browser:** the server alone decides what a user may do. Premium is a row in Ledge's database written only by the provider's **signed webhook** (signature checked, each event handled once); every AI action counts usage in the database and checks the limit before calling Groq, like the voice limit today; the browser only ever shows what the server says. Someone running their own copy of the open-source code gets it free, which is fine: they pay for their own server and Groq key.
- **Size:** L (2 to 3 days with tests), after hosting moves.

## Telegram capture bot (O to decide)

- **What it is:** a private Telegram bot only O can talk to. He sends it a message like "chai 20" or "pay rent tomorrow 5pm"; Telegram passes the message to a Ledge address (a webhook); Ledge reads it with the same parser voice capture uses, saves it, and replies "Logged ₹20 · Food · Undo". Voice notes could go through Whisper the same way.
- **Why:** capture from a chat app that is always open, on any phone, without opening Ledge.
- **Needs:** a bot token from Telegram's BotFather, O's Telegram user id locked in (everyone else ignored), a webhook route checked with Telegram's secret header.
- **Size:** M. Not in the order above until O says yes.

---

## Build plan (sprint 1, 2026-12-01)

One branch `feat/money-first`, one PR, built with `/build-feature`. O approved the features, the nav change and the new reminder rules on 2026-12-01. Rules settled while planning:

- **Reminders:** a task with a date and time reminds at its due time by default, old tasks included (the "created after the default changed" rule goes; existing `none` defaults become `at_due`; a task can still pick None). A date-only task due today gets two **grouped** nudges while open: morning (the existing morning time, 09:00) and evening (20:00), one notification per slot listing the tasks; both times changeable, or off. No date, no reminder. Earlier days never nag. A default moment more than 15 minutes old when first seen is marked sent without sending, so switching the rules on sends no backlog. Notifications drop `icon` (the logo showed twice) and use a white-on-transparent `badge`.
- **Bill reminders:** EMIs still scheduled and repeating entries still unconfirmed, due today: one notification each at the morning time, with **Paid** and Snooze. On by default.
- **Repeating money:** monthly templates (`finance_recurring`) make an **unconfirmed** entry on their day. Unconfirmed entries stay out of totals until confirmed, and count as bills still due in safe to spend.
- **Budget:** one total per month or salary cycle, covering expenses and EMIs; investments are not spending. Safe to spend = budget − spent so far (confirmed expenses, paid EMIs) − still due before the period ends (scheduled EMIs, unconfirmed or not yet made repeats), divided by the days left including today. 80% and 100% warnings are shown, not pushed.
- **Rules:** saving an entry (create or edit) with a category or Need/Want remembers it for that name (lower-cased, trimmed, per kind). Rules fill an untouched field in the entry sheet and beat the model's guess in voice.
- **Phone nav:** a fixed bottom bar: Home, the first three modules (Expense Tracker labelled "Money"), Search; labels under icons; safe area; the round + floats above it on the right. The scroll-away behaviour of 2026-11-30 stays.
- **Shared files:** the migration and schema belong to wp1; the Home page, the Summary page and Settings pages are wired by the orchestrator at integration, from components the packages export.

| wp  | Name                                  | Model  | Depends on | Runs         |
| --- | ------------------------------------- | ------ | ---------- | ------------ |
| 1   | Data: schema, migration, data fns     | opus   | none       | alone, first |
| 2   | Phone nav                             | sonnet | none       | parallel     |
| 3   | Reminders overhaul and bill reminders | opus   | wp1        | parallel     |
| 4   | Ledge Wrapped                         | sonnet | wp1        | parallel     |
| 5   | Budget and safe to spend              | sonnet | wp1        | parallel     |
| 6   | Repeating money, finder, rules UI     | sonnet | wp1        | parallel     |
| 7   | Encrypted backups, secret scanning    | sonnet | none       | parallel     |

### wp1: data

Files: `src/server/db/schema/*` (new tables, `finance.ts`, `user-settings.ts`), migration `0022_*`, `src/server/data/budgets.ts`, `finance-recurring.ts`, `finance-rules.ts`, `src/modules/expenses/rules.ts` (pure), `src/modules/expenses/money-first-schema.ts` (Zod), `src/server/data/finance.ts` (totals skip unconfirmed), export data, tests.
Do: `budgets` (user, category null = total, amount_minor > 0, one total per user); `finance_recurring` (user, kind income|expense|investment, title, category, amount_minor, payment_method, spend_label, day_of_month 1–31 clamped to month end, starts_on, ends_on null, last_made_on null, paused); `finance_rules` (user, kind, match_key, category null, spend_label null, unique per user+kind+match_key); `finance_suggestion_dismissals` (user, key); `day_nudges` (user, date, slot morning|evening, unique: the claim for grouped nudges). `finance_entries` gains `confirmed` (default true), `recurring_id` (FK, set null), `reminded_key`. `user_settings` gains `reminder_evening_time` (20:00), `day_nudges_on` (true), `bill_reminders_on` (true), `wrapped_dismissed_year` (int null); a data step sets `reminder_default='at_due'` where it is `none`. Data functions (all take `userId`, ownership checked): budget get, set, clear; recurring list, create, update, pause, delete, `materializeRecurring(userId, today)` (idempotent: one unconfirmed entry per template per month, on or after its day), `confirmEntry`; rules list, delete, `learnRule`, pure `applyRules(rules, {kind, title})` and `normalizeKey`; dismissals add and list. Totals in `finance.ts` (summary, categories, monthly, reports) count confirmed rows only.
Done when: migration applies on fresh and existing DBs; integration tests: user B cannot read or change A's budgets, templates, rules; `materializeRecurring` idempotent across two calls and month ends (the 31st in February); unconfirmed rows left out of totals; `learnRule` upserts. Unit tests for `applyRules` and `normalizeKey`. Typecheck, lint, test pass.

### wp2: phone nav

Files: `src/components/shell/mobile-tab-bar.tsx`, `tab-icons.tsx`, `fab.tsx`, `app-main.tsx`, the tab bar and + rules in `src/app/globals.css`, e2e selectors that change (`tests/e2e/phone.mobile.spec.ts` and others).
Do: the nav rule above; filled icon, label and `aria-current` on the current tab; the existing + buttons (`data-fab`) move above the bar's top edge on the right through CSS only; page bottom padding follows the new height; desktop and tablet unchanged.
Done when: 375 and 414 px, light and dark, no overlap with content, visible focus, e2e selectors updated; typecheck, lint, test pass.
Out of scope: `quick-add.tsx`, `transaction-launcher.tsx`.

### wp3: reminders overhaul and bill reminders

Files: `src/server/reminders.ts`, `src/modules/reminders/*`, `src/server/data/reminders.ts`, `src/app/api/reminders/**` (new bill paid and snooze routes), `public/sw.js`, `scripts/make-icons.py`, `public/icons/ledge-badge-96.png`, `src/modules/account/components/notifications-section.tsx`, `src/modules/todos/components/quick-add.tsx`, `reminder-field.tsx`, `src/modules/todos/reminders.ts`, `src/modules/voice/*`, `docs/specs/reminders.md`, tests.
Do: the reminder and bill rules above; grouped nudges claimed through `day_nudges`; Settings › Notifications: default for timed tasks, morning and evening times, day nudges on or off, bill reminders on or off; quick add shows Date, Time and Reminder chips in the main body (Reminder once there is a date); voice: optional reminder on a task ("remind me 10 minutes before"), on the review card and saved; `applyRules` applied to spoken entries before the model's category; sw.js drops `icon`, uses the badge, handles bill Paid.
Done when: unit tests for the moments (default for old tasks, the 15-minute rule, nudge slots, quiet hours); integration tests with a fixed clock (one grouped nudge per slot, never twice, none for earlier days, a bill reminder once, Paid marks the EMI paid or confirms the entry, another user's entry refused); quick add and voice on phone and desktop; typecheck, lint, test pass.

### wp4: Ledge Wrapped

Files: `src/modules/wrapped/**`, `src/app/(app)/wrapped/**`, `src/server/data/wrapped.ts`, `src/modules/account/components/data-sections.tsx` (Year in review link), tests.
Do: `getYearInReview(userId, year)` (tasks done and busiest month, longest routine streak, money in and out, savings rate by month, top categories, need vs want, plans finished, journal days and mood by month); a story of full-screen cards (tap or swipe, arrow keys, progress bars, close) that skips empty cards; a last share card drawn on a canvas (Save image, Web Share), amounts hidden unless switched on; reduced motion; `WrappedHomeCard` (20 Dec to 15 Jan, dismiss sets `wrapped_dismissed_year`) for the orchestrator to place on Home; `?y=` for any past year.
Done when: integration test for the aggregates and ownership; phone and desktop, light and dark, keyboard; typecheck, lint, test pass.

### wp5: budget and safe to spend

Files: `src/modules/expenses/safe-to-spend.ts` (pure), `src/server/data/safe-to-spend.ts`, `src/modules/expenses/components/safe-to-spend-card.tsx`, `src/modules/home/safe-to-spend-line.tsx`, `src/modules/account/components/money-section.tsx` (budget field), budget actions, tests.
Do: the budget rule above, salary-cycle aware (`money-period.ts`); Summary card (left, per day, spent, what is still due, 80% and 100% states); Home line component; budget field in Settings › Money.
Done when: unit tests (cycle and month, month end, over budget, no budget); phone and desktop, light and dark; typecheck, lint, test pass.

### wp6: repeating money, subscription finder, rules UI

Files: `src/modules/expenses/actions.ts`, `schema.ts`, `entry-sheet.tsx`, `entry-fields.tsx`, the entries list components (unconfirmed state, Confirm), new `subscriptions-card.tsx`, `subscription-suggestion.tsx`, `subscription-finder.ts` (pure), `src/modules/account/components/money-rules.tsx`, `src/app/(app)/expenses/layout.tsx` (calls `materializeRecurring`), tests.
Do: a "Repeats monthly" switch when creating income, an expense or an investment (a template from next month); unconfirmed entries shown muted with Confirm; a Subscriptions card (count, yearly total; tap for the list: pause, delete, edit amount); the finder (same name, amounts within 10%, 3 of the last 4 months, no template) as one suggestion at a time with Make it repeat and Not a subscription; `learnRule` on create and update; the entry sheet fills an untouched category and Need/Want from rules; a rules list component for Settings › Money.
Done when: unit tests for the finder; integration test for the actions' ownership; phone and desktop, light and dark; typecheck, lint, test pass.

### wp7: encrypted backups and secret scanning

Files: `scripts/backup.sh`, `scripts/restore.sh`, `Dockerfile` (a `backup` stage with `age`), `docker-compose.yml`, `.env.production.example`, `docs/guides/deploy.md` §9, `.github/workflows/ci.yml` (a gitleaks job), `.gitleaks.toml` if needed.
Do: with `BACKUP_AGE_RECIPIENT` set, dumps are written as `.sql.gz.age`, otherwise as today; restore takes `--identity <file>` for `.age` files; the guide explains making a key and keeping the private half off the server; CI fails on a committed secret.
Done when: backup and restore tried locally with and without a key; the workflow is valid; typecheck, lint, test pass.

---

## Sprint 2 plan: going public (O's choices, 2026-12-02)

Phase 18 (sprint 1) merged as PR #13 on 2026-12-02. Sprint 2 follows O's order: the cloud server, then payments. One branch and one PR, built with `/build-feature` once O says go.

- **Ready for other people:** email verification at sign-up (Resend, already used for password resets); Terms, Privacy and Refund pages (needed by Razorpay); AI limits counted on the server per person per month; a small owner-only view of users and AI cost.
- **Oracle Cloud Always Free:** an Ampere (ARM) machine running the existing Docker Compose stack behind the Cloudflare Tunnel; images checked to build for arm64; a step-by-step guide (account, machine, firewall, Docker, tunnel, `.env`); encrypted backups copied off the machine; the laptop's data moved across with one trial restore. Oracle's free capacity is sometimes out of stock in a region, and idle free machines can be reclaimed, so the guide covers both. Moving to a paid provider later is the same Compose file plus a restore.
- **Payments with Razorpay:** Free, and Premium at ₹89 a month. Free gets 3 plans and 30 voice captures a month. A `subscriptions` table written only by Razorpay's signed webhook (signature checked, each event handled once); checkout on Razorpay's page (test mode until O's account is live); an upgrade screen when a limit is reached; cancel from Settings. Nothing the browser sends can switch Premium on.
- **Not in this sprint:** journal end-to-end encryption (parked, `docs/ideas.md`); SMS forwarding, Share into Ledge and statement import (Sprint 3); net worth, daily plan, habits, On This Day and the weekly review (Sprint 4); the Play Store (Sprint 5).
- **Needs from O:** an Oracle Cloud account (a card for the identity check; the free tier is not charged), a Razorpay account (KYC; test keys are enough to build), and the hostname for the public site.
