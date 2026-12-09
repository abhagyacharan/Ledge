# Plans redesign spec (Plans, second version)

> **Status:** Built 2026-11-26, merged 2026-12-01 · Phase 15 (step 15.F) · Not yet tried on a phone

Drafted 2026-11-26 from O's Claude Design screens **10a to 10v**. The screens are on the canvas "Ledge app interface progress" (`Ledge.dc.html`, plus the `LedgePlanTimeline` component). The brief that asked for them is `docs/design/prompts/plans-redesign.md`. O asked for the build with `/build-feature`.

This spec changes how Plans looks and where it lives. Most of what is underneath stays: the plans table, the question engine, Add plan all or nothing with Undo, reschedule, Trash and usage (`docs/specs/plans-module.md`). Items marked **(new)** need new logic, not only new screens.

## 1. Where Plans lives (10q, 10r, 10s, 10t)

- **Plans moves inside Tasks.**
  - **Desktop sidebar:** Plans leaves the top level. It becomes the first line of the Tasks section, above the Lists label, with its Beta tag and a count of active plans. Plan lists come first under Lists, with the `Target` icon and a small progress ring.
  - **Phone:** the tab bar does not change.
    - The Tasks Overview gets a **Plans** section after the tiles: one row per active plan with its ring, its status in words and its next task, then "See all plans" and a quiet "Plan a goal".
    - The phone Tasks header puts **Lists** and **Plans** side by side.
    - In the Lists menu, plan lists are grouped under "Plans" above "Your lists".
  - **The module registry:** Plans stays registered (route `/plans`, palette, `n`), but it is no longer drawn as its own sidebar link.
- **A plan and its own list are one page (new).**
  - When a plan made its own list (`plans.list_created`), opening that list (from the Lists menu, the sidebar or a plan tag) shows the plan page. `/lists/[id]` renders it for such a list, and `/plans/[id]` is the same page.
  - The breadcrumb is "Tasks › Plans › Start freelancing" on desktop and "‹ Tasks" on a phone.
  - The list's sort and filter fold into a **View** button. For a plan, it groups **By phase** by default; the other choices are By due date and Manual order. It can also show done tasks or only this week's.
  - A plan whose tasks went into an existing list (say Work) keeps its page at `/plans/[id]`. That list stays a normal list.
- **Entry points (new):**
  - **The capture sheet's type row** becomes Task, Transaction and **Plan**. Plan shows the goal box inside the sheet, and Next continues full screen at Basics, with the draft already made.
  - **Quick add:** goal-shaped text ("learn …", "in 3 months", "by February") shows one quiet hint: "Make this a plan? Ledge can break it into weekly steps." with **Plan it**.
    - Plan it starts the flow with the words filled in.
    - Add task still saves a plain task.
    - Once dismissed or ignored, the hint stays away for that text.
    - The check is a pure function and is unit tested.
- **Today and Upcoming (10p):** a plan's task shows a **plan tag** ("Start freelancing · Week 2") in its meta line, in place of the list name, and its estimate when it has one. The tag is its own 44px tap target that opens the plan; the rest of the row still opens the task.
- **Home (10p):** the Plans hint uses the status: "Freelancing · behind by 3 · next: Write a case study".
- **10u, choose your tab bar:** the canvas marks this "later". **Not in this build** unless O says otherwise.

## 2. Plan status in words (used everywhere)

A pure function works out each active plan's status from its tasks, dates and today's date (unit tested):

| Status          | When                                                                                     |
| --------------- | ---------------------------------------------------------------------------------------- |
| **Behind by n** | n top-level open tasks are overdue (for a repeating task, the open original counts once) |
| **Ends today**  | the end date is today and nothing is overdue                                             |
| **On track**    | otherwise                                                                                |

It also works out:

