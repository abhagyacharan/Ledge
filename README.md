# Ledge

**The everyday ledger.** Tasks, money, a daily journal and goal plans in one calm app, built phone first. Free to use, with a Premium plan for heavier AI use.

**Live:** https://ledge.abhagyacharan.xyz/ · **Version:** 1.0.0 (launched December 2026)

<p>
  <img src="public/site/phone-home-dark.png" alt="Ledge Home on a phone: greeting, what is due today, money left until salary" width="23%" />
  <img src="public/site/phone-money-dark.png" alt="Expense Tracker summary on a phone" width="23%" />
  <img src="public/site/phone-plans-dark.png" alt="A goal plan on a phone" width="23%" />
  <img src="public/site/phone-journal-dark.png" alt="A journal day on a phone" width="23%" />
</p>

<img src="public/site/laptop-tasks-dark.png" alt="The Tasks overview on a laptop" width="94%" />

## What's in it

| Module            | What it does                                                                                                                                           | Spec                                                                           |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------ |
| Tasks             | Overview, Today, Upcoming, lists, subtasks, repeats and routines, natural-language quick add, drag to reorder, swipe, Undo, Trash, search, shortcuts   | [CLAUDE.md §6](CLAUDE.md)                                                      |
| Expense Tracker   | Income, EMIs and loans, expenses, investments by month, salary cycle or year; budget with "safe to spend until salary"; repeating entries; PDF reports | [expenses](docs/specs/expenses.md), [salary cycle](docs/specs/salary-cycle.md) |
| Journal           | One private page per day with the day's facts and mood; optional PIN lock                                                                              | [journal](docs/specs/journal.md)                                               |
| Plans             | Describe a goal, answer a few questions, review the suggested tasks and add them as a plan; ask Ledge to change a task                                 | [plans](docs/specs/plans-redesign.md)                                          |
| Voice capture     | Hold + and speak tasks and expenses in eleven languages; always reviewed before saving                                                                 | [voice](docs/specs/voice.md)                                                   |
| Reminders         | Push notifications for tasks, bills and EMIs, even with the app closed; Done, Snooze and Paid buttons                                                  | [reminders](docs/specs/reminders.md)                                           |
| Wrapped           | The year in review as a story with a shareable card                                                                                                    | [money first](docs/specs/money-first-roadmap.md)                               |
| Account           | Email (verified) or Google sign-in, forgot password, devices, export (JSON and CSV), delete account, feedback                                          | [auth](docs/specs/auth-google-reset.md)                                        |
| Plans and billing | Free (3 plans and 30 voice captures a month) or Premium (₹89 a month, ₹799 a year) through Razorpay; India only for now; an owner view at `/admin`     | [going public](docs/specs/going-public.md)                                     |

It installs to a phone's home screen as an app (a PWA: [pwa](docs/specs/pwa.md)), in light and dark (dark by default). Voice and Plans need a Groq API key; reminders need VAPID keys; billing needs Razorpay keys. Without them, those features stay off and everything else works.

## How it works

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/design/system-design-dark.png">
  <img alt="How Ledge works: phones and laptops reach Cloudflare over HTTPS, then a Cloudflare Tunnel to the Next.js app on an Oracle Cloud server running Docker Compose with Postgres, a one-shot migrate job and a nightly encrypted backup copied off-site. The app talks to push services, Groq, Resend, Razorpay and Google." src="docs/design/system-design.png">
</picture>

- **One server, no open ports.** Cloudflare's tunnel is an outbound connection from the server, so nothing listens on the internet. The same Compose file runs on a home server.
- **Every query is filtered by the signed-in user**, and the database enforces it too (composite foreign keys on `(id, user_id)`).
- **Money is integer paise; dates are "floating"** and read in each person's time zone.
- **AI calls go through the server only**, with strict JSON schemas, a daily limit per person, and usage stored as counts (never the text).
- **Premium is set only from Razorpay's signed webhook** (or a signed checkout answer), after re-reading the subscription from Razorpay.

A designed version of this diagram can be made from [docs/design/prompts/system-design.md](docs/design/prompts/system-design.md).

## Tech stack

Next.js 16 (App Router) and TypeScript · Tailwind, shadcn/ui, Base UI, Motion · PostgreSQL 18 with Drizzle · Better Auth · Zod · Groq (Whisper and a language model) · Resend · Web Push · Razorpay · Vitest and Playwright with axe · Docker Compose and Cloudflare Tunnel · GitHub Actions (checks and gitleaks).

## Setup

