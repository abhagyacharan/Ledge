# Phase 15: Plans

Plans was first built on 23 November 2026, at your request, from the screens you drew in Claude Design (8a to 8n). It replaced the one-page planner from Phase 14, and that page's old address, `/plan`, now opens the new one.

On 26 November it was **redesigned** from your second set of screens (10a to 10v). This page describes the redesigned version. The spec is `docs/specs/plans-redesign.md`.

## What it is

You describe a goal in your own words. Ledge asks you a few questions, then drafts a plan of dated tasks. Everything is kept unless you cut it, and nothing is saved until you add the plan. **A plan stays.** It has its own page and history, and you can come back to it, add to it, move it, finish it or delete it.

## Where it lives

Plans now lives **inside Tasks**, because you work a plan by ticking its tasks.

- **On a computer:** Plans is the first line of the Tasks section in the sidebar. It has a small "Beta" tag and a count of active plans. A plan's own list sits first under Lists, with a target icon and a small ring that fills as you finish tasks.
- **On a phone:** the bottom bar is unchanged (Home, Tasks, Expenses, Journal).
  - The Tasks Overview has a **Plans** section: each active plan with its ring, how it's going ("On track" or "Behind by 2"), its next task, and **Plan a goal**.
  - The Tasks header has **Lists** and **Plans** side by side.
  - In the Lists menu, plan lists come first, under "Plans".
- **The round + button's sheet** has a third choice, **Plan**, beside Task and Transaction. You type a goal there, and Next carries on to the full planner.
- **Quick add:** if you type something that sounds like a goal ("learn Spanish in 3 months"), a quiet line offers **Make this a plan?** with **Plan it**. Saving still makes a plain task. Ledge works this out from the words alone, with no AI.
- **In Today and Upcoming**, a plan's task shows a plan tag ("Start freelancing · Week 1") instead of the list name, and its time estimate. Tapping the tag opens the plan.
- **Home** says how your plan is going: "Freelancing · behind by 2 · next: …".

## Making a plan

1. **Your goal.** You write it in a big box, or tap **Speak your goal**. Three example goals are there if you want a start. A line says what comes next: "Next: 2 basics and about 5 questions. Takes 2 minutes."
2. **Basics.**
   - **Plan length:** 1 week, 2 weeks, 1 month, 3 months, or a date you pick.
   - **Time you can give it:** 15 minutes a day up to 2+ hours, or weekends only.
   - **Weekdays only (new):** a tick you can add to any amount of time, so "30 min a day, weekdays" is one answer. Ledge then keeps one-off tasks off Saturday and Sunday.
   - **Start (new):** Today, Next Monday, or a date up to 60 days away.
   - A line adds it up, for example "Thu 26 Nov – Fri 25 Dec · about 2 h 30 a week".
3. **Questions written for your goal**, one per screen. There are four kinds: pick one, pick several, a 1 to 5 scale, or a sentence of your own. Every question has **Type my own** (typed in place, with a microphone) and **Skip**. Number keys pick an answer, and Enter moves on.
4. **Follow-ups**, sometimes: up to 3 more questions when an answer leaves a gap. Each says why, and you can pick several answers.
5. **Making your plan.**
   - While you wait, Ledge reads back what it is using, for example "1 month from Thu 26 Nov" and "30 min a day, weekdays".
   - If it fails, you can **Try again** or **Save as draft**.
   - If Groq is busy, Ledge counts down 20 seconds and tries once more by itself. You can also tap **Try now**.

**A bar at the top names every stage:** Goal, Basics, Questions, Your plan. It counts the questions ("Questions 2 of 5") and never jumps from "Step 1 of 4" to something else.

**"Your plan so far":** on a computer, a panel on the right lists what Ledge has understood: your goal, the basics, and a line per answer. Tap a line to go back and change it; Next then returns you to where you were. On a phone, tap the stage bar to see the same list.

**The round + button stays hidden** while you make or review a plan.

Everything is saved as you go. On the Plans page, a half-made plan shows as one quiet row ("1 draft · Run a 5k · question 3 of 5") with Continue and Discard. **Drafts get a short name from Ledge**, so two drafts of the same idea don't look the same.

## Reviewing a plan

The plan comes in **phases** ("Weeks 1–2 · Get set up"). Each task has:

- a date, a priority and a time estimate;
- a line on how to do it and why;
- sometimes small steps under it.

Daily practice is one repeating task, and one to three tasks are **milestones**. Ledge writes the plan itself: never "make a checklist", always the real topic. Only about one task in four is High.

**One header** stays at the top in every view:

- the title, which you can change;
- a one-line summary;
- the counts ("9 tasks · 4 weeks · 2 milestones · about 2 h 30 a week");
- where the tasks go ("Into a new list: … · Change");
- **Add plan**, ready from the first second (Ctrl+Enter on a keyboard).

**Everything is kept unless you cut it.**

- **On a computer:**
  - A **weekly load** strip shows each week's planned time against your time. A week that is too full says so in words ("Over by 45 min").
  - Below it, the plan as an outline, phase by phase, with full task titles. Click a task to see and edit all of it on the right.
  - Each phase has a ⋯ menu: Keep all, Cut phase, and **Move later by a week**.
  - A cut task stays in place, crossed out, with Undo.
  - Keys: ↑ ↓ to move, X to cut, E to edit, Enter to open.
