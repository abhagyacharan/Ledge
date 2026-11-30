# Claude Design prompt: Plans redesign (screens 10a to 10u)

Paste everything below the line into Claude Design, in the same project as `Ledge.dc.html` and `plans-screens.dc.html` (the first Plans screens, 8a to 8n). It asks for a **second version** of Plans, not small tweaks. Attach `docs/design/new-design.md` and `docs/specs/plans-module.md` if the project doesn't have them.

Written 2026-11-26 from a walk through the built module (desktop, dark, demo data) and its code. Anything marked **(new)** does not exist yet and would need building; everything else is already in the app and must keep working.

---

Redesign **Plans**, a module in Ledge, my personal life app. The first version works, and I use it, but it feels like a form that ends in a list. I want it to feel like a coach: quick to start, honest about what's next, and easy to keep going with when I fall behind.

Keep the Ledge look exactly (below). Don't invent a new style. You may change layouts, the order of steps, what each screen shows, and how things are grouped.

## The Ledge look (keep all of this)

- **Calm and neutral.**
  - Light: canvas `#eef0ec`, cards `#ffffff`, wells `#f4f4f2`, tracks `#dde1da`, edges `#e6e7e3`, ink `#111214`, soft ink `#5b5f66`.
  - Dark: canvas `#121514`, card `#1d211f`, well `#282d2a`, ink `#f2f4f1`.
- **One orange (`#f26b21`)**, used for one highlight per screen, progress, the caret, done ticks and focus rings. Never orange text on white.
- **Type:**
  - Bricolage Grotesque 600 for page titles (32 phone, 40 to 44 desktop) and big figures.
  - Geist for body and UI (15/500 rows, 13 meta, 12 labels).
  - IBM Plex Mono for dates, counts, keys, eyebrows, estimates and money.
- **Shapes:**
  - pills (999px) for buttons, chips and nav;
  - 24px radius for big cards and sheet tops, 16px for list cards and inputs, 14px for rows;
  - 1px edges, and a very soft shadow in light mode only.
- **Icons:** Lucide line icons only. No emoji, illustrations, gradients or glass.
- **Buttons:** primary is an ink pill (52px on phone); secondary is a card pill with a 1px edge; chips are 44px.
- **Words, not just colour:** every state is written out (Overdue, Draft, Behind, Done, High) with an icon. Sentence case, short and plain.
- **Touch targets** are at least 44px.
- **Frames:**
  - Phone: 390×844, 60px top safe area, the floating pill tab bar (Home, Tasks, Expenses, Journal) with the round + on its right.
  - Desktop: 1440×900, the 248px `LedgeSidebar` (Plans after Journal, with a small orange "Beta" tag), content in a centred column or a list-plus-detail split.
- **Motion:** quiet, 150 to 200ms. Reduced motion means cross-fades, not slides.
- **Task rows:** reuse `LedgeTask` (tick, title, meta line with date, priority and repeat). A plan's tasks are ordinary Ledge tasks, so they also show in Today and Upcoming.

## What Plans does today (all of this must keep working)

1. **Goal.** I type or speak a goal in my own words (5 to 1,000 characters). Three example chips sit under the box.
2. **Basics.** Two fixed questions:
   - plan length: 1 week, 2 weeks, 1 month, 3 months, or Pick a date (up to 6 months);
   - time I can give it: 15 min a day, 30 min, 1 hour, 2+ hours, or Weekends only.
3. **Questions.** The AI writes 3 to 6 questions for my goal, shown one per screen. There are four kinds:
   - one choice;
   - several choices;
   - a 1 to 5 scale;
   - a short answer.

   Each question also has "Type my own" (typed in place, with a mic) and Skip.

4. **Follow-ups.** At most one round of up to 3 follow-up questions, each with a reason ("Because you said sales feels hard"). Several answers can be picked.
5. **Making.** This takes 2 to 5 seconds. If it fails I get Try again, and my answers are kept.
6. **The plan it makes:**
   - 2 to 6 phases with dates;
   - up to 30 tasks, each with a date, priority, how-to notes, up to 5 subtasks and a time estimate;
   - repeating practice tasks with an end date;
   - 1 to 3 milestones;
   - 3 to 8 resources (name, kind and why). Resources have Search buttons only, because Ledge never shows a link the AI wrote.
