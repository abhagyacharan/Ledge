# Decisions

Append-only log. Newest at the bottom. Format: date, decision, reason. See CLAUDE.md §2.8 and §17.

## 2026-11-10: Adopt CLAUDE.md as the source of truth

- **Decision:** Stack, scope and spec are as in CLAUDE.md §1, §3 and §6 (Next.js App Router + strict TypeScript, Tailwind + shadcn/ui, PostgreSQL, Drizzle, Better Auth, Zod, Vitest + Playwright, pnpm, Docker Compose).
- **Reason:** Decided by O up front; same stack as O's other projects.

## 2026-11-10: Work in phases 0 to 9 with exit criteria

- **Decision:** The build order in CLAUDE.md §14 is split into phases with deliverables and exit criteria, tracked by checkboxes and a status snapshot.
- **Reason:** Makes progress and the stop line checkable across sessions.

## 2026-11-10: CLAUDE.md maintains itself

- **Decision:** CLAUDE.md §17 defines when Claude must update it, what Claude may change freely, and what needs O's explicit OK. Every non-trivial edit is logged in §18.
- **Reason:** The file is read at the start of every session; stale content misleads later work.

## 2026-11-10: Empty folders tracked with `.gitkeep`

- **Decision:** The skeleton in CLAUDE.md §4 exists on disk from the start; empty folders hold a `.gitkeep`, removed when a real file lands.
- **Reason:** Git does not track empty directories.

## 2026-11-10: Ownership test split across phases

- **Decision:** Phase 1 sets up the real-database, two-user test scaffold. The assertions that user B cannot touch user A's lists and tasks land in Phases 2 and 3.
- **Reason:** Lists and tasks tables do not exist until Phase 2.

## 2026-11-10: Lint and format with ESLint + Prettier

- **Decision:** ESLint (`eslint-config-next`, from `create-next-app`) for linting, Prettier for formatting. Not Biome.
- **Reason:** Next's lint rules (core web vitals, React hooks) come ready-made; Prettier is zero-config. Revisit only if the two tools conflict.

## 2026-11-10: Local DB access through a dev-only compose override

- **Decision:** `docker-compose.yml` never publishes the DB port. `docker-compose.dev.yml` adds `127.0.0.1:5433:5432`; `pnpm db:up` uses both files. Host port is 5433, not 5432.
- **Reason:** CLAUDE.md §12 forbids publishing the DB port in production, but `pnpm dev` and tests need it locally. 5432 is commonly taken by other local Postgres containers (it was on this machine).

## 2026-11-10: PostgreSQL 18

- **Decision:** Pin `postgres:18` in Compose. Data volume mounts at `/var/lib/postgresql` (the Postgres 18 image layout).
- **Reason:** Current stable major per postgresql.org (18.6, supported to 2030). Version 19 was only a release candidate.

## 2026-11-10: Cache Components and partial prefetching left off

- **Decision:** Removed `cacheComponents` and `partialPrefetching` from `next.config.ts`, which `create-next-app` 16.4.5 enabled by default.
- **Reason:** Every route in this app is per-user and dynamic, so there is nothing to prerender. Cache Components would force a `<Suspense>` boundary around every session read for no benefit. Revisit if a public page (for example the portfolio module) is added.

## 2026-11-10: Sign-in and sign-up go through the Better Auth HTTP client, not server actions

- **Decision:** The auth forms call `authClient` (`/api/auth/*`). Sign-out does too. Everything else uses server actions with `requireUser()`.
- **Reason:** Better Auth's rate limiter only applies to HTTP requests; direct `auth.api.*` calls from server actions bypass it. §5 requires rate-limited sign-in and sign-up (5 per minute per IP, stored in the `rate_limit` table).

## 2026-11-10: Proxy is an optimistic redirect only

