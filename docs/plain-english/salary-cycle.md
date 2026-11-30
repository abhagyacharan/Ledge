# Salary cycle in the Expense Tracker (built 30 November 2026)

## The problem it solves

Your salary arrives near the end of the month, on the second-last working day. The Expense Tracker used to count money strictly by calendar month, from the 1st to the last day. That split one salary's spending across two months:

- November showed the November salary plus only three days of spending.
- December showed the rest of that spending, but no salary at all.

Neither month answered the question you actually care about: "how did this salary go?"

A **salary cycle** fixes that. It runs from one payday to the day before the next payday. Apps like CRED let you count money this way, and now Ledge does too.

## How to turn it on

It's optional. Nothing changes until you choose it.

1. **Open the period picker** on any Expense Tracker page (the pill with the month name) and choose **Salary cycle** at the top. Or go to **Settings › Money**.
2. **The first time, Ledge asks when your salary comes.** Pick one:
   - **Last working day** of the month;
   - **Second-last working day** (yours);
   - **A fixed date**, such as the 1st or the 25th.
3. **Check the preview.** While you choose, a small preview shows your next two cycles with their dates, for example "Dec cycle · 27 Nov – 29 Dec".
4. **Tap "Start counting by cycle".** The page switches straight away, without reloading.

To go back, choose **Month** in the same switch. Ledge remembers your payday, so turning cycles on again needs no setup.

## How Ledge works out the dates

- **Working days are Monday to Friday.** Ledge doesn't know bank holidays.
- **A fixed date that falls on a weekend moves to the Friday before,** because most employers pay early rather than late. There's one exception: if moving back would land in the previous month (a 1st on a Saturday, or a 2nd on a Sunday), it moves forward to the Monday instead. That way every payday stays in its own month.
- **Your logged salary wins.** If you log an income in the **Salary** category within a week of the expected payday, the cycle starts on the day it actually came. This covers a bank holiday, an early salary before a festival, or a late one. Logging that salary can move a few entries near the edge into the neighbouring cycle. That's on purpose.

## What a cycle is called

A cycle is named after the month that holds most of its days. A salary on 27 November pays for December, so 27 Nov – 29 Dec is the **December cycle**. A salary on the 1st starts that same month's cycle.

Every month always gets exactly one cycle. That's why the month grid and the arrows in the picker work just as before. The dates are always shown next to the name, so you never have to guess which days a cycle covers.

## What changes when cycles are on

- **Summary:** the totals, net savings, savings rate and "where it went" cover the cycle's dates. The comparison reads "vs last cycle".
- **Annual chart:** it becomes "Cash flow by salary cycle", with one bar per cycle.
- **Income, EMIs & loans, Expenses and Investments tabs:** they show the entries inside the cycle. An EMI still counts by its due date, so it belongs to the cycle that date falls in.
- **The period pill:** it reads "Dec cycle", with the dates underneath on a computer.
- **Home:** it says "₹4,600 spent this cycle".
- **PDF reports** from the Summary and from Settings name the cycle and its dates.
- **Links from Search, the Journal, Trash and Tasks** open the cycle that holds that entry's date.

The Journal's daily facts, Search results themselves, Trash and the data export work per day or per entry, so they don't change. The export now includes your Money settings.

## How it was built and checked

It was built with the agent workflow:

- **Data and date maths (wp1):** built by an Opus agent.
- **The pages and reports (wp2):** built by a Sonnet agent.
- **The switch, setup sheet and Settings › Money (wp3):** built by a Sonnet agent.
- **Review:** an Opus reviewer then checked the whole change. Its random test covered every payday rule, with random logged salaries, for every month from 2024 to 2030. It found no gaps, no overlaps and no month left without a cycle.
- **Fixes:** the reviewer found links that still opened calendar months, and a few smaller issues. Those were fixed before handing over.

**Checked in the test browser** at computer and phone size, in dark mode:

- the setup sheet and its preview (the spec's example dates exactly);
- switching both ways without a reload;
- the pill keeping its width;
- Settings › Money and its phone row;
- the Home line.

**Not checked yet:**

- light mode;
- a real phone;
- the browser end-to-end tests;
- how the PDF columns look with long cycle names.

You're trying it on your own computer before anything is committed.