7. **Review**, before anything is saved:
   - Cards view: one task at a time; Keep with → or a swipe right, Cut with ← or a swipe left, `e` to edit in place, a Cut tray to bring cards back.
   - List view: tasks grouped by phase, edited in place, removed on hover.
   - Both: "+ Add a task" per phase, an editable plan title, phase chips, and a summary ("19 tasks over 13 weeks, 4 repeating", kept, cut, repeating, milestones).
   - "Create a new list?" switch: on, name the list; off, pick one of my lists.
   - **Add plan** (Ctrl+Enter) saves everything at once, with one Undo.
8. **Drafts.** Every step saves as I go, so a half-made plan is a draft I can continue or discard.
9. **A plan's page:**
   - the title, a status pill, a progress bar ("0 of 13 done · 26 days left", the date range and the time per day);
   - each phase as a card of live task rows, with done tasks folded away and milestones marked;
   - **Add more tasks**: the AI suggests next steps from what's done, reviewed with the same cards;
   - resources;
   - "What you told Ledge": the goal and every answer, folded;
   - the AI used for this plan, in requests, tokens and $ and ₹;
   - a ⋯ menu: Rename, Reschedule (shift open tasks by n days, or spread them to a new end date), Mark done or Make active again, Archive, Delete (optionally with its tasks; it goes to Trash).
10. **Plans home:** filter chips (Active, Drafts, Done, Archived), draft cards with Continue and Discard, plan cards with a progress ring, "x of y · n days left" and the next task, and a line for "AI this month".
11. **Elsewhere:** a Home hint, palette entries, and a plan chip in the task drawer. The `n` key starts a new plan.

## What's wrong with it (what I want the redesign to fix)

I walked through it with real plans. These are the problems, roughly most important first.

**A plan's page is a long list, not a coach.**

- Nothing answers "what should I do today for this goal?". I have to scan four phase cards to find it.
- Falling behind is shown only as red "Overdue" labels on many rows, with no way out. Reschedule is the fix, but it's buried in the ⋯ menu.
- There's no sense of where I am in time: which week I'm in, how far the current phase has got, or when the next milestone is.
- The time I said I have (30 min a day) is never used again. I can't see whether this week's tasks fit into it.
- The goal and my answers, the "why", sit folded at the very bottom, under resources and Add more tasks.
- Resources are a small card that has to be opened, and Add more tasks sits beside it with equal weight, even though it's rarely needed.
- In older plans almost every task was High, so the page was a wall of red flags. The engine now limits High to a quarter of the tasks, but the design should still not lean on priority to show what matters.

**Review is tiring and split in two.**

- Cards view makes me decide on 19 cards one by one, even though I keep almost all of them. I want the plan to be kept by default, with a quick skim, and cutting and editing as the exceptions.
- On desktop, Cards view is a narrow column with a lot of empty space, and I can't see the shape of the plan while I look at one task.
- List view truncates titles and hides notes and subtasks, so I can't judge a task without opening it.
- The two views have different headers (one has a close × and "Review your plan", the other a breadcrumb), so they feel like two features.
- Phase chips wrap onto two rows with long names.
- There's no way to act on a whole phase: keep it all, cut it, or move it later.
- There's no way to say "this is too easy" or "too much" without rewriting the task myself.

**The new-plan flow feels long and blind.**

- "Step 1 of 4" turns into "Question 2 of 5" partway through, so I never know how long it will take.
- I can't see what Ledge has understood so far, and fixing an early answer means pressing Back many times.
- On desktop each step is a thin column in a big empty page.
- The app's round + button and its "Hold for voice" hint float over the flow and distract.
- Basics can't say when to start (it's always today), and there's no "Weekdays only".
- The making screen doesn't say what Ledge is using, so the wait feels empty.

