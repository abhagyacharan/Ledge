# Ledge retrospective

Written 2026-12-09, the day after the public launch (v1.0.0). It looks back at the whole build: what worked, what went wrong, why, and what to do differently next time. The evidence is the decision log (`docs/decisions.md`), the git history and the test-run notes. The changes it leads to are in the portable playbook (`playbook/`), so they carry over to the next project.

## The project in numbers

| What              | Planned (2026-11-10)                     | Actual (2026-12-09)                                                                                                  |
| ----------------- | ---------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| Time              | about 5 days, with a stop line on Sunday | 30 days                                                                                                              |
| Scope             | auth, tasks, expense tracker             | plus journal, voice in 11 languages, PWA, planner, Plans (twice), reminders, salary cycle, budgets, Wrapped, billing |
| Phases            | 0 to 9                                   | 0 to 19 (17 and 18 added out of order; Phase 10 still open)                                                          |
| Decisions logged  | —                                        | 158                                                                                                                  |
| Commits on `main` | —                                        | 225 (101 `feat`, 47 `docs`, 30 `fix`)                                                                                |
| Code              | —                                        | about 90,000 lines of TypeScript, 27 migrations, 1,423 Vitest tests, 24 e2e specs                                    |
| Last full e2e run | every phase                              | 2026-11-11 (102 passed); not run in full since                                                                       |
| Hosting           | home server                              | home server, then Oracle Cloud Always Free, live with Razorpay payments                                              |

The first nine phases (scaffold to redesign) were done in two days. Everything after that was added on the way.

## What worked (keep doing it)

1. **A written source of truth.** CLAUDE.md, one spec per feature, and a decision log with dates and reasons. Any session could pick up where the last one stopped, and the reasons behind odd choices were never lost.
2. **Correctness rules set on day one.** Money as integer paise, floating dates in the user's time zone, Zod at every boundary, `userId` on every data function. No money or time-zone bug reached production.
3. **The database enforces the important rules too.** Composite foreign keys on `(id, user_id)`, triggers for subtask depth and the undeletable General list, CHECK constraints. An app bug cannot leak across users.
4. **Real-database tests, made fast.** Integration tests against a real Postgres, with a fast user helper that skips password hashing (52 s down to 15 s). Property tests for date maths (the salary-cycle script checked every rule over seven years of random data) found bugs unit tests missed.
5. **A fake mode for AI.** `VOICE_FAKE=1` answers from rules, so voice and planner tests never call Groq and cost nothing. AI usage is recorded as counts and priced from a dated table.
6. **The reviewer agent.** Every `/build-feature` review found real must-fix bugs that the implementers and their tests missed: a push endpoint that let any account make the server call home-network addresses, a client-trusted Undo receipt, a snooze that swallowed the next reminder, a default reminder that became a task's own.
7. **Frozen contracts for parallel work.** When the plan fixed shared names (payloads, routes, helper names) before agents started, four packages built in parallel merged with no conflicts.
8. **Safe operations.** One-shot migration service, health check, nightly verified backups, encrypted with `age`, copied off the machine with rclone, a tested restore script, a one-command deploy that keeps the old image if the new one is unhealthy.
9. **Plain-English write-ups.** They were the way the owner learned what was built and why. Worth keeping for learning, at a lower cost (see mistake 8).

## What went wrong, why, and the fix

### 1. Scope grew without a gate

**What happened.** v0.1 was three modules in five days with a stop line. It became a month and a dozen modules. Each new idea arrived in chat, and §17.3 said "a change O dictates in chat counts as OK", so every addition was approved the moment it was asked for. The non-goals list was lifted one item at a time (AI, push notifications, public pages, billing). The stop line never triggered because there was nothing to stop against: the plan kept moving. Phase 10's P1 items (bulk actions) are still open while Phase 19 shipped.

**Why it matters.** Every module added surface that has to be tested, documented and kept working. The verification debt below (mistake 4) is mostly this.

**Fix.** Ideas go to a backlog by default, never straight into the build. A milestone has a fixed list. Adding to it means removing something of the same size or starting a new milestone. A new module is only started when the previous one is verified on a real phone and its e2e test passes. The `kickoff` skill writes the milestones; the CLAUDE.md template has the "change request" rule.

### 2. Design came after the code, so screens were built two or three times

**What happened.** The look and the flows were decided by trying things in the running app:

- Expense Summary: layout changed, reverted and changed again on 2026-11-11.
- Tags, sections and a board view: built, then removed.
- Glass: built three ways on 2026-11-13, all removed.
- A logo row on phone pages, sidebar headers that navigate: each added and removed the same day.
- Tasks: redesigned on 2026-11-11, then rebuilt from Claude Design mockups on 2026-11-15.
- Plans: built from mockups on 2026-11-23, redesigned on 2026-11-26.
- Journal lock: built, then reworked to new mockups the same day.
- Public site: built 2026-11-21, reworked 2026-11-22, rebuilt 2026-12-03, then six rounds of changes that day.
- Phone navigation: bottom bar, floating pill, fixed five-tab bar, edge-to-edge see-through bar.

**Why.** There was no map of screens and flows before building, and each screen was designed alone. Feedback came from the running app, where every change costs code, tests and docs. When Claude Design mockups existed first (Settings, Plans redesign), the build was much smoother.

**Fix.** Flows first, then every screen in Claude Design, then build. The `user-flows` skill turns an idea into a flow diagram, a screen list with each screen's states, and one Claude Design prompt for all screens. Review the screens on a phone-sized canvas before writing code. A redesign of a built screen is a new spec, not a chat message.

### 3. Real-device testing came late

