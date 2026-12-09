# Playbook

A reusable kit for building the next app with Claude, made from what Ledge taught. It is written so it can leave this repository and become its own (`git subtree split --prefix playbook` or a plain copy) with no changes.

| Start with                                              | What it is                                                                    |
| ------------------------------------------------------- | ----------------------------------------------------------------------------- |
| [`PLAYBOOK.md`](PLAYBOOK.md)                            | The workflow from idea to live app, ten rules, agents on one subscription     |
| [`LESSONS.md`](LESSONS.md)                              | Every lesson so far and the tool it changed; `/retro` adds to it              |
| [`skills/kickoff`](skills/kickoff/SKILL.md)             | New idea → brief, scope, milestones (M0 deployed on day one), lean CLAUDE.md  |
| [`skills/user-flows`](skills/user-flows/SKILL.md)       | Flow diagrams, screen inventory, navigation, one Claude Design prompt         |
| [`skills/build-feature`](skills/build-feature/SKILL.md) | Opus plans, Sonnet implementers build, Opus reviews; two stop points          |
| [`skills/go-live`](skills/go-live/SKILL.md)             | Hosting, email, Google sign-in, payments (India and abroad), launch checklist |
| [`skills/retro`](skills/retro/SKILL.md)                 | Lessons that change the skills, templates and runbooks                        |
| [`agents/`](agents/)                                    | `implementer` (Sonnet) and `reviewer` (Opus, read-only)                       |

## A new project, step by step

1. Open a session in the new (empty) repository with the kit available (below).
2. `/kickoff <your idea in a few sentences>`. Answer its questions. It writes the brief and backlog, then runs `/user-flows`.
3. Paste the Claude Design prompt it writes into Claude Design. Iterate there. Export the screens into `docs/design/screens/`.
4. Back in the session, finish the plan: milestones, system design, lean CLAUDE.md. Approve it.
5. Build M0 (walking skeleton, deployed and installed on your phone) in one session. `/go-live` lists the outside accounts to open now.
6. Build each milestone: small work in one session, features across layers with `/build-feature`.
7. After each milestone and after launch: `/retro`.

## Getting the kit into a project

**Option 1: copy it in (works everywhere, including cloud sessions).** Cloud sessions load skills and agents that are files in the repository.

```bash
mkdir -p .claude/skills .claude/agents
cp -r <playbook>/skills/* .claude/skills/
cp <playbook>/agents/*.md .claude/agents/
```

Then fill the "Project notes" block at the top of `build-feature/SKILL.md` with the project's commands. Skills are then `/kickoff`, `/user-flows` and so on.

**Option 2: install it as a plugin** once it lives in its own GitHub repository (this folder already has `.claude-plugin/plugin.json` and `marketplace.json`):

- Claude Code on your computer: `/plugin marketplace add <owner>/<repo>`, then `/plugin install playbook@playbook`. Skills are then namespaced: `/playbook:kickoff`.
- Cloud sessions (claude.ai/code) do not install plugins listed in a repository's settings; they use the plugins on your claude.ai account (claude.ai, Customize, Plugins) **(check the current docs)**. Add the marketplace there to have the kit in every cloud session.
- If the marketplace's `"source": "./"` is refused by your version, move the plugin into `plugins/playbook/` and point `source` at `./plugins/playbook`.

**Before the first kickoff** of a project created from scratch, Option 1 is simplest: there is nothing to configure.

## Keeping it improving

- `/retro` ends by editing a skill, template or runbook here. When run inside a project that does not contain the kit, it writes `docs/playbook-patch.md` with the exact edits to apply here.
- Bump `version` in `.claude-plugin/plugin.json` when a skill changes, and add a line to `LESSONS.md`.
- Facts that go stale (provider fees, dashboard names, free-tier limits) are marked **(check)**. Recheck them when a runbook is used and update the date.
