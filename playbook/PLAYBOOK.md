# The playbook: from idea to a live app with agents

How to build the next app with Claude, written after Ledge (a month, one developer, one Claude subscription). The why behind each rule is in `LESSONS.md` and in Ledge's `docs/retrospective.md`. The skills in `skills/` carry the steps out; this file is the map.

## The shape of a project

```mermaid
flowchart LR
  A[Idea] --> B[Brief<br/>/kickoff]
  B --> C[Flows and screens<br/>/user-flows]
  C --> D[Claude Design<br/>all screens]
  D --> E[Milestones<br/>M0 deployed day 1]
  E --> F[Build loop<br/>session or /build-feature]
  F --> G[Verify<br/>CI, e2e, real phone]
  G -->|next item| F
  G --> H[Go live<br/>/go-live]
  H --> I[Retro<br/>/retro]
  I -->|lessons change the tools| B
```

| Stage                | Skill            | You decide                       | Output                                                    |
| -------------------- | ---------------- | -------------------------------- | --------------------------------------------------------- |
| 1. Brief             | `/kickoff`       | who, the one job, money, scope   | `docs/brief.md`, backlog, non-goals                       |
| 2. Flows and screens | `/user-flows`    | the flow, the screen list        | flow diagram, screen inventory, one Claude Design prompt  |
| 3. Design            | Claude Design    | how it looks                     | exported screens in `docs/design/screens/`                |
| 4. Plan              | `/kickoff` (end) | milestone order                  | `CLAUDE.md`, milestones with exit criteria, system design |
| 5. Build             | `/build-feature` | approve the plan, approve a push | code, tests, a pull request                               |
| 6. Verify            | CI + you         | it feels right on the phone      | green CI, e2e, phone check                                |
| 7. Go live           | `/go-live`       | accounts, prices, legal text     | launch checklist, runbooks followed                       |
| 8. Retro             | `/retro`         | what annoyed you                 | lessons, and the skill or template each one changed       |

## Ten rules

1. **Screens before code.** Every screen of a milestone is drawn (flows, then Claude Design) before it is built. Changing a mockup costs minutes; changing built code costs code, tests and docs.
2. **Deploy on day one.** Milestone 0 is a walking skeleton (sign-in and one screen) on the real host, over HTTPS, installed on your phone, with automatic deploys from `main`. Every later feature is tried on the phone the day it is built.
3. **Scope has a gate.** A new idea goes to `docs/backlog.md`. It joins the current milestone only if something of the same size leaves it. A new module starts only when the last one is verified on the phone and its e2e test passes.
4. **Start the slow outside steps in week one.** Payment activation, OAuth branding, email domain, hosting account. They take days and need nothing from the code.
5. **One known-good environment.** Agents work in the cloud sessions (Linux, Postgres in Docker) or one devcontainer, set up once by a setup script. Not a locked-down laptop.
6. **Checks are automatic or they rot.** CI runs typecheck, lint, unit, integration, an e2e smoke set and a secret scan on every push. A failing or flaky test is fixed or deleted the day it appears. "Not checked" items are issues, not sentences.
7. **Small, single-topic commits.** A list of fifteen UI tweaks is done in one session but committed item by item, so any one can be reverted.
8. **Agents for big work only.** Orchestrator, implementers and reviewer for features that cross layers or take over an hour; one session for small fixes. Always keep the review.
9. **Lean context.** CLAUDE.md under about 200 lines. Decisions are searched, not read whole. No change log of a doc; git has it.
10. **Lessons change the tools.** A retro is done when a skill, template, runbook or rule changed, not when a line was written.

## Stage 1: the brief (`/kickoff`)

Answer these before anything else. The skill asks them.

- **Who** is it for, and what are they doing when they open it? (Ledge: one person, on a phone, right after paying.)
- **The one job** it does better than what they use today. Everything in the first milestone serves this job.
- **The core loop**: the three to five steps a user repeats daily.
- **Platforms**: phone first? Installable web app (PWA) or native? (A PWA covered Ledge, push notifications included.)
- **Money**: free, paid, or both. Where are the paying users? India only (Razorpay) or abroad too (a merchant of record such as Dodo Payments or Paddle).
- **Data**: what is sensitive (money, health, journal), who can see what, what must be exportable and deletable.
- **Hosting**: home server, Oracle Always Free, or a paid host. Decide the backup destination now.
- **Non-goals**: write them down. They are the first defence of scope.

## Stage 2: flows and screens (`/user-flows`)

- List the actors and how each arrives (link, notification, home-screen icon, share sheet).
- Draw each core flow as a diagram: screens are boxes, taps are arrows, decisions are diamonds, and every flow shows its empty, error and offline branches.
- Write the screen inventory: an id per screen (`1a`, `1b`, matching the Claude Design canvas), its purpose, how you get there, its main action, its states and the data it shows.
- Fix the navigation model once: tab bar (at most five), sidebar from tablet width, where Settings and Search live, what Back does, which screens have their own URL.
- Walk the three most common tasks through the diagram and count taps. Fix dead ends now.
- The skill then writes one Claude Design prompt for all screens: design tokens first, then each screen with its states, phone first, then desktop.

## Stage 3: design in Claude Design

- Paste the prompt. Iterate on the canvas, not in the app.
- Look at the phone screens at real size (or on the phone) before saying yes.
- Export the screens into `docs/design/screens/<name>/` and keep the prompt in `docs/design/prompts/`. Specs refer to screens by id.
- Decide the design system once (colours, type, radius, spacing, motion) and write it to `docs/design/system.md`. Later screens reuse it.

