# Lessons

One line per lesson, newest at the bottom: date, project, the lesson, and the tool it changed. `/retro` appends here. A lesson without a tool change goes under "Watching" (three at most).

Format: `- YYYY-MM-DD (project): lesson → changed: <file>`

## Ledge (2026-11-10 to 2026-12-09)

Full write-up: Ledge's `docs/retrospective.md`.

- 2026-12-09 (Ledge): scope grew a dozen modules past the plan because a chat message counted as approval → changed: `kickoff/templates/CLAUDE.template.md` (change-request rule), `PLAYBOOK.md` rule 3.
- 2026-12-09 (Ledge): screens were designed in the running app and rebuilt two or three times (summary, tasks, plans, site, phone nav) → changed: `user-flows` skill (new), `PLAYBOOK.md` rule 1.
- 2026-12-09 (Ledge): phone testing came weeks late; feedback arrived after screens were built → changed: `kickoff` M0 walking skeleton deployed and installed on the phone, `PLAYBOOK.md` rule 2.
- 2026-12-09 (Ledge): e2e last ran in full on day 2, flaky and failing tests were left, "not checked" lived in prose → changed: `kickoff/templates/CLAUDE.template.md` (definition of done, issues labelled `not-checked`), `PLAYBOOK.md` rule 6.
- 2026-12-09 (Ledge): a locked-down Windows laptop blocked pnpm and caused hand-made workarounds → changed: `PLAYBOOK.md` rule 5 (one known-good environment).
- 2026-12-09 (Ledge): an API key went into the committed `.env.example`; compose missed the billing settings so billing was silently off in production → changed: `kickoff/templates/stack.md` (env test, gitleaks day one), `go-live/runbooks/launch-checklist.md`.
- 2026-12-09 (Ledge): the worktree-starts-from-main lesson was written three times and the skill never changed → changed: `build-feature` (Start line in every worktree brief), `retro` skill (new: lessons must change a tool).
- 2026-12-09 (Ledge): CLAUDE.md reached 563 lines and every session was told to read a 170 KB decision log → changed: `kickoff/templates/CLAUDE.template.md` (under 200 lines; search decisions, do not read whole).
- 2026-12-09 (Ledge): fifteen-item feedback lists went in as one commit → changed: `kickoff/templates/CLAUDE.template.md` rule 5, `PLAYBOOK.md` rule 7.
- 2026-12-09 (Ledge): payment activation, Google branding and email domain checks each took days → changed: `go-live` skill (start outside steps in week one), `kickoff` step 6.
- 2026-12-09 (Ledge): a mocked dependency hid a crash (web-push 4 has no default export) → changed: `agents/implementer.md`, `build-feature` brief.
- 2026-12-09 (Ledge): the Opus reviewer found real must-fix bugs on every run (SSRF through a push endpoint, a client-trusted Undo receipt) → changed: `build-feature` keeps the review step; `agents/reviewer.md` checks webhooks and outbound requests.
- 2026-12-09 (Ledge), worked: frozen contracts in the plan let four parallel packages merge without conflicts → changed: `build-feature` plan format has a Contracts line.
- 2026-12-09 (Ledge), worked: integer money, floating dates, ownership in the database, fake AI mode, property tests for date maths → changed: `kickoff/templates/stack.md`.

## Watching

- Whether the cloud sessions plus subagents are enough parallelism on one subscription, or a control plane (T3 Code) earns its place once a second provider is added.