**The Plans home is cluttered by drafts.**

- Draft cards quote the whole goal (six lines), and their titles are the first words of the goal, so three drafts of the same idea look identical and push my one real plan below the fold.
- A plan card can't tell me I'm behind, or what's due today.

**Plans don't show up where I work.**

- In Today and Upcoming, a plan's task looks like any other task. Only the drawer says which plan it belongs to.

**A plan exists twice, and has no clear home on a phone.**

- A plan makes its own list. So the same thing shows up as a plan page under Plans and as a list under Tasks, with different headers and no link between them.
- On a phone, Plans can only be reached from a tile on Home. The tab bar holds Tasks, Expenses and Journal, and Plans doesn't fit as a fourth module, because working a plan means ticking tasks.

## Direction

1. **Today first.** Every plan answers "what now?" at the top: the next one to three tasks, their estimates, and whether today fits the time I gave it.
2. **Kept by default.** The made plan is assumed good. Review is a skim of the whole plan, with cutting, editing and asking for changes as the exceptions. "Add plan" is reachable from the first second of review.
3. **Behind is normal, not red.** When I slip, the plan says so in words ("Behind by 3 tasks") and offers one calm fix inline: "Move open tasks by 4 days" (the existing reschedule), or "Spread them to [date]".
4. **Time is visible.** Show a simple timeline of phases with a "you are here" marker and the milestones as checkpoints. Weekly load is shown against the time budget.
5. **One review, two sizes.** Desktop shows an outline beside a detail; a phone shows one card at a time with an outline a tap away. Both use the same header and the same actions.
6. **Show what Ledge understood.** During the flow, a short "Your plan so far" summary (goal, basics, answers) grows as I answer, and I can tap any line to change it.
7. **Quiet chrome.** No floating + or voice hint inside the flow or review. AI cost moves out of the main page.
8. **Plans live inside Tasks** (see the next section). A plan is a list with a coach on top, not a separate module.

## Where Plans lives (decided)

This is how task apps do it. Things and Todoist treat a goal as a project inside the task app, and their AI and templates are ways to create one. A feature gets its own tab only when it is used differently; habits in TickTick are an example. Plans are worked by ticking tasks, so they belong in Tasks. Making a plan and checking in on it are occasional, so they get entry points, not a tab.

- **A plan and its list are one thing (new).** Opening a plan's list shows the plan page: the plan header (timeline, Up next, the behind banner) on top of the normal list. There is no second, separate page. A list that belongs to a plan is marked everywhere with the `Target` icon and a small progress ring.
- **Phone:**
  - the tab bar stays Home, Tasks, Expenses and Journal;
  - the Tasks Overview gets a **Plans** section: one row per active plan with its ring, "On track" or "Behind by 3", and the next task, plus "See all plans", which opens the Plans home;
  - the phone Tasks header gets a **Plans** entry next to the Lists menu;
  - inside the Lists menu, plan lists are grouped under "Plans" above the other lists.
- **Desktop:** Plans moves into the sidebar's Tasks section, as its first line above the lists. Plan lists show their ring. It is no longer a top-level link after Journal, and the "Beta" tag moves with it.
- **Entry points where the intent already is:**
  - **the capture sheet** (the round +): a third type, "Plan", beside Task and Transaction, which opens the goal step;
  - **quick add (new):** typing something goal-shaped ("learn Spanish in 3 months") shows a quiet hint under the field, "Make this a plan?", which starts the flow with the goal filled in;
  - **Today:** the plan tag on task rows (10p);
  - **Home:** the Plans tile and its live hint stay;
  - the command palette and the `n` key stay.
- **Later (new, optional):** in Settings › Appearance, "Tab bar: choose 3 modules", so someone who lives in plans can pin Plans in place of Journal. Draw it small; it's not needed now.

## Sample data (use it throughout)