- **Decision:** `src/proxy.ts` (Next 16's name for middleware) redirects when no session cookie exists. It does not redirect away from `/sign-in`. Real checks are `requireUser()` in the `(app)` layout, pages and actions.
- **Reason:** §5: do not rely on the proxy alone. Redirecting signed-in users away from `/sign-in` in the proxy would loop on a stale cookie; the sign-in page does that check against a validated session instead.

## 2026-11-10: Auth hardening choices

- **Decision:** Sign-in returns one message for unknown email and wrong password. Sign-up shows a generic failure message for anything except "closed", rate-limit and validation errors. `ALLOW_SIGNUP=false` is enforced in a Better Auth `before` hook (so it also blocks direct API calls) and read fresh on each call. UUID ids via `advanced.database.generateId: "uuid"`. `secure` cookies are enabled when `NODE_ENV=production`.
- **Reason:** §5 (no account-enumeration hints, signup flag on the server, UUID ids). Plain-http localhost cannot use `secure` cookies, so dev differs from production on that one attribute.
- **Known gap:** the raw Better Auth API still answers a duplicate-email sign-up with its own error code; the UI hides it. Fully hiding it needs email verification, which is out of scope for v0.1.

## 2026-11-10: Better Auth tables keep the CLI's column types

- **Decision:** The Better Auth tables (`user`, `session`, `account`, `verification`, `rate_limit`) are exactly as generated by its CLI, including `timestamp` without time zone.
- **Reason:** §5 says generate them, do not hand-write them. Our own tables (Phase 2 onward) use `timestamptz` per §9.

## 2026-11-10: Exact dependency versions

- **Decision:** `.npmrc` sets `save-exact=true`; `package.json` pins exact versions. pnpm 12 is used (`packageManager` field). `esbuild` is allowed to run its install script in `pnpm-workspace.yaml`; `sharp` and `unrs-resolver` stay blocked.
- **Reason:** §2.4 asks for pinned versions. pnpm blocks dependency build scripts by default; esbuild is needed by `drizzle-kit` and `tsx`.

## 2026-11-10: Integration tests use a separate database

- **Decision:** Vitest's global setup creates `ledge_test` (the name must end in `_test`), applies the migrations, and tests run one file at a time. `TEST_DATABASE_URL` overrides the default derived from `DATABASE_URL`.
- **Reason:** §13 wants real-database integration tests; dev data must never be truncated by a test run.

## 2026-11-10: Phase 2 schema follows §6.3, with these adaptations

- **Decision:** All tables use `uuid` ids and `timestamptz`. `user_settings` is keyed by `user_id` as the spec says. `task_tags` also carries `user_id` (the spec lists only `task_id` and `tag_id`). `week_starts_on` is an ISO weekday number (1 = Monday). Search uses Postgres's `english` text configuration. `recurrence_mode` defaults to `fixed` even when a task has no rule.
- **Reason:** §6.3 says every user-owned table has `user_id`; storing it on `task_tags` lets the database enforce ownership there too (next entry). `english` stemming helps ("paying" finds "pay"); revisit if search results disappoint.

## 2026-11-10: The database enforces ownership and task rules, not just the app

- **Decision:** Lists, sections, tasks and `task_tags` reference their parents through composite foreign keys on `(id, user_id)`, so a row can never point at another user's list, task or tag. A trigger (`tasks_validate`) rejects subtasks deeper than one level, a task that has subtasks becoming a subtask, a subtask in another list or user than its parent, a section from another list, and a recurrence origin from another user. Check constraints cover title length (1 to 500), priority (0 to 3), status vs `completed_at` always agreeing, and `due_time` needing a `due_date`. Both triggers live in custom migrations (`0002`, `0003`).
- **Reason:** §5 and §6.2 say to enforce critical rules "in code and DB constraint". If an application bug ever forgot a `user_id` filter, the database would still refuse to link or leak across users. Costs: a few extra unique indexes and some trigger code.

## 2026-11-10: The Inbox is protected by the database

- **Decision:** A partial unique index allows one Inbox per user. A trigger blocks deleting an Inbox (unless its owner is being deleted) and blocks changing `is_inbox` after creation. A check forbids archiving it.
- **Reason:** §6.1 says the Inbox is undeletable; this makes that true even for buggy code.

## 2026-11-10: Settings and Inbox are created by a sign-up hook

- **Decision:** `ensureUserDefaults()` runs from Better Auth's "user created" hook, in one transaction, and is safe to call twice.
- **Reason:** §5 requires both rows on first sign-up.
- **Known gap:** the hook runs just after the user row is saved, not in the same transaction. If it ever fails, the account exists without its defaults and sign-up reports an error. Phase 3 reads the Inbox through a function that can call `ensureUserDefaults()` again if the Inbox is missing.

## 2026-11-10: A small data layer arrives in Phase 2

- **Decision:** `src/server/data/lists.ts` and `tasks.ts` hold the first data functions (read, rename or retitle, trash, delete). Each takes `userId` and filters by it. Phase 3 builds the rest on top of them.
- **Reason:** The Phase 2 ownership test must exercise real app functions, not just raw queries. Someone else's row returns "not found", never "forbidden", so ids cannot be probed.

## 2026-11-10: Seed script design

- **Decision:** `pnpm db:seed` (`scripts/seed.ts`, run with `tsx --conditions=react-server`) creates `demo@ledge.test` through the real sign-up path, so the hook creates its Inbox. Re-running deletes and recreates that one user. It exits immediately when `NODE_ENV=production` and only loads the database code after that check. Dates are computed in the `Asia/Kolkata` timezone.
- **Reason:** §10. Using real sign-up proves the hook and gives the demo user a working password. The `react-server` condition lets the `server-only` marker import cleanly outside Next.js.

## 2026-11-10: Dependency pinning fixed

- **Decision:** `saveExact: true` now lives in `pnpm-workspace.yaml` (pnpm 12 ignored `.npmrc` for this), and every dependency in `package.json` is an exact version.
- **Reason:** Phase 0 wrote that versions were pinned, but packages added afterwards had `^` ranges. The lockfile held the real versions, so nothing changed at runtime.

## 2026-11-10: Plain-English documentation folder

- **Decision:** `docs/plain-english/` holds a layman write-up per phase plus a glossary. It is updated in the same change as anything it describes (CLAUDE.md §2 item 13, §15, §17.2).
- **Reason:** O wants to understand what is being built without technical language, and the write-ups must never fall behind the project.

## 2026-11-10: Deleting a list moves the list itself to Trash (O's decision)

- **Decision:** Lists have a `deleted_at` column. Deleting a list sets it; the list and all its tasks disappear together (reads skip tasks whose list is trashed) and come back together on restore. The Inbox cannot be trashed (a check constraint). Permanent deletion (`deleteListForever`) stays for the Trash view's "delete forever" (Phase 5). The sidebar toast offers Undo for a few seconds.
- **Reason:** §6.2 says deleting a list "moves tasks to Trash". Before this, deleting a list removed its tasks for good. O chose "list goes to Trash" over "archive the list, trash only its tasks".

## 2026-11-10: Subtasks go to Trash and come back with their parent

- **Decision:** Trashing a task also trashes its subtasks with the same timestamp. Restoring brings back the parent and exactly the subtasks trashed at that moment, so a subtask trashed earlier stays in Trash.
- **Reason:** A subtask without its parent would be invisible in the list. The shared timestamp makes restore precise.

## 2026-11-10: Moving a task with subtasks

- **Decision:** `moveTaskToList` detaches the subtasks, moves the parent, then reattaches the subtasks in the new list, all in one transaction. Subtasks cannot be moved on their own. Moving clears the section unless one in the target list is chosen.
- **Reason:** The subtask trigger checks the parent's list row by row, so a plain update of parent and children would be rejected halfway. This resolves the earlier pending question.

## 2026-11-10: Position columns use the "C" collation

- **Decision:** Migration `0005` sets `COLLATE "C"` on `lists.position`, `sections.position` and `tasks.position`.
- **Reason:** Fractional-index keys mix upper and lower case and only sort correctly byte by byte. The default database collation sorts case-insensitively, so `ORDER BY position` could disagree with the JavaScript library. Tests cover this.

## 2026-11-10: Phase 3 interface choices

- **Decision:** Reordering lists and sections uses "Move up / Move down" menu items; drag-and-drop arrives with Phase 4. Tag management (rename, recolor, delete) lives in Settings, and tags are created inline in the task drawer. Archived lists are managed in Settings. The date picker is quick buttons plus the browser's own date and time inputs (no calendar library). The task detail is loaded from `?task=<id>` on the server with an ownership check. Sign-in-gated data for the sidebar and quick add is loaded once in the app layout and shared through a small context.
- **Reason:** Fewer dependencies (§2.5), keyboard- and phone-friendly controls, and the URL stays the single source of truth for the open task.

## 2026-11-10: Modules own their sidebar section and always-on UI

- **Decision:** `AppModule` in `src/config/modules.ts` gained optional `SidebarSection` and `Global` components. The tasks module uses them for the "Lists" group and the quick-add button.
- **Reason:** §4 says adding a module should not require touching the shell. The shell now just renders whatever each enabled module provides.

## 2026-11-10: Server action pattern

- **Decision:** Every action goes through `guarded()` (`src/modules/todos/actions/guard.ts`): `requireUser()`, Zod validation with field errors, the authenticated `userId` passed to the handler, unexpected errors logged and returned as a friendly message. Actions return `Result<T>` and never throw for expected failures. After a change they revalidate the whole app layout.
- **Reason:** §5 and §9. One place to get the security-critical steps right.

## 2026-11-10: Tests got about 3.5 times faster

- **Decision:** Tests that only need a user id use `createUser` (`tests/helpers/fast-users.ts`), which inserts the user row directly and runs the same defaults as sign-up. Only the sign-in and session tests use `createTestUser` (real sign-up and sign-in). Vitest now reuses one worker for every file (`isolate: false`). Result: about 52 s down to about 15 s for 237 tests.
- **Reason:** Almost all the time was password hashing, which is deliberately slow and ran four times per test. `fast-users.ts` must not import `@/server/auth`, because loading Better Auth was the next biggest cost. Sharing a worker is safe because test files already run one at a time against one database and each test wipes its own data.

## 2026-11-10: How the views are defined

- **Decision:**
  - **Today:** open tasks due today or earlier. A task due today whose time has passed counts as overdue, matching its label.
  - **Upcoming:** tomorrow through today + 14 days; undated tasks are left out.
  - **All tasks:** every task in every list, with subtasks counted as progress on their parent.
  - **Completed:** the 200 most recently finished tasks, grouped by the day finished in the user's timezone.
  - **Tag:** every task with that tag, in every list.
  - Subtasks with their own due date appear as rows in Today and Upcoming, labelled "Subtask of ...".
  - Tasks in archived or trashed lists never appear in any cross-list view.
- **Reason:** §6.2 describes the views in a line each; these are the exact readings. Archiving means "put away", so its tasks leave the views too.

## 2026-11-10: Sort, group and filter storage

- **Decision:** Lists (including the Inbox) save their choices in `lists.view_settings`. The All and Tag views keep theirs in the URL (`?sort=due&group=tag&tag=...&priority=2&due=yes&done=1`), starting from "sorted by due date". Sort options: manual, due date, priority, newest first. Group: none, due date, priority, tag. Filters: tag, exact priority, has/has no due date, show completed. "Manual" is only offered where it makes sense (lists). Sections and dragging only show with manual order and no grouping; any other choice shows a flat grouped list with a one-click way back.
- **Reason:** §6.2 says to store these per list. Views that mix lists have no list to save on, and a URL can be bookmarked.

## 2026-11-10: Drag and drop

- **Decision:** dnd-kit with a dedicated drag handle on each row (mouse, touch and keyboard: Space to pick up, arrow keys to move, Space to drop). A task can move within its section or to another section. The client sends the ids of the tasks that end up directly before and after it; the server checks both are the user's, in the same list with the same parent, and places the task between them with a fractional index. If two neighbours are tied or out of order it places the task after the first. The new order shows at once and is rolled back with an error message if saving fails.
- **Reason:** §6.2 and §8 (accessible reordering). A handle keeps scrolling on phones working. Sending neighbours instead of a position means the client cannot invent positions.

## 2026-11-10: Navigation and quick additions

- **Decision:** "All tasks" and "Completed" were added to the sidebar under Inbox, Today and Upcoming. A "Tags" group lists every tag and opens the Tag view. Inline add exists on Today (due today), Upcoming (due tomorrow), All and Tag views (into the Inbox; the Tag view also applies the tag). Completed has none, because adding a finished task makes no sense. Empty states offer one action that opens quick add.
- **Reason:** §6.2 lists these views but §8's sidebar order names only three; they need a way in. "Inline add at the bottom of any list and view" is a P0 item.

## 2026-11-10: End-to-end tests

- **Decision:** Playwright runs against its own database (`ledge_e2e`, migrated and re-seeded on every run, rate-limit counters cleared) and its own dev server on port 3100 (build folder `.next-e2e`, chosen with `NEXT_DIST_DIR`), so it never touches dev data or an already-running `pnpm dev`. It uses the Chrome installed on this machine (`channel: "chrome"`), so no browser download is needed. A setup step signs in once and saves the session. One worker, desktop only for now. The seed gained a task due today with no time, so the Today test never depends on the clock.
- **Reason:** §13 wants 3 to 5 critical flows. Phase 4 covers Today and drag-reorder (plus Upcoming and "list remembers its sort"); sign-in, quick add with undo and the drawer edit come with Phases 5 and 6.

## 2026-11-10: Trash and the 30-day clean-up (resolves the pending question)

- **Decision:** Clean-up happens on load, not in a scheduled job. `maybePurgeTrash(userId)` runs in the app layout and on the Trash screen, at most once an hour per user per server process, and erases that user's lists and tasks that have been in Trash for more than 30 days. The Trash screen lists trashed lists (with a task count) and trashed tasks whose list is live; subtasks trashed together with their parent come back with the parent, so they are not listed alone. "Delete forever" only works on items that are in Trash, and asks for confirmation. "Empty Trash" erases everything in the user's Trash.
- **Reason:** §6.2 allows "a scheduled job or on-load cleanup". A single-user home server has no scheduler to maintain; on-load needs nothing extra. The once-an-hour throttle keeps ordinary page loads cheap. The clock is a parameter, so tests move time instead of waiting.

## 2026-11-10: Optimistic updates and Undo

- **Decision:** Ticking a task, and every picker in the drawer (date, time, priority, section, list, tags), uses React's `useOptimistic`: the screen changes at once and goes back, with an error toast, if the server refuses. Title and notes already show what you type and fall back to the saved text if saving fails. Drag-and-drop was already optimistic. Undo toasts last 5 seconds and exist for completing a task, moving a task to another list, moving a task to Trash, and moving a list to Trash.
- **Reason:** §6.2 (P0): optimistic UI for toggling, reordering and inline edits with rollback and a toast, and an undo toast after complete, delete and move.

## 2026-11-10: Keyboard shortcuts, command palette and `/`

- **Decision:** One global handler (`keyboard-shortcuts.tsx`) for `?`, `/`, `j`, `k`, arrow keys (only while a task is selected), `x`, `e` and Ctrl or Cmd + K. Selection is real keyboard focus on a task's title link, so Enter opens the task with no extra code. Plain keys are ignored while typing or while a dialog is open. The palette (cmdk) lists actions (new task, new list, shortcuts, switch theme, sign out), every view, every list and every tag. `/` opens the palette. Searching task text with Postgres full-text search stays Phase 10, so `/` jumps to views, lists and tags for now. The `g` then `i`, `t`, `u` and `d`, `p` shortcuts are P1 and not built.
- **Reason:** §6.2 lists `/` as "search" under P0 but the full-text search feature is P1; the palette is the P0 piece that can honestly answer `/` today.

## 2026-11-10: Two bugs fixed in the generated command component

- **Decision:** `src/components/ui/command.tsx` (generated by shadcn) was edited: the dialog title now sits inside the dialog content, and the children are wrapped in `<Command>`. The generated file had the title outside (so the dialog had no accessible name) and left the `<Command>` wrapper to callers (the palette crashed without it). If the component is regenerated, these two changes must be re-applied.
- **Reason:** Found by the end-to-end test of the palette. `DndContext` also gets a fixed `id` per list, because dnd-kit's generated ids differed between server and browser and caused a hydration warning.

## 2026-11-10: Automated accessibility audit (new dev dependency)

- **Decision:** `@axe-core/playwright` 4.14.0 runs the WCAG 2.1 A and AA rules (including colour contrast) on every main screen, plus the task drawer, the View panel, the command palette and the shortcut list, in both the light and the dark theme, and on the sign-in and sign-up pages signed out.
- **Reason:** §8 and §15 require WCAG AA, and "never convey state by colour alone". An automatic check keeps it true as screens change. It cannot judge everything (reading order, wording for screen readers), so it does not replace a human check.
- **Found and fixed:** the "Delete forever" buttons on the Trash screen had an accessible name that did not contain their visible text; the command palette listed separators inside a listbox.

## 2026-11-10: Phone-width rules

- **Decision:** A second Playwright project (`mobile`, a Pixel 7 sized screen with touch) checks that no screen scrolls sideways, every button, link, checkbox, select and input is at least 44 px tall (icon-only ones also 44 px wide), the task drawer fills the screen, and the side menu, View panel and quick-add dialog meet the same rule. Links and text buttons inside a sentence are exempt, and a checkbox inside a label is measured by its label. Fixes made: task rows are at least 44 px tall, select boxes are 44 px tall on phones (the generated component forced 32), and the close buttons on dialogs and panels are 44 px on phones.
- **Reason:** §8: tap targets of at least 44 px, usable one-handed.

## 2026-11-10: Reduced motion, motion length, and error pages

- **Decision:** With `prefers-reduced-motion: reduce`, all animations and transitions are cut to a hair (state changes still happen). Every transition in the app is 100 to 200 ms; the only longer motion is the loading skeleton's pulse and the spinner, which are progress indicators and stop under reduced motion. Added a themed 404 page for unknown addresses and a last-resort `global-error` page.
- **Reason:** §8 (respect reduced motion; subtle 150 to 200 ms motion) and the "friendly error states" rule.

## 2026-11-10: Drag and drop for screen readers

- **Decision:** The drag board gives dnd-kit custom announcements and instructions, so a screen reader hears task titles and places ("Picked up Pay rent, position 2 of 5 in the list") instead of internal ids.
- **Reason:** §8 (ARIA for drag and drop). Not yet confirmed with a real screen reader.

## 2026-11-10: Keyboard focus check

- **Decision:** An end-to-end test tabs through the Today screen and a list screen (45 stops each) and requires every stop to show a visible ring (outline or box shadow). Another test adds, selects, opens, renames and closes a task using only the keyboard. The Next.js development overlay is excluded; it does not exist in production.
- **Reason:** §8 (visible focus rings, full keyboard operation).

## 2026-11-11: Expense tracker brought forward; phases renumbered

- **Decision:** O asked to finish the expense tracker before deployment, then redesign the frontend with Anthropic's `frontend-design` skill, then deploy. New order: Phase 7 Expense tracker, Phase 8 Frontend redesign, Phase 9 Deploy and backup, Phase 10 P1 items. The old Phase 9 (expenses scaffolding) is removed because the real module replaces it. A blog is a possible later module and is parked in `docs/ideas.md`.
- **Reason:** O's own instruction in chat (counts as OK under §17.3). The spec for expenses (§16 Q1) arrived as a description of O's Google Sheet plus a screenshot; the written version is `docs/specs/expenses.md`.

## 2026-11-11: Expense data model, one table

- **Decision:** All four kinds (income, EMI, expense, investment) live in one table, `finance_entries`, with a `kind` column and a few nullable columns that only one kind uses (`payment_method` for expenses; `lender`, `emi_type`, `status`, `paid_on` for EMIs; `platform` for investments). CHECK constraints make a row of the wrong shape impossible. Amounts are `bigint` paise (kept as a JS number, capped at `MAX_AMOUNT_MINOR` = ₹1,000,000,000, far inside the safe integer range). `entry_date` is a floating date and places the row in a month.
- **Reason:** The four kinds share almost every column, queries by month and kind are the same shape, and Trash, ownership and the clean-up job work once instead of four times. Separate tables would duplicate all of that for no gain.

## 2026-11-11: Fixed category lists (stored as text)

- **Decision:** Category, EMI type, payment method and investment type are fixed lists in `src/modules/expenses/categories.ts` (the nine expense categories come from O's sheet; the rest were chosen to fit it). Stored as plain text, validated by Zod per kind, so custom categories can be added later without a migration.
- **Reason:** O did not list categories for income, EMIs or investments. Fixed lists keep the summary tidy and the data clean now; custom categories are parked in `docs/ideas.md`.

## 2026-11-11: Five tabs, with EMIs and loans separate

- **Decision:** The Expenses module has five tabs: Summary, Income, EMIs & loans, Expenses, Investments. O listed four but described EMIs as having their own columns and their own summary tile, so EMIs & loans is its own tab. Investment fields (date, name, type, platform, amount, notes) were left to us.
- **Reason:** Different columns and a different status workflow (scheduled, paid, delayed). Merging into Expenses later is easy if O prefers four tabs.

## 2026-11-11: How the summary counts

- **Decision:** Net savings = income − EMIs − expenses. Savings rate = net ÷ income (shown as "—" with no income). EMIs count in the month of their **due date**, whatever their status, because a loan instalment is owed either way; the tile also says how much is paid, still to pay and delayed. Investments are not an expense: they appear as two extra tiles ("Invested" and "Left after investing") and do not change net savings or the savings rate. A scheduled EMI whose due date has passed is shown as "Overdue" (text and icon) without changing its stored status. Percentages are computed with integer maths (basis points), never floats.
- **Reason:** Matches the numbers in O's sheet (verified with the demo data: ₹28,000 in, ₹10,142 EMIs, ₹4,600 expenses, ₹13,258 saved, 47.4%), and keeps money maths exact.

## 2026-11-11: EMI repeat series

- **Decision:** When adding an EMI, "Repeat monthly for N more months" (0 to 60) creates the whole series at once as Scheduled entries. A month without the chosen day uses its last day (31 Jan becomes 28 or 29 Feb, then 31 Mar). Each month is computed from the first date, so one short month does not drag later months earlier.
- **Reason:** Loans are the same amount on the same day for years; entering them one by one would be the main annoyance of the sheet. Full recurring entries (editing a whole series, recurring income) are parked in `docs/ideas.md`.

## 2026-11-11: Money entries use the same Trash as tasks

- **Decision:** Deleting an income, EMI, expense or investment entry sets `deleted_at` and shows an Undo toast; the Trash screen lists them with tasks (restore, delete forever), and the 30-day clean-up purges them too. Delete forever is permanent and asks for confirmation.
- **Reason:** One safety net everywhere (§6.2 "Delete moves to Trash"); someone tracking a year of money must be able to undo a mistaken delete.

## 2026-11-11: Period lives in the URL; optimistic picker

- **Decision:** The month, year and "whole year" choice is in the address (`?y=2026&m=11`, `m=all`), as are the category filter, sort and search on the entry tabs. The picker uses `useOptimistic`, so the label changes the instant you click an arrow even while the server renders the new month; a fast double click moves two months rather than one.
- **Reason:** Bookmarkable, survives reload, back button works. The optimistic state fixed a real bug found by the end-to-end test (a second click used the old address).

## 2026-11-11: Shared server-action guard

- **Decision:** The "require user, validate with Zod, return a typed result, revalidate the pages" wrapper moved from the todo module to `src/server/action-guard.ts` (`guarded()`); the todo module's `actions/guard.ts` re-exports it. Expense actions use it too.
- **Reason:** One implementation of the §5 and §9 rules for both modules, so a fix applies everywhere.

## 2026-11-11: Expense screens: accessibility choices

- **Decision:** The summary tiles are a description list with each tile's caption inside its value, and their captions use a darker text colour so contrast passes on the tinted backgrounds (axe measured 4.3 to 1 with the grey; the minimum is 4.5). The "Mark paid" button's hidden name starts with its visible words ("Mark paid: Car loan"), as with Trash's "Delete forever". The bar chart is hidden from screen readers; the table beside it is the accessible version. On phones the summary sections use `min-w-0` so a wide table scrolls inside its own box instead of stretching the whole page.
- **Reason:** §8 and §15 (WCAG AA, phone width), found by the axe audit and the phone checks.

## 2026-11-11: Frontend redesign: "an account book"

- **Decision:** The look moved from the stock grey shadcn theme to a modern account book. Ledger-paper surfaces (pale green-grey, never cream), dark ink text, **ledger green** as the one action colour, **margin red** kept for overdue, outflow and delete, and a dark cloth-green **sidebar spine** that stays dark in the light theme (inside it the ordinary tokens are re-pointed at the sidebar palette, so tags, the theme button and sign out need no special cases). Dark theme is deep ink-green with mint as the accent. All colours are oklch tokens in `src/app/globals.css`; the expense tiles and chart use semantic tokens (`inflow`, `outflow`, `brass`) instead of hard-coded rose, emerald and violet.
- **Type:** three faces with separate jobs: **Geist** for body text (unchanged), **Bricolage Grotesque** for page titles and the big figures on the summary tiles, **IBM Plex Mono** for money in tables, dates and the small uppercase column heads. This replaces the "one typeface" line in §8 (O asked for the redesign, so the change counts as OK under §17.3). The fonts come through `next/font/google`, which downloads them at build time and serves them from the app itself, so a build needs internet but the running app makes no request to Google.
- **Signature:** the accountant's **double rule**. A final total is underlined twice (`.rule-double`): the Net savings figure, the footer rows of the breakdown and annual tables. It is used only where a number really is a bottom line, so it carries meaning. The same mark is the logo: an "L" standing on a double rule (`src/components/shell/brand.tsx`, `src/app/icon.svg`).
- **Auth pages:** a "cover of the book" panel (brand, one sentence, a ruled-page motif) on wide screens, a slim brand bar on phones; headings are left aligned. Heading text and form labels are unchanged, so the sign-in tests and screen readers are unaffected.
- **Not changed:** layout, behaviour, shortcuts, data, copy of buttons and labels. The 74 browser tests, including the axe audit in light and dark and the phone-width checks, pass with the new tokens without edits to the tests.
- **Also fixed:** the month and year boxes on the expense tabs briefly looked empty on first paint; they now render their text immediately.
- **Reason:** §8 ("calm, fast, minimal; content first"), and O's request for a redesign that does not look like a template.

## 2026-11-11: Deployment shape (Phase 9)

- **Decision:** Docker Compose with `db`, a one-shot `migrate` job, `app`, an optional `cloudflared` (profile `tunnel`) and a `backup` sidecar. **Cloudflare Tunnel** was chosen over Tailscale (O's choice in chat). Migrations run as their own service built from a `migrator` Dockerfile target (it carries drizzle-kit and the migration files; the runtime image has neither), and `app` and `backup` wait for it to succeed, so a bad migration stops the deploy instead of serving a broken app. The app port is published on `127.0.0.1` only; the tunnel reaches `app:3000` over the internal network.
- **Reason:** §12 (non-root, DB unpublished, migrations as a deploy step, no router ports). The `backup` waits for `migrate` because the first backup found an empty database before migrations had run (caught while testing).

## 2026-11-11: Real client IPs behind the tunnel

- **Decision:** New optional env var `CLIENT_IP_HEADER`. When set (compose sets `cf-connecting-ip`), Better Auth's `advanced.ipAddress.ipAddressHeaders` is `[that header]`, so the sign-in and sign-up rate limits count each visitor separately instead of counting the whole world as the tunnel's one address.
- **Reason:** Better Auth warns that any client can send these headers, so list only one your proxy overwrites. Cloudflare overwrites `cf-connecting-ip`, and the app port is not reachable except through the tunnel. Left empty in development, where nothing sits in front of the app.

## 2026-11-11: Content Security Policy keeps `'unsafe-inline'` for scripts

- **Decision:** The CSP in `next.config.ts` allows inline scripts (and eval only in development). Everything else is locked to the site itself, with `frame-ancestors 'none'`, `object-src 'none'` and `form-action 'self'`. A nonce-based policy is parked in `docs/ideas.md`.
- **Reason:** Next.js puts small inline scripts in every page. Removing `'unsafe-inline'` needs a per-request nonce set in `proxy.ts` and passed to the theme provider, which touches every page's rendering. The remaining policy still blocks other origins and framing.

## 2026-11-11: Backups: plain SQL, sidecar, off-machine copy is the owner's

- **Decision:** `scripts/backup.sh` runs in a `postgres:18-alpine` sidecar (so `pg_dump` matches the server), dumps to plain SQL then gzips (two steps, so a failed dump cannot hide behind a successful gzip), verifies the file, keeps 14 daily and 8 weekly. The copy off the machine is documented (rclone or a second disk) but set up by O, because the destination is his. `scripts/restore.sh` restores into a scratch database by default and replaces the live one only with `--live` and a typed `RESTORE`.
- **Reason:** §12. Found while testing: `docker compose exec` swallowed the typed confirmation from standard input, so every command that does not need input now reads `/dev/null`. `.gitattributes` forces Unix line endings on shell scripts and container files, because Windows checkouts would break them inside Linux containers.

## 2026-11-11: `shadcn` moved to dev dependencies

- **Decision:** The `shadcn` package (component generator CLI; the app only imports its CSS at build time) is now a dev dependency. `pnpm audit --prod` is clean. Three advisories remain in dev tooling (the CLI's own dependencies), reviewed: none is installed in the production image, whose runtime packages are next, react, react-dom and pg.
- **Reason:** §12 ("pnpm audit before each deploy"); a build tool should not count as a runtime dependency.

## 2026-11-11: Phase 9 is not "done" until O deploys

- **Decision:** Phase 9 is marked built-and-verified-locally. Items that need O's Cloudflare account, domain, server and storage are listed separately and left unticked. O told Claude to continue with the next phases, so Phase 10 starts while those wait.
- **Reason:** Honesty about what was and was not checked: the Docker pieces, health check, headers, migrations, backup and restore were run on a development machine over plain http on a production build. The tunnel, HTTPS cookies and the off-site copy were not.

## 2026-11-11: Natural-language quick add (Phase 10)

- **Decision:** The sentence is read in the browser by `src/modules/todos/quick-add-parser.ts` (pure, 23 unit tests), not on the server. `chrono-node` 2.10.3 reads dates and times (its British parser for `en-IN` so `5/12` is 5 December, forward-looking so "friday" is the next one); `#list`, `@tag` and `p1` to `p3` are read by small patterns. Only words that were really understood become chips, and removing a chip adds its key (`kind:text`) to an ignore set so the words return to the title. Unknown `@tags` are created when the task is added. The app layout now also gives the browser the user's timezone and locale so "today" is computed the way the server does.
- **Reason:** §6.2 (chips before submit). Client-side parsing gives instant chips; the server still validates everything with Zod when the task is created, so the browser is not trusted.

## 2026-11-11: Board view (Phase 10)

- **Decision:** The board is the manual-order drag code with a second layout (`layout="columns"` in `manual-board.tsx`): one column per section plus a "No section" column, in a focusable, sideways-scrolling `role="region"` named "Board". The list-or-board choice is stored in the existing `lists.view_mode` column through `setListViewModeAction` (owner-checked, integration-tested) and shown instantly with rollback on failure. The board ignores sort and group (its columns are the sections); filters still apply.
- **Reason:** §6.2 (board view per list, columns = sections, choice remembered). Reusing the drag board keeps one implementation of ordering, Undo-free optimistic moves, rollback and screen-reader announcements.
- **Found and fixed:** `sr-only` text inside far-right columns is absolutely positioned and was not contained by the scroll box, so the page scrolled sideways by about 120 px on a phone. The region is `position: relative`, which contains it. The main content area also got `min-w-0` so a wide child can never stretch it.

## 2026-11-11: Search (Phase 10)

- **Decision:** `/search?q=` is a server-rendered page with a plain GET form (it works without scripts). `searchTasks` in `src/server/data/views.ts` reduces the text to letters and digits, builds `to_tsquery('english', 'w1:* & w2:*')` (stems plus word starts, every word must match) against the generated `tasks.search` column, ORs in a plain `ILIKE` on the title (so a query of only stop words still finds things), ranks with `ts_rank`, and reuses the cross-list view query, so Trash, trashed and archived lists and other users are excluded exactly like the other views. `/` now goes to the search page (or focuses its box when already there); the command palette moves to Ctrl or Cmd + K only, and "Search" is a side-menu and palette entry.
- **Reason:** §6.2 ("Search via Postgres full-text search, reachable with `/`"). Cutting the input to letters and digits means no part of it can act as query syntax or as a LIKE wildcard. English stemming only; other languages are out of scope for v0.1.

## 2026-11-11: Repeating tasks (Phase 10)

- **Decision:** `src/lib/recurrence.ts` (pure, 20 tests) owns a strict RRULE subset (`FREQ`, `INTERVAL`, `BYDAY` weekly, `BYMONTHDAY` monthly and yearly, `BYMONTH` yearly); anything else parses to null. New rules are anchored on the due date (weekday, day of month, month) so month-end clamping never drifts. Completing goes through `completeRecurringTask` in one transaction: insert a done snapshot (`recurrence_origin_id` = the task, tags copied, no rule), reopen done subtasks, move the due date. `fixed` takes the first scheduled date after `max(due date, today)`; `after_completion` adds one interval to the completion day (weekday and day-of-month settings are ignored in that mode). Undo deletes the snapshot and restores date, time and subtask ticks. A rule needs a due date and a top-level task; clearing the date clears the rule. The completion day is "today" in the user's timezone, worked out on the server.
- **Reason:** §6.2. Weekday toggle buttons use the visible text ("Mon") as their accessible name, because axe rejects a longer label ("Monday") that does not contain the visible text as a whole word.

## 2026-11-11: Board view removed

- **Decision:** O did not like the board view and found it not functional enough, so the whole feature was removed (reverting the code, tests and docs of the board commit). The `lists.view_mode` column from Phase 2 stays in the schema (it is in §6.3) but nothing reads or writes it. The main content area keeps `min-w-0` so wide content can never stretch the page.
- **Reason:** O's instruction in chat. History: the board commit and its decisions entry remain in git.

## 2026-11-11: Quick add has every task field

- **Decision:** The quick-add dialog now has due date and time, priority, list, tags, repeat and notes, next to the sentence box; controls win over parsed values (manual due, priority) and tags are the union. The inline "Add a task" row keeps its fast Enter-to-add and gains a "More options" button that opens the dialog through the existing quick-add event, carrying title, list, section, date and tags. `createTask` and `createTaskSchema` accept a repeat rule and mode with the same checks as `updateTask`. The provider also passes `weekStartsOn` for the date picker.
- **Reason:** O's request: the plus button should offer what editing a task offers. Sections and subtasks were left out of the dialog on purpose (sections need server data; subtasks belong to an existing task).

## 2026-11-11: Dashboard look for the expense Summary

- **Decision:** O supplied a dashboard screenshot and asked for the expense Summary in that language, with only four blocks: four tiles (inflows, EMIs and loans, expenses, orange net savings), the annual cash flow bar chart alone, the expense breakdown, and the annual details table. The language is written in `docs/design/dashboard-design.md` (white `rounded-3xl` cards, grey wells, near-black ink, one orange, pastel delta pills, black bars with orange hatched bars) and implemented as `src/components/dash/` (`DashCard`, `StatTile`, `DeltaPill`) plus colour tokens scoped to a `.dash` class in `globals.css`, with dark values. Scoped on purpose: O said to do only the Summary now, so the rest of the app keeps the Phase 8 look until the rollout in `docs/design/dashboard-design.md`. Each tile shows its change against the previous month (January compares with December of the year before; whole-year view shows none); `changePercent` and `previousMonthTotals` are pure and tested. The old Savings rate, Invested and Left after investing tiles became lines on the orange tile.
- **Accessibility adaptation:** white text on the screenshot's bright orange fails WCAG AA, so text-bearing orange uses a darker gradient (`#cc420b` to `#a63409`, 4.8 to 1 or better) and the bright orange is only used for fills without text. Pills carry an arrow and screen-reader words as well as colour.
- **Reason:** O's request in chat; axe audit and phone checks pass in both themes.

## 2026-11-11: Summary layout changed after review

- **Decision:** On the Summary, the expense breakdown and the cash flow chart swapped places: row one is the tiles (5 of 12 columns) and the breakdown (7); row two is the chart (4, narrower) and the details table (8, wider). The chart is now one bar per month with money in (solid) and money out (orange hatch) stacked inside it, as in the screenshot, instead of two side-by-side bars, and it stretches to the height of its row.
- **Reason:** O's request after seeing the first version.

## 2026-11-11: Summary layout reverted, chart kept

- **Decision:** O found the swapped layout worse, so the blocks are back where they were (tiles and chart on top, breakdown and details table below, columns 5 and 7). The stacked-bar chart stays, with fully rounded segment corners, a 2px gap between the money-in and money-out segments, and bars up to 22px wide (2px wider).
- **Reason:** O's request.

## 2026-11-11: Summary: 50/50 rows and a leaner details table

- **Decision:** Both rows are 50/50 (tiles and chart, breakdown and details table). The four tiles stretch to fill their card in two equal rows. The annual details table lost its Savings % column and its visible "Selected" tag (the chosen month keeps its tint and `aria-current`, plus screen-reader-only text "(selected)"), has a narrower Month column and smaller numbers so five columns fit half a row. The breakdown's share bars are one flat light orange instead of the two-tone hatch (`.dash-fill-soft`). The savings rate is still shown on the orange Net savings tile.
- **Reason:** O's request.

## 2026-11-11: Entry tabs redesigned in the dashboard look

- **Decision:** Income, EMIs & loans, Expenses and Investments were rebuilt in the `docs/design/dashboard-design.md` language (rollout step 2), because O found them cluttered. Each tab is three blocks: a short overview card (period total with rolling digits, count, Add), one list card (search as you type, sort, category chips for the categories used in the period, rows with icon / name / one meta line / amount, day groups with day totals on Expenses), and one breakdown card (shares by payment method, category or type; EMI paid-so-far progress). Phone order is overview, list, breakdown; at `xl` the overview and breakdown stack on the left of the list. Row actions moved off the rows: the row itself opens the entry; on `md+` a hover/focus `⋯` menu has Edit, Mark paid, Delete; unpaid EMIs keep an inline Mark paid in a fixed slot so amounts align. The add/edit dialog became a sheet (bottom sheet with swipe-to-dismiss on phones, right panel on desktop) with the amount first and large, chip radio groups instead of selects (real `<input type="radio">`, invisible but covering the chip), Today/Yesterday shortcuts and a month stepper. Deletes and Mark paid are optimistic (`useOptimistic`); rows fold away with Motion. Every tab has a `loading.tsx` skeleton with the real geometry; a period or filter change keeps the old view dimmed (`PendingRegion`, one shared transition) instead of a skeleton flash. Global CSS gained the mobile basics (no tap highlight, `touch-action: manipulation`, no label selection on buttons) and two curves (`--ease-snap`, `--ease-sheet`). Pure helpers live in `entries-logic.ts` (tested).
- **Dependencies added (all from Emil Kowalski's curated list, which O asked to follow):** `@base-ui/react` 1.9.0 for the Drawer (swipe gestures, keyboard-aware bottom sheet, focus trap; Vaul has been unmaintained since 2024; the Radix primitives stay everywhere else), `motion` 14.6.0 for row exit and enter and the sliding tab underline, `@number-flow/react` 0.6.2 for the rolling totals. Sonner (toasts) was already in use. Selects were removed from inside the sheet on purpose: a Radix popup portalled outside a Base UI modal would count as an outside press.
- **Not changed:** the global task quick-add button still shows on expense tabs (§6.2 P0 says it is always reachable). Making it add an expense on expense tabs is a spec change, so it was asked of O instead of done.
- **Reason:** O's request in chat ("make it simple and readable... super responsive... phone is a must"), using the stageshow, Emil Kowalski, frontend-design and impeccable skills. Stageshow is for marketing mock-ups, so only its loading-state principle (a skeleton at the content's own geometry) applied here.

## 2026-11-11: Log a transaction, new expense header, Summary refined

- **Decision:** On every `/expenses` screen the round bottom-right button is **Log a transaction** (`transaction-launcher.tsx`): it opens a menu (Income, Expense, EMI or loan, Investment, each with a one-line hint) and the choice opens that kind's add sheet. One sheet instance lives in the expenses layout and the tabs' own Add buttons use it too (`useLogTransaction().open(kind)`). When the new entry is not on screen (another tab or another period), the "Added" toast has a **View** button that opens the right tab and month. The task quick-add button is hidden on those screens; `q` still opens task quick add. The plus turns into a cross while the menu is open. Picking an item suppresses the menu's focus return so focus lands in the sheet's amount field.
- **Header:** the page description was dropped; the five tabs became one pill bar with a raised pill that slides between tabs (Motion `layoutId`), scrolling sideways on a phone with the active tab kept centred. The period became one pill: previous and next arrows around a "Choose period" button that opens a month grid (Jan to Dec, the chosen month filled, an orange dot on the current month, a year stepper, Whole year and This month). Tabs and period share a row from `lg` up. A new token `--dash-raised` (white in light, a lifted grey in dark) is the selected pill of a segmented control.
- **Summary:** the four tiles sit 2 by 2 on phones too (smaller figures, no icon, no filler lines, the delta pill without its "vs last month" words, which screen readers still hear); figures roll with NumberFlow; the cash-flow chart moved to a client component where each month is a button (tooltip with in, out and net on hover or keyboard focus, the other months fade, a click opens that month); on phones the bars stay a picture because 15px-wide buttons break the 44px tap rule, and the period pill is right above. Bars change height smoothly. The breakdown shows category icons and keeps names on one line (the item count column hides at the in-between `xl` width). The yearly table keeps its month column fixed while it scrolls sideways. The empty month card has one Add income button that opens the sheet.
- **Reason:** O's requests in chat ("Yes, swap it... ask the user what type of transaction they want to log", and to apply the design to the Summary, the month and year toggle and the tabs).

## 2026-11-11: Phone polish for the expense tracker

- **Decision:** On phones the four Summary figures are a statement, not four boxes: three rows (label left; change pill and figure right; one shared centre line; hairlines between) and Net savings as a slim orange total row (12px corners). The extra lines (paid / to pay, savings rate, invested) show only from `sm` up. Expense cards use a 14px radius and 16px side padding on phones (desktop keeps the earlier radius and padding); menus and the period card use the same 14px. The phone tab bar uses monochrome Lucide line icons (pie chart, wallet, bank, rupee receipt, trend) instead of colour emojis, spread evenly across the full width; names stay readable to screen readers. Below 440px the chart's month labels are single letters and the bar gaps tighten, so December stays inside the card (it overflowed on a 412px Pixel 9).
- **Why Lucide:** O asked for black-and-white minimal icons, sourced if possible. Lucide is the open-source icon set the whole app already uses, it has exactly these glyphs (including an Indian rupee receipt), and it adds no download or style mismatch.
- **Reason:** O's feedback after using it on a phone ("looking very cheap", too much padding and rounding, labels off-centre, generic emojis, December out of the chart).

## 2026-11-11: Tasks redesign, new navigation, tags and sections removed

- **Asked first (O's answers):** Inbox becomes a list called **General** and a new **Tasks overview** takes its place in the menu; phones get a **bottom tab bar**; the sidebar turns **light** to match the Expense Tracker; **tags and sections are removed**.
- **Navigation:** the module registry now drives everything: Expense Tracker (first) and Tasks are two equal modules, each with its views (`nav`). The desktop sidebar shows them as expandable sections (Tasks also shows the lists), then Search, Trash, Settings and the account. Phones get a bottom tab bar (Expense Tracker, Tasks, More); More is a Base UI sheet with Search, Trash, Settings, the lists, theme and sign out. The phone top bar with the menu button is gone. Each module's pages use the same pill tabs (`PillTabs`) built from the registry; Tasks pages share a header (route group `(tasks)`, URLs unchanged) with the tabs, a Lists picker and Search. The command palette lists pages as "Expense Tracker: Income", "Tasks: Today" and so on.
- **One + button:** `FAB_CLASS` gives both round buttons the same size, colour and place (above the tab bar on phones). On Expense Tracker pages it opens Log a transaction; elsewhere it opens Add a task (quick add). Dialogs app-wide became bottom sheets on phones (Radix Dialog restyled), so quick add, the list form and confirmations feel native there.
- **Look:** the dashboard tokens are now the app's tokens (`:root` and `.dark` remapped: soft grey canvas, white cards, ink primary, neutral rings); the dark green sidebar and the "ledger paper" palette are retired (docs/design/dashboard-design.md rollout step 3). Task screens sit in the same cards (`TaskPanel`, `TaskGroup`), rows have no dividers, the checkbox ring takes the priority colour, empty states have a quiet icon.
- **Overview page (`/tasks`):** four figures (due today, overdue, next 7 days, done this week), a Today card (capped at 6 rows), Coming up (next 7 days, capped at 6), Lists with open counts and progress bars, and This week (tasks finished per day). New pure helpers `weekDates` and `countCompletedOn` (tested) and the query `getListProgress` (top-level tasks, recurring snapshots excluded).
- **Inbox to General:** migration 0007 renames each default list still called Inbox (and its 📥 icon to 📋); lists the user renamed are left alone. `/inbox` redirects to `/tasks`; sign-in, sign-up and the home page go to `/tasks`.
- **Tags and sections removed:** screens, actions, data functions, quick-add `@tag`, the Tag view, group/filter by tag, the drawer fields, the seed and their tests are gone. Saved list settings that grouped by tag now read as no grouping. The `tags`, `task_tags` and `sections` tables and `tasks.section_id` stay in the database untouched, so no data is deleted; a clean-up migration can come later if O wants it.
- **Reason:** O's request in chat ("the functionality is great, but the UI sucks"; Expense Tracker above Tasks; consistent + button; responsive).

## 2026-11-11: Light mode contrast, icons not emojis, app-wide search, sign-in gradient

- **Light mode:** the pill track behind tabs and the period picker was the same grey as the page, so the tabs looked like floating buttons. New tokens: `--dash-track` (a darker green-grey track with a hairline inner edge), `--dash-lift` (the shadow that lifts the chosen pill), `--dash-card-shadow` (a faint shadow so white cards never melt into the canvas). The light canvas became a faint green-grey (`#eceee9`), the light echo of the dark theme. Dark values are unchanged (track = well, no card shadow).
- **Tasks overview:** the four figures are their own white cards (`StatTile variant="card"`): no outer padded box from `sm` up, 16px corners instead of 20 to 24, bigger numbers. Phones keep the statement rows.
- **Lists picker removed** from the Tasks header (lists are in the sidebar, the More sheet and the Overview); the header is the title with Search beside it, then the pill tabs.
- **Sidebar spacing:** 4px between rows (was 2px), so neighbouring items no longer touch when one is selected.
- **No colour emojis:** list icons are minimal line icons (`src/modules/todos/list-icons.ts`, 16 choices); a list stores the icon's key. Migration 0008 maps the emojis the app used to offer to their icons and removes General's emoji; any other stored emoji now shows the plain list icon. The list form offers the icons instead of emojis (no free-text emoji box). Rule recorded in docs/design/dashboard-design.md §8.
- **Search for everything:** `/search` moved out of the Tasks section and now also searches Expense Tracker entries (name, notes, lender, platform, category; `searchEntries`, newest 50). An entry result opens its tab in its month with the words as the filter. The sidebar, More sheet, palette and `/` all go there.
- **Sign-in and sign-up:** the cover panel is pinned to the dark green-black in both themes; the form side is a grainy green-and-orange gradient generated afresh on the server for every visit (`randomGradient`: five blobs, three orange and two green, over a random-angle wash, blurred, with an SVG noise layer), with the form on a solid card. Phones get the gradient behind the card and the brand inside it. The feTurbulence grain is a deliberate exception to the impeccable skill's ban, because O asked for exactly this.
- **Reason:** O's final pre-deployment requests in chat.

## 2026-11-12: Logo concepts and project-level agent skills

- **Logo:** four concepts drawn from the brief in `docs/brand/logo-prompt.md` (A shelf, B bottom line, C foothold, D set square), as SVGs in `public/brand/` and side by side in `docs/brand/concepts.html`. All sit on a 32-unit grid with a 24-unit L, the same height as the wordmark's capitals. The wordmark is the app's Bricolage Grotesque at weight 600 and optical size 96, outlined to paths so no font is needed. Claude recommended A.
- **Chosen: B, the bottom line** (O, 2026-11-12). Every edge is on a 4-unit step of the 32 grid (one stroke = 4 units), so at 16px and 32px no pixel is blurred (checked by rendering to a canvas). Final files in `public/brand/` (icons, lockups, a favicon that switches to light in dark mode, a rounded and a maskable 512 app icon); the sheet is `docs/brand/logo.html` and the rules are `docs/brand/usage.md`. The other concepts' SVGs were removed from `public/` and survive only inline in `concepts.html`. Nothing in the app uses B yet: `LedgeMark` still draws the old placeholder, and no PNGs exist.
- **Agent skills:** the SVG Logo Designer skill was installed at O's request with `npx skills add`, into `.agents/skills/` (linked from `.claude/skills/`, tracked in `skills-lock.json`). These are third-party files kept exactly as published, so Prettier ignores them.

## 2026-11-12: Logo B in the app

- **Brand:** the sidebar and sign-in logo is now the exact lockup drawn inline (outlined wordmark, not live text), so it matches the logo files; sizes are chosen so strokes are whole pixels (3px and 4px). Removed the old stroke-drawn mark.
- **Icons:** new `src/app/icon.svg` (theme-aware), `favicon.ico` (dark tile, 16/32/48) and `apple-icon.png` (180, full bleed). The PNGs are rasterised from the rectangles by a small script, not by a design tool. `apple-icon.png` added to the proxy's public list so signed-out visitors and iOS can fetch it.
- **Not added:** a web app manifest (it would change how the app installs on Android; ask O first).
- **Reason:** O said "Yes, switch it".

## 2026-11-12: Sidebar sections are one toggle button; Blog placeholder

- **Sidebar:** each module's header (Expense Tracker, Tasks) was a link to the module plus a separate chevron button, and clicks often hit the wrong one. Now the whole row is one button that shows or hides the module's pages; it never navigates. The pages under it are the links (Summary and Overview are the homes). It still opens itself when you arrive inside the module.
- **Blog placeholder:** a third module, `blog` (route `/blog`, Newspaper icon, no views), shows in the sidebar as a plain link, in the phone tab bar between Tasks and Search, and in the palette. The page only says "Coming soon". The blog itself stays a v0.1 non-goal and is parked in `docs/ideas.md`; this is O's explicit request in chat.
- **Phone tab bar:** with five tabs (Expenses, Tasks, Blog, Search, More) the full "Expense Tracker" label wrapped, so modules may set a `shortLabel` for the tab bar; the Expense Tracker's is "Expenses".
- **Reason:** O's requests in chat (2026-11-12).

## 2026-11-12: Orange-rule logo everywhere; logo on phones; Search in the phone tab bar

- **Orange rule everywhere:** the logo's second rule is always orange (`fill-dash-accent`) in `Brand`, `LedgeMark`, the new `BrandTile` and on sign-in, and in `icon.svg` (`#f26b21`, `#f58445` in dark mode) and `favicon.ico`. This replaces "one colour by default" in `docs/brand/usage.md`. The logo's orange is part of the logo, so it does not count against the one-orange-tile rule. Always-dark surfaces set `--dash-accent` to `#f58445`.
- **Phone logo row:** `AppMain` starts every page on phones with the lockup, as a 44px link to home. Chosen over putting it in the old Search corner because only the Tasks and Expenses headers have that corner; this way the logo is on every page.
- **Search on phones:** a bottom tab (the bar is Expenses, Tasks, Blog, Search, More), so the header's round `SearchButton` is tablet and up only, and Search left the More sheet.
- **Phone sign-in:** the logo moved out of the card. Above it sit `BrandTile` (the app icon at 72px; a rounded square rather than a circle, to match the home-screen icon) and `Wordmark`.
- **Reason:** O's requests in chat (2026-11-12).

## 2026-11-12: Pointer cursor everywhere; sidebar headers open their first view; quick add tidy-up

- **Pointer cursor:** Tailwind 4 resets buttons to `cursor: default`, so many controls (sign-in buttons, the + button, the dialog close, theme toggle, Sign out, View, the sidebar headers, period arrows, entry rows, sort) showed an arrow. One rule in the `globals.css` base layer gives every enabled button, ARIA button/menu/option/tab/checkbox/switch/radio role, select, summary and checkbox/radio label `cursor: pointer`; disabled controls keep the arrow and a `cursor-*` class still wins (drag grips keep `grab`). The shadcn menu, select and command items had `cursor-default` hard-coded; changed to `cursor-pointer`. Chosen over adding the class to each component, so new controls get it too.
- **Sidebar headers (tried, then reverted the same day):** opening a closed section also went to its first view (Summary, Overview). O tried it and found it felt wrong, so the header is back to a plain show/hide toggle that never changes the page (the entry above stands).
- **Quick add:** the title placeholder is "What needs doing?" instead of the parser example. The priority segmented control has a sliding raised pill (Motion `layoutId`, spring 0.3s, no bounce; instant with reduced motion), the same pattern as `PillTabs`.
- **Reason:** O's requests in chat (2026-11-12).

## 2026-11-12: What Ledge is, in its own words (sign-in cover)

- **Positioning:** "The everyday ledger: one book for the things you keep track of." Tasks and money today; a blog, journal, reminders and health later. Replaces "Private and self-hosted" and "Ledge runs on your own server", because O means to let other people use it on his server one day, and for them it would not be self-hosted.
- **Cover panel:** logo, kicker, headline, one line on the name, then a "Contents" page (numbered modules with Ready, Soon or Later) in place of the decorative ruled rows. Real text, so it is a labelled list. `APP_DESCRIPTION` (the page description) and `PRODUCT.md` match.
- **Not decided:** opening Ledge to other people (§16 Q3) and the later modules are parked in `docs/ideas.md`; the cover only names them as "Later".
- **Reason:** O's request in chat (2026-11-12).

## 2026-11-12: Phone sign-in logo side by side

- The tile and the wordmark above the phone sign-in card now sit in a row instead of stacked: a 48px tile (4px strokes, still whole pixels) and the wordmark at 1px per unit, so its capitals are as tall as the mark inside the tile.
- **Reason:** O's request in chat (2026-11-12).

## 2026-11-12: No logo row on phone pages; Lists menu in the phone Tasks header

- **Logo row removed:** the lockup at the top of every phone page (added earlier today) took space and did not look good to O. Phone app pages start with the title again; the logo stays in the sidebar, sign-in, favicon and app icons.
- **Lists on phones:** moved out of the More sheet (which is now Trash, Settings and the account) into a "Lists" menu at the top right of every Tasks page (`ListsMenu`, phones only; Radix dropdown in the Log a transaction card style, with "New list"). While it is open the page behind is dimmed and blurred. This brings back a phone-only version of the Lists button removed on 2026-11-11; tablets and desktops keep the lists in the sidebar and the round Search button.
- **Reason:** O's requests in chat (2026-11-12).

## 2026-11-12: PDF reports, figure rows and the Summary tiles

- **PDF reports:** the expense breakdown (month or year) and the annual cash flow trend (year) download as PDFs from their Summary cards and from a new Expense Tracker card in Settings. Empty periods give a full sheet of zeros.
- **No PDF library:** the files are written by a small built-in writer (`src/lib/pdf.ts`: text in the standard Helvetica faces, rectangles and lines, A4, multi-page tables). Reasons: pnpm cannot run on this machine at all (Windows Device Guard blocks its native binary, including pnpm 12 from npm), so a dependency could not be added to the lockfile; and two simple tables do not need a layout engine. Trade-off: the standard fonts have no rupee sign or non-Latin letters, so figures carry no symbol, the subtitle names the currency, and other characters are replaced. If richer reports are wanted later, `@react-pdf/renderer` is the candidate (needs O's OK and a working pnpm).
- **Period control:** the Summary's month picker was split into a controlled `PeriodControl` (with a year-only mode) so Settings uses the same control; `PeriodPicker` keeps the URL wiring. The arrows now stop at the year limits (2000 to 2100).
- **Phone figure rows:** on the Expense Summary and the Tasks overview all four rows are identical and evenly spaced; the highlighted one (Net savings last, Due today first) is filled orange edge to edge instead of being a smaller rounded band. The extra space under the last row is gone.
- **Desktop Summary tiles:** the four figures are separate cards in a 2 by 2 grid, with no outer box, like the Tasks overview.
- **Sign-in contents:** Blog removed; Journal is "Soon", then Reminders and Health "Later" (O is replacing the blog with a journal).
- **Reason:** O's requests in chat (2026-11-12).

## 2026-11-12: Journal (Phase 11), Need or want labels, and a day filter for expenses

- **Scope:** O asked for a journal in place of the Blog placeholder and approved the design in chat (two sketches, then "Seems good"). This adds a module to v0.1 (CLAUDE.md §1) as Phase 11, built ahead of the remaining Phase 10 items. The full spec is in `docs/specs/journal.md`.
- **Shape:** one page per day (editable all day, any past day, never a future one), plain text with autosave, an optional five-step mood, and a day picker built like the Expenses period pill (with a dot on days that have a page). A page with no words and no mood is deleted, not kept empty.
- **Facts strip:** tasks done, money spent, slipped tasks and, only on days that had any, money in and saved. They are worked out by pure code (`day-facts.ts`) from one data function, and each links to the same day in Tasks or Expenses. O asked for kind wording instead of bare zeros ("No-spend day", "All caught up"). The money card is hidden on days with nothing, because a daily "you didn't invest" would nag. "Your usual" spending is the 30-day daily average, and within 25% either way counts as "about".
- **No AI yet:** O chose plain facts for now. The AI reflection card, the weekly look-back and the other later ideas are parked in `docs/ideas.md`; AI features stay a v0.1 non-goal until O picks a provider.
- **Need or want:** an optional label on expenses (O chose Need · Want), stored in `finance_entries.spend_label`, which a CHECK limits to expenses. It shows as clearable chips in the sheet, in the row details, and as filter chips on the Expenses tab.
- **Day filter:** `?day=` on the entries tabs and on Completed, so the journal's cards can open one day. It is a filter on top of the period, not a new period type, so the period picker and the reports are unchanged.
- **Routes:** `/blog` is gone. `/journal` replaces it in the registry, the sidebar, the phone tab bar and the palette, and the sign-in contents list Journal as Ready.
- **Small fixes found on the way:** `scrollbar-gutter: stable` on `html`, so pages that grow or shrink (folding the facts) do not shift sideways. The journal's limits live in `modules/journal/limits.ts`, imported relatively by the database schema, because drizzle-kit does not read the `@/` alias.
- **Reason:** O's requests in chat (2026-11-12).

## 2026-11-12: Tasks first; a welcome page after sign-in

- **Order:** the module registry lists Tasks, then Expense Tracker, then Journal, so the sidebar, the phone tab bar and the command palette all follow that order.
- **Welcome page:** `/` used to redirect to `/tasks`; it is now a page in the app shell where sign-in and sign-up land. It greets you and offers two buttons: "Add a task" (Tasks overview with quick add open) and "Log a transaction" (Expense Summary with the Log a transaction menu open). The buttons pass `?add=task` or `?add=transaction`; a small hook (`useOpenOnArrival`) opens the thing and then removes `add` from the address, so a reload or Back does not open it again. A query parameter was chosen over a stored flag so the link works in a new tab too.
- **Reason:** O's requests in chat (2026-11-12).

## 2026-11-12: Quick add as a sheet, blur behind sheets, one width for Tasks

- **Quick add** moved from a centred dialog into the dashboard `Sheet` (right side with a mouse, bottom sheet on a phone), so adding a task and logging a transaction look and behave the same.
- **Sheet backdrop:** a 6px blur with a light tint (15% black, 35% in dark) instead of a 32% to 60% black dim, so the page stays recognisable behind the sheet. It applies to every sheet.
- **Tasks width:** all Tasks routes have one width. Before, only the Overview was wide, so the header and pill tabs jumped sideways when switching tabs. First all tabs took the Overview's full width; O found the blocks too wide, so every Tasks tab is now one centred column (`max-w-4xl`), the same width on every tab.
- **Journal:** no Search button in its header and no round + (add a task) button; the day control sits alone at the right.
- **Sidebar Lists collapsible:** "Lists" under Tasks is a toggle like the module headers; the new-list + only shows while it is open, so a collapsed section is just one quiet row.
- **No + button on Search, Settings and Trash** either: the round button only appears where adding something belongs (Tasks pages, the welcome page, and Log a transaction on the Expense Tracker). `q` still opens quick add everywhere.
- **Reason:** O's requests in chat (2026-11-12).

## 2026-11-13: Roadmap after deployment (plan only, nothing built)

- **Order O set:** fix small bugs, deploy by hand to the home server, set up automatic deploys (push to `main` updates the server), then three big changes one at a time, each finished and running in production before the next: a glass redesign (glassmorphism or "liquid glass", looks only), smarter search (pgvector, then RAG), and a phone app that shares the website's data. Last: open source the project and host it publicly.
- **Why after deployment:** O uses the app mostly on his phone and wants to try each change on the real phone, against the real server, while it is being built.
- **Nothing is scheduled or specced.** The details, options, risks and recommendations are in `docs/ideas.md` ("Roadmap after deployment"). Each item needs its own spec and O's go-ahead; none of them changes §1 scope or the §14 phases yet.
- **Findings recorded with the plan:**
  - Search today is not brute force for tasks (Postgres full-text index); expense entries use a plain `ILIKE` match; the journal is not searched. Data size will not make search slow; the case for vectors is matching by meaning and answering questions.
  - Vector search and RAG need a model provider (local or API), which is the same open choice that keeps AI features a v0.1 non-goal.
  - A phone app needs no second database: any app talks to the same server. An installable web app (PWA) is the small first step; a native app needs an HTTP API and token sign-in that do not exist yet; offline sync is the hard part.
  - The liquid-glass skill O found (`affaan-m/ecc`, `liquid-glass-design`) has not been installed or read; it must be reviewed first and checked that it suits web CSS.
- **Reason:** O's plan in chat (2026-11-13).

## 2026-11-13: Ledge joins the existing Cloudflare tunnel

- **Decision:** O's home server already runs one Cloudflare tunnel with several routes (portfolio, SSH, a trip planner). Ledge is added to it as one more route instead of getting its own tunnel. The rule is one tunnel per machine, one route per app.
- **Service URL** depends on where that tunnel's cloudflared runs: `http://localhost:3000` for a system service (Ledge's port is bound to 127.0.0.1, so only the machine itself reaches it), or `http://app:3000` for a cloudflared container joined to Ledge's `ledge_default` network. The guide's step 6.1 shows how to tell.
- **Kept:** the compose `cloudflared` service (profile `tunnel`) for a machine without a tunnel; on the home server `TUNNEL_TOKEN` stays empty.
- **Clean-up advice (guide 6A):** O's two older per-app tunnels (Trip Deck, Tracker; apps no longer used) can be removed: stop their connectors, delete their routes and tunnels, delete leftover `cfargotunnel.com` CNAMEs. If those apps return, they become routes on the main tunnel. Also: keep the SSH route behind Cloudflare Access, and turn on domain auto-renew (every route, including SSH, depends on the domain).
- **Not written into the repo:** the real domain and hostnames. The guide uses `ledge.<your-domain>`, so the repository does not advertise the server's SSH address.
- **Reason:** O's request in chat (2026-11-13).

## 2026-11-13: No keyboard on open, blurred backdrops, the Ledge mark as More, About card

- **Keyboard:** on a touch screen (`(pointer: coarse)`), sheets and dialogs no longer focus their first field when they open, so the on-screen keyboard stays down until you tap a field. Covers Add a task, every expense or income form, the list dialog, the task drawer and the Search page. Mouse users still land in the first field. One helper, `src/lib/touch.ts` (`isTouchDevice`, `keepKeyboardClosed`); `Sheet` (Base UI) focuses the sheet itself on touch; `DialogContent` and `SheetContent` do the same through `onOpenAutoFocus`. The re-focus after adding a task is kept (the keyboard is already up then).
- **Blur:** the Log a transaction menu now dims and blurs the page behind it, like the sheets; the menu and the round button stay sharp. The shared dialog, side sheet and alert overlays use the same 6px blur and tint as the dash sheet (they were unblurred or barely blurred).
- **More tab:** the Ledge mark (L in the text colour, orange rule) replaces the menu icon; the label stays "More".
- **App name:** Settings starts with an About card holding the full Ledge lockup and the tagline.
- **Overview:** the empty Today card is shorter on phones (`EmptyState compact`).
- **Speed:** `getUserSettings` is cached per request (the layout and the page both asked for it). Then, with O's OK ("Yes, add it"), Better Auth's `session.cookieCache` is on with a 5 minute `maxAge`: the signed-in user is kept in a signed cookie, so most requests skip the session lookup (measured: 8 page loads read the session table 0 times). Cost: signing out on one device can take up to 5 minutes to reach another device that still holds the cookie; signing out on the same device is instant (checked). The cookie is signed with `BETTER_AUTH_SECRET`, `httpOnly`, same attributes as the session cookie. The proxy and every `requireUser()` call are unchanged (§5). A "sign out everywhere" button (P1, not built) should be told about this delay.
- **Reason:** O's requests in chat (2026-11-13).

## 2026-11-13: Repeats can end; Upcoming previews repeating tasks

- **Problem (O):** a task repeating daily "for a month" did not appear in Today or Upcoming. Cause: a repeating task is one task that moves to its next date, so Upcoming (next 14 days) showed it at most once and only when that date was within the window; and there was no way to say "for a month".
- **End date:** `tasks.recurrence_until` (nullable date, CHECK: only with a rule; migration 0010). Set from a new Ends control in the repeat box: Never, After 1 week, After 1 month, After 3 months (counted from the first date), or On a date. It cannot be before the first date. When the next date would pass it, ticking the task finishes it like a normal task (no new copy). Stopping the repeat or clearing the due date clears the end.
- **Upcoming previews:** each later date of an open, follows-the-schedule repeat (until its end) is listed in Upcoming as a read-only row with a dashed repeat icon and no checkbox; it opens the real task. Repeats that count from when you finish have no known dates, so they show none. Today is unchanged: a repeat due today or overdue is already in it.
- **Reason:** O's report and answers in chat (2026-11-13).

## 2026-11-13: Phone tab bar as a floating pill; glass tried and removed

- **Glass removed:** frosted glass was tried three ways on 2026-11-13: an app-wide "Glass (beta)" switch (`liquid-glass-design` skill, SwiftUI only, rebuilt in CSS), then a glass phone tab bar and finally glass across the whole app (`glassmorphism` skill). O did not keep any of it; all glass code and both skills were removed. The design stays the solid dashboard look in `docs/design/dashboard-design.md`.
- **Kept:** the phone tab bar as a floating pill, shaped with the `mobile-native` skill: 16px side gutters, at most 448px wide, 64px tall and fully round, 52px concentric tabs (the current one filled, with a semibold label), press feedback, just above the home bar. A solid card with a hairline edge and a soft shadow. The + button sits 12px above it, aligned to its right edge. Rules: `docs/design/dashboard-design.md` §5e.
- **Safe areas:** `viewport-fit=cover` is now set (`viewport` export in the root layout), because without it `env(safe-area-inset-*)` is always 0 and the pill could not clear the iPhone home bar. The page area pads itself from the notch and rounded corners in return. `--tabbar-gap` (`max(12px, safe-area bottom)`) is the one value the pill, the + button and the page padding count from.
- **Not checked:** a real phone and iPhone Safari (only an emulated phone-size browser); the axe run (pnpm is blocked on this machine).
- **Reason:** O's requests in chat (2026-11-13).

## 2026-11-15: Home-screen icon on a black tile (web manifest)

- **Problem:** the shortcut O added to his phone showed the logo on an off-white background. There was no web manifest, so Android Chrome had only the transparent browser-tab icon (`icon.svg`) and put it on a light backdrop. (`apple-icon.png` was already black, which iPhones use.)
- **Fix:** `src/app/manifest.ts` with three PNG icons in `public/icons/`: 192 and 512 rounded black tiles (`any`) and a full-bleed black 512 (`maskable`, so Android uses its own shape and no light backdrop). `scripts/make-icons.py` draws them from the logo grid with Pillow, so they can be redrawn if the logo changes.
- **Also decided:** `display: standalone`, so an added Ledge opens like an app, without the browser bar (this is what lets Android treat it as an installed app and honour the maskable icon). `background_color` and `theme_color` are the black `#121514`, which sets the start-up screen. Easy to change in the manifest if O prefers the browser bar back (`display: "browser"`).
- **Proxy:** `/manifest.webmanifest` and `/icons/` are excluded from the sign-in redirect, because a phone fetches the manifest and icons without the session cookie (otherwise it would get the sign-in page and ignore the icons).
- **Reason:** O's request in chat (2026-11-15). A shortcut added before this keeps the old icon until it is removed and added again.

## Pending decisions (log here when made)

- Model provider for AI features (embeddings, RAG answers, the Journal's AI ideas): local model on the home server or a hosted API. Blocks the smarter-search item in `docs/ideas.md`.
- Licence for open sourcing (MIT or AGPL), and whether the seed data and git history are safe to publish.

- Password reset: Ledge has no "forgot password" (no email service). A command-line reset script is parked in `docs/ideas.md`.

## 2026-11-15: Home page and new navigation from the Claude Design mockups

- **Decision:** O's new design spec is saved as `docs/design/new-design.md` (draft; wins over `docs/design/dashboard-design.md` where they disagree). Built first: Home (screens 1a, 1b, 1e) with a time-of-day greeting, a tasks sentence and one live hint per registry module (pure wording in `src/modules/home/hints.ts`, unit tested); the phone tab bar is Home plus up to three pinned modules with the + beside it; Search and More tabs removed (Search, Trash, Settings are Home tiles; the header Search button now shows on phones; Theme moved into Settings); the desktop sidebar starts with Home and a "Modules" label.
- **Why:** O asked to overhaul the UI to the mockups, tab by tab, starting with Home.
- **Details:** Log a transaction on Home opens the Expense sheet in place (`TransactionLauncher` with `button={false}`), and `t` does the same on Home. The + now shows on Journal, Search, Settings and Trash on phones only (the spec's "one + on every screen" completes the bar); desktop keeps O's 2026-11-12 rule of none there. Sign out stays in the desktop sidebar as well as Settings (the mockup leaves it out; kept so nothing is lost). Not built yet: the unified capture sheet with a type row (screen 1c); quick add's parsed chips (1d) already exist.

## 2026-11-15: Tasks, Expense Tracker and Journal in the new design

- **Decision:** the three modules follow `docs/design/new-design.md` screens 2a to 4e. Tasks: the view chips live on the Overview only; other views have a big title with "‹ Tasks" on phones; groups are separate cards; rows say "Overdue: 2 days" with an alert icon and a folder for the list; Today keeps tasks ticked today, struck through; the task detail is a card of rows with a priority segmented control; the due date picker has a month calendar and understands typed dates (chrono-node); Repeat is chips; view settings are chips. Expense Tracker: the header changes per area; the phone Summary is written as a sum; desktop has five tiles; "Where it went" is a list; whole rupees drop the paise on screen. Journal: no page title, a word-based mood control, borderless writing, status with Retry at the top.
- **New behaviour:** Duplicate task (copies open subtasks) and deleting a list can move its tasks to General first (`duplicateTask`, `trashListKeepingTasks`, tested). An empty list is deleted straight away with Undo.
- **Not done from the mockups:** the docked task pane on desktop (the task still opens in the right-side sheet), per-month net figures in the period picker, swipe gestures on rows, the unified capture sheet (1c), and the desktop table layout for expense entries (3g).
- **Why:** O asked for these three screens next.

## 2026-11-15: Search, Trash, Settings, sign-in states, desktop Tasks, Income and Investments

- **Decision:** built screens 5a to 5g and 6a to 6g of `docs/design/new-design.md`. Search highlights matches (weight 600 and an orange underline), shows a piece of the note when only the notes match, has All/Tasks/Money chips, remembers recent searches on the device (localStorage, a convenience only) and points to Trash when nothing matches. Trash rows say what, where from, when deleted and when they go (amber within 7 days). Settings has preferences, reports and exports, and security. The task detail docks beside the list from 1200px (non-modal sheet, no overlay; the page leaves room). All tasks is a table with a mouse. The Overview has a 14-day grid with repeat previews and EMIs due.
- **P1 items built** (CLAUDE.md §6.2, asked for by these screens): export (JSON of everything, CSV of tasks), sign out everywhere (deletes the account's session rows, then signs this device out; other devices notice within 5 minutes because of the cookie cache) and delete account (typed "delete my ledge"; deleting the user row cascades to everything, and the inbox trigger allows it once the user row is gone).
- **Preferences:** theme, time zone and week start can be changed. Currency and locale are shown but not editable, because changing them would relabel amounts already stored in rupees.
- **Kept:** "Delete forever" on one Trash item still asks first (permanent; the e2e test expects it), although the mockup shows no dialog.
- **Not done:** profile editing (name, email), per-month savings in the period picker, Settings sub-pages on phones (rows open in place instead).

## 2026-11-15: Whole-app consistency pass

- **One capture sheet.** The + and Home's buttons open one sheet whose first row is the type (Task, Expense, Income, EMI or loan, Investment). A button-less transaction launcher lives in the app layout and opens on `LOG_TRANSACTION_EVENT`, so quick add's type row works on every page. On Expense Tracker pages the + opens the sheet on the page's kind directly; the old four-item menu is gone. The sheet remembers the last category and payment method per kind on the device and has "Save and add another".
- **Quick add** follows screen 1d: one field, "Understood as" with icon chips, the other fields under "More options" (open at once when coming from an inline field), and the last add confirmed inside the sheet with Undo (which deletes the task) instead of a toast.
- **Toasts** are ink pills at the bottom centre, above the phone tab bar; the undo window is 6 seconds (was 5), as the design says.
- **Trash** has kind chips and a desktop table (screen 6i). Restoring a task whose list is still in Trash moves it to General (`restoreTaskVisibly`, tested); before, the task came back invisible. The toast says where it went, with View.
- **Back links** follow where you came from: an Expense area narrowed to a day from the Journal says "‹ Journal, 10 Nov", and "Log for this day" starts the entry on that day.
- **Command palette** follows screen 1f, with a "Search everything" row for the typed words.
- **Skeletons** for task pages, Summary, entry areas and the Journal redrawn to the new layouts.

## 2026-11-15: A little orange throughout (about 5%)

O asked for the orange to show up across the app, tastefully. It goes only where it marks something, never as text on white (contrast), and the screen's one highlighted tile stays the only large orange area:

- **The round + button** is filled orange from tablet width up, with `--dash-on-accent` for its icon: white in light, near-black in dark, so the icon passes 3:1. On phones it matches the tab bar beside it instead (card surface, edge, shadow, ink plus), at O's request the same day.
- **Where you are:** the current page's icon in the sidebar is orange; the raised row and the label still say it without colour. On the phone tab bar the current tab instead swaps its line icon for a filled one (no orange; O, the same day): `src/components/shell/tab-icons.tsx` draws filled twins of Lucide's House, ListChecks, Wallet and NotebookPen on the same 24px grid, with inner details cut out by an SVG mask so they work in both themes. A module added later without a filled twin keeps its line icon.
- **Done ticks** are orange (the small reward for finishing); priority rings keep red and amber.
- **Focus rings** (`--ring`) are the deep orange `#cc420b` in light (4.8:1 on white) and `#f58445` in dark; the **text caret** in every field and **selected text** use the orange too.
- **Underlined links** get an orange underline; the text stays ink.
- **Undo in toasts** is orange text, which passes on the ink pill: `--dash-accent-on-ink` is `#f58445` on the dark pill (light theme) and `#a63409` on the light pill (dark theme).
- **The Summary's bottom-line double rule** is orange, echoing the logo's rule.
- **Smaller touches:** the highlighted row's icon in the command palette, and the icon circle on Home's module cards on hover.

## 2026-11-15: Expense sheet rows on phones

O's mockup for the expense sheet: after "N more" opens the categories, a **Show less** chip after the last one (Miscellaneous) folds them back. **Paid with** (was "Payment method") is one sideways-scrolling row of chips instead of wrapping lines. **Need or want** is a two-part bar with no heading (screen readers still get "Need or want"; tapping the chosen half again clears it) and shares one line with a **date pill** ("Today, 13 Nov", "Yesterday, 12 Nov", else "Wed 11 Nov") that opens the system date picker. The Today and Yesterday chips are gone from the expense sheet; Income, EMIs and Investments keep the date field as before.

## 2026-11-15: Groq for voice capture (spec only)

O chose **Groq** as the AI provider for voice capture: Groq's hosted Whisper (`whisper-large-v3-turbo`) for speech to text, and a Groq-hosted language model with strict structured outputs (`openai/gpt-oss-120b`, or `-20b` if the eval allows) to turn the transcript into actions. The full spec and a phase plan are in `docs/specs/voice.md`. Key choices: always review before saving, the server checks every field against the user's data, calls go through Ledge's server so the key never reaches the browser, no new dependency (plain `fetch` + Zod), audio and transcripts are not stored. This lifts the "AI features until O picks a provider" non-goal (CLAUDE.md §1) for voice capture only, and only once O approves the spec; nothing is built yet.

## 2026-11-15: Quick add footer

The Add a task sheet ends with the same pair of buttons as the transaction sheet: **Save task** (adds the task and closes the sheet; the confirmation and its Undo move to a toast) and **Save and add another** (adds it and keeps the sheet open, confirming inside it with Undo, as before). Enter in the task field still adds and keeps the sheet open (CLAUDE.md §6.2). The old "Stays open for the next task" line and the single "Add task" button are gone.

## 2026-11-15: One-command server update

`scripts/deploy.sh` replaces the five update commands O typed on the server: safety backup (stops if it fails), `git pull --ff-only` (refuses if tracked files were edited on the server), `docker compose up -d --build`, a wait of up to a minute for `/api/health` on `APP_PORT`, then `docker image prune -f` (skipped when the app is unhealthy, so the old images stay for a rollback). `--skip-backup` skips step 1. The body runs inside a function so the shell has read the whole file before `git pull` can replace it. It lives in the repo (not only on the server) so it is versioned and arrives with each pull. Automatic deploys on push stay on O's roadmap (`docs/ideas.md`).

## 2026-11-15: Voice capture built (Phase 12)

Built from `docs/specs/voice.md` after O said "start building". Choices made while building:

- **All or nothing without one transaction.** The task, list and entry data functions each use the shared connection, so `applyVoicePlanAction` checks everything first (own lists, own unpaid EMIs, real categories and methods), then saves in order and, if any step fails, takes back what it wrote (trash then delete forever; EMIs put back to their earlier status) before answering. Tested.
- **Fake mode** (`VOICE_FAKE=1`): rule-based replies for the spec's examples, used by the integration and e2e tests and for trying voice locally (`.env.local`, git-ignored). It never calls Groq.
- **The model never sees ids.** EMIs are sent as E1, E2...; lists by name. The resolver maps them back and falls back to defaults or asks O to pick.
- **The hold listens on the window**, not the button, so letting go still counts after the sheet slides over the button; `[-webkit-touch-callout:none]` and `select-none` on the + stop the phone's long-press menu.
- **Rate limit in memory** (20 a minute, 300 a day per user): Ledge is one process; a restart resets the counts.
- **§13 open questions** use the spec's recommendations until O answers: always review, `language: "en"`, unknown list names become new lists in the plan, 300 a day, `v`.
- **Desktop mic button** in the Add a task and Log a transaction sheet headers (closes that sheet, then listens), plus "Speak to add" in Ctrl K.

## 2026-11-16: Voice with the real Groq key

First runs with O's key. Whisper (`whisper-large-v3-turbo`) transcribed a test clip exactly in about 0.5 s. The language model got O's examples right (category, UPI from "GPay", dates, a new list with its tasks, salary as income; it correctly asked to pick an EMI when none matched). Changes:

- **Free plan limit:** Groq's free plan allows 8,000 tokens a minute per model. A command first used about 3,000 tokens, so three in a row hit the limit. Now the context is sent as compact JSON and `reasoning_effort: "low"` is set for the gpt-oss model, bringing a command to about 1,900 tokens and under a second; that is about four commands a minute on the free plan, plenty one at a time. A paid Groq plan raises the limit.
- **One retry:** a dropped first connection, or a rate-limit wait of 10 seconds or less (Groq's `retry-after` or `x-ratelimit-reset-tokens`), is retried once before showing an error.
- The log line for a failed connection now names the error (never the request), and development logs show each command's token count.
- The model sometimes left Need or Want empty; the prompt now asks it to always pick one for an expense. New list names get a capital first letter.
- **The key must go in `.env`**, never in `.env.example` or `.env.production.example`, which are committed. It had been put in the examples; it was moved to `.env` before anything was pushed, and the unpushed commit was rewritten so the key is in no commit.

## 2026-11-16: Journal PIN lock

O asked for a 4-digit PIN on the journal that stays unlocked while the app is in use and locks when the app or tab is hidden or closed (`docs/specs/journal.md`, "PIN lock"). Choices:

- **Enforced on the server, not just hidden in the browser.** The journal page, its save action and its month-dots action check a signed unlock cookie tied to the sign-in (HMAC of the session id and an expiry, 12 hours at most). Without it the server sends only the PIN screen.
- **Locking on `visibilitychange` (hidden) and `pagehide`**, app-wide (`JournalAutoLock` in the app layout), with `sendBeacon` to `/api/journal/lock`. A `data-journal-locked` mark on `<html>` hides journal content with CSS the instant the page is hidden and stays until the next unlock, so the phone's app switcher and the browser's back/forward cache never show it. On return, the page locks for certain (a server action) before refreshing, in case the beacon was lost.
- **No idle timer:** O wants no repeated asking while the app is open and the screen on. Most phones and desktop browsers fire `visibilitychange` when the screen locks; a desktop left awake with the tab in front stays unlocked.
- **Reset with the account password** (checked against Better Auth's own scrypt hash in the `account` table, so the session-freshness rule of Better Auth's `verifyPassword` endpoint does not get in the way). No "turn off": the PIN is always on once set.
- **Five wrong PINs lock it for 5 minutes**, stored in `user_settings`.
- **Export everything** leaves the journal out while locked; the PIN hash and counters are never exported.

## 2026-11-16: Journal lock redesigned to O's mockups (7a to 7h)

The PIN lock built earlier the same day was reworked to O's Claude Design screens, which change behaviour as well as looks:

- **Optional**, turned on from Settings > Preferences > Journal lock or the Journal's "Lock with a PIN" (was: required on first visit).
- **4 or 6 digits** (`journal_pin_length`, migration 0013).
- **Change PIN and Turn off ask for the current PIN** (was: the account password); a forgotten PIN is reset with the account password, which also always unlocks ("Unlock with account password"). Password checks are limited to 5 in 15 minutes per person (in memory), since they are another way to test passwords.
- **Escalating pause**: 5, then 15, then 60 minutes (`journal_pin_lockouts`), with a countdown screen.
- **Lock again** choice (`journal_relock`): leaving the Journal (default, per the mockup), 1 or 5 minutes away, or closing Ledge. Timed modes hide the content while away and lock on return if the time has passed; they are decided in the browser, so for those the server-side unlock lasts until the client relocks or 12 hours pass. Closing Ledge always locks.
- **Exports include journal pages again**, as the mockup's settings note says; the PIN hash and counters are still never exported.
- Phone lock screen: on-screen keypad, tab bar and + hidden (a `data-pin-screen` mark and an unlayered CSS rule, so it beats the buttons' own display classes). Desktop: digit boxes typed on the keyboard, "Lock now" (Ctrl+Shift+L), a lock icon on the sidebar's Journal row, "Locked" on Home.
- Note: O first asked for the journal to stay open while moving around the app; the mockup's default is "When I leave the Journal". "After 1 minute away" or "After 5 minutes away" gives the earlier behaviour.

## 2026-11-16: No `# syntax=` line in the Dockerfile

The `# syntax=docker/dockerfile:1` line made every build download the Dockerfile frontend from Docker Hub first. On O's server that download went over IPv6, which the server has no route for, and the build failed before it started. Current Docker (BuildKit, built in since Docker 23) understands everything the Dockerfile uses, including `RUN --mount=type=cache`, so the line is removed and builds need one less download.

## 2026-11-16: Hold + for two seconds, then listening is hands-free

On O's phone, any movement of the finger while holding + ended the recording (the browser took the touch for a scroll and cancelled it), and letting go stopped it. Now: hold for two seconds (`HOLD_MS` in `voice-events.ts`), with a growing ring as feedback; the phone vibrates once when listening starts; after that the finger is free (move it, lift it) and listening continues until Done or 60 seconds. The + gets `touch-action: none` so drift is not taken for a scroll, and before the two seconds are up a drift over 24 px (a real scroll) or a lifted finger just cancels the attempt, which then taps as normal. Slide-down-to-cancel is gone; closing the sheet cancels.

## 2026-11-16: Voice task titles are only the thing to do

"Finish the portfolio site today so that I can host it by tonight" came out titled "...so that I can finish hosting it by tonight". The prompt only said to leave the date, time, list and priority words out of the title, and nothing about reasons. It now says: the title is only the thing to do; no due words (today, tonight, "by Friday", "at 5pm") because those belong in the due date and time; no reason or purpose ("so that...", "because..."); the reason goes into the task's notes as a short clean sentence instead, so nothing the person said is lost. "By tonight" with no time means 20:00. Checked against the real Groq model on four sentences, including O's: that one now gives the title "Finish Ledger's portfolio site", due today at 20:00, with the note "To host it by tonight". If O would rather drop the reason entirely, change the notes line in `src/modules/voice/prompt.ts`.

## 2026-11-16: Hold time is half a second, and the ring follows it

Two seconds felt too long to O, so `HOLD_MS` is 500. The ring around the button used a fixed two-second animation, which would still have looked slow; it now takes exactly `HOLD_MS` (the hook sets a `--hold-ms` variable on the button). To try other lengths, change `HOLD_MS` in `src/modules/voice/components/voice-events.ts` (milliseconds) and redeploy; a value under about 400 risks starting by accident on a slow tap.

## 2026-11-16: A ticked task folds away instead of vanishing

Ticking a task used to remove its row at once: the page refreshed with the server's data a moment later and the done task was no longer in the list. O picked option 2 from an interactive preview ("Tick, then fold"): the tick fills and the title is struck through (the line draws left to right in 0.2 s), the row stays for 0.48 s so the tick registers, then fades (0.16 s) and folds shut (0.24 s) while the rows below glide up. Any other row that leaves a list (deleted, moved, filtered out) folds away in 0.2 s without the pause.

How: the task lists wrap their rows in Motion's `AnimatePresence` (task lists, the list view, the manual board) and `TaskRow` is a `motion.li` with an exit; the row stays on screen until the exit has played. `useToggleDone` keeps the row ticked after the page refresh (`kept`), because the optimistic value falls back to the old props once the action ends, and a leaving row must not untick. A leaving row carries `data-leaving`, which keyboard navigation skips. With reduced motion the row keeps the pause and then disappears, with nothing sliding. The All tasks table on desktop has its own rows and still removes them at once; it can get the same treatment if wanted.

## 2026-11-21: Phone app is an installable web app (PWA), in this repo

O asked whether to make an app. Decision: no new project and no new backend. The website becomes installable (Phase 13, `docs/specs/pwa.md`): service worker `public/sw.js`, offline page, manifest shortcuts, iPhone metadata. This is the "route 1" in `docs/ideas.md` item 6; the roadmap's earlier "on hold" note for item 6 is lifted for this step only. A native app (React Native with Expo, weeks of work, needs a public API and token sign-in) and a store wrapper stay parked until something concrete is missing (offline editing, widgets, push, share sheet).

**Why the worker caches only static files:** Ledge holds finances and a private journal. A cached page or API response would survive signing out and could be read from an unlocked phone offline. So the worker caches `/_next/static/*` and `/icons/*` only, and serves `/offline.html` when a navigation fails. `src/proxy.test.ts` guards this (the worker handles only navigations and static files, and has exactly one `cache.put`).

**How:** the worker registers only in production (`ServiceWorkerRegister`), so dev hot reload is unaffected. `/sw.js` is sent `no-cache` so updates apply on the next launch; `skipWaiting` and `clients.claim` activate a new version at once; `CACHE_VERSION` drops old caches. The proxy matcher lets `sw.js` and `offline.html` through signed out, because the phone fetches them without cookies.

## 2026-11-21: A public page about Ledge, at / for signed-out visitors

O designed a showcase page in Claude Design (canvas "Ledge site", brief and tokens in `docs/design/screens/site/`) and asked for it to be built in this codebase. That lifts the "public portfolio" non-goal for this one page only.

- **Where:** `src/app/(site)/welcome`, public (the proxy lets `/welcome` through). A signed-out visit to `/` is rewritten to it, so the address stays `/`; signed-in people still get Home at `/`, and every other app page still redirects to sign-in. A stale cookie on `/` still ends at sign-in through `requireUser()`. Alternatives were a separate static site (another deploy to keep) or `/welcome` only (a bare domain would still bounce to sign-in).
- **Look:** the design's own stylesheet, kept as `src/modules/site/site.css` and nested under `.lg` so its short class names cannot reach the app after a client navigation; keyframes are prefixed `lg-`. Tokens are the app's (`docs/design/new-design.md` §2) plus the site's orange set; the page follows the app's light or dark theme, and the How it works, voice and footer panels are always dark. Breakpoints use media queries (the design used container queries on its canvas).
- **Reuse:** the app's logo (`BrandTile`), Lucide icons, and the real quick-add parser (`parseQuickAdd`) in the Type demo, so the chips read exactly as in the app ("Priority: High"). Instrument Serif (the one serif-italic headline word) loads only on this page via `next/font`.
- **Content:** product facts only; no ratings, prices or user counts. The voice demo is pretend (no microphone, no network). Links and the "Built by" line are in `src/modules/site/content.ts`; the portfolio address there is a guess for O to confirm.
- **Kept from the design as drawn:** the footer keeps "Start tonight. Thank yourself tomorrow." beside the big wordmark, and section 5 uses the deep orange variant (the peach variant is one class away: `pocket peach`).

## 2026-11-21: The public page is light only, responsive by hand, and moves

O's feedback on the first build: no dark version of the site, the responsive layout from the Claude Design canvas was poor, and the page felt static.

- **Light only.** The site no longer follows the app's theme; `html:has(.lg)` keeps the page background light in dark mode too. The How it works, voice and footer panels stay dark, as designed.
- **Responsive.** Rewritten for four widths instead of the canvas's three: up to 1080 (two-column steps at 4:3, narrower side cards), 900 (voice section stacks; the phone mockup sits over the laptop's corner instead of below it), 720 (the floating cards leave the phone's sides and one shows below it) and 600 (phones: menu, smaller type, stacked buttons, a swipeable row of steps with a hint, inset panels with 28px corners). A bug where `.sec` padding wiped the side padding of How it works is fixed (`padding-block`).
- **Motion.** The hero enters in sequence on load and the phone and its cards float gently. Sections reveal as they scroll in (`SiteMotion` adds `.motion` and an IntersectionObserver adds `.in`): headings rise, the Before scraps drop and settle, the With Ledge facts fill in, step boxes stagger and their chips pop, the laptop and phone slide in, FAQ items stagger, and the footer wordmark rises letter by letter. Buttons, FAQ (smooth open, icon turn) and the phone menu have small transitions. With reduced motion, or without JavaScript, nothing is hidden and nothing moves.

## 2026-11-21: The public page shows the real app, phone first

From O's review of the public page:

- **Real screenshots.** The phone and laptop mockups now show screenshots of the real app (`public/site/`), not drawings. `tests/e2e/site-shots.spec.ts` makes them: it is skipped unless `SITE_SHOTS=1`, signs in as the seeded demo user on the fresh e2e database, writes a journal page for today, and saves four phone screens (390 x 724 at 3x: Home, Today, Expense summary, Journal) and the Work list with a task open (1440 x 900 at 2x). It also records where the phone tab bar's buttons are; the hero lays invisible buttons over them, so the screenshot's own tab bar switches screens. Rerun it after a visible change to those screens. The proxy lets `/site/` through signed out (the image optimiser fetches it without cookies).
- **Phone first.** The hero pill is gone; the headline is smaller (40 to 84px) and sits right under the nav, the phone follows, and the pitch and buttons move below the phone, so the phone is on the first screen on desktop and phone.
- **Panels as centred rectangles.** The hero card and the How it works, voice, pocket and footer panels are `min(1200px, 100% - 48px)` wide and centred instead of edge to edge (100% - 24px on tablets, - 16px on phones).
- **Smaller fixes.** The nav links scroll smoothly to their sections (off with reduced motion); the Undo in toasts is a centred pill; the voice demo's card changes height smoothly (it measures its content with a ResizeObserver and animates the height) and each state fades in.

## 2026-11-21: The public page on phones (O's picks)

O chose the recommended phone layout for each section (phones = up to 600px wide):

- **Before / With Ledge:** one card at a time under a Before | With Ledge switch (`before-with.tsx`). Both cards share one grid cell and cross-fade, so both are always laid out (the scroll reveals still see them). It flips to With Ledge once, 2.6 s after the section is in view, unless the visitor has chosen; a sideways swipe flips it. Wider screens show both side by side and no switch.
- **How it works:** a vertical timeline (an orange line with a dot per moment; time, title, one line, then the illustration) instead of the sideways swipe row.
- **Say it, or type it:** the same live demo, compact: smaller cards and chips, no "Try saying" list (the Type tab keeps its examples).
- **In your pocket. At your desk.:** no laptop picture; the real phone screenshot and three icon rows (Ctrl K, one thumb, sidebar and side-by-side tasks on a laptop).

## 2026-11-21: Development trusts any localhost port for sign-in and sign-out

O could not sign out on localhost. Cause: something else holds port 3000 on this machine, so the dev server started on 3001, while `.env` has `BETTER_AUTH_URL=http://localhost:3000`. Better Auth refuses auth requests from any other origin ("Invalid origin", 403), so the Sign out button only showed "Couldn't sign out" (sign-in from 3001 would have failed the same way; O was already signed in by an older cookie). Fix: outside production, `trustedOrigins` adds `http://localhost:*` and `http://127.0.0.1:*`. Production still trusts only `BETTER_AUTH_URL`; a foreign origin still gets 403. New e2e tests sign out from the sidebar, from Settings and from Settings on a phone (`sign-out.spec.ts`, `sign-out.mobile.spec.ts`), each with a fresh session; the sign-up test in `auth.spec.ts` was brought up to date with the current Home (greeting, Add a task in place, Overview).

## 2026-11-22: Public page tidy-up, voice hint by the + button, wider logo gap

O's review after seeing the page.

- **Hero:** two halves on a laptop (headline, pitch and buttons left; phone and its screen switch right) to cut its height; one column below 900px with the phone right after the headline. The hero now starts at the top of the window: the 12px strip above it read as a shadow over the nav.
- **Panels:** one width for the hero and every panel (`--panel-w`, up to 1320px from 1200) and one inside padding (`--pad`, 24 to 88px) on the top, the bottom and the sides, instead of tall top and bottom padding with thin sides.
- **Hero screen switch:** the chosen screen is a grey well with ink text, like the app's phone tab bar, not a black pill. From 900px wide the hero fills the window below the nav and centres the phone, so the space above the phone equals the space below the switch on any laptop screen (O asked for it on a 1920 x 1080 display); shorter windows fall back to 40px padding. The light orange glow is now a smaller one centred behind the phone that fades out well before every edge of the hero (it used to be cut off at the hero's bottom edge).
- **Footer:** only "Built by Bhagya Charan Aela · © 2026" and the links in its last row (the small logo and "The everyday ledger" are gone). Taller at the top; the tagline starts above the wordmark and "tomorrow." has its own line. Centred on phones.
- **Phones:** no floating cards around the hero phone (at 720px and below); the screen switch sits under the phone.
- **Nav logo:** the wordmark "Ledge." with the orange full stop, the footer's big word in small, instead of the tile and word (O picked it from four options).
- **App:** from tablet width up, a small "Hold for voice" note and arrow point at the round + whenever voice capture is on (`FabVoiceHint` in `src/components/shell/fab.tsx`). It is decorative (`aria-hidden`; the button's label already says hold to speak) and lets clicks through. The logo lockup's gap between mark and word went from 27.33 to 36 units, everywhere the lockup is used.
- **Scroll reveals use `data-in`, not a class:** an opened FAQ item disappeared because React rewrote its class list (`faq open`) and wiped the `in` class `SiteMotion` had added. The attribute is not in React's props, so React leaves it alone. Covered by a test in `tests/e2e/site.spec.ts`.
- **Nav links:** The problem · How it works · Capture · FAQ. "Capture" covers voice and typing (the old "Voice" link); O kept "The problem" rather than "Why Ledge" so the name is not repeated next to the wordmark.

## 2026-11-22: Repeating tasks as routines (option B), and a multilingual voice spec

- **Problem (O):** with three daily tasks, Upcoming showed each one 14 times and buried one-off tasks. A daily task could be ticked again and again, jumping a day each time, until all 14 were gone. In Today, unticking a ticked repeat left a loose copy behind, so it never settled.
- **Frequent repeats are routines:** every day, every 2 to 6 days, or weekly on two or more days (`isFrequentRule` in `src/lib/recurrence.ts`). Weekly once, monthly and yearly repeats are not: "rent on the 10th" is worth seeing on its day.
- **Today:** routines sit in a Repeating card under the Today card, with "2 of 3 done". Once all are done it folds to one line ("All done for today") with Show. Ticked routines stay in place, struck through, like other tasks; a ticked repeat now swaps to its finished copy in place (same row key) instead of folding away and coming back.
- **Upcoming:** routines are listed once in a Repeating card at the top (how often, until when or "no end date", next date, missed since when). The day groups and the Overview's 14-day grid leave them out. Other repeats keep their previews.
- **No ticking ahead:** a repeat can be ticked on its day or once late. Ahead of it the circle is dashed with a repeat icon and a tap only says when it comes back. The server refuses it too. Ordinary tasks can still be ticked early.
- **Unticking a finished copy undoes that round:** the copy is removed and the task goes back to the copy's date (and is reopened if it had finished on its last date). Before, it became a loose, non-repeating task.
- **Not done:** finished copies in the Repeating card do not repeat the "Every day" words (a copy has no rule of its own); the Overview's "due today" list still includes routines.
- **Multilingual voice:** O wants voice in about ten Indian languages and mixes of them. Written as a future idea in `docs/specs/voice-multilingual.md`. Today's voice forces Whisper to English (`language: "en"`), which is why Hindi comes out in English letters or half translated.
- **Reason:** O's requests in chat (2026-11-22), choosing option B from three layouts.
- **Floating nav:** below the hero, a slim solid-white bar with the wordmark, the four links, Log in (and the menu on phones) slides in on the first scroll up and away on scroll down, the usual pattern, so it never covers what you are reading. The link for the section in the middle of the screen gets a grey fill. Solid rather than frosted: over the dark panels a see-through bar showed their text. While hidden it is `inert` and `aria-hidden`, so keyboards and screen readers meet one nav. `FloatingNav` in `src/modules/site/components/site-nav.tsx`.
- **Phones, 2026-11-22 (later):** the hero phone is smaller (`min(236px, 60vw)`, was up to 300px; it filled an S24 Ultra screen), and In your pocket shows no screenshot at all: without the laptop, a phone picture told half the story, so the text and three rows carry it.

## 2026-11-22: Goal planner and multilingual voice (Phase 14)

- **Asked by O:** "Plan and implement the 2 features", planned with Opus and coded by Sonnet subagents. This lifts the §1 non-goal for the planner.
- **Both stay on Groq.** No second provider, key or bill. The planner uses the same key, model and per-user rate limit as voice capture, but not the voice on/off switch.
- **Planner shape:** goal, up to 4 questions answered by tapping (plus "Something else"), then review cards; Add all saves everything or nothing, with one Undo. The code enforces the limits (4 questions, 5 answers, 20 tasks, today to 90 days ahead, repeats with a start and an end that defaults to the plan's last day).
- **Prompt fixes after a real run:** the first real answer asked no questions and put the plan in General. The questions prompt now usually asks 2 or 3 (kind, level, time a day, deadline) unless the goal already says them all; the plan prompt names a new list unless an existing list is clearly about the goal; and General is never offered to the model, so it can't land there by itself (the page still lets O pick it).
- **Multilingual voice, first stage:** Whisper's language is chosen from the Settings languages (only English: `en`; one other: that one; several: left to Whisper). The system prompt learns mixed speech, Indian number words and "kal" by tense. Titles are in English by default, or as spoken.
- **Not done:** real speech in other languages; an Indian speech service if Whisper hears some languages badly; the planner's e2e run.

## 2026-11-23: Daily voice limit lowered for open sign-up

- **Decision:** the default `VOICE_DAILY_LIMIT` drops from 300 to 30 requests per person per day (`DEFAULT_VOICE_DAILY_LIMIT` in `src/server/env.ts`). A spoken command is two requests (transcribe, then understand), so this is about 15 commands a day; the goal planner shares the same count.
- **Why:** O is posting Ledge on X with sign-up left open (no shared demo account), and every voice or planner request is paid for on O's Groq key. O asked for 10 to 15 uses per account.
- **Trade-off:** one limit for everyone, O included; O can raise it for the whole server with `VOICE_DAILY_LIMIT`. The count is kept in memory, so a restart resets it (unchanged).

## 2026-11-23: Plans module go-ahead, and Plans on the sign-in contents

- **Plans module** (`docs/specs/plans-module.md`): O approved building it, starting with P.1 (module, saved plans, plan page, delete and archive), but only once he is happy with the screens he is drawing in Claude Design. Resources start as Search buttons (no AI-written links); real links from web search come later. One round of up to 3 follow-up questions. Web first; the phone layout and tab bar come last.
- **Sign-in contents page:** Reminders removed at O's request; Plans added as "Soon". Health stays "Later".

## 2026-11-23: Plans module built (Phase 15)

- **Asked by O:** a phase plan, then the whole feature built from his Claude Design screens (8a to 8n), planned by Opus and coded by Sonnet subagents. Web first; phone polish later.
- **Open questions took their defaults:** a plan makes its own list (another list under Options); costs show in dollars and rupees at a rate set in Settings (default ₹85).
- **Data:** `plans` holds the goal, basics, questions, answers, follow-ups, the unsaved review (`draft`), phases, resources, list and milestone ids; tasks link with `plan_id` and `plan_phase` and stay ordinary tasks. A cut card stays in the draft with `cut: true` so it can be brought back; the server never saves one.
- **AI usage:** one `ai_usage` row per Groq request with counts only (tokens, audio seconds, searches), never text. Cost is worked out from the counts and a price table dated 2026-11-23, so a price change never rewrites history. A real freelancing plan cost about $0.003 for questions, follow-ups, the plan and one Add more tasks.
- **Rate limits:** `groq.ts` retries once after a rate limit (Groq's wait, else 3 seconds), for voice too.
- **Deleting a plan with its tasks** trashes its own list when it holds only the plan's tasks, else each task, and restoring reverses exactly that. Discarding a draft asks to confirm, since a draft has no Trash.
- **Layout:** the Plans home and the review use the wide canvas; phase names read "Week 1 · Your offer" everywhere (`phase-label.ts`).
- **Replaces** the one-page `/plan` (Phase 14), which now redirects to `/plans/new`.

## 2026-11-23: Plans fixes after O tried it

- **Follow-ups allow several picks:** a follow-up's single-choice question is shown as pick-several, and the question prompts ask for single only when the answers rule each other out.
- **Type my own:** the row becomes a text box in place that grows downwards (Enter moves on, Shift+Enter adds a line, leaving it empty folds it back), with a microphone; typed-answer questions get "Speak it". Both use the goal step's recorder and `/api/voice/transcribe`.
- **Scale:** the picked number only changes colour (no tick).
- **Where the tasks go:** the Options fold became one visible "Create a new list?" switch (on: name the list; off: pick a list).
- **Dropdowns:** the review editor and the list picker use a Radix select in the dashboard look (`review/plan-select.tsx`) instead of native selects, which the operating system draws. Esc in an open menu closes only the menu.
- **Prompt:** no tasks that hand the planning back (checklists, study plans, roadmaps); the plan covers the whole goal with a phase for the bigger aim; task counts scale with the plan's length. High priority is capped in code at one task in four (milestones always high, the latest extra ones become medium), because the model marked most tasks high.

## 2026-11-23: Theme changes spread out in a circle

O found the instant light/dark flip hard on the eyes and asked for the new colours to spread from the clicked button in a circle. `src/lib/theme-transition.ts` (`switchTheme`) uses the browser's View Transitions: the page is frozen as a picture of the old theme, the new theme is applied underneath (the `dark` class is set inside the update callback, with `flushSync`, because next-themes applies it in an effect), and the new picture is revealed by animating `clip-path: circle()` on `::view-transition-new(root)` from the centre of the clicked control to the farthest corner, 650 ms, ease-out. The sidebar toggle and the Settings theme selector pass the clicked button; the Ctrl K "Switch theme" row has no button, so its circle starts at the middle of the screen. `globals.css` turns off the browser's default cross-fade for the page (`animation: none; mix-blend-mode: normal`), or the circle's edge would blur. With "reduce motion" on, or in a browser without View Transitions, the theme changes at once as before. Interaction is paused for the 0.65 s the transition runs (the browser's rule for view transitions).

## 2026-11-23: Google sign-in and forgot password

O asked for both. Choices, from O's answers in chat: reset emails go through **Resend** with a plain `fetch` (no SDK or new package); Google **follows `ALLOW_SIGNUP`** (a `user.create.before` hook throws `signup_disabled`, which covers Google and any other path); Google **links to an existing account with the same email** (`trustedProviders: ["google"]`); accounts made with Google **set a password in Settings** before they can turn on the journal lock (confirming with Google instead is parked). Better Auth 1.7 links only to accounts whose email is verified, to stop someone pre-registering another person's address; Ledge never verified emails, so a completed password reset now marks the email verified (the emailed link proves the address). An existing account therefore needs one reset before Google links. A reset ends every session of the account. In development and tests without a Resend key, emails go to an in-memory outbox and the dev server's console; in production without one, Forgot password? is hidden. Auth forms now post (`method="post"`) so a submit before the page's script runs never puts a password in the address bar; found while testing, when a not-yet-hydrated sign-up form did exactly that. `allowedDevOrigins: ["127.0.0.1"]` lets the dev server hydrate on 127.0.0.1, whose cookies are separate from localhost's (Better Auth already trusted it in development). Full spec: `docs/specs/auth-google-reset.md`.

## 2026-11-23: Every Search button opens the Ctrl K palette

The sidebar Search row showed "Ctrl K" but went to the Search page, while Ctrl K opened the palette (O: keep it consistent). The sidebar row and the round Search button in the Tasks and Expense Tracker headers now open the palette too. Typing words and pressing Enter there still opens the full Search page with results, and `/` still goes straight to it. The Search tile on Home opens it too.

## 2026-11-23: Settings redesign (screens 9a to 9p) and the Google button under the form

O drew the new Settings in Claude Design (`docs/design/prompts/settings.md`, the "Ledge" canvas, screens 9a to 9p) and asked for it to be built with three changes: no tab bar on Settings on a phone; on sign-in and sign-up the Google button goes **under** the email form, after an "or" rule, as a **black** button with Google's colour G ("Continue with Google" on sign-in, "Sign up with Google" on sign-up, like most apps; the canvas had it above the form as a white pill); and a good place on the desktop sign-in page for the link to the public page. Choices:

- **Settings is one section at a time**, each with its own address (`/settings/account`, `/security`, `/appearance`, `/voice`, `/journal-lock`, `/tasks`, `/export`, `/delete`, `/about`). With a mouse a settings column sits beside the content and `/settings` shows Account; on a phone `/settings` is the settings home (profile card, grouped rows with live summaries, About, Sign out). Phones have **no tab bar and no + button** on any Settings page (O); the home has "‹ Home" and each section "‹ Settings" instead.
- **Public page link**: on wide screens a frosted "See what Ledge does" pill in the top right corner of the form side, like a site's nav link, so it doesn't repeat the card's "New to Ledge? Create an account"; on phones it stays under the card.
- **Profile photos live in the database** (O picked it over files on disk): a `user_avatars` row (migration 0017) of at most 256 KB, so backups and restores carry it with no new volume. The crop sheet cuts a 256px square in the browser (WebP, or JPEG where WebP can't be written); the server checks the real type from the first bytes, never the name. `user.image` points at `/api/avatar?v=<n>`, which serves only your own photo. Pages never load a picture from Google: "Use my Google photo" fetches it once on the server. Remove photo keeps the bytes for 10 minutes so Undo works; the hourly Trash clean-up then erases them.
- **No "Unlock with my account password" switch** on the journal lock (O): turned off, a forgotten PIN would lock the journal for good. The section says the account password always works instead.
- **Devices** are the account's live sessions, named from the browser's user agent ("Chrome on Windows"), never a place. "Last active" is when Better Auth last refreshed the session, which happens about once a day of use, so it is approximate. Sign out one device, or everywhere else (this device stays signed in); the old "sign out everywhere" (this device too) is gone.
- **Change password** now exists (Better Auth's `changePassword`, with "Sign out other devices" on by default); before, it meant Forgot password?. **Connect Google** uses Better Auth's `linkSocial`, which needs the same email; **Disconnect Google** is offered only with a password set. It confirms in a sheet and has no Undo (an Undo would have to keep Google's tokens around).
- **Delete account** now asks for proof besides the phrase: the password, or for an account with only Google a fresh Google sign-in ("Confirm with Google", accepted for 10 minutes after it). A sign-out failure no longer stops the delete.
- **Saving**: every row autosaves and shows "Saved" for 2 seconds; a failure puts the old value back with "Couldn't save" and Try again. Sheets are the only places with a button to save.
- The canvas showed each section's address in mono above the title on desktop; that was left out, as a note to the reader rather than part of the screen.

## 2026-11-24: Task reminders as push notifications (Phase 16)

O asked for task reminders on his phone (2026-11-23) and accepted every proposal in `docs/specs/reminders.md` §12 (2026-11-24). This lifts "push notifications" from the non-goals and reminders from P2 for tasks only (O's request counts as OK, CLAUDE.md §17.3). Choices:

- **Web Push through the existing service worker**, no native app. iPhone needs the app on the Home Screen (iOS 16.4+); its notifications have no buttons.
- **`web-push` 4.0.0** for the VAPID signature and the RFC 8291 encryption: hand-written crypto fails silently when wrong. Version 4 is ESM with named exports only (`import { sendNotification }`); a default import crashes at run time, which a mocked test hid.
- **Scheduler inside the app** (`src/instrumentation.ts`, every 30 s, Node runtime only, not in tests or builds), over a sidecar container or a cron hitting a secret route: no new service or shared secret. Rows are **claimed** with a conditional update (`sent_key IS DISTINCT FROM` the round key), so two processes or overlapping ticks never send twice.
- **The moment is worked out on every tick**, not stored: the row keeps the choice; the tick reads the floating due date, the user's timezone, quiet hours and the offset. Moving a date, a repeat's next round, voice, planner, restore or a timezone change all re-arm the reminder with no hook in any write path.
- **The default** applies only to tasks with a time created after the default last changed (`reminder_default_since`), so turning it on does not make every old task ring; a `none` row turns it off for one task.
- **Subscriptions belong to the sign-in session** (foreign key, cascade): signing a device out stops its notifications.
- **Push hosts allowlisted** (Google FCM, Apple, Mozilla, Microsoft): with open sign-up, an arbitrary https endpoint would let any account make the server probe the home network.
- **Service-worker routes** (`/api/reminders/...`) are outside the proxy so a signed-out call gets 401 JSON, not a redirect the worker would mistake for success; they check the session, `Sec-Fetch-Site: same-origin` (or the Origin), ownership, and the round the notification was for (409 when stale), so a sibling site on the same domain or an old notification cannot tick a task.
- A snooze remembers its round and is dropped if the round changed; it also waits for quiet hours.
- Saving a subscription moves an existing endpoint to the caller. Endpoints are unguessable and a push without the device's own secret cannot be read, so the worst case is a device dropping off its owner's list; accepted. The device list no longer sends endpoints to the page.
- Built with the build-feature workflow: four packages (data, scheduler, Settings and worker, task UI), an Opus review that found three must-fixes (a snooze swallowing the next round, Custom saving and ringing before the time was typed, the open endpoint), fixed in two follow-up packages.

## 2026-11-26: Plans redesign (second version)

- **What:** Plans rebuilt from O's Claude Design screens 10a to 10v (`docs/specs/plans-redesign.md`), with the build-feature workflow (five packages; wp1 on Opus, wp2 to wp5 on Sonnet in parallel worktrees; an Opus review).
- **Plans lives inside Tasks:** on desktop it's the first line of the sidebar's Tasks section; on a phone it's in the Tasks Overview and header. The tab bar is unchanged. Why: a plan is worked by ticking its tasks, as Things and Todoist treat goals as projects. Choosing the tab bar (10u) is left for later (O's choice).
- **A plan's own list is the plan page:** `/lists/[id]` renders the plan page when the plan made that list (`list_created`) and is live. A plan that used an existing list keeps `/plans/[id]` only.
- **Kept by default:** review drops "reviewed n of m"; Add plan is available at once.
- **Status in words:** Behind by n (overdue top-level open tasks, a repeat counted once), Ends today, On track; pure maths in `plan-status.ts`.
- **Basics:** `startDate` and `weekdaysOnly` live in the `basics` jsonb (no column). One-off tasks move off weekends when Weekdays only is on.
- **Estimates stay in the notes' first line** (no column), read for Up next and the weekly load.
- **Ask Ledge to change this** (Easier, Harder, Split in two, Shorter): one AI request per tap; only that task, the goal and the basics are sent; usage feature `plan_change` (migration 0021 widens the `ai_usage` CHECK; it was 0020 until main gained the salary-cycle 0020). It works in review and on saved plan tasks (changed in place, with Undo). A repeating task can't be split. O chose both places.
- **Branch:** built on `feat/reminders` (O chose this, since both touch task rows, quick add and migration numbers), then merged with main once reminders (PR #9) and the salary cycle were in. The money kinds in the capture sheet use main's animated type row, under the Task, Transaction and Plan row.
- **Delete keeps today's behaviour:** deleting with its tasks also trashes done tasks (restore brings them back). Screen 10n said done tasks stay in Completed; that would need a change to `trashPlan` and the list-trash path, so the wording says what really happens.
- **Timeline names only the next milestone** under the bar; several long names overlapped. The rest are in the description and the milestones list.

## 2026-11-25: Voice capture understands repeating tasks

O said "take vitamin D3 every day from today" by voice and the task came back without a repeat. Voice v1 had left recurring tasks out on purpose (docs/specs/voice.md, "Not in v1"), so the model had no field for it and the words were dropped. O asked for it to be fixed, which counts as the go-ahead. The model now returns `repeatEvery` (none, day, week, month, year), `repeatInterval`, `repeatDays` (MO to SU) and `repeatUntil` on every `create_task`; `repeatFrom` in `src/modules/voice/resolve.ts` turns them into the stored rule (src/lib/recurrence.ts), always "follows the schedule". "Every day on Wednesday" counts as weekly on Wednesday. A repeat needs a date: when none was said, the model leaves `dueDate` null and Ledge starts it today, or on the first named weekday from today (the model alone put "every Wednesday" said on a Wednesday on the next week's). An end before the start is dropped. The review card shows the same Repeat editor as quick add, and the save passes rule, mode and end to `createTask`, which checks them again.

## 2026-11-30: Phone fixes for the capture sheets and the tab bar

From O's review on his phone:

- **One "Save" label.** The money sheet said "Save EMI or loan payment" (and "Save expense" and so on), which pushed "Save and add another" off a phone screen; quick add said "Save task". Both now say **Save**, beside **Save and add another**.
- **Save and add another starts clean.** It used to clear only the amount, name and notes, keeping category, date, status, lender, type, platform and Need or Want. Now everything goes back to a fresh form of the same type; only the payment method stays (usually the same card or UPI). A new sheet still opens on the last category used, as before.
- **The money sheet keeps one height on phones** (`tall` on `Sheet`), so switching Expense, Income, EMI or loan and Investment no longer jumps the sheet up and down; the body scrolls.
- **The chosen type stays in view.** Switching type builds a fresh form, so the type row reset to the left and hid Investment; the chosen chip is scrolled into view before paint.
- **Quick add's More and Fewer options** open and close by height (Motion, 240 ms; a fade with reduced motion), so the sheet grows and shrinks smoothly.
- **The tab bar and + slide away while the page scrolls**, in either direction, and come back once it has been still for 250 ms (`data-scrolling` on `<html>`, set in `mobile-tab-bar.tsx`; the CSS is in `globals.css`; with reduced motion they fade). A soft blur under them keeps them readable over the page.
- **The locked Journal keeps the tab bar and +** (screen 7b had hidden them, which felt abrupt); the lock screen's height now fits above them.

## 2026-11-30: Salary cycle in the Expense Tracker

O asked for money to be counted by salary cycle (salary on the second-last working day). Spec: `docs/specs/salary-cycle.md`, approved as written; built with the build-feature workflow (wp1 data and maths on Opus, wp2 pages and reports and wp3 switch, setup sheet and Settings › Money on Sonnet, then an Opus review and a fix package).

- **A cycle is a different date range for the same month.** `?y=&m=` keeps its shape and means the cycle named for that month, so the month grid, arrows, links and PDFs keep working; only ranges, labels and monthly buckets change (`money-period.ts`). Month view is unchanged.
- **The choice is saved on the account** (`user_settings.money_view`, `salary_payday`, `salary_day`, migration 0020), not in the URL, so every tab, the Home hint and PDFs follow it on every device. Cycle view with no payday reads as month view.
- **Logged salary wins:** a Salary income within ±7 days of the expected payday starts the cycle on that day (bank holidays, early or late salary). Expected paydays are at least 27 days apart, so windows never overlap.
- **Naming by rule, not "the cycle containing the 15th"** (changed while building): a fixed day up to the 15th starts its own month's cycle; later fixed days and both working-day rules start the next month's cycle. The literal 15th rule gave a cycle two names or none when a weekend or logged salary moved a payday across the 15th. A property test over every rule, random logged salaries and every month 2024 to 2030 found no gaps, overlaps or missing months.
- **Weekend rule generalised:** a fixed date on a weekend moves to the Friday before, unless that leaves the month (the 1st, or a 2nd on a Sunday), when it moves to the Monday after.
- **Links follow the view:** Search, Journal, Trash and Tasks links into the expense tabs use the cycle that contains the date (`periodOf`), found by the review.

## 2026-12-01: No pull request for small changes

- Small fixes are tested (`pnpm typecheck && pnpm lint && pnpm test`), committed straight to `main` and pushed. No feature branch, no PR.
- A PR is opened only for a big change where one is needed, such as a `/build-feature` run.
- **Why:** O is the only developer and reviewer, so a PR for every small thing is overhead.

## 2026-12-01: Docs in folders by purpose

- **Decision:** `docs/` is grouped into `specs/` (one per feature, each opening with a `> **Status:**` line), `design/` (`new-design.md`, `dashboard-design.md`, `prompts/`, `screens/`) and `guides/` (`deploy.md`, `agentic-workflow.md`), with `docs/README.md` as the map. The `-spec` suffix is dropped (the folder says it), folder and file names have no spaces, and every reference in code, tests and docs was rewritten. The checklists of Phases 9 to 17 moved from CLAUDE.md §14 to `docs/reference/completed-phases.md`; §14 keeps the table and the open items.
- **Reason:** O asked for the repo, and the docs especially, to be readable and maintainable. Twenty-odd loose files with mixed naming made specs hard to find and their status unclear; CLAUDE.md was 648 lines, past its own limit of about 500 (§17.4, O's OK in chat).

## 2026-12-01: Money-first sprint (Phase 18)

O compared Ledge with Naazhi, Lunatask, YNAB, Monarch, Axio and Day One and chose to go deep on money, joined to tasks and the journal (brief and build plan: `docs/specs/money-first-roadmap.md`). His message counts as the OK for the scope changes (CLAUDE.md §17.3). Built in one PR with the build-feature workflow (O: one PR, not one per feature).

- **In this sprint:** Ledge Wrapped (year in review at `/wrapped`, a Home card from 20 Dec to 15 Jan, a link in Settings › Reports and export), one total budget with "safe to spend until salary", monthly repeating money entries made unconfirmed on their day, a subscription finder (one suggestion at a time), bill and EMI reminders, rules that learn category and Need/Want from what O saves, encrypted backups (`age`) and secret scanning (gitleaks) in CI.
- **Phone navigation (§8 change):** a fixed bottom bar with five tabs (Home, Tasks, Money, Journal, Search) replaces the floating pill; the round + floats above it on the right. O asked for a Twitter-style bar because the pill and the + were too much on a small screen.
- **Reminder rules (reminders spec §5 change):** a task with a date and time reminds at its due time by default, old tasks included (the "created after the default changed" rule is gone); a date-only task due today gets a grouped morning and evening nudge while open; no date, no reminder; earlier days never nag; no backlog when the rules switch on. Quick add shows Time and Reminder beside Date, and voice can set a reminder. Notifications drop the large icon (the logo showed twice on Android) and use a white-on-transparent badge (the status bar icon was blank).
- **Unconfirmed entries** (made by a repeat) stay out of totals, search and journal facts until confirmed, and count as still due in safe to spend.
- **Rules for new screens:** one sentence or number first, details on tap, so the app stays calm for people who find it busy (O's sister); existing screens unchanged except the nav and quick add.
- **Later, in O's order:** moving Ledge to a cloud server for other people, then payments (Razorpay or Stripe, checked first; premium set only by a signed webhook, AI limits counted on the server), SMS forwarding and statement import (built on synthetic ICICI samples), Share into Ledge, net worth, daily plan and habits, On This Day and the weekly review, journal end-to-end encryption (needs a recovery-key decision), the Play Store listing. Several emotions in the journal: on hold. Telegram capture bot: O to decide.

## 2026-12-02: Fifteen UI changes from O's list

O sent fifteen changes in one message. Built in one session; each is noted where it lives.

- **Tasks rows:** a delete button at the end of each row (mouse, on hover or focus) and swipe on touch screens: right completes (green), left deletes (red), both with Undo. Built on Motion's drag, already a dependency, rather than a swipe library. The reorder handle is left out of the swipe. Every Tasks view gets it, because they all draw the same row.
- **Task details are always a sheet over the page** (blurred behind, slides in from the right like the + sheet). The docked panel from 1200px is gone, because it squeezed the page. The drawer's own contents are unchanged. Its Delete button is red.
- **Tasks overview:** Today and overdue shows five rows and "Show N more" (opens in place) instead of six and a link. Plans moved from a full-width card to the right column above Lists on desktop, and under Today and overdue on phones (drawn in both places, one hidden per size).
- **Completed view:** finished titles are no longer struck through or greyed there; everywhere else they still are.
- **Light mode colours:** high priority is a clear red (`#c8261b`) and medium a golden yellow (`#a16207`), both 4.5:1 on white; the checkbox rings use brighter versions (`--dash-bad-ring`, `--dash-warn-ring`). The old red and amber were both dark browns.
- **Expense sheet:** Paid with is two even rows (no sideways scrolling, which ran off the screen). The fields below the title sit in one details card with a line between each, the task sheet's layout; nothing about what the fields do changed.
- **Expense summary:** Inflows, EMIs and loans, Living expenses and Invested open their tabs for the same period (desktop tiles and phone rows). Invested has a soft green tint.
- **Journal:** the last 14 days as dots above the day (filled where written, today ringed, each opens its day) with the current streak and "N of 14 days". The streak counts up to yesterday while today is still blank. Pure helper `recentStreak` in `calendar.ts`, tested.
- **Sidebar:** no "Modules" label and no open-and-close sections. Home, Tasks, Expense Tracker and Journal are one short list; a line; then the views of the module you are in (Tasks: its views, Plans, lists; Expense Tracker: its tabs), scrolling on their own; a line; Search, Trash, Settings, account. Tasks and Expense Tracker go to their home page when clicked. This fixes rows sliding under Search when both sections were open.
- **Phone tab bar:** an edge-to-edge bar on the bottom of the screen, see-through with a blur and a hairline on top (like X), instead of the floating pill. The + is orange and floats above it on the right. New CSS variable `--tabbar-h`.
- **Plans:** Resources fold away (closed at first). An active plan with its own list now has one page: `/plans/[id]` redirects to `/lists/[id]`, and that page has the summary column on the right from 1200px (on the wide canvas). The two ⋯ menus became one: the plan menu gained "Move up / down in Lists". Finished and archived plans keep `/plans/[id]`. "What you told Ledge" is now stacked question-and-answer rows with lines between, instead of a squeezed two-column grid.
- **Reason:** O's requests in chat (counts as OK under CLAUDE.md §17.3 for §8 UX changes).
- **Not checked:** an active plan's page in the browser (the demo account has no plans), a real phone, the e2e suite (several specs look for the old sidebar sections and the docked drawer and will need updating).

## 2026-12-02: Swipe in narrow windows, bin on every row, rupees first

O tried the fifteen changes and asked for three fixes.

- **Swipe** turns on for a coarse pointer or a window under 768px, so it works in a desktop browser set to a phone size. Rows get `touch-action: pan-y` by hand (Motion sets it only when its own drag listener is on, and ours is off so the reorder handle can opt out), and the row links are `draggable={false}`, because a native link drag fired `pointercancel` and ended the swipe.
- **Delete button** added to the All tasks table and the Repeating card rows, and moved 6px in from the right edge everywhere.
- **AI cost** shows rupees big and dollars small in Settings, and `costWords` reads "about ₹0.34 ($0.004)". "What you told Ledge" gets a short "AI used for this plan" line.
- **Reason:** O's requests in chat.

## 2026-12-02: Sprint 2 choices (going public)

- **Hosting:** Oracle Cloud's Always Free tier first. O is likely the only user for now and does not want to pay to keep a server running. It is the same Docker Compose setup, so moving to a paid provider later is a redeploy plus a backup restore. Oracle's free Ampere machines are ARM, so the images must build for arm64 (Node and Postgres both publish arm64 images).
- **Payments:** Razorpay (UPI AutoPay and cards, pays out in India; Stripe India limits new accounts). Premium is switched on only by Razorpay's signed webhook, and checkout happens on Razorpay's own page.
- **Plans:** Free, and Premium at ₹89 a month. Free includes 3 plans and 30 voice captures a month, counted on the server.
- **Journal end-to-end encryption:** parked (O, after hearing the pros and cons). With one user who runs the server, disk encryption, encrypted backups and the PIN lock cover the realistic risks; a real version would need a long passphrase, not the PIN. Revisit if other people use Ledge (`docs/ideas.md`).
- **Reason:** O's answers in chat (2026-12-02).

## 2026-12-03: Public site redesign and the Install page

- **Decision:** `/welcome` is rebuilt from O's finished Claude Design canvas ("Ledge site"), replacing the old page and its unmerged December update entirely (nothing reused). A new public page, `/install`, shows how to add Ledge to an Android or iPhone home screen; the proxy lets it through.
- **No yearly price:** the design's Monthly / Yearly switch is left out. There is no yearly plan, and placeholder yearly prices would be invented facts. Prices come from `PRICING` in `src/modules/site/content.ts`, which must match `src/config/legal.ts` on `feat/going-public`.
- **Install pictures:** labelled placeholder cards (the step's icon and name, no tap ring) until O sends real captures (iPhone 1179 × 2556, Android 1080 × 2400, light mode, numbers blanked) for `public/site/install/`. The design's tap positions are stored as percentages on each step, so a ring appears as soon as a real picture's `src` is set.
- **Only the real logo:** the design's drawn marks are replaced: the letter-L notification tiles with `BrandTile`, the Google "G" in the sign-in card with a plain person icon, the text wordmarks with `Brand` and a large `LockupArt` built from the same paths as `public/brand/` (now exported from `src/components/shell/brand.tsx`).
- **Links that need going public:** the footer's Terms, Privacy, Refunds and Contact, the pricing page link and Upgrade (`/settings/billing`) answer 404 until `feat/going-public` is merged.
- **Screenshots:** `tests/e2e/site-shots.spec.ts` now takes phone screens at 390 × 844 (3x, with room for a status bar), laptop screens at 1440 × 900 (2x) and the Wrapped share card from its canvas, and sets a ₹35,000 cycle budget so safe to spend shows.
- **Reason:** O's design and answers in chat (2026-12-02): replace the old update, placeholders now, build in one session.
- **Phone layout (added 2026-12-03):** O found the canvas's phone layout bad and asked for creative liberty. Below 720 px: a smaller hero phone fading out with the callouts overlapping it, tour words before a cropped picture, bento tiles without drawings (Wrapped beside its picture, one notification), "After that" as one card of rows, no duplicate footer logo, a smaller install frame. Section padding is now vertical only (`padding-block`), which fixes text touching the panel edges where `.sec` and `.wrap` share an element.

## 2026-12-03: Site fits one screen, tour like capture, yearly price, the old footer word

O looked at the rebuilt site on a 1920 × 1080 screen and asked for these changes.

- **Smaller everywhere on laptops:** `.lg` gets `zoom: 0.8` from 1200 px wide and `0.88` from 900 to 1199 px; phones and small tablets keep full size. One rule instead of retuning hundreds of sizes. The container queries measure in zoomed pixels, so a 1200 px screen lays out like a 1500 px one. At 1920 × 950 every section's heading and content now fit on one screen (the bento grid is about 890 px with its heading).
- **Tour:** laid out like Say it or type it: heading, line, tabs and the tab's words on the left; on the right a bigger laptop screen with a thin bar and no inner padding, and the phone over its lower right corner. The tour and bento sections may be up to 1480 px wide.
- **Bento:** every small card is one equal cell (224 px rows, 4 columns), the two big ones two by two. Each small card's drawing is one short row (Home shows the greeting and "2 due today"; Email or Google are two side-by-side chips; Light and dark is one strip). Installs like an app drops its chips and iOS note for the How to install link. Reminders shows three notifications (a pay-rent reminder, an EMI with Paid, and the grouped morning nudge) instead of two and a gap.
- **Yearly price:** the Monthly / Yearly switch is back. Yearly is ₹799 a year (shown as ₹67 a month, billed ₹799 yearly, "Save 25%" against 12 × ₹89), O's choice. This replaces the "No yearly price" note above. Billing on `feat/going-public` has no yearly plan yet and needs one at ₹799 before the switch can be honoured at checkout.
- **Footer word:** the footer shows the earlier page's big typed "Ledge." again (letters rise, the orange full stop drops in and bounces to a stop), at O's request, as the one exception to "only the real logo". `LockupArt` is removed and `brand.tsx` is back as on main. The Product column's link now reads "Install".
- **Sign in and sign up:** in the site's look. The dark panel keeps its place but shows the site's headline (with the serif "calm"), what Ledge holds in the tour's words and an orange dither corner; the form sits on the site's pale canvas (dark in dark mode) with a slow orange dither behind the card. This replaces the random green and orange grain gradient (2026-11-15 note above); `grain-gradient.tsx` is removed. Headings on every auth page use the display face, bold.
- **Old pictures in the browser:** the "old UI" O saw was the dev server's image cache (`.next/dev/cache/images`) serving optimized copies of the earlier screenshots; clearing it showed the new ones, which fit the phone frame. A production build starts with an empty cache.
- **Reason:** O's requests in chat (counts as OK under CLAUDE.md §17.3).

## 2026-12-03: Each section fits one screen, wider tour, whole phones, flowing sign-in dots

O checked the site again on a 1920 × 1080 screen and on an iPhone 16 Pro Max and asked for these.

- **Hero fills the first screen:** `min-height` is the viewport height divided by the zoom (`--full-h`), so at 0.8 zoom the hero is still exactly one screen. The heading, the phone and the words are three grid pieces: on wide screens the heading and words sit left of the phone; from 900 px down the order is heading, phone, words.
- **Phones show the whole picture:** the phone screen now has the screenshots' own shape (390 × 844, `aspect-ratio`) instead of a fixed height, which had cut off the tab bar. A drawn status bar (9:41, signal, battery, `status-bar.tsx`) sits in the picture's blank top. The phone-width hero no longer crops or fades the phone.
- **Tour:** heading top left, tabs top right; then the tab's words left and the laptop and phone side by side at the same height (at most 600 px, sized from the column with container units). The tour may be up to 1760 px wide. The words' box eases to the open tab's height, so on a phone a short tab pulls the phone up.
- **Sizes:** What's next (1480 px wide, bigger cards), pricing (bigger cards, equal heights on phones too) and Private by design are larger again. The pricing switch is grey with a white knob, so it shows on the light page.
- **Removed:** the "Free to start. Works in your browser, installs on your phone." line on the site (the sign-in panel keeps it) and the "See the full pricing page" link (there is no such page).
- **Footer:** no logo beside the tagline; who built it is centred; phones drop the tagline and put "Built by … · © 2026 Ledge" on one line, with the link columns centred.
- **Phones:** a three-line menu icon; the Start buttons' arrow points right on touch screens (no hover); Before / With has a sliding knob and the cards crossfade; the Install page has less space on top, a smaller switch and phone frame, and its line under the heading moves below the steps.
- **Install on laptops:** a smaller switch, bigger You're in and Trouble sections.
- **Sign in and sign up:** the left panel loses its dither; the right half is filled with a new flowing dither (`flow-dither.tsx`: domain-warped noise through a Bayer matrix) that twists around the pointer, with no rings or halo (O removed those after trying them). Still with reduced motion.
- **Sign in and Start free both stay:** they open different pages (`/sign-in` and `/sign-up`); see the session's answer to O.
- **Reason:** O's requests in chat (counts as OK under CLAUDE.md §17.3).

## 2026-12-03: Pricing switch, ₹799 shown yearly, John, footer wording

- **Pricing switch:** the same dark switch with a light knob as the Install page's Android / iPhone one (the grey one did not stand out). Yearly shows ₹799 as the big figure, "per year" and "₹67 a month, billed yearly" beside it.
- **Phone hero:** no callout cards over the phone below 720 px.
- **Demo name:** the seeded demo user is "John Mathew" (was "Demo User"), so the site's pictures say "Good morning, John". `tests/e2e/site-shots.spec.ts` takes an optional `SHOT_TZ` that sets the e2e demo user's time zone, so a morning greeting can be captured later in the day (the current pictures used Europe/London at 12:46 pm India time; the money figures were unchanged).
- **Footer:** "© 2026 Ledge. All rights reserved." and "Built and maintained by Bhagya Charan Aela". On phones those are two centred lines under the big word, and the link columns are centred as a group with left-aligned words.
- **Reason:** O's requests in chat (counts as OK under CLAUDE.md §17.3).

## 2026-12-03: Yearly shows the struck-out monthly total, no "Save" tag

O dropped the "Save 25%" tag under Premium's price: it left an empty gap on Monthly. Yearly now shows ₹1,068 (12 × ₹89) struck out, then ₹799, then "₹67 a month, billed yearly". Monthly is unchanged (₹0 and ₹89). The struck-out figure is in `PRICING.yearlyFull` and must change with the monthly price.

## 2026-12-03: The public site gets a dark mode

O asked for a dark mode for the site with a toggle in the nav. This replaces "Light only" from 2026-11-21.

- **One theme for site and app.** The site follows next-themes, the app's theme (system by default), so a visitor's choice carries into sign-in and the app, and Settings › Appearance changes the site too. A separate site-only setting would make the two disagree.
- **The toggle** is a sun and moon button at the right of the nav (beside the menu button on phones). It switches between light and dark explicitly and reuses `switchTheme`'s circle reveal. Both icons are rendered and CSS shows the right one from `html.dark`, so there is no wrong icon before hydration.
- **Colours.** `:root.dark .lg` sets a near-black page (#0b0d0c) with cards and wells a step up. The panels that are dark in light mode (`data-theme="dark"`: tour, capture, Premium, footer) are raised a step (#141816) with a hairline, so they still read as separate. The orange band uses a deeper gradient in dark so it does not glare. Phone frames get a lighter bezel with an edge.
- **Pictures.** `site-shots.spec.ts` saves each phone and laptop screen twice (`name.png`, `name-dark.png`, using emulated dark mode). `ThemedShot` renders both and CSS hides the one that does not match; the hidden one is `display: none`, so it is not announced and a lazy one is not fetched (the hero's two are both preloaded).
- **Sign-in pages** in dark use the site's near-black on the right with the dither at 55%.

## 2026-12-03: Yearly shows only ₹799, with "₹67 a month" underlined

O dropped the struck-out ₹1,068 beside Premium's yearly price. Yearly now shows ₹799 a year with "₹67 a month, billed yearly" beside it, and "₹67 a month" has a short orange underline that draws in from the left (no animation with reduced motion). `PRICING.yearlyFull` is gone.

## 2026-12-03: Premium's price rolls with NumberFlow on the site

Switching Monthly / Yearly rolls Premium's figure between ₹89 and ₹799 with NumberFlow (already used for the app's money figures, same curve), and the line beside it fades up. Prices live as whole rupees in `PRICING.premiumRs` and `PRICING.yearlyRs`; the text forms are built from them. NumberFlow skips the roll with reduced motion.

## 2026-12-03: Link previews for the site (Open Graph and X cards)

O wants a preview card when a Ledge link is shared on X, WhatsApp and elsewhere. A fixed 1200 × 630 picture, `public/site/share.png` (the hero line, the logo and the dark Home screenshot), is set as `og:image` and `twitter:image` (`summary_large_image`) on every page, with each public page's own title and description (`src/modules/site/share-meta.ts`). A fixed picture rather than one drawn on each request: it is simpler, loads fast for the sites that fetch it, and looks exactly like the site. The root layout now builds its metadata at request time (`generateMetadata` with `connection()`), because the Docker build only knows a placeholder address and the preview needs the real https one from `BETTER_AUTH_URL`.

## 2026-12-03: Tour and pricing wording from O's read-through

The Tasks & Plans laptop picture is the Tasks Overview (the text describes it); the phone keeps Plans. Money leads with month or salary cycle and puts "₹750 a day until salary" last; "learns your categories" is gone. Journal mentions the writing streak. The Premium card drops the fair-use line (it may put people off; the limit still applies and can be explained in Settings), and the price row has a fixed height so prices and buttons line up across both cards.

## 2026-12-02: Going public built (Phase 19)

- **Email verification** is required for email sign-ups (Better Auth `requireEmailVerification`); existing users were marked verified by migration 0024. Google links only to an account whose own email is verified (`requireLocalEmailVerified`, stated explicitly).
- **Limits** (Free: 3 plans and 30 voice captures a calendar month in the user's timezone) apply only when Razorpay is configured; the `OWNER_EMAIL` account has none. Voice is checked before transcription, so a used-up month costs nothing. Discarded and deleted plans still count.
- **Premium** is set from Razorpay's own answer: the webhook checks the signature, then refetches the subscription (late or out-of-order events can't undo a cancellation) and forgets the event id if saving fails, so Razorpay's retry is handled. A second Upgrade reuses the unpaid subscription, so a person can't end up paying for one the app no longer knows.
- **Reason:** O's Sprint 2 answers and the Opus review (2026-12-02).

## 2026-12-04: Launch is v1.0.0, yearly plan, India only

- **Version:** the public launch is **v1.0.0** (`package.json`; Settings › About shows it). CLAUDE.md keeps its "v0.1" scope headings as history, with a note (O's choice). A `v1.0.0` tag goes on the release commit once merged.
- **Yearly plan:** Premium is ₹89 a month or **₹799 a year** (a second Razorpay plan, `RAZORPAY_PLAN_ID_YEARLY`, 10 yearly cycles). Switching between monthly and yearly before paying cancels the unpaid subscription at Razorpay first, so it can never be paid.
- **India only for now:** prices and charges are in rupees only. Dollar prices ($3 a month, $29 a year, O's choice) and showing them by country are parked in `docs/ideas.md` until foreign payments are added. Reason: foreign sales tax (EU, UK, some US states) and Razorpay's international review are not worth it before there are users abroad.
- **Reason:** O's answers in chat (2026-12-04), from the site-redesign session's hand-over.

## 2026-12-07: Dark is the default theme

O: "Whenever I open Ledge site or app or anything, I want dark mode to be the default." The theme provider in `src/app/layout.tsx` now starts in Dark instead of following the device. System and Light stay in Settings › Appearance and the theme buttons; once a visitor picks one, that browser keeps it. New accounts save Dark in `user_settings.theme` (`ensureUserDefaults`), so the Settings summary matches. The column default stays `system` so no migration is needed (Sprint 2 on `feat/going-public` already takes 0024). The public pages follow the same theme once the site redesign (PR #15) is merged; on `main` today they are still light only.

## 2026-12-08: Cancel at once, resume from the paid date, Free counts after Premium

- **Cancel** now cancels the Razorpay subscription immediately and keeps Premium until the time already paid for ends, stored in a new `paid_until` column. O cancelled in test mode and the Razorpay dashboard still said Active; the API showed no scheduled change either, so nobody could confirm the 8 Jan charge would not happen.
- **Resume:** a cancelled Premium can be resumed, monthly or yearly. The new subscription starts on the paid date (`start_at`), the way Netflix and Spotify resume without charging twice. Razorpay takes a refundable ₹5 at approval.
- **Free counts** start when Premium ends, if that is partway through a month, so days on Premium never use up the Free allowance.
- **Premium label** beside the name in the sidebar and on the phone settings home, so Premium is visible outside Settings.
- **Reason:** O's test-mode findings and choice in chat (2026-12-08).
- **End Premium now** in `/admin` (O, same day): after a refund in the Razorpay dashboard, the owner ends that account's Premium at once. Refund policy unchanged (O): cancel any time, no partial refunds, full refund only for a mistaken charge reported within 7 days.

## 2026-12-09: After launch: reminders prompt, feedback, Premium tag on Home, one not-found page

- **Reminders prompt:** Home offers to turn reminders on in a sheet, once per device, only where push works and the browser hasn't been asked; Not now waits 30 days. The browser prompt opens only from the tap (iPhone refuses otherwise).
- **Send feedback** in Settings: emailed through Resend to `OWNER_EMAIL` (else the contact address in `src/config/legal.ts`) with Reply-To set to the person, five a day each, in memory. No table: the inbox is the record.
- **Premium tag** beside the photo on the phone Home header; the owner shows none (unlimited, not paying).
- **Not found:** one centred card for missing pages and pages an account may not open (`/admin`), worded so it never confirms a page exists; `/admin`'s tab title is "Page not found" for everyone but the owner.
- **Compose settings:** `docker-compose.yml` lists each setting the app gets; OWNER_EMAIL and the Razorpay settings were missing (billing was off on Oracle). A test now compares it with `.env.example`.
- **Reason:** O's requests in chat (2026-12-09).

## 2026-12-09: Premium says "India only"; real install screenshots

- **Decision:** wherever prices show (the public pricing section, /pricing, Settings › Billing for Free accounts) one line says Premium is paid in Indian rupees through Razorpay, for now from India only (`PREMIUM_REGION_NOTE` in `src/config/legal.ts`). /install shows O's ten real phone screenshots, with the steps reworded to match what Chrome and Safari show today.
- **Reason:** O asked whether a US visitor sees ₹89 (yes) and chose to say so rather than show other currencies; Razorpay here is set up for Indian payments.

## 2026-12-10: Show password on the sign-in pages

- **Decision:** every password field on sign in, sign up and reset password has a show or hide button (in `src/modules/auth/form-field.tsx`), like the Settings fields and the journal unlock already had. The journal PIN pad stays as dots. E2e tests find the field with `getByLabel("Password", { exact: true })` so the button's "Show password" label doesn't clash.
- **Reason:** O asked (2026-12-10); typing a long password blind on a phone is error-prone.

## 2026-12-09: The e2e suite matches the app again

- **Decision:** the Playwright specs were updated to the current app (the sidebar, the Plans redesign, the money sheet, the drawer's labels, the All tasks table, the public site) and the real bugs they found were fixed in the app. The e2e server runs with `LEDGE_E2E=1`, which turns off the Next.js dev tools button (`devIndicators: false`) because it sat over the round + button and the axe audit. Light-mode audits now set next-themes' stored theme, since the app opens dark by default (2026-12-07) and the system setting alone no longer gives light. Expect timeouts are 10 s because the dev server compiles each screen the first time.
- **Reason:** the 2026-12-09 run had 61 failures, mostly specs written for older screens; without a green suite the e2e items in §14 could not close.

## 2026-12-09: Small accessibility rules found by the e2e run

- **Decision:** (1) a control's accessible name contains its visible words (WCAG 2.5.3): the Sort and Group chips read "Sort: Due date", the drawer's Due and Repeat rows start with the words shown, and the reminder chip and row take their name from what they show with hidden words around it. (2) The Sort and Group chip menus are not modal, so opening one does not mark the page `aria-hidden` while the chip keeps focus. (3) Phone tap targets are 44 px again on the priority and mood choices, the Repeat "counts from" switch, Mark paid and Confirm, the eye button on password fields, the voice language Remove buttons, the AI usage month switch, the Summary rows and the settings switch (its button is 44 px tall around the 28 px track). (4) The Beta tag uses the darker orange in light mode for 4.5:1 contrast.
- **Reason:** CLAUDE.md §8 (44 px targets, WCAG AA); each was a failing check in the phone or axe specs. The Journal's 14-day dots are left at 24 px for O to decide (they cannot be 44 px wide in one row on a phone).

## 2026-12-09: Retrospective, a reusable playbook, and a leaner CLAUDE.md

- **Retrospective:** `docs/retrospective.md` records what worked and what went wrong over the month (scope without a gate, design after code, late phone testing, verification debt, lessons not applied), with the evidence from this log and git.
- **Playbook:** `playbook/` is a reusable kit for future projects made from those lessons: `PLAYBOOK.md` (the workflow), `LESSONS.md`, skills `kickoff`, `user-flows`, `build-feature`, `go-live` (runbooks for a home server, Oracle, email and Google sign-in, Razorpay, payments abroad, a launch checklist) and `retro`, and generic `implementer` and `reviewer` agents. It is laid out as a Claude Code plugin so it can become its own repository. It is not loaded in Ledge sessions (not under `.claude/`).
- **CLAUDE.md** rewritten in place (563 to about 400 lines, section numbers kept): facts brought up to date (live on Oracle with Razorpay, v1.0.0, billing no longer a non-goal), the layout and status condensed, §14 reduced to the phase table and one list of open items, the licence added to §16 as an open question. Sessions now **search** this log for the area they touch instead of reading it whole (it is over 40,000 tokens). New rule §2.12: a list of tweaks is done in one session with one commit per item.
- **Retired:** `docs/reference/claude-md-changelog.md` and `docs/reference/test-runs.md` (both duplicated git history); CLAUDE.md §18 now points to `git log -- CLAUDE.md`, and the status snapshot keeps only the latest test run.
- **build-feature skill:** the worktree lesson recorded three times is now in the skill itself (every worktree brief starts by resetting to the feature branch), with the real-import and stale-server notes.
- **Licence:** still open. The repository is public with no licence, which means nobody may reuse the code. Options were given to O in chat.
- **Reason:** O asked for a retrospective, a better workflow for the next projects, and the docs tidied and brought up to date with Razorpay and Oracle (2026-12-09).

## 2026-12-09: AGPL-3.0 licence and a drawn system diagram

- **Decision:** the public repository is licensed under **AGPL-3.0-only** (`LICENSE`, the SPDX text; `"license"` in `package.json`; a notice in the README). The name Ledge and the logo are not licensed. The README's Mermaid chart is replaced by the light and dark system diagram drawn in Claude Design (`docs/design/system-design*.png`, prompt in `docs/design/prompts/system-design.md`).
- **Reason:** O chose AGPL-3.0 (2026-12-09). It keeps the code open to read and self-host while anyone who runs a changed copy as a public service must share their changes, so a closed copy cannot compete with Premium. "Only" rather than "or later" keeps the choice of future licence versions with O. As the copyright holder, O is not bound by the licence for their own hosted Ledge.

## 2026-12-13: Code graph with graphify

O asked for a code graph so Claude finds code without reading many files. Picked **graphify** (`graphifyy` on PyPI, now 0.9.129): it was already installed with a global skill, it builds the graph from TypeScript syntax trees with no LLM and no API cost, it supports `callers`, `def`, `importers` and `query` lookups, and git hooks keep it current. CodeGraph (an npm tool with an MCP server) was the other option, but it would mean a second tool doing the same job.

- `graphify-out/` is **gitignored**: the graph is rebuilt on each machine by git hooks, so committing it would put a big generated diff in every commit. graphify's union merge driver for `graph.json` was removed for the same reason.
- Claude Code hooks go in `.claude/settings.local.json`, not `settings.json`, because they are tied to this machine's Python.
- Commands run as `python -m graphify`, because Windows Smart App Control blocks `graphify.exe`.
- `.graphifyignore` skips the vendored skills, worktrees, migrations, exported design screens and `public/`.

## 2026-12-14: The tunnel's connector leaves Ledge

- **Decision:** the `cloudflared` service and the `tunnel` profile are removed from `docker-compose.yml`, and `TUNNEL_TOKEN` from `.env.production.example`. On the Oracle VM one connector serves every app (Ledge, portfolio, Trackr): it runs on its own in `~/oracle-tunnel/` with `network_mode: host`, and each route points at `http://localhost:<port>` (Ledge: 3000).
- **Reason:** a connector inside one app made the other apps depend on Ledge's Docker network (the portfolio failed to start when Ledge was down), and a second connector on the same tunnel fails about half the requests because container names do not resolve from it. One connector per machine, one route per app.
- **Keep:** Ledge's `127.0.0.1:${APP_PORT:-3000}:3000` mapping. Changing the port means changing the route in Cloudflare at the same time. Supersedes the "Kept: the compose `cloudflared` service" line of the earlier tunnel entry.

## 2026-12-15: Memory limits on Ledge's containers

- **Decision:** `docker-compose.yml` sets `mem_limit` on every service: `db` 512m, `migrate` 256m, `app` 768m, `backup` 256m (about 1.8 GB in all on the 12 GB VM).
- **Reason:** the Oracle VM is shared with the portfolio and Trackr, and Trackr's containers already have limits; without them a leak or a runaway query in Ledge could starve the other apps. Measured use on 2026-12-15: app 131 MiB, db 60 MiB, backup under 1 MiB at rest. The caps leave room for traffic spikes and the nightly `pg_dump`, gzip and `age`.
- **If a limit is hit:** Docker kills the container and `restart: unless-stopped` brings it back; `docker inspect <container> --format '{{.State.OOMKilled}}'` shows it. Raise the limit rather than removing it. The image build is not limited (it does not run under these services).

## 2026-12-30: The public site refined into one ruled page

- **Decision:** `/welcome` and `/install` keep their look (palette, faces, app pictures, orange dots, section order, footer word) and are laid out again on one column with hairline rules. `docs/design/site.md` holds the findings, tokens and patterns; `site.css` was rewritten to them. Branch `feat/site-refine`.
- **Reason:** O liked the vision of a bolder redesign ("The wall", on the unmerged branch `feat/site-the-wall`) but wanted it simple: use the existing site and refine it to the max. The old page had five left edges, an orange label and an italic word on every section, and 9 to 11 px text on laptops.
- **Supersedes, from 2026-12-03:** the 80% `zoom` on laptops (it caused the tiny text; sections still fit a 1920 × 1080 screen), "See how it works" as the hero's main button (Start free leads, the other is a link beside it), and the eight roadmap cards.
- **Cut:** the voice, one calm Home, email or Google, and your data cards (each repeated another section); the tour's fake browser bar; section labels; the "Building now" and "Coming soon" tags. "Being built now" became "Coming next", because nothing in the repo shows those three items being built.

## 2027-01-01: Four speed fixes on the server and in the database

Measured with a made-up account of about three years (3,250 tasks, 229 of them open) on the laptop, old code against new on the same data. O asked for these four first; the phone-side items wait.

- **Hidden finished tasks are not sent.** All tasks reads finished tasks only when Show completed is on (`getAllTasks(userId, { openOnly })`), plus the finished subtasks of open tasks for their "2/5"; `countDoneTasks` gives the header's count. View and list rows no longer carry the `search` column. The page went from 4,402 KB to 1,712 KB. All tasks also now sorts open tasks first in the query: reads stop at 5,000 rows, and with no order an account with more than that could lose open tasks from the page.
- **One date formatter per time zone** in `src/lib/dates.ts` (`perTimeZone`). Only for formatters that name their zone; one that follows the device's own zone must be made fresh.
- **Index on `tasks.recurrence_origin_id`** (migration 0027, partial: only rows with a value). Erasing a task clears that column on its copies, and without the index every erased task read the whole table: 200 tasks took about 1,250 ms, now 8 ms. `plan_id` did not get its own index: `tasks_user_plan_idx` covers the app's queries, and plans are erased one or a few at a time.
- **Shared lookups are read once per request** with React `cache()`: lists, General, money periods, plan tags and open tasks' reminders (`getUserSettings` already was). The Tasks overview went from 34 to 36 queries to 19, Today from 21 to 23 to 12. **Keep in mind:** inside one request, a cached function called before a write still gives the old answer after it. Outside a request (tests, the reminder tick) nothing is cached.
- **Result:** median of four loads each: Tasks 1,096 to 137 ms, Today 412 to 104 ms, All tasks 1,147 to 380 ms, Completed 462 to 245 ms (busy laptop; compare the pairs, not the numbers).
- **Still slow:** All tasks with hundreds of open tasks on a slow phone, because every row is drawn; and All tasks with Show completed on, which sends every finished task (about 41 MB at 5,000).

## 2027-01-01: Undo ends a row's kept tick itself

- **Decision:** pressing Undo clears the row's own "kept" tick (`useToggleDone` in `task-row.tsx`) before it asks the server, for plain and repeating tasks.
- **Reason:** the kept tick ended only when the page showed the task as done in between. An Undo that landed before that refresh left the row ticked although the task was open again, until a reload. The bug is older than the speed fixes (forced, it happened 10 times out of 10 on the old code too); a browser test now presses Undo the moment the message appears.

## 2027-01-01: Four changes you feel on a phone

The phone half of the speed work (items 5 to 8 of the audit). Measured in Chrome slowed to a phone (processor 4 times slower, 6 Mbps), old build against new, same account (229 open tasks).

- **A task opens from its row.** The row already holds the whole task, so its link hands it to the page's drawer (`open-task.ts`, a cancelable window event) and the sheet opens with it; every subtask, the reminder and Ask Ledge follow from the server. The address changes at once, so Back closes the task even before the answer. Closing no longer waits either, and saves the field being typed in. First and second open: All tasks 2,567 and 2,838 ms to 540 and 279 ms, Today 860 and 604 to 427 and 203; close 440 to 2,500 ms to under 90. A task of an archived plan, a repeat's preview and the Upcoming Repeating card still wait for the server: the row does not know enough.
- **Task links are not prefetched** (`prefetch={false}`): about 25 requests a page for something the row now does alone.
- **"Saved" means saved.** Saves go one after another, and the status could say Saved while one was still queued (a reload then lost it). It now says Saving… from the tap until the last one is in.
- **Sheets load after the page** (`useLoaded`, `Deferred`, `LoadWhenIdle`): quick add, the transaction sheet, the task details, voice, the plan box, the palette and the shortcut list are fetched when the browser is idle after loading, or at once when asked for early, and the early tap is kept. Loading them only on the first tap was not chosen: that tap would wait, and an iPhone opens the keyboard only if the field is there during the tap. Home needs 300 KB of JavaScript to start instead of 459 (the total is the same). Rule for new always-mounted UI: keep the button and its listener in the page, put the sheet behind `Deferred`.
- **Inline add never locks.** The field empties at once and each task shows above it until the list has it; one that fails goes back into the field.
- **The title font without its width axis:** 128 KB to 76. Only the public site's footer word is set narrow; it uses a local copy of the wide font (`src/modules/site/fonts/`, SIL Open Font License), because `next/font/google` gives every version of a font the same family name and two would clash.
- **Never leave the focus nowhere inside a box over the task sheet.** Enter in the Repeat box's number used to call `blur()`; the sheet then takes the focus back at its next change ("Saved") and the box closes. Enter now saves and stays in the field. Found by the full browser run, forced with slow saves: the new sheet lost the box every time, the old one never did.
- **A closing box leaves the focus alone if it is already elsewhere** (`components/ui/popover.tsx`). Radix gives the focus back to the box's button just after the fade; a second box opened in that instant lost it and closed. Older than this work: forced, it happened 5 times out of 5 on both versions. This is why the repeat tests failed now and then.

## 2027-01-01: The smaller speed improvements

The "smaller improvements" of the audit. Measured on a laptop, old build against new, with about 5,000 finished tasks.

- **Home counts in the database** (`getTodayTaskCounts`) instead of reading every due task, with its reminders and plans, to count them. One day's finished tasks are found by a range of moments (`completed_at >= midnight and < next midnight` in the user's zone), which the index can use; turning each row into a date could not: 4.3 ms to 0.1 ms. Home as a whole: 37 to 32 ms.
- **Subtasks are found in one pass** (`subtaskLookup`), not by searching the whole list for every row. In a 1,200-row list on a slowed processor, clearing the filter went from 4 to 7 seconds to 3 to 5. What is left is drawing the rows themselves (`docs/ideas.md`).
- **The service worker keeps the newest 150 build files.** Old releases piled up on the device for good. A build has about 135 files, so the current release always fits; the offline page and icons are never counted. It also turns on navigation preload, so the browser asks for a page while the worker starts. It still stores nothing but static files.
- **The public pages are made once, at build** (welcome, install, pricing, terms, privacy, refunds, contact): 15 to 5 ms, and about 5 times as many a second. The root layout used to wait for a request only to read `BETTER_AUTH_URL` for the link preview, which made every page render per visit. The Docker build now gets the address as a build argument from `.env`. So **a changed address needs `docker compose up -d --build`**, not only `up -d`. Sign-in, sign-up and the app stay per request: they read the session and the settings.
- **At `/` the public page is sent as `private, no-cache`** (`proxy.ts`). Ready-made pages say "keep me for a year" to shared caches, and the same address is Home after signing in. For the same reason the legal pages do not fetch `/` ahead.

## 2027-01-01: Alerts, and a CI that starts the app

The reliability items of the audit.

- **Backups report to a watching service** (`BACKUP_PING_URL`, in `backup.sh`): the address after a good nightly backup, with `/fail` after a bad one. The service also emails when it hears nothing, which the server could never do about itself. Better Stack and Healthchecks.io use the same form. Only the nightly run reports: one made by hand, or by `deploy.sh`, could otherwise hide a missed night. A report that cannot be sent never fails the backup, and the address is never logged.
- **The site is watched from outside**, on `/api/health`. No code: it was already right. An alert from the server itself was not built, because it stops when the server does. A GitHub scheduled job was not chosen: it runs late, and GitHub turns it off in a quiet repository.
- **CI starts the real image** the way `deploy.sh` does (build, migrate an empty database, start, back up), which covers the production build. **The browser tests run in three parts.** Nothing is deployed from CI.
- **The Journal's 24 px day dots are an expected failure** in `phone.mobile.spec.ts`, only for the tap size. Otherwise CI would always be red and a new failure would go unseen. The test turns red when the dots are fixed, so the mark cannot be forgotten.

## 2027-01-01: A closing sheet no longer swallows a shortcut

Found by the first CI run on GitHub. The single-letter shortcuts did nothing while any dialog was on the page, and a sheet stays there while it slides away, so `q` pressed right after saving was lost. `dialogIsOpen()` (`src/lib/open-dialog.ts`) leaves out a dialog that is closing. Used for the letters only: the planner's Enter and Escape keep the stricter check, because those keys can close a dialog and would then also act on the page behind it. While the cursor is still in a field of the closing sheet, letters are still ignored.

## 2027-01-01: The refined site, after O's look

- **Decision:** O approved the refined site and asked for: hover animations on the navbar's Sign in and Start free; a smaller demo and bigger words in Capture; a livelier Coming next; the older tall pricing cards; more space between sections. Detail in `docs/design/site.md`.
- **Coming next** is now three colour posters (orange, turmeric, coriander) and five pictures made of the hero's square dots. Supersedes the single ruled list of 2026-12-30.
- **Pricing** is centred with two tall cards again. Supersedes the wide cards of 2026-12-30, and is the one section that leaves the shared left edge. The button still says "Start free" (the old one said "Start now"), so the action has one name everywhere.