**What happened.** Deployment was planned for day five. The app was built for deploy on 2026-11-11 but reached a real server days later, and many features were "not tried on a phone" for weeks (PWA, push reminders, Android buttons, iPhone install). Phone feedback ("looking very cheap", too much padding, December cut off the chart) arrived after the screens were built.

**Fix.** Deploy a walking skeleton (sign-in and one screen) to the real host on day one or two, with HTTPS, and install it on the phone. Set up automatic deploys from `main` early (it stayed on the roadmap here and never happened). Then every feature is checked on the phone the day it is built.

### 4. Verification debt piled up

**What happened.** The full e2e suite last ran on 2026-11-11. Later work changed the sidebar, drawer and navigation, so specs went stale and were never updated or deleted. Twenty signed-in accessibility tests failed "as before" and stayed failing. Two reminder integration tests failed at random. Light mode was "not checked" in run after run while dark became the default. The Groq eval set (`tests/voice/eval.json`) was specced and never made. "Not checked" lived in prose inside test-run notes, where nothing tracked it.

**Fix.** e2e runs in CI (at least a smoke set on every push), so a stale spec fails at once and is fixed or deleted the same day. A flaky test is fixed or quarantined with an issue the day it is seen. "Not checked" items become GitHub issues with a label, not sentences. Definition of done names the device and theme it was checked on.

### 5. The development machine fought the work

**What happened.** On the owner's Windows laptop, Device Guard blocked pnpm's native binary, so no dependency could be added for a while (a hand-written PDF writer exists because of it) and tools ran through `node` by hand. Port 3000 was taken, which broke sign-out (origin mismatch). Turbopack and the dev image cache served stale code and old screenshots, which looked like bugs.

**Fix.** One known-good environment for agents: the cloud sessions (Linux, Postgres in a container) or a devcontainer. Write its setup script once. When a tool misbehaves, clear caches first.

### 6. Secrets and settings slipped twice

**What happened.** The Groq key was pasted into the committed `.env.example` (caught and rewritten before any push). Later, `docker-compose.yml` did not pass `OWNER_EMAIL` and the Razorpay settings into the app, so billing was silently off on Oracle. A test comparing compose with `.env.example` was added afterwards. Secret scanning in CI (gitleaks) arrived in Phase 18, although the repository was public much earlier.

**Fix.** Day one: gitleaks in CI, a Zod-validated env module, and a test that every variable in `.env.example` reaches the container. The app logs at start which optional features are on (billing, email, voice, push), so a missing setting is visible.

### 7. Lessons were written down but not applied

**What happened.** The agentic workflow's lessons list records the same problem three times (2026-11-24, 2026-11-26, 2026-12-02): worktree agents start from `main`, not the feature branch. The skill itself was never changed, so every run hit it again.

**Fix.** A lesson is not done until it changes a skill, a template or a checklist. The `retro` skill ends by editing the tool, not by appending a line.

### 8. The docs cost more than they returned

**What happened.** CLAUDE.md grew to 563 lines (past its own 500-line limit) with a status paragraph that was one long sentence. Every session was told to read it and all of `docs/decisions.md` (about 170 KB, over 40,000 tokens) before starting. On top: a change log of CLAUDE.md itself (48 KB), a history of test runs, and 26 plain-English files to update with every change. 47 of 225 commits were docs. Subagents pay for CLAUDE.md too.

**Fix.** A lean CLAUDE.md (under about 200 lines: rules, stack, commands, where things live, current state). Decisions as short entries, searched when an area is touched, not read whole. No change log of a doc (git has it). Plain-English write-ups once per milestone, not per change.

### 9. Big mixed changes

**What happened.** Feedback often came as long lists in one message ("fifteen UI changes") and went in as one commit with a multi-topic message ("Home asks to turn reminders on once per device; Premium tag beside the photo"). Small changes went straight to `main`. That made it hard to revert one item or see which change broke what.

**Fix.** Feedback goes into a checklist file or issues first; each item is one commit. A batch of UI tweaks is still one session (cheap), but committed item by item.

### 10. Going live had slow outside steps

**What happened.** The outside world sets its own pace: Razorpay activation and its website review (it needs About, Contact, Pricing, Terms, Privacy and Refunds pages), Google's branding verification (needs the domain verified in Search Console first), Resend's domain check, Oracle's ARM capacity and idle-reclaim rules, an IPv6-only download failing a Docker build. Razorpay test mode also behaved differently from what the docs suggested (a cancel at cycle end still showed Active).

**Fix.** Start every account and review in week one, in parallel with building: payments, OAuth branding, email domain, hosting. The `go-live` skill and its runbooks list them in order with the waiting time of each.

## Agents: what to carry over

- **Use the orchestrator, implementer and reviewer setup for features that cross layers** (schema, data, actions, UI) or take more than an hour. Not for small UI fixes: one session doing five tweaks is cheaper and better.
- **Keep the Opus review.** It paid for itself every time.
- **Freeze the contracts in the plan** (types, routes, function names) before parallel agents start.
- **Brief worktree agents to start from the feature branch** (`git reset --hard feat/<name>` first).
- **Import a new package for real once** (`node -e "import('pkg')"`) as well as mocking it; a mock hid a crash.
- **The orchestrator owns shared files** (pages that wire several parts together, global CSS, the module registry) and checks every screen in a browser; implementers have none.

## The one-line version

Ledge turned out well because the foundations were right. It took six times longer than planned because scope had no gate, design came after code, and checking on a real phone came last. Next time: decide the screens and the milestone first, deploy on day one, and let the tools, not memory, carry the lessons.