- **Plan "Start freelancing"** (active):
  - 1 month, 30 min a day, Mon 24 Nov to Sun 21 Dec, today is Thu 4 Dec;
  - 6 of 18 done, 3 overdue, 17 days left;
  - phases: Week 1 · Your offer (done), Week 2 · Portfolio (current, 2 of 5), Weeks 3–4 · Outreach;
  - tasks:
    - "Pick one offer you can sell" (done);
    - "Set your starter prices" (done);
    - "Build two sample sites" (3 subtasks, about 90 min, overdue 2 days);
    - "Write a case study for site one" (about 40 min, today);
    - "Send 3 pitches every weekday" (repeats every weekday until 21 Dec, about 20 min);
  - milestones: "Portfolio live" (Sun 7 Dec) and "Land a first paid client" (Sun 21 Dec);
  - resources:
    - "Freelance to Freedom" (Book, why: pricing your first offer);
    - "r/freelance" (Community);
    - "Figma" (Tool).
  - the goal: "I want to start freelancing. I'm a beginner and people say it's more about sales than skills."
- **Other plans:**
  - "System design" (active, 13 weeks, 1 hour a day, 2 of 19, on track);
  - "Photography" (8 of 12, 5 days left);
  - a draft "Run a 5k" (stopped at question 3 of 5, touched 2 days ago);
  - a done plan "Learn Spanish basics" (finished 2 Nov, 14 of 16 done, 2 cut).

## Screens to draw (ids 10a to 10u, anchors in the file)

### Plans home

**10a Plans home, phone.**

- Title "Plans" and a "+ New plan" pill.
- **"Today across your plans"** (new): one compact card listing the tasks due today from every active plan, each with its plan's name, so I can work from here.
- **Active plans as cards.** Each card has:
  - the title;
  - a thin timeline bar with the "you are here" tick;
  - "6 of 18 · 17 days left" in mono;
  - a status in words: On track, Behind by 3, or Ends today;
  - "Next: Write a case study · about 40 min".
- **Drafts** are no longer big cards. They collapse into one quiet row, "1 draft · Run a 5k · question 3 of 5 · Continue", which expands to list several drafts with Continue and Discard.
- Filter chips (Active, Done, Archived) sit lower and quieter. Drafts no longer need a chip.

**10b Plans home, desktop.**

- The same content.
- "Today across your plans" as a wide card at the top.
- Plans in a two-column grid.
- The empty "Plan another goal" tile stays at the end.

**10c Plans home, empty and no-key states.**

- **Empty:** a short explanation of the three steps (say your goal, answer a few questions, keep the plan), one New plan button, and the three example goals as chips that start the flow already filled.
- **No AI key on the server:** existing plans still work, and New plan is disabled with a plain reason.

### New plan flow

**10d Goal, phone and desktop.**

- A big text box, a "Speak your goal" button, and example chips.
- A line saying what happens next and how long it takes: "Next: 2 basics and about 5 questions. Takes 2 minutes."
- On desktop, the box sits in a wider card with the "Your plan so far" panel on the right, empty for now with a hint.
- No floating + or voice hint.

**10e Basics.**

- The two existing groups as chips.
- **(new) A third, small row "Start":** Today, Monday, or Pick a date.
- **(new)** Add "Weekdays only" to the time options.
- On desktop, the "Your plan so far" panel shows the goal, shortened to two lines, with an Edit link.

**10f Questions, one per screen.**

- Show all four kinds as four phone frames.
- Progress is honest: "Basics ✓ · Questions 2 of 5 · then your plan", as a segmented bar, not a single number.
- Keep "Type my own" in place with its mic, Skip, Back and Next.
- On desktop, the "Your plan so far" panel lists each answer as a line ("Level: complete beginner"), and tapping one jumps back to that question.

**10g Follow-ups.**

- The eyebrow reason ("Because you said sales feels hard"), the question, and several picks.
- One line says it's the last stop before the plan: "Last questions. Then Ledge makes your plan."

**10h Making your plan.**

- A calm screen that lists, as checked lines, what Ledge is using: "1 month from Mon 24 Nov", "30 min a day, weekdays", "Beginner, sales first", "Ends with: land a first paid client".
- Under the list, skeletons of the real review layout.
- **Error:** an alert icon, "Ledge couldn't make a plan right now. Your answers are kept." with Try again. If it's the busy limit, it says "Ledge is busy. Trying again in 20 seconds", with a countdown.

