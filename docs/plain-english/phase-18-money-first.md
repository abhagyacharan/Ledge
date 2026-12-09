# Phase 18: Money first (sprint 1)

_Written 2 December 2026. Built on the branch `feat/money-first`; it reaches the live app only once you merge the pull request._

## What this is

On 1 December you compared Ledge with other apps (Naazhi, Lunatask, YNAB, Monarch, Axio, Day One). The one thing none of them does is keep your money, your tasks and your journal in one place. So you chose to go deep on money first. The full list, with the order and the open questions, is in `docs/specs/money-first-roadmap.md`. This phase is the first batch, built in one night as one pull request.

One rule applies to everything new: **one sentence or one number first, details only when you tap.** You like a lot of information; your sister found the app busy. New screens try to suit both of you. Existing screens were left alone, except the phone navigation and quick add.

## What was built

### 1. A new bar at the bottom of the phone

- The floating pill is gone. In its place is a plain bar fixed to the bottom of the screen, like Twitter's or Instagram's, with five tabs: **Home, Tasks, Money, Journal, Search**. Each is an icon with its name under it; the one you are on has a filled icon and a bold name.
- The round **+** now floats just above the bar on the right. It still does what it did: Log a transaction on money pages, Add a task elsewhere, hold to speak.
- Like before, the bar and + slide away while you scroll and come back when you stop. Tablets and laptops keep the sidebar.
- **Search** opens the same search box as the sidebar's Search row and Ctrl K (jump to a page, or press Enter to search everything). It slides up from the bottom, and when you tap the field and the keyboard opens, the box rides up so it sits just above the keyboard. Because Search is now a tab, Home only has the Trash and Settings tiles underneath.

### 2. Reminders that work the way you expected

You had set the morning time to 10:53 and got nothing. That was the old design: the morning time only applied to a task that already had a reminder chosen, and the "default reminder" only covered tasks with a time made after you changed it. The new rules:

- **A task with a date and a time** reminds you at that time, automatically, old tasks included. You can change it per task (10 minutes before, and so on) or turn it off.
- **A task with a date but no time** is grouped with the day's other such tasks into **one morning and one evening notification** while it is still open, for example "3 tasks for today: Pay rent, Call bank, +1". The times (09:00 and 20:00 to start) and an on/off switch are in Settings › Notifications. Quick add and the task drawer show this as "Morning and evening · default"; picking None turns it off for that task.
- **A task with no date** never reminds you.
- Tasks from earlier days do not nag. When the new rules switched on, reminders from before that moment were skipped, not all sent at once.
- If the server is down for a while (an update, a restart), a missed reminder is still sent up to 6 hours late, marked "Overdue since …".
- **Quick add** shows **Date, Time and Reminder** as buttons under the title, so you no longer have to open More options.
- **Voice:** saying "remind me 10 minutes before" adds that reminder; the review card shows it before anything is saved.
- **The notification itself:** the Ledge logo no longer shows twice (the big picture on the right is gone), and the small icon in the phone's top bar is now a white "L." that Android can draw, instead of a blank square. This needs a check on your phone.

### 3. Bill and EMI reminders

On the morning an EMI is due (and still not paid), or a repeating expense is expected, you get a notification such as "Bill due today · Netflix ₹649" with **Paid** and **Snooze 10 min**. Paid marks the EMI paid or confirms the expected entry. Salary and investments are not "bills", so they never get one. There is an on/off switch in Settings › Notifications.

### 4. Safe to spend until salary

- In Settings › Money you can set **one monthly budget** (or one per salary cycle, if you count money by salary cycle). It covers expenses and EMIs; money you invest is not counted as spending.
- The Summary then shows a card: **"₹8,400 left · about ₹600 a day for 14 days, until salary"**, a thin bar, and the words On track, Getting close (from 80%) or Over budget. Tap "How this is worked out" for the sums: the budget, what you spent, the EMIs you paid, and the bills still to come before payday (EMIs not yet paid, expected repeating entries).
- On Home, the Expense Tracker line changes from "₹4,600 spent in December" to the same safe-to-spend sentence, but only once a budget is set. No new card was added to Home.

