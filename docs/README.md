# Ledge docs

Where everything lives. `CLAUDE.md` at the repo root holds the rules and the current state; this folder holds the detail.

## Start here

| File                                        | What it is                                                                        |
| ------------------------------------------- | --------------------------------------------------------------------------------- |
| [`../README.md`](../README.md)              | Setup, environment variables, commands, deploy, backup and restore                |
| [`../CLAUDE.md`](../CLAUDE.md)              | Working rules, stack, layout, phases and status (kept current by Claude)          |
| [`decisions.md`](decisions.md)              | Every decision with its date and reason, newest last (append only)                |
| [`ideas.md`](ideas.md)                      | Parked ideas and the roadmap; nothing here is built without O's go-ahead          |
| [`retrospective.md`](retrospective.md)      | What building Ledge taught: what worked, mistakes, and the fixes                  |
| [`plain-english/`](plain-english/README.md) | The whole project explained for a non-programmer, phase by phase, plus a glossary |

## Folders

| Folder                             | Holds                                                                                       |
| ---------------------------------- | ------------------------------------------------------------------------------------------- |
| [`specs/`](specs/)                 | One spec per feature: what it does, the decisions behind it and how it was built            |
| [`design/`](design/)               | How Ledge looks: the design specs, the Claude Design prompts and the exported screens       |
| [`guides/`](guides/)               | How-tos: deploying (home server, Oracle), Razorpay setup, agents                            |
| [`brand/`](brand/)                 | The logo: brief, concepts, the chosen mark and its usage rules                              |
| [`plain-english/`](plain-english/) | Layman write-ups (rules in its README)                                                      |
| [`reference/`](reference/)         | History moved out of `CLAUDE.md`: what each finished phase promised (`completed-phases.md`) |

## Specs

Every spec opens with a **Status** line: Built, Proposal or Replaced, with the date and phase.

| Spec                                                     | Feature                                                           | Status            |
| -------------------------------------------------------- | ----------------------------------------------------------------- | ----------------- |
| [`expenses.md`](specs/expenses.md)                       | Expense Tracker (Phase 7)                                         | Built             |
| [`journal.md`](specs/journal.md)                         | Journal, one page per day (Phase 11)                              | Built             |
| [`voice.md`](specs/voice.md)                             | Voice capture with Groq (Phase 12)                                | Built             |
| [`pwa.md`](specs/pwa.md)                                 | Installable app (Phase 13)                                        | Built             |
| [`voice-multilingual.md`](specs/voice-multilingual.md)   | Eleven languages for voice (Phase 14)                             | First stage built |
| [`planner.md`](specs/planner.md)                         | First goal planner (Phase 14)                                     | Replaced          |
| [`plans-module.md`](specs/plans-module.md)               | Plans module (Phase 15)                                           | Built             |
| [`plans-redesign.md`](specs/plans-redesign.md)           | Plans, second version (Phase 15.F)                                | Built             |
| [`reminders.md`](specs/reminders.md)                     | Task reminders as push notifications (Phase 16)                   | Built             |
| [`salary-cycle.md`](specs/salary-cycle.md)               | Count money by salary cycle (Phase 17)                            | Built             |
| [`auth-google-reset.md`](specs/auth-google-reset.md)     | Continue with Google and forgot password                          | Built             |
| [`money-first-roadmap.md`](specs/money-first-roadmap.md) | Money first sprint and the roadmap after it (Phase 18)            | Built in part     |
| [`going-public.md`](specs/going-public.md)               | Email verification, Free and Premium, Razorpay, Oracle (Phase 19) | Built             |
| [`work.md`](specs/work.md)                               | Daily work briefings                                              | Proposal          |

Auth and the to-do tracker are specified in `CLAUDE.md` §5 and §6.

## Design

| File                                                       | What it is                                                                  |
| ---------------------------------------------------------- | --------------------------------------------------------------------------- |
| [`design/new-design.md`](design/new-design.md)             | The source of truth for how Ledge looks and behaves; wins over the next one |
| [`design/dashboard-design.md`](design/dashboard-design.md) | The "dashboard cards" language used by the Expense Tracker                  |
| [`design/site.md`](design/site.md)                         | The public site's layout rules: one column, type, spacing, what was cut     |
| [`design/prompts/`](design/prompts/)                       | Briefs pasted into Claude Design (Plans, Settings, site, system design)     |
| [`design/screens/`](design/screens/)                       | Exported Claude Design screens, kept as exported (Prettier skips them)      |

## Guides

| Guide                                                      | For                                                                   |
| ---------------------------------------------------------- | --------------------------------------------------------------------- |
| [`guides/deploy-oracle.md`](guides/deploy-oracle.md)       | Running Ledge on Oracle Cloud Always Free (where it runs now)         |
| [`guides/deploy.md`](guides/deploy.md)                     | Running Ledge on a home server; the full reference for both           |
| [`guides/razorpay.md`](guides/razorpay.md)                 | Payments: test mode, activation, going live, day to day               |
| [`guides/agentic-workflow.md`](guides/agentic-workflow.md) | Building big features with the orchestrator, implementer and reviewer |

## Outside the app

[`../playbook/`](../playbook/README.md) is the reusable kit for future projects, made from this one: the workflow, skills (`kickoff`, `user-flows`, `build-feature`, `go-live`, `retro`), agents and runbooks for hosting, email and payments. It is not loaded in Ledge sessions.

## Writing a new doc

- A new feature gets `specs/<feature>.md`, opening with `# Title` and a `> **Status:**` line.
- A Claude Design brief goes in `design/prompts/`, its exported screens in `design/screens/<name>/`.
- File and folder names are lowercase with hyphens, no spaces.
- Link other docs with relative links so they work on GitHub.
- When a decision is made, append it to `decisions.md`; when an idea comes up, park it in `ideas.md`.