### Review

**10i Review, desktop (the most important screen).**

- **One header for the whole review:**
  - the editable title;
  - the one-line summary;
  - the counts ("18 tasks · 4 weeks · 2 milestones · about 2 h 30 a week");
  - the **Add plan** primary button (Ctrl+Enter), visible from the start;
  - a close × that saves the draft.
- **Left, about 55%: the outline.**
  - Phases as collapsible groups. Each phase header has its dates, a count, and a ⋯ menu with Keep all, Cut phase, and **(new)** Move later by a week.
  - Every task is one row with the full title (wrapping to two lines, never truncated), the date and estimate in mono, and icons for subtasks, repeat and milestone.
  - Cut tasks stay in place, struck through, with Undo.
  - "+ Add a task" at the end of each phase.
- **Right, about 45%: the selected task in full.**
  - Title, phase, date, priority, repeat, estimate, the how-to notes, and subtasks.
  - Every field is editable in place, using the styled dropdowns and date picker.
  - Under it, **(new) "Ask Ledge to change this"** chips: Easier, Harder, Split in two, Shorter. Each sends only this task and shows the new version for me to accept or reject.
- **Above the outline, a load strip:** one bar per week, filled with that week's planned minutes against the time budget. A week over budget says "Over by 40 min" in words.
- **Keyboard:** ↑ ↓ moves through tasks, x cuts, e edits, Enter opens, Ctrl+Enter adds the plan. The keys show as small Kbd chips in a footer.
- **"Where the tasks go"** sits in the header as a small line, "Into a new list: Start freelancing · Change". Change opens a small popover with the "Create a new list?" switch.

**10j Review, phone.**

- The same header, compact: the title, counts, and Add plan as a sticky bottom button.
- **Default: a skim view.** Phases as stacked cards, each task one or two lines. Tapping a task opens it as a bottom sheet with every field and the "Ask Ledge to change this" chips.
- **"Go through one by one"** opens today's card mode as an option:
  - a swipe right to keep, a swipe left to cut, a tap to edit;
  - draw the mid-swipe frames with "Keep" and "Cut" words appearing;
  - the counter "4 of 18 · 1 cut".
- Phase chips scroll in one row with a fade at the edge; they never wrap.

**10k Review states.**

- **"Add plan" pressed:** a toast "Added Start freelancing · 18 tasks" with Undo, and the plan page opening.
- **A task with a problem** (an empty title, a date outside the plan): marked in its row with words and an icon, and Add plan explains what's left to fix.
- **Add more tasks** reuses the review with a smaller header: "5 suggested next steps for Week 3", and the button "Add 5 tasks".

### A plan's page

**10l A plan's page, phone.**

- **Header:**
  - the title, the status in words, and the ⋯ menu;
  - a one-line "why" under the title, from my goal, with "See what you told Ledge" opening the full goal and answers in a sheet.
- **Timeline strip:** phases as segments, a "you are here" marker on Thu 4 Dec, and milestone diamonds with their names on tap.
- **"Up next" card** (the screen's orange highlight):
  - today's tasks for this plan (the case study, today's pitches), each with its estimate;
  - "50 of 30 min today" if over budget, in words;
  - ticking a task here works like everywhere.
- **Behind banner**, only when behind: "3 tasks are overdue. Move open tasks by 4 days?" with Move (the existing reschedule, previewed in words: "Portfolio live moves to Thu 11 Dec") and Not now.
- **Phases:**
  - the current phase is open;
  - finished phases are collapsed to one line ("Week 1 · Your offer · done 4 of 4");
  - later phases are collapsed with their dates and counts.
- **Resources** are shown as a short list, always visible, each with a kind icon, the name, the why, Search, and a tick for "used".
- **Add more tasks** appears where it makes sense: at the end of the last phase, and as a suggestion when the current phase is nearly done ("Week 2 is almost done. Get next steps?").
- The AI-used line moves into the ⋯ menu as "About this plan" (with the dates made, the requests and the cost).