## Stage 4: the plan

- **System design**: a Mermaid diagram in the README from day one (client, server, database, outside services, scheduled jobs), and the Claude Design prompt in `templates/system-design-prompt.md` for a polished picture later.
- **Milestones**, each with a fixed list and exit criteria:
  - **M0, walking skeleton (day 1 or 2)**: repo, CI with secret scan, env validation, auth, one screen, deployed with HTTPS and automatic deploys, installed on the phone, backups running.
  - **M1, the core loop**: only what the one job needs.
  - **M2 and on**: one module each, in the order users need them.
  - **Launch**: the go-live checklist.
- **Risky unknowns first**: anything never done before (a payment API, push on iPhone, an AI model's quality) gets a one-hour spike in M0 or M1, not a surprise in M4.

## Stage 5: the build loop

Pick the cheapest way that works:

| The work                                            | How                                                                                      |
| --------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| One to a handful of small fixes or tweaks           | One session, one after another, one commit each, checks once at the end                  |
| A question or an investigation                      | One session; let it use the Explore agent for wide searches                              |
| Unrelated work while something else runs            | A second session in its own branch (cloud sessions run side by side)                     |
| A feature across layers (schema, data, actions, UI) | `/build-feature`: Opus plans, Sonnet implementers build, Opus reviews, you approve twice |
| Something huge                                      | A spec, split into stages, one `/build-feature` per stage                                |

**Feedback after trying the app** goes into a checklist (an issue or `docs/feedback/<date>.md`), then one session works through it with one commit per item.

**Definition of done** for every change: works on phone width and desktop, in the themes the app has; empty, loading and error states; input validated; ownership enforced and tested; tests for the logic; CI green; checked on the real phone for anything you touch with a thumb; docs updated where behaviour changed.

## Stage 6: verify

- Unit tests for pure logic (dates, money, parsers), with property tests for date maths.
- Integration tests against a real database, including "user B cannot touch user A's data".
- A small e2e set (three to eight flows) in CI, with an accessibility audit. Update or delete a spec in the same change that breaks it.
- AI features get a fake mode for tests and an eval set of real inputs before launch.
- The phone check is part of done, not a later phase.

## Stage 7: go live (`/go-live`)

The skill picks runbooks by what the project needs and writes a checklist ordered by waiting time:

- `hosting-home-server.md`, `hosting-oracle-free.md`: Docker Compose, Cloudflare Tunnel, no open ports, backups off the machine, restore tested.
- `payments-razorpay.md`: India, UPI and cards, subscriptions, webhooks.
- `payments-international.md`: selling abroad from India through a merchant of record.
- `auth-and-email.md`: email verification, Resend, Google sign-in and its branding review.
- `launch-checklist.md`: legal pages, limits, admin view, feedback, monitoring, security.

## Stage 8: retro (`/retro`)

After each milestone and after launch. The skill reads the git log, the decisions and the open issues, asks you three questions, writes the lessons, then changes the skill, template, runbook or rule that each lesson points at. If a lesson changes nothing, it is a watch item (at most three at a time).

## Agents on one subscription

- **The model split that worked:** Opus for planning, specs, unclear bugs and review; Sonnet for carrying out a clear brief; the Explore agent or Haiku for wide searches.
- **What a subagent costs:** it starts empty, reads CLAUDE.md and its brief, and re-reads the code it touches. Delegating pays only when the work is much bigger than the brief.
- **Parallel sessions are cheaper than parallel agents** for unrelated work: each session keeps its own context and you review each.
- **Worktrees** let agents edit in parallel without collisions. Brief each worktree agent to start from the feature branch, not `main`.
- **T3 Code and similar control planes** (one window over Claude Code, Codex, Cursor and others, with diffs, checkpoints and worktrees) pay off when you run several agent subscriptions side by side. With one Claude subscription, Claude Code's own cloud sessions, subagents and worktrees already give the same parallelism. Revisit if you add a second provider.
- **Watch usage:** after a big run, look at where the tokens went and note it in the retro.

## Stack defaults (decided, so no time goes into choosing)

Use these unless the brief says otherwise. They are what Ledge ran on, and they held up.

| Concern    | Default                                                                                     |
| ---------- | ------------------------------------------------------------------------------------------- |
| App        | Next.js (App Router) and TypeScript strict, Server Components and Server Actions            |
| UI         | Tailwind and shadcn/ui; Base UI Drawer for sheets; Motion; Lucide icons                     |
| Data       | PostgreSQL with Drizzle; ownership in composite foreign keys; integer minor units for money |
| Auth       | Better Auth (email and password, Google, email verification for public sign-up)             |
| Validation | Zod at every boundary; one env module                                                       |
| Tests      | Vitest against a real database, Playwright with axe for e2e                                 |
| Email      | Resend over plain `fetch`                                                                   |
| AI         | One provider through the server only, with a fake mode, usage counted, daily limits         |
| Phone      | A PWA first (manifest, service worker caching static files only, Web Push)                  |
| Deploy     | Docker Compose (db, one-shot migrate, app, backup), Cloudflare Tunnel, deploy on push       |
| Payments   | Razorpay for India; a merchant of record for abroad                                         |
| CI         | GitHub Actions: typecheck, lint, format, tests, e2e smoke, gitleaks                         |
