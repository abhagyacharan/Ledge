# How the tests work

This page explains the automatic tests in plain words: where their data comes from, why they used to be slow, and how they were sped up.

## What a test is

A test is a small program that uses a piece of Ledge the way a person or another program would, then checks the result. If the result is wrong, the test fails and says what differed. Ledge has three kinds:

1. **Unit tests.** Check one small piece of logic with no database, for example "does 'Tomorrow' come out right on the day the clocks change?". Very fast.
2. **Integration tests.** Check the app's data code against a **real database**, for example "can person B see person A's tasks?". They are the main safety net.
3. **End-to-end tests.** A robot uses a real Chrome browser: it signs in, clicks, types and drags, like a person. Slowest, so there are only a few.

## Where the data comes from

- **Not your real data, and not random.** Every test builds the exact data it needs and nothing else, using fixed, readable values ("A's list", "Buy groceries", a title of exactly 500 characters).
- **Separate databases.** Unit and integration tests use a database named `ledge_test`. End-to-end tests use `ledge_e2e`. Your own `ledge` database is never touched. Each tool refuses to run unless the database name ends in `_test` or `_e2e`.
- **Wiped before every test.** Each integration test starts by deleting every user (and, with them, everything they own), so one test can never depend on another.
- **Random only where randomness is the point.** A random ID is used to check that a missing item is handled ("not found"), and counters give each task a unique sort code. Nothing else is random, so a failing test fails the same way every time.
- **The end-to-end demo data** comes from the same sample-data command you use yourself (`pnpm db:seed`), re-run before every end-to-end run. It includes a task due today with no time, so the "Today" test does not depend on what time you run it.

## Why they were slow, and what changed

Almost all the time went into **creating test users**. Signing up and signing in run the app's password protection, which is **deliberately slow** so that stolen passwords are hard to crack. Most tests made two users, and each user cost two slow steps (one to sign up, one to sign in), so every test paid four times before checking anything.

Fixes:

1. **Fast users.** Tests that only need "a user" now insert the user straight into the database and run the same start-up steps as sign-up (settings and Inbox). No password, so nothing slow. Only the sign-in and session tests still use the real, slow route, because that is exactly what they test.
2. **No loading the login system when it is not needed.** The fast-user helper deliberately does not load the login system's code, which was the next biggest cost when starting each test file.
3. **One shared worker.** All test files now run in the same background process, so code is loaded once instead of once per file. This is safe because test files already ran one at a time against one database.

Result: the suite went from about **52 seconds to about 15 seconds**, while growing from 179 to 237 tests.

## Running them

- `pnpm test`: unit and integration tests (needs the database: `pnpm db:up`).
- `pnpm test:e2e`: the browser tests. They start their own copy of the app on port 3100 with their own database, so they do not disturb the app you may have running. They use the Chrome already installed on this computer, so nothing is downloaded.
- Before work is called finished, `pnpm typecheck`, `pnpm lint` and `pnpm test` must all pass.

## The browser tests, 9 December 2026

For a while the browser tests had fallen behind the app: screens had changed (the side menu, Plans, the money sheet, the task details, the public site), but the robot scripts still looked for the old buttons and words. On 9 December 2026, 61 of them failed.

They were brought up to date in one go. The rule was: change a test only to match how the app looks now, never to make a check weaker. Where a failing test showed a real fault in the app, the app was fixed instead. The faults it found:

- After switching between Expense, Income and the other kinds in the money sheet, the cursor was lost instead of going to the amount.
- The `e` shortcut no longer put the cursor in a task's title.
- In All tasks, ticking a repeating task left it looking ticked after it had moved to its next date.
- The `j`, `k`, `x` and `e` keys did nothing on the All tasks table.
- The Expense Tracker's side menu forgot the chosen month when you moved between its pages.
- Some buttons' names for screen readers left out words you can see on them (the Sort chip, the task's date, repeat and reminder).
- Opening the Sort menu hid the whole page from screen readers while the button kept the focus.
- The orange "Beta" tag was too faint to read in light mode.
- On a phone, several buttons were smaller than 44 pixels (priority, mood, Mark paid, the eye button, the switches and others).

Two small changes help the tests themselves: the test copy of the app hides the Next.js developer button, which sat on top of the round + button; and the light-mode checks now choose light in the app itself, because Ledge opens in dark mode unless you change it.

The result of one full run on both sizes (computer and phone): 170 passed, 1 skipped, 3 failed. Two of the failures pass every time on their own and only trip when the whole run makes the test copy of the app slow; the automatic checks on GitHub try a failed test once more for that reason. The third is a real choice for you: the Journal's row of 14 dots is too small to tap on a phone by Ledge's 44-pixel rule.