**10m A plan's page, desktop.**

- **Two columns:**
  - left: the timeline, Up next, the behind banner and the phases;
  - right, about 360px and sticky: progress (a ring and "6 of 18"), the milestones list with dates, the week's load against the budget, resources, and the "why".
- Opening a task shows its detail in the right pane, as on Tasks screen 2h, replacing the sticky column until it's closed.

**10n Plan menus and sheets, phone.**

- **The ⋯ menu as a sheet:** Rename, Reschedule, About this plan, Mark done, Archive, Delete.
- **Reschedule:** the two existing choices, with a live preview of what moves ("12 open tasks move · ends Sun 28 Dec").
- **Delete:** the confirmation with "Also move its 12 tasks to Trash", checked.

**10o A finished plan.**

- A finish card at the top:
  - "Finished 2 Nov";
  - "14 of 16 done, 2 cut";
  - the streak of the repeating task ("pitched on 15 of 20 weekdays");
  - **"Plan what's next"** (a new plan with this goal and its results already filled in) and Archive.
- The phases are all collapsed, as a record.

### Plans elsewhere

**10p Plans in Today and on Home.**

- **Today, phone and desktop:** a plan's task row carries a small plan tag in its meta line ("Start freelancing · Week 2"). Tapping the tag opens the plan.
- **Home:** the Plans hint uses the new status: "Freelancing · behind by 3 · next: Write a case study".

### Where Plans lives

**10q Tasks Overview with Plans, phone.**

- The current Tasks Overview (due today, overdue, next 7 days, done this week, lists) with a new **Plans** section placed after Today's tiles.
- The section shows two active plans as rows (ring, title, "Behind by 3" or "On track", "Next: Write a case study"), "See all plans", and a quiet "+ Plan a goal" row.
- The Tasks header shows the Lists menu and a Plans entry side by side.
- Also draw the Lists menu open, with "Plans" as a group (target icons, rings) above the other lists.

**10r A plan's list is the plan page, phone and desktop.**

- Draw the "Start freelancing" list reached from the Lists menu. It shows the plan header from 10l on top of the list.
- The breadcrumb reads "‹ Tasks" on a phone, and "Tasks › Plans › Start freelancing" on desktop.
- Show that the list's own view settings (sort, filter) still work under the plan header, folded into a small "View" button.
- A list that is not a plan looks exactly as it does today.

**10s Desktop sidebar.**

- The Tasks section open, with Plans (with its Beta tag and a count of active plans) as its first line, then the lists.
- Plan lists carry their ring.
- Draw a second sidebar frame with Plans active, to show which line is highlighted.

**10t Capture sheet and quick-add hint, phone.**

- The capture sheet's type row with Task, Transaction and **Plan**. Plan selected shows the goal box and "Next".
- Quick add with "learn Spanish in 3 months" typed, and the hint row under it: a target icon, "Make this a plan?", and a "Plan it" pill. The normal Save still saves a plain task.

**10u (later) Choose your tab bar.**

- Settings › Appearance, phone: "Tab bar", Home fixed and three slots chosen from Tasks, Expenses, Journal and Plans.
- The tab bar with Plans pinned in place of Journal.

## Also

- **Dark mode:** every screen works in both themes. Pin 10i, 10j and 10l to dark as extra frames.
- **Accessibility:**
  - visible focus rings, 44px targets, state never shown by colour alone;
  - the review fully works by keyboard;
  - swipes always have buttons beside them;
  - the timeline and load bars have text equivalents.
- **Edge cases to draw small:**
  - a 6-phase, 30-task plan in the outline;
  - a 60-character plan title;
  - a 1,000-character goal in the "why" sheet;
  - a plan with no time-of-day tasks;
  - an archived plan's header.

When you're done, list any decision you made that isn't in this brief, and mark which screens need something new built (the **(new)** items above, and any you add), so I can turn them into a spec.