- **Week n of m:** the week of the plan today is in.
- **The current phase:** the phase whose date range holds today, otherwise the first one with open tasks.
- **"you are here":** today's position along the plan as a percentage (for the timeline).
- **Up next:** today's and overdue open tasks of this plan, with the minutes of those that have estimates, compared with the time per day from the basics. The result is "60 of 30 min today · over by 30 min". If none of them has an estimate, it says Ledge can't check today against the time (10v).
- **This week's load:** the minutes of this week's tasks against the weekly budget (minutes a day × the plan's days in a week).
- **The streak** (finished plans): for the repeating practice task, one square per day it was due, filled when done ("Practised on 15 of 20 weekdays"). It is read from its completed copies (`recurrence_origin_id`).

Estimates stay where they are today, as the first line of a task's notes (`src/modules/planner/estimate.ts`). No new column is needed.

## 3. Plans home (10a, 10b, 10c)

- **"Today across your plans" (new):** one card with today's and overdue tasks from every active plan, each with its plan's name. The heading has the count and total time ("4 tasks · about 2 h 45"). The rows are real task rows: tick, and open the drawer.
- **Plan cards:** title, status pill (§2), "6 of 18 · 17 days left", "Week 2 of 4" (desktop), a thin timeline with the you-are-here tick, and "Next: … · about 40 min".
- **Drafts** fold into one quiet row: "1 draft · Run a 5k · question 3 of 5 · 2 days ago", with Continue and Discard. With several drafts it says "n drafts", and Show expands them to a list.
- **Filter chips:** Active, Done and Archived only, lower and quieter. The Drafts chip goes.
- **The "AI this month" line is removed** from here. It stays in Settings › Voice & AI and in each plan's About this plan.
- **Drafts get a short title (new).** The questions request also returns a short title (3 to 6 words), stored on the draft, so drafts of the same idea read differently. If the title is missing, the code falls back to today's first-words title.
- **Empty state:**
  - the three steps (Say your goal, Answer a few questions, Keep the plan);
  - New plan;
  - three example chips that open the goal step already filled in.
- **No AI key:** New plan is shown but off, with the reason under it ("New plans are off for now. This Ledge server has no AI key…"). Existing plans work. Add more tasks and "Ask Ledge to change this" are off, with one line saying so.

## 4. New plan flow (10d to 10h)

- **The stage bar names every stage:** Goal · Basics · Questions, about 5 · Your plan. After the questions arrive, it reads "Questions 2 of 5", and follow-ups count as the end of Questions ("Last questions, 1 of 2"). It never says "Step 1 of 4" again.
- **No floating + and no voice hint** on any `/plans/new` or `/plans/[id]/setup` screen, or in review. "Speak your goal" is a real button.
- **The line above Next on the goal step:** "Next: 2 basics and about 5 questions. Takes 2 minutes."
- **"Your plan so far" (new, desktop):** a right-hand panel with the goal (with Edit), the basics ("1 month from today · 30 min a day, weekdays"), and one short line per answer ("Websites: Landing pages"). Tapping a line jumps back to that question; Next then returns to where you were. On a phone, tapping the stage bar opens the same list as a bottom sheet.
- **Basics (new):**
  - **Start:** Today, Next Monday (the date in mono; "Next Monday" when today is a Monday) or Pick a date (from today up to 60 days ahead). The plan's start date comes from it, not always today.
  - **Weekdays only:** a separate tick that combines with the time chips ("30 min a day, weekdays"). Weekends only stays one of the time chips; picking it turns Weekdays only off.
  - A summary line: "Mon 23 Nov – Sun 20 Dec · about 2 h 30 a week".
  - These are stored in `plans.basics` (jsonb, validated by Zod), as `startDate` and `weekdaysOnly`. The prompt is told both, and the resolver keeps tasks inside the dates (and off weekends when Weekdays only is on, except repeating tasks, which already follow their rule).
- **Questions and follow-ups:** the screens stay as built (the four kinds, Type my own in place with a mic, Skip). Follow-ups show "Last questions. Then Ledge makes your plan."
- **Making (10h):**
  - The screen reads back what Ledge is using, as checked lines built from the answers ("1 month from Mon 23 Nov", "30 min a day, weekdays", "Beginner, sales first", "Ends with: land a first paid client" once known), then "Writing phases and tasks".
  - Below that, the skeleton of the phone review's skim layout.
  - **Error:** Try again and **Save as draft**.
  - **Busy (Groq's rate limit):** "Ledge is busy. Trying again in 20 seconds.", counting down by itself and trying once more, with Try now. "Your answers are kept. You can leave; it waits in Drafts."

## 5. Review (10i, 10j, 10k)

- **One header for both sizes and both modes:**
  - the editable title;
  - the summary line;
  - the counts ("18 tasks · 4 weeks · 2 milestones · about 2 h 30 a week");
  - **"Into a new list: Start freelancing · Change"**: a popover with the existing "Create a new list?" switch;
  - **Add plan** (Ctrl+Enter), shown from the start.

  A close × saves the draft.

- **Everything is kept unless you cut it.** There is no "reviewed n of m" any more.
- **Desktop (10i):** an outline beside the selected task.
  - **Load strip (new):** one bar per week of planned minutes against the weekly budget. A week over budget says "Over by 40 min" in words, with a 1px ring on its bar.
  - **The outline:** phases as collapsible groups, each with its dates, a count, and a ⋯ menu: Keep all, Cut phase, and **Move later by a week (new)**, which moves the phase's tasks 7 days later, kept inside the plan's end (pure, tested).
    - Task rows show the full title, wrapping and never cut short, with the date and estimate in mono and icons for subtasks, repeat and milestone.
    - Cut rows stay in place, struck through, with Undo.
    - "+ Add a task" ends each phase.
  - **The detail:** every field editable in place (date, priority, repeat, estimate, how to do it, subtasks), with the "Ask Ledge to change this" chips under it.
  - **Keys:** ↑ ↓ to move, x to cut, e to edit, Enter to open, Ctrl+Enter to add the plan, shown in a footer.
- **Phone (10j):**
  - **Skim is the default:** phase chips scroll in one row with a fade, and phases are stacked cards with one or two lines per task. Tapping a task opens it as a sheet with every field and the Ask Ledge chips.
  - If a week is over budget, one line under the header says so.
  - **One by one** stays as an option: swipe or buttons, with a "Cut" or "Keep" stamp in ink (not red), and "4 of 18 · 1 cut".
- **"Ask Ledge to change this" (new AI):** four chips, Easier, Harder, Split in two and Shorter.
  - **What is sent:** only that task (title, notes, subtasks, estimate, date, phase name), the plan's basics, and the goal.
  - **The reply:** one or two replacement tasks, shown as "Split in two: Ledge suggests" with **Use these** and **Keep mine**. The counts update once they are used.
  - **Rules:** it uses the planner's key, rate limit and one retry. Usage is recorded as feature `plan_change`, and the fake mode answers in tests. The code enforces the same caps as a plan (a split makes at most 2 tasks, dates stay inside the plan, the estimate is 5 to 240 minutes).
  - **Where:** review (both sizes) and, for a saved plan's task, the plan page's task detail (10m). Saved tasks are changed in place, with Undo.
- **Problems (10k):** a task with no title, or dated outside the plan, says so in its row with an icon. Add plan stays visible but off, with "2 tasks need a fix before adding" and "Show the first".
- **After Add plan:** the plan page opens with the toast "Added Start freelancing · 18 tasks" and Undo (6 seconds), as today.
- **Add more tasks** reuses the review with a smaller header ("5 suggested next steps for Week 3", plus a line on what it's based on), no load strip, and "Add 5 tasks".

## 6. A plan's page (10l, 10m, 10n, 10o, 10v)

From top to bottom:

1. **The header:** the title (wrapping), the status pill (§2), "6 of 18 · 17 days left", and a "why" line from the goal with "See what you told Ledge". That opens a sheet with the full goal and the answers, and replaces today's fold.
2. **The timeline:** phases as segments with labels, the you-are-here tick with "Today · Thu 3 Dec", and milestone diamonds with names and dates, filled once passed. It is the `LedgePlanTimeline` component from the canvas, with a text equivalent for screen readers.
3. **Up next today:** this plan's tasks for today and overdue ones, as real rows, plus the time line from §2. It has a 4px orange edge, the screen's one orange.
4. **The behind banner:** only when Behind.
   - It reads "3 tasks are overdue. Move open tasks by 4 days?", with a preview in words: "Portfolio live moves to Thu 10 Dec, and the plan ends Thu 24 Dec."
   - **Move 12 tasks** runs the existing reschedule; **Not now** hides the banner until the next new overdue task (remembered per plan in the browser); **Other ways** opens the Reschedule sheet.
   - The suggested days are the number that moves the oldest overdue task to today.
5. **Phases:**
   - The current one is open with "Now 2 of 5" and "Show 2 done".
   - Finished ones fold to one line ("done 4 of 4").
   - Later ones fold with their dates, their count and what they end with.
   - A milestone row shows "in 3 days".
   - Rows are the real task rows.
6. **Add more tasks:** one row at the end, "next steps from what you've done". It is also offered as a suggestion when the current phase has one task left and the next phase is short: "Week 2 is almost done. Get next steps?", with Suggest tasks and Not now.
7. **Resources:** always shown as a list, with kind icon, name, why, Search and a "used" tick (existing data).

**On desktop (10m):**

- **Two columns:** the left has the timeline, Up next, the banner and the phases. The right is a sticky column about 360px wide with:
  - progress (a ring, "6 of 18", "17 days left · week 2 of 4");
  - the milestones;
  - this week's load against the budget;
  - resources;
  - the why.
- Opening a task swaps the right column for the task detail pane (as on Tasks 2h) until it's closed. The detail shows the plan chip, the estimate as a "Time" field, and the Ask Ledge chips.

**The ⋯ menu (10n), as a sheet on phones:**

- Rename;
- Reschedule ("12 open tasks");
- About this plan ("Made Mon 23 Nov · 4 AI requests · 9,800 tokens · about $0.004 (₹0.34)"), which replaces the AI line at the bottom of the page;
- Mark done (or Make active again when it's done);
- Archive ("Tasks stay in your lists");
- Delete.

The Reschedule sheet previews in words what moves ("12 open tasks move · ends Thu 24 Dec. Portfolio live moves to Thu 10 Dec. The 3 overdue tasks land on Fri 4 Dec or later. Done tasks don't move."). The Delete sheet says the done tasks stay in Completed, and the button names the count ("Delete plan and 12 tasks").

**A finished plan (10o):** a finish card replaces Up next. It has:

- "Finished 2 Nov";
- "14 of 16 done, 2 cut";
- the streak strip;
- **Plan what's next (new)**, which makes a new draft whose goal is pre-filled from this plan's goal and results, and opens it at the goal step;
- Archive.

The phases are collapsed. An archived plan shows "archived Mon 30 Nov · its tasks are still in your lists" and Make active again.

**Edge cases (10v):**

- A 6-phase plan starts with every phase collapsed except the current one.
- Long titles and phase names wrap.
- With no estimates, Up next says "These tasks have no estimates, so Ledge can't check today against your time. Add estimates".

## 7. Privacy and cost

- **What "Ask Ledge to change this" sends:** only the one task and the plan's basics and goal. Nothing from other plans, money or the journal.
- **Usage:** each request is one `ai_usage` row (`plan_change`).
- **The quick-add hint and all status maths** run in the app, with no AI.

## 8. Not in this build

- 10u, choosing the tab bar.
- Real links for resources.
- A plan that reschedules itself.
- Showing estimates on non-plan tasks beyond what the notes already hold.

## 9. Tests

- **Unit:**
  - status (Behind, Ends today, On track) and week n of m;
  - you-are-here, the current phase, Up next minutes, weekly load and the streak;
  - the goal-shaped text check;
  - start date and Weekdays only in the resolver;
  - Move later by a week;
  - the change reply's resolver caps;
  - the suggested reschedule days.
- **Integration:**
  - the change action (fake mode; ownership; usage row);
  - applying a change to a saved task with Undo;
  - Today across plans (ownership);
  - Plan what's next (makes a draft);
  - the plan list page rendering for a plan-owned list only.
- **E2E:** update `planner.spec.ts` for the new review (skim, Add plan from the start) and the plan page. It is written, not necessarily run.

## 10. Build plan (2026-11-26)

The build happens in its own git worktree on `feat/plans-redesign`, because the main checkout holds another session's uncommitted voice work. wp1 runs first and is committed. wp2 to wp5 then run at the same time, each in its own worktree, because they touch different files.

### wp1: Engine, data and shared parts

- **Model:** opus
- **Depends on:** none
- **Files:**
  - `src/modules/planner/` (schema, json-schema, prompt, resolve, fake, plan-view, actions, and new `plan-status.ts`, `plan-edit.ts`, `goal-hint.ts`, `change.ts`, with tests);
  - `src/server/planner.ts`, `src/server/data/plans/` (a folder since 2026-12-01);
  - the task row data query (add `planId`, `planTitle`, `planPhase` to the rows Today, Upcoming and the overview use);
  - the new shared components `src/modules/planner/components/shared/` (`plan-timeline.tsx`, `status-pill.tsx`, moved from plans/, `ask-ledge-chips.tsx`);
  - `tests/integration/planner*.test.ts`.
- **Do:**
  - §2 status maths;
  - §4 basics `startDate` and `weekdaysOnly` (Zod, prompt, resolver);
  - the short draft title from the questions request (§3);
  - §5 Move later by a week;
  - the "Ask Ledge to change this" engine (schema, strict JSON schema, prompt, resolver caps, fake, usage `plan_change`), with actions for a draft task (returns suggestions) and for a saved task (apply with Undo);
  - "Today across your plans" data;
  - Plan what's next (makes a prefilled draft);
  - the goal-shaped text check;
  - the plan tag fields on task rows;
  - the timeline, status pill and Ask Ledge chips components.
- **Done when:**
  - the unit and integration tests in §9 for these pass;
  - typecheck and lint are clean;
  - the existing planner tests still pass;
  - the existing screens still work unchanged.
- **Out of scope:** any page or screen layout.

### wp2: New plan flow

- **Model:** sonnet
- **Depends on:** wp1
- **Files:**
  - `src/modules/planner/components/flow/`;
  - `src/app/(app)/plans/new/`;
  - `src/app/(app)/plans/[id]/setup/`;
  - `src/components/shell/fab.tsx` (hide on those routes and on review).
- **Do:** §4. That means the stage bar, "Your plan so far" (desktop panel and phone sheet), the basics Start row and Weekdays only, the read-back making screen, Save as draft, the busy countdown, and no floating +.
- **Done when:** a plan goes from goal to review in the browser (fake mode), at desktop and phone width, in light and dark, keyboard only.
- **Out of scope:** the review components.

### wp3: Review

- **Model:** sonnet
- **Depends on:** wp1
- **Files:**
  - `src/modules/planner/components/review/`;
  - `src/app/(app)/plans/[id]/more/`.
- **Do:** §5. That means the one header, the desktop outline and detail, the load strip, the phase menu, kept by default, the phone skim with a task sheet and One by one, Ask Ledge suggestions with Use these and Keep mine, problems, Add more tasks, and the keys.
- **Done when:**
  - review and Add plan work in the browser at both sizes and in both themes;
  - the review logic tests are updated and pass.
- **Out of scope:** the flow steps and the plan page.

### wp4: A plan's page

- **Model:** sonnet
- **Depends on:** wp1
- **Files:**
  - `src/app/(app)/plans/[id]/page.tsx` and `loading.tsx`;
  - `src/app/(app)/(tasks)/lists/[listId]/page.tsx`;
  - `src/modules/planner/components/plans/`, except the home files wp5 owns (`plan-card.tsx`, `draft-card.tsx`, `plans-filter.tsx`, `new-plan-shortcut.tsx`, and new home files);
  - `src/modules/todos/components/task-drawer.tsx` (the Time field and the Ask Ledge chips for plan tasks).
- **Do:** §6 and §1's "a plan and its own list are one page". That means the header with the why sheet, the timeline, Up next, the behind banner, the phases folding, the Add more suggestion, resources, the desktop summary column and task pane, the menu with About this plan, the reschedule and delete wording, the finished card with its streak and Plan what's next, the archived state, the View menu, and the breadcrumbs.
- **Done when:** in the browser, both sizes and both themes, with the demo data, a plan page shows behind, on track and finished states, and the plan's list opens the same page.
- **Out of scope:** the Plans home, the sidebar, task rows.

### wp5: Plans home and where Plans lives

- **Model:** sonnet
- **Depends on:** wp1
- **Files:**
  - `src/app/(app)/plans/page.tsx` and `loading.tsx`;
  - the home files in `components/plans/` named under wp4;
  - `src/components/shell/app-sidebar.tsx` and the sidebar's lists part;
  - `src/config/modules.ts`;
  - the Tasks overview page and `overview-parts.tsx`;
  - the phone Tasks header and Lists menu;
  - `src/modules/todos/components/task-row.tsx` (the plan tag);
  - `src/modules/todos/components/quick-add.tsx` (the hint);
  - the capture sheet's type row (`transaction-launcher.tsx` or wherever it lives);
  - `src/modules/home/`.
- **Do:** §1 placement and entry points, and §3 Plans home. That means Today across your plans, the cards, the drafts row, the filters, the empty and no-key states, the Today plan tag, and the Home hint.
- **Done when:** in the browser, both sizes and both themes, Plans is reached from Tasks on a phone and from the sidebar's Tasks section, the capture sheet and quick-add hint start a plan, and Today shows plan tags.
- **Out of scope:** the plan page and review.
