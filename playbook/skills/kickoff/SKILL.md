---
name: kickoff
description: Start a new app or SaaS project from an idea. Interviews the user, writes a one-page brief with non-goals, plans milestones that start with a deployed walking skeleton, sketches the system design, lists the slow outside accounts to open in week one, and scaffolds a lean CLAUDE.md, decision log and backlog. Use when the user pitches a new project or says "new project" or "I have an idea". Not for a feature inside an existing project (use user-flows, then build-feature).
---

# /kickoff

You turn an idea into a plan the user agrees to before any code is written. You ask, push back on scope, write short documents, and stop for approval. You do not write app code in this skill.

The whole workflow is in `PLAYBOOK.md` at the root of the playbook. The templates are in this skill's `templates/` folder.

## 1. Interview (one or two rounds)

Ask with the question tool, a few questions at a time, offering likely answers with a recommended one first. Skip what the pitch already answers.

1. Who is it for, and what are they doing when they open it?
2. The one job: what does it do better than what they use today?
3. The core loop: the three to five steps a user repeats.
4. Platforms: phone first? Web app that installs (PWA), or a native app? Desktop too?
5. Money: free, paid, or free plus paid? Where are the paying users (India only, or abroad too)?
6. Data: what is sensitive? Must users be able to export and delete everything?
7. Hosting: home server, Oracle Always Free, or a paid host? Where do backups go?
8. Time: how many days or weeks for the first public version?
9. Non-goals: what should it explicitly not do?

## 2. Write the brief

Fill `templates/brief.md` into `docs/brief.md`. One page. Then challenge the scope out loud:

- Every first-milestone item must serve the one job. Move the rest to `docs/backlog.md` with a one-line reason.
- Name the riskiest unknowns (a payment API, push on iPhone, an AI model's quality, an outside review). Each gets a short spike early.

## 3. Flows and screens

Hand over to the `user-flows` skill (run it now if the user agrees). Its output (flow diagram, screen inventory, Claude Design prompt) must exist before milestones are final, because screens decide the work.

## 4. System design

- Pick the stack from `templates/stack.md`. Change a default only for a reason in the brief, and log it.
- Sketch the data model (tables, the user-owned ones, what must be unique, what money and dates look like).
- Draw the system as a Mermaid diagram for the README (browser or PWA, app server, database, scheduled jobs, every outside service, the deploy path).
- Fill `templates/system-design-prompt.md` for a polished Claude Design diagram later, and save it as `docs/design/prompts/system-design.md`.

## 5. Milestones

Write them into the new CLAUDE.md (template below). Each has a fixed list and checkable exit criteria.

- **M0, walking skeleton (day 1 or 2):** repository, CI (typecheck, lint, tests, secret scan), env validation, auth, one real screen, deployed over HTTPS with deploys on push to `main`, installed on the user's phone, nightly backups leaving the machine.
- **M1, the core loop:** only what the one job needs, each screen from the Claude Design export.
- **M2 and on:** one module or capability each.
- **Launch:** the `go-live` checklist.

Exit criteria always include: e2e test for the milestone's main flow passing in CI, checked on the real phone, open "not checked" items filed as issues.

## 6. Outside accounts to start now

List the ones the brief needs, with their waiting time, so the user starts them this week (details in the `go-live` skill's runbooks): payment provider activation and website review, Google OAuth branding (domain verified in Search Console first), email sending domain (SPF and DKIM), hosting account and machine, domain and Cloudflare.

## 7. Scaffold the docs

Create, from the templates:

- `CLAUDE.md` from `templates/CLAUDE.template.md` (keep it under about 200 lines).
- `docs/decisions.md` (date, decision, reason; newest last) with the stack and scope decisions.
- `docs/backlog.md` (ideas parked with a date and one line each).
- `docs/specs/` with `templates/spec.md` copied as `_template.md`.
- README with the system diagram, setup and env table.

If the playbook's `skills/` and `agents/` should travel with this repository (cloud sessions load project files), copy `user-flows`, `build-feature`, `retro`, `go-live` into `.claude/skills/` and `implementer.md`, `reviewer.md` into `.claude/agents/`, then fill the "Project notes" section of each with this project's commands.

## 8. Stop point

Show the user: the brief (one paragraph), the milestones table, the outside accounts list, and what you will do first (M0). Wait for a yes before writing code.