- **On a phone:** the plan opens as a quick **skim**, phases stacked with one or two lines per task. Tap a task to open it in a sheet. **One by one** is still there if you want the card-by-card swiping.
- **Ask Ledge to change this (new):** under a task, **Easier**, **Harder**, **Split in two** and **Shorter**.
  - Ledge sends only that one task, with your goal and basics, and shows its suggestion. You choose **Use these** or **Keep mine**.
  - Each tap is one AI request and is counted in your AI usage.
  - A repeating task can't be split.
- **Problems:** a task with no title, or dated after the plan ends, says so in its row. Add plan waits until it's fixed, and tells you what's left.

Add plan saves the plan and every kept task at once, or nothing if anything goes wrong. A message offers Undo.

## A plan's page

From top to bottom:

1. **The title and how it's going:** On track, Behind by 2, Ends today, Done or Archived, always in words. Then "0 of 13 · 26 days left", and a line saying what the plan is for, with **See what you told Ledge** (your full goal and answers).
2. **A timeline** of the phases, with a mark for today and diamonds for the milestones. The next milestone is named under it.
3. **Up next today:** this plan's tasks for today and any that are late, as real tasks you can tick. A line compares their time with your time ("45 of 30 min today · over by 15 min"). If they have no estimates, it says Ledge can't check.
4. **When you're behind**, a calm banner: "2 tasks are overdue. Move open tasks by 3 days?".
   - It says in words what would move.
   - **Move** shifts every open task.
   - **Not now** hides the banner until another task goes late.
   - **Other ways** opens the full reschedule.
5. **The phases.** The current one is open; finished and later ones fold to one line. When a phase is nearly done, Ledge offers next steps ("Get next steps?").
6. **Add more tasks**, then **Resources**, always shown, each with Search and Mark used.

**On a wide screen**, a column on the right shows:

- progress;
- the milestones;
- this week's planned time against your time;
- the resources;
- why you're doing it.

Opening a task swaps that column for the task's details. For a plan's task, the details also show its **estimate** (which you can change) and the **Ask Ledge to change this** buttons, with Undo.

**A plan's own list is the plan page.** Opening the list from the Lists menu or the sidebar shows the plan page. Its **View** button groups the tasks by phase, by due date or in your own order, and can show done tasks or only this week's. A list that isn't a plan looks exactly as before. If a plan put its tasks into one of your existing lists, that list stays a normal list.

**The ⋯ menu:**

- **Rename.**
- **Reschedule:** it previews the change in words before anything moves.
- **About this plan:** when it was made, and what the AI cost. This line used to sit at the bottom of the page.
- **Mark done.**
- **Archive.**
- **Delete:** the plan goes to Trash for 30 days. A ticked box sends its tasks along too, and restoring brings them back.

**A finished plan** shows:

- the date it finished and "14 of 16 done, 2 cut";
- a strip of squares for the days you did the practice task;
- **Plan what's next (new)**, which starts a new plan with this one's goal and results already written in.

## The Plans page and Trash

- **Today across your plans** comes first: every task due today, or late, from all your active plans, with the total time.
- Each plan is a card with:
  - how it's going, in words;
  - "0 of 13 · 26 days left" and the week it's in;
  - a thin timeline;
  - the next task with its estimate.
- Drafts fold into one row. The filters are Active, Done and Archived.
- With no plans yet, the page explains the three steps and offers example goals.
- Without an AI key on the server, New plan is off and says why. Your plans still work.
- The "AI this month" line moved to Settings and to each plan's About.
- **Trash** shows deleted plans, which you can restore or delete forever.

## What the AI costs, and where to see it

Every request Ledge makes to Groq is counted (only the numbers, never your words). **Settings → AI usage** shows this month and last month, with an estimated cost in rupees, with dollars beside it (rupees first since 2 December 2026). A plan's "What you told Ledge" sheet ends with that plan's own requests and rough cost. On Groq's free plan you pay nothing; the figure is what it would cost on the paid plan. "Ask Ledge to change this" is counted as its own kind of request. A plan costs well under one rupee.

## What was checked

- **All 1,061 automatic tests pass**, including new ones for:
  - "how it's going", the week count, today's time and the weekly load;
  - the practice squares and the suggested move;
  - start date and weekdays;
  - Move later by a week;
  - the goal-sounding words;
  - Ask Ledge (with another person's plan refused);
  - Today across your plans;
  - Plan what's next;
  - plan tags;
  - a plan's own list opening the plan page.
- **In the browser**, with Ledge's practice answers instead of real AI:
  - a whole new plan, from goal to added plan, at computer size in light mode;
  - the review on a phone in dark mode;
  - a plan's page at both sizes;
  - the Plans page;
  - Plans in the Tasks Overview, plan tags, and the quick-add "Make this a plan?" line on a phone.

## Not done yet

- Not tried with your real Groq key since the redesign, nor on your actual phone.
- **Not looked at in the browser:**
  - Ask Ledge;
  - the busy countdown;
  - a finished plan's page;
  - the View menu.
- The automatic browser tests (`planner.spec.ts`) haven't been updated or run.
- Choosing which modules sit in the phone's bottom bar (screen 10u) is left for later, as you agreed.

**One page per plan (2026-12-02):** opening an active plan from Plans now goes to its list page, which has the tasks on the left and progress, milestones and the rest on the right, with a single ⋯ menu (it gained "Move up / down in Lists"). Resources start folded, and "What you told Ledge" shows each answer on its own row. See [phase-8-redesign.md](phase-8-redesign.md), "Fifteen changes from your list".