### 5. Repeating money and the subscription finder

- When you add an income, expense or investment, a **Repeats monthly** switch makes it repeat on the same day every month (rent, salary, Netflix).
- On its day each month, Ledge adds the entry marked **Expected**: shown greyed out with a Confirm button. Expected entries are not counted in totals, reports, search or journal facts until you confirm them (or edit and save them, which confirms them too), because they might not have happened yet. Safe to spend counts them as still to come.
- A **Subscriptions** card on the Summary shows how many repeat and what they cost in a year; tap it to pause, change the amount or delete one.
- The **subscription finder** looks at the last four months. If the same name appears in three of them for about the same amount, it suggests, one at a time: "Spotify, ₹119 around the 5th, three months running. Make it repeat?" You can say yes or "Not a subscription".

### 6. Rules that learn

When you save an entry, Ledge remembers its category (and Need or Want) for that name. Next time you type "Swiggy", or say it to voice, the category is filled in for you. A rule always beats the AI's guess. Settings › Money lists what Ledge remembers, each with a Remove button.

### 7. Ledge Wrapped, your year in review

- A story of full-screen cards, one fact each, at `/wrapped`: your year in one line, tasks done and your busiest month, your longest routine streak, money in and out, your savings rate by month, top spending categories, need versus want, journal days and mood. Cards with nothing to show are skipped.
- Tap the right or left side (or swipe, or use the arrow keys) to move; the cross closes it.
- The last card is a **share card** you can save as a picture or share. Amounts are hidden unless you switch "Show amounts" on.
- **Where you find it:** a small card on Home from 20 December to 15 January ("Your 2026 in Ledge is ready"), which you can dismiss, and Settings › Reports and export › Year in review, any time, for every year with data.

### 8. Encrypted backups and a secret check

- If you put an `age` public key in the server's settings (`BACKUP_AGE_RECIPIENT`), every nightly backup is encrypted before it is written, so a copy in a cloud bucket or on a lost drive cannot be read. The private key stays off the server (in your password manager); restoring needs it. If you lose that key, the encrypted backups cannot be opened by anyone. Steps: `docs/guides/deploy.md` §9.2a.
- Without the key, backups work exactly as before.
- GitHub now checks every push for real secrets (API keys, tokens) with a tool called gitleaks, and fails the check if one is found, since the repository is public.

## How it was built

With the build-feature workflow: one Opus plan, seven packages built by Sonnet and Opus helpers (data, phone bar, reminders, Wrapped, budget, repeating money and rules, backups), each checked, then one Opus review of the whole branch. The review found one serious problem (a default reminder that had rung once started behaving like one you set yourself, so turning the default off would not have stopped it) and six smaller ones; all were fixed and tested again.

## Not done or not checked yet

- **Merging:** the work is in one pull request; nothing is live until you merge it and deploy.
- **On your phone:** the real notifications (the white badge, the logo shown once, Paid and Snooze, the morning and evening nudge).
- **Voice with the real Groq key** for "remind me … before"; it was tested with the built-in fake.
- **The share picture** (Save image and Share) and the swipe gesture were not tried by hand.
- **Backups:** encryption was tested with a stand-in database dump, not on the real server; you need to make a key and add it there.
- **gitleaks** runs for the first time on the pull request.
- **The automatic browser tests (e2e)** were updated for the new bar and quick add, and on 9 December 2026 they were brought up to date with the rest of the app and run in full (see "How the tests work").
- **Next, in your order:** moving Ledge to a cloud server, payments, SMS forwarding and statement import, Share into Ledge, net worth, the daily plan and habits, journal additions (On This Day, weekly review, end-to-end encryption), the Play Store listing.
