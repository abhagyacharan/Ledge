# What comes next

Updated 9 December 2026, the day after Ledge went public as version 1.0.0. The plan written on 13 November (automatic updates, a glass look, smarter search, a phone app, open source) is out of date: the glass look was tried and dropped, the phone app became the installable web app (Phase 13), and Ledge went public on Oracle's free cloud server instead of staying on the home server. This page says what is still open and what might come later.

## Still open (checks, not new features)

- **The end-to-end tests.** These are tests that drive a real browser through Ledge like a person would. They last passed in full on 11 November. Many screens changed since, so several tests need updating before they can run again. Until then, problems a person would see on those screens are only caught by hand.
- **Light mode.** Dark is the default, and recent screens were mostly checked in dark.
- **Phone checks.** Push reminders on a real Android phone and an installed iPhone (the Done, Snooze and Paid buttons, the morning and evening nudges).
- **Voice in other languages.** Hindi, Telugu and the others have not been tried with real speech yet, and the planned test set of real sentences was never made.
- **A practice restore on the server.** Backups are made and copied off the server every night; restoring one on the Oracle machine has not been practised yet.
- **Google's check of Ledge's name and logo.** The domain was proven to Google on 10 December; the request is sent again after a day.

## Might come later (each needs O's go-ahead)

- **Select many tasks at once** (the last unfinished "extra" from Phase 10).
- **Payments from outside India.** Prices in dollars ($3 a month, $29 a year) through a "merchant of record", a company that sells on your behalf abroad and handles foreign taxes. The options are written up in `playbook/skills/go-live/runbooks/payments-international.md`.
- **The rest of the money-first roadmap** (`docs/specs/money-first-roadmap.md`): reading bank SMS and statements, sharing into Ledge from other apps, net worth, a daily plan and habits, "on this day" and a weekly review in the journal, and a Play Store listing.
- **The Work page** (`docs/specs/work.md`): a daily briefing of real links about what you are working on. A written proposal only.
- **Smarter search** that matches by meaning, not just by words. On hold: one person's data is small enough that ordinary search works well.

## What the next project does differently

Building Ledge taught a lot, and the lessons are written down in [the retrospective](../retrospective.md). They were also turned into a reusable kit, `playbook/`, for the next app: draw every screen before building it, put the app on the real server and phone on day one, keep new ideas in a list instead of building them straight away, and make each lesson change the tools so it is not forgotten.
