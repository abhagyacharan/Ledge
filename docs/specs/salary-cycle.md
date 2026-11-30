# Salary cycle (Expense Tracker)

> **Status:** Built 2026-11-30, merged (PR #8) · Phase 17 · Light mode and a real phone not yet checked

Status: **built, 2026-11-30** (branch `feat/salary-cycle`, not yet tried by O on local dev). O asked for it ("Salary cycle to be added…", parked in `docs/ideas.md` the same day) and to spec, plan and build it with the build-feature workflow. O approved every **Proposed** answer as written at stop point 1. Two rules were refined while building, with the reviewer's agreement: the weekend rule in §3 and the naming rule in §5 (both logged in `docs/decisions.md`).

## 1. The problem

O's salary arrives on the second-last working day of the month (27 Nov 2026, a Friday). The Expense Tracker counts money by calendar month, so one salary's spending is split over two months. November shows the November salary plus three days of spending from it. December shows the rest of that spending but no salary at all. Neither month answers "how did this salary go?".

A **salary cycle** runs from one payday to the day before the next. CRED and most budgeting apps let you count by it instead of by calendar month.

## 2. What it does

- **Optional.** Nothing changes until you choose it. Calendar months stay the default.
- **One switch for the whole Expense Tracker.** "Count by: Month · Salary cycle". The choice is saved on your account (`user_settings`), so every tab, the Home hint and the PDF reports follow it on every device.
- **You say when salary comes, once.** The setup asks for the payday rule. After that, each cycle starts on that day.
- **Your logged salary wins.** When you log an income in the **Salary** category near the expected payday, the cycle starts on the day it actually came. That covers bank holidays, early salary before a festival, and late salary.

## 3. Payday rules (Proposed)

| Rule                    | Example (Nov 2026) |
| ----------------------- | ------------------ |
| Last working day        | Mon 30 Nov         |
| Second-last working day | Fri 27 Nov         |
| A fixed date (1 to 31)  | "1st" → Mon 2 Nov  |

- **Working days are Monday to Friday.** Bank holidays aren't known (no holiday list). The logged salary corrects for them (§4).
- **A fixed date on a weekend moves to the Friday before** (most Indian employers pay early, not late). A date past the month's end becomes the last day (31 in February is 28 or 29), then the weekend rule applies.
- **Exception:** when moving back would leave the month, a weekend moves forward to Monday instead. That keeps every payday inside its own month. It covers the 1st and also a 2nd that falls on a Sunday (2 Aug 2026 becomes Mon 3 Aug, not Fri 31 Jul). _Refined while building: the first draft named only the 1st._

## 4. The cycle's real start: logged salary (Proposed)

For each month, the **expected payday** comes from the rule. If an income entry in the **Salary** category exists within **7 days either side** of the expected payday, the cycle starts on that entry's date instead. If there are several, the one closest to the expected payday wins, and the earlier one on a tie.

- Only `kind = income`, `category = "Salary"`, not in Trash.
- Logging, moving or deleting that salary can move entries near the edge into the neighbouring cycle. That's correct, and it's what O asked for ("start track from then").

## 5. Naming and dates (Proposed)

- **A cycle is named after the month that holds most of its days.** In code this is decided by the rule, so every month always gets exactly one cycle:
  - a fixed day from the 1st to the 15th: the cycle named for month M starts on M's payday;
  - a fixed day from the 16th to the 31st, and both working-day rules: it starts on the payday of the month before.
  - _Refined while building:_ the first draft said "the cycle that contains the 15th". That rule breaks when a weekend or a logged salary moves a payday across the 15th (a fixed 16th on a Sunday moves to Friday the 14th), giving one cycle two names or none. The reviewer's property test (every rule, random logged salaries, every month 2024 to 2030) found no gaps, overlaps or missing months with the rule above.
  - Salary on 27 Nov runs to 29 Dec, so it's the **December cycle** (the salary pays for December). Salary on the 1st runs 2 Nov to 30 Nov, so it's the **November cycle**.
  - Every month has exactly one cycle, so the existing month grid, arrows and URL (`?y=2026&m=12`) keep working unchanged.
- **Dates are always shown with the cycle,** so nobody wonders which days it covers: "December cycle · 27 Nov – 29 Dec".
- **The whole year** in cycle view runs from the January cycle's first day to the December cycle's last day. It's labelled "2026 · salary cycles".
- **The current cycle** is the one containing today. On 28 Nov that's the December cycle, so "Back to this cycle" and the default period point there.

## 6. What follows the switch (Proposed)

| Place                                                                | In cycle view                                                                                                             |
| -------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| Summary tiles, net savings, savings rate, "where it went"            | Totals for the cycle's dates                                                                                              |
| Comparison ("vs Oct")                                                | "vs last cycle"                                                                                                           |
| Annual cash flow chart and table                                     | One bar or row per cycle (still Jan to Dec, each the cycle named for that month). Title "Cash flow by salary cycle, 2026" |
| Income, EMIs & loans, Expenses, Investments tabs                     | Entries dated inside the cycle. EMIs still count by due date, so an EMI belongs to the cycle its due date falls in        |
| Period pill                                                          | "Dec cycle" with the dates under it in mono (phone: "Dec cycle" alone; the dates show in the popover)                     |
| Add a transaction: "View in …" after saving outside the shown period | Uses the cycle's dates                                                                                                    |
| Home's Expense Tracker hint                                          | "₹4,600 spent this cycle"                                                                                                 |
| PDF reports (breakdown, cash flow) from the Summary and Settings     | Follow the same view; the title names the cycle and its dates                                                             |
| Journal day facts, Search, Trash, export                             | Unchanged (they work per day or per entry). The JSON export includes the new settings                                     |

## 7. Screens and flow

**Period popover (phone and desktop).**

- At the top, a two-part switch, **Month · Salary cycle**. The selected half is a pill that slides across (Motion shared layout, 200ms, snap ease; it jumps without sliding when reduced motion is on).
- Below it, the year stepper and month grid as today. In cycle view, a mono line under the grid shows the selected cycle's dates.
- "Back to this month" becomes "Back to this cycle".
- **First switch to Salary cycle with no payday saved:** the popover closes and the **setup sheet** opens. Choosing the view never silently fails.

**Setup sheet** (the existing `Sheet`: bottom on phones, right side on desktop):

- **Title:** "When does your salary come?"
- **Three single-choice chips:**
  - Last working day;
  - Second-last working day;
  - A fixed date, which shows a 1 to 31 stepper.
- **A live preview** of the next two cycles: "Dec cycle · 27 Nov – 29 Dec", "Jan cycle · 30 Dec – 27 Jan". It updates as the choice changes and fades between values (150ms).
- **A help line:** "Weekends are skipped. When you log your salary under Income › Salary, the cycle starts on the day it actually came."
- **Buttons:** primary **Start counting by cycle**, and Cancel.
- **On save:** the setting is stored, the view switches, and the page refreshes in place. The figures roll to their new values (the Summary already uses NumberFlow), and no skeleton flashes.

**Settings › Money** (a new section in the App group, after Appearance & time):

- **Count money by:** Month · Salary cycle (the same switch).
- **Payday:** the same three chips and the stepper. Each saves on change, with the Settings "Saved" mark.
- **Turning cycles off** keeps the payday, so turning them on again needs no setup.
- **On the phone settings home,** the row's summary reads "By month" or "Salary cycle · 2nd-last working day".

**Smoothness rules** (O: "make sure the UX/UI flow is not disturbed… all animations are smooth"):

- The switch slides; nothing else in the popover moves when it changes.
- The period pill keeps its width while its label changes (`min-w`, tabular figures), so the header doesn't jump.
- Switching view or saving the setup refreshes the page in place (`router.refresh` inside a transition, with the existing optimistic period state). No full reload, no loading skeleton for a change that only re-adds numbers.
- The sheet uses the standard sheet motion. Its stepper and preview change without moving the layout.
- Every new control has a 44px tap target on phones, a visible focus ring, works with the keyboard, and keeps state in words ("Salary cycle" selected is ink-filled with its label, never colour alone).

## 8. Data

`user_settings` gets three columns (migration `0020_salary_cycle`):

- `money_view`: `'month' | 'cycle'`, not null, default `'month'`.
- `salary_payday`: `'last_working' | 'second_last_working' | 'fixed'`, nullable (null means never set up).
- `salary_day`: smallint, nullable, 1 to 31. Required when `salary_payday = 'fixed'`, null otherwise (CHECK).

Code treats `money_view = 'cycle'` with no `salary_payday` as month view, so the setting can never break the pages.

## 9. Code shape

- **`src/modules/expenses/salary-cycle.ts`:** pure and tested. It runs on the server and in the browser:
  - `expectedPayday(year, month, rule)`;
  - `payday(year, month, rule, salaryDates)`;
  - `cycleRange(year, month, rule, salaryDates)`;
  - `cycleYearRange`;
  - `cycleOfDate(date, …)` (which label month a date belongs to);
  - `bucketByCycle(dailyRows, year, …)`, which returns the same `MonthTotals[]` shape as `monthlyTotals`, so the existing summary maths is reused unchanged;
  - `cycleLabel`.
- **`src/modules/expenses/money-period.ts`** (server only): `loadMoneyPeriods(userId)` builds on `loadMoneyContext`. It returns the view, the cycle settings (rule, day, salary dates as plain data for client components) and helpers: `rangeFor(period)`, `labelFor(period)`, `monthTotalsFor(year)` (calendar `monthlyTotals` or cycle buckets) and `defaultPeriod`.
- **Two new data functions in `src/server/data/finance.ts`,** both taking `userId`:
  - `salaryDates(userId, from, to)`;
  - `dailyKindTotals(userId, range)`, which groups by date and kind.
- **Server actions** in a new `src/modules/expenses/cycle-actions.ts` (`guarded`, Zod, typed results):
  - `setMoneyViewAction`, which refuses `cycle` with no payday;
  - `saveSalaryPaydayAction`, which sets the payday and optionally the view in one call.

## 10. Not in this version (to `docs/ideas.md` if wanted)

- Bank holiday calendars.
- A different payday per month.
- Two salaries.
- A cycle view in the Journal.
- Budgets per cycle.

## Build plan

Order: wp1 alone in this checkout, then wp2 and wp3 in parallel in separate worktrees, then the review.

### wp1: data and cycle maths

- **Model:** opus (the payday, anchoring and naming rules are where bugs would hide)
- **Depends on:** none
- **Files:**
  - `src/server/db/schema/user-settings.ts`
  - `src/server/db/migrations/0020_*` and `meta/` (via `drizzle-kit generate`)
  - `src/server/data/settings.ts`
  - `src/server/data/finance.ts` (the two new functions only)
  - `src/server/data/export.ts`
  - `src/modules/expenses/salary-cycle.ts` and `salary-cycle.test.ts`
  - `src/modules/expenses/money-period.ts`
  - `src/modules/expenses/context.ts`
  - `src/modules/expenses/cycle-schema.ts`
  - `src/modules/expenses/cycle-actions.ts`
  - `tests/integration/salary-cycle.test.ts`
- **Do:** §3, §4, §5, §8 and §9.
- **Done when:**
  - Unit tests cover:
    - both working-day rules across weekends;
    - a fixed date on a weekend, on the 1st, and past the month's end (31 in February, including a leap year);
    - anchoring inside and outside ±7 days, and ties;
    - the 15th naming for early- and late-month paydays;
    - December into January across years;
    - the whole-year range;
    - `cycleOfDate` on both edges of a cycle;
    - `bucketByCycle` totals.
  - Integration tests cover:
    - another user's salary entries are never read;
    - trashed and non-Salary income is ignored;
    - the actions validate input, refuse a cycle with no payday, and keep the payday when switching back to month.
  - The migration applies to a fresh database.
  - `typecheck`, `lint` and `test` pass.
- **Out of scope:** any page or component.

### wp2: pages, totals and reports follow the view

- **Model:** sonnet
- **Depends on:** wp1
- **Files:**
  - `src/app/(app)/expenses/page.tsx`
  - `src/modules/expenses/components/entries-page.tsx`, `entries-view.tsx`, `entries-overview.tsx`, `summary-sum.tsx`, `summary-sections.tsx`, `summary-empty.tsx`, `cash-flow-card.tsx`, `transaction-launcher.tsx`
  - `src/modules/expenses/reports.ts`, `report-pdf.ts` (and its test)
  - `src/app/api/export/expense-breakdown/` and `cash-flow/` routes
  - `src/app/(app)/page.tsx` (the Home hint only)
- **Do:** the §6 table. Use `loadMoneyPeriods` everywhere a range, label or monthly totals are needed.
- **Done when:**
  - With cycle view on and a payday set, every place in §6 shows cycle totals and labels.
  - With month view, every screen and PDF is byte-for-byte what it was.
  - Existing tests pass, with new tests for the report titles.
- **Out of scope:**
  - The period control, the expenses nav and header, Settings, and any new component (wp3).
  - Anything in wp1's files.

### wp3: the switch, the setup sheet and Settings › Money

- **Model:** sonnet
- **Depends on:** wp1
- **Files:**
  - `src/modules/expenses/components/period-control.tsx`, `expenses-nav.tsx`, `expenses-header.tsx`
  - `src/app/(app)/expenses/layout.tsx`
  - New `src/modules/expenses/components/salary-cycle-sheet.tsx` and `count-by-switch.tsx`
  - New `src/app/(app)/settings/money/page.tsx` and `loading.tsx`
  - `src/modules/account/sections.ts`
  - New `src/modules/account/components/money-section.tsx`
  - The phone settings-home summary for the new row (`src/modules/account/settings-data.ts` and the home component, whichever builds the row summaries)
- **Do:** §7 exactly, including the smoothness rules.
- **Done when:**
  - The switch slides, and with reduced motion it jumps without sliding.
  - The first switch with no payday opens the setup sheet, and its preview matches `cycleRange`.
  - Saving switches the view in place with no reload.
  - The pill doesn't change width.
  - Settings › Money saves each change, and turning cycles off keeps the payday.
  - Keyboard use, focus rings and 44px targets all hold.
  - Desktop and phone, light and dark, look right.
  - `typecheck` and `lint` pass.
- **Out of scope:** pages and reports (wp2), and wp1's files.