Requires a current Node.js (developed on 26.2), [pnpm](https://pnpm.io) 12 and Docker.

```bash
pnpm install
cp .env.example .env        # then set BETTER_AUTH_SECRET (e.g. openssl rand -base64 32)
pnpm db:up                  # Postgres 18 on 127.0.0.1:5433
pnpm db:migrate             # apply migrations
pnpm db:seed                # optional: demo data (demo@ledge.test / demo-password-123, dev only)
pnpm dev                    # http://localhost:3000
```

Port 5433 (not 5432) avoids clashing with other local Postgres containers. In development, emails (verification, reset) print in the dev server's console, and `VOICE_FAKE=1` answers voice and planner requests from built-in rules without Groq.

## Environment variables

Copy `.env.example` to `.env` and fill it in. Each optional group turns one feature on; a test checks that `docker-compose.yml` passes every variable to the app.

| Name                                                                                               | Purpose                                                                                                           |
| -------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `DATABASE_URL`                                                                                     | Postgres connection string                                                                                        |
| `BETTER_AUTH_SECRET`                                                                               | Long random string (32+ chars)                                                                                    |
| `BETTER_AUTH_URL`                                                                                  | Public base URL of the app (https in production)                                                                  |
| `ALLOW_SIGNUP`                                                                                     | `true` or `false`                                                                                                 |
| `TZ`                                                                                               | Server timezone (`Asia/Kolkata`)                                                                                  |
| `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`                                                | The Postgres container's credentials; must match `DATABASE_URL`                                                   |
| `CLIENT_IP_HEADER` (optional)                                                                      | The header a proxy sets to the visitor's address (`cf-connecting-ip` behind Cloudflare)                           |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` (optional)                                              | "Continue with Google"                                                                                            |
| `RESEND_API_KEY`, `EMAIL_FROM` (optional)                                                          | Verification, reset and feedback emails. Needed in production for open sign-up                                    |
| `GROQ_API_KEY` (optional)                                                                          | Voice capture and Plans. `VOICE_FAKE`, `GROQ_TRANSCRIBE_MODEL`, `GROQ_PARSE_MODEL`, `VOICE_DAILY_LIMIT` tune them |
| `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` (optional)                                | Reminders as push notifications; make a pair with `pnpm push:keys`                                                |
| `OWNER_EMAIL` (optional)                                                                           | This account has no monthly limits and sees `/admin`                                                              |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, `RAZORPAY_PLAN_ID` (optional) | Free and Premium plans; without all four, billing is off and nobody has limits                                    |
| `RAZORPAY_PLAN_ID_YEARLY` (optional)                                                               | The yearly plan; without it only monthly is offered                                                               |
| `TEST_DATABASE_URL` (optional)                                                                     | Overrides the integration-test database (default `ledge_test`)                                                    |

The server's template, `.env.production.example`, adds `APP_PORT`, `BACKUP_UID`, `BACKUP_GID`, `BACKUP_AT`, `BACKUP_AGE_RECIPIENT` and `BACKUP_PING_URL`.

## Test

```bash
pnpm typecheck && pnpm lint && pnpm test     # about 1,400 unit and integration tests against a real Postgres
pnpm test:e2e                                # Playwright, desktop and phone, with an accessibility audit
```

`pnpm test` creates and migrates its own `ledge_test` database; `pnpm test:e2e` uses `ledge_e2e` and its own server on port 3100. Your dev data is never touched. CI runs typecheck, lint, format, the tests, the browser tests (in three parts), a start of the production image with a migration and a backup, and a secret scan on every push.

## Deploy

Ledge runs anywhere Docker Compose does, reached over HTTPS through a Cloudflare Tunnel with no inbound ports.

- **Oracle Cloud Always Free (where it runs now):** [docs/guides/deploy-oracle.md](docs/guides/deploy-oracle.md)
- **A home server:** [docs/guides/deploy.md](docs/guides/deploy.md) (the full step-by-step reference)
- **Payments:** [docs/guides/razorpay.md](docs/guides/razorpay.md) (test mode, activation, going live)

In short, on the server:

```bash
cp .env.production.example .env   # fill in the secrets and your https address
mkdir -p backups
docker compose up -d --build      # db, one-shot migrate, app, nightly backup
curl http://127.0.0.1:3000/api/health
sh scripts/deploy.sh              # later updates: backup, pull, rebuild, health check, prune
```

## Backup and restore

The `backup` container dumps the database every night at 02:30 India time into `./backups/daily` (14 kept) and `./backups/weekly` (8 kept), optionally encrypted with [age](https://age-encryption.org) (`BACKUP_AGE_RECIPIENT`). **Copy `./backups` off the machine** (rclone; guide §9.2).

```bash
docker compose run --rm --entrypoint "sh /backup.sh once" backup          # a backup now
sh scripts/restore.sh backups/daily/<file>.sql.gz                          # practice restore into a scratch database
sh scripts/restore.sh backups/daily/<file>.sql.gz --live                   # replace the live database (asks you to type RESTORE)
sh scripts/restore.sh backups/daily/<file>.sql.gz.age --identity <keyfile> # an encrypted backup
```

## Documentation

- [docs/README.md](docs/README.md): a map of every doc (specs, design, guides, decisions, ideas).
- [docs/retrospective.md](docs/retrospective.md): what building Ledge taught, mistakes included.
- [docs/plain-english/](docs/plain-english/README.md): the whole project explained without jargon.
- [CLAUDE.md](CLAUDE.md): working rules, stack, layout and current status (read by coding agents).
- [playbook/](playbook/README.md): the reusable workflow kit for the next project (skills, agents, runbooks).

## Repository layout

The app is in `src/` (routes in `src/app`, one folder per feature in `src/modules`, server-only code in `src/server`), tests in `tests/`, server scripts in `scripts/`, docs in `docs/`. The root holds only files tools look for there, plus `CLAUDE.md`, `AGENTS.md` and `PRODUCT.md` (notes for coding agents).

## Licence

Copyright (C) 2026 Bhagya Charan Aela.

Ledge is free software under the [GNU Affero General Public License, version 3](LICENSE) (AGPL-3.0-only). You may read, run, change and share it. If you run a changed copy as a service that other people use over a network, you must offer them the source of your changes under the same licence. It comes with no warranty.

The licence covers the code only. The name Ledge and its logo are not licensed for use in other products.
