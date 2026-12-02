# Claude Design prompt: public site redesign (everything Ledge does now)

Paste everything below the line into the Claude Design chat that made the Ledge site (`ledge-site-1.html` and `ledge-site-2.html`; the Plans update in `site-plans.md` was designed there but never built). It asks for a restructure of that canvas, keeping its look. Once the design is final, it gets built into `src/modules/site/` and new real screenshots are taken from the app.

---

Ledge has grown a lot since you designed its public page. The live page still describes the first version: tasks, expenses and a journal. Since then Ledge gained Plans, a much deeper money side, reminders on your phone, voice in eleven languages, a year-in-review, and Free and Premium plans. More is coming. Please **restructure the site** so it can hold all of this without becoming an endless scroll, and so every section pushes the visitor towards one action: **try Ledge** (the "Open Ledge" / "Start free" button, which goes to sign up or sign in).

Keep the visual language you made: light only, the warm off-white background, one orange accent, the "Ledge." wordmark with the orange full stop, Bricolage Grotesque for headlines, Geist for body text, IBM Plex Mono for money, dates and small labels, line icons only (no colour emoji), the dark "How it works" and "Capture" panels, calm motion that respects reduced motion. Copy stays short, plain and in sentence case, in the same voice as "Your life is in four places. None of them talk."

## 1. The nav: no pill

Remove the floating pill around the nav.

- The wordmark sits on the left and **Sign in** (plus a small orange **Start free** button) on the right.
- The section links float in between as plain text, with no border, no rounded box and no filled background around the group.
- At the top of the page the bar is fully transparent. Once the page scrolls, keep it legible without bringing a box back: a full-width, very light background blur with no border, or a hairline under the bar only. Show me both and recommend one.
- It can still hide on scroll down and return on scroll up.
- New links, matching the new sections below: **Product · Capture · Pricing · FAQ**. Keep about 4 links; Terms, Privacy and the rest live in the footer.
- On phones: the wordmark and Sign in only, plus a simple menu button that opens the links in a full-width sheet.

## 2. The problem with the current structure (what to fix)

Today the page gives each idea its own full-height section with its own demo. That worked with three features; with fifteen it would be ten screens long, and the strongest ideas get buried. So:

- **One deep, interactive tour instead of a section per feature.** The three pillars get a rich tabbed tour; everything else goes into a compact grid.
- **Keep the two moments that make people smile:** the voice and quick-add demo (it uses the real parser) and the Before/With switch. Those are Ledge's personality.
- **Aim for about 8 desktop screens in total.** Every section should end with, or sit next to, a way to start.

## 3. New page order

1. **Hero.** Headline, one-line lead, **Start free** (primary) and **See how it works** (scrolls to the tour), the small line "Free to start. Works in your browser, installs on your phone." On the right, the phone with a real screenshot (Home: greeting, task sentence, the money row "₹5,258 left · ₹175 a day until 31 Dec", journal and plans hints). Keep at most two floating callouts, now from the newer features: "Safe to spend · ₹175 a day until salary" and "Reminder · Pay rent · Done / Snooze".
   - Offer 2 or 3 headline options. The current one is about tasks, money and journal; the new one should cover "your whole day and your money in one private place" without listing features.

2. **The problem: Before / With.** Keep the switch and its copy, with four Before cards so "four places" is finally true:
   - a to-do app;
   - a spreadsheet of expenses;
   - a notes app with a journal nobody opens;
   - a goal living nowhere ("Notes app · 'learn freelancing' · last opened in March").

   The With side gets matching lines, including "Start freelancing · 4 of 18 · next: Write your pitch" and "₹175 a day until salary".

3. **The product tour (new, the heart of the page).** A dark panel with three tabs, **Tasks & Plans · Money · Journal**. Each tab shows:
   - a large real screenshot (phone, or laptop on wide screens), with a placeholder at the right size;
   - a headline and one line;
   - 4 to 6 short points with line icons.

   Tabs switch with a short crossfade and can autoplay slowly until the visitor touches them. On phones the tabs become a horizontal segmented control above the screenshot. The content is in §4. End the panel with **Start free**.

4. **Capture: "Say it. Or type it."** Keep the voice and type demo as it is, and add:
   - a line under it: "Speak in English, Hindi, Telugu, Tamil and seven more languages."
   - the vitamin D example from the Plans brief ("Take vitamin D3 every day from today" → New task, General · Today · Every day → Add 1 → "Added 1 task").

5. **Everything else (new, compact bento grid).** 8 to 10 small cards, each with an icon, a title and one line. Some cards are bigger, with a tiny visual (for example the Wrapped share card, or a reminder notification). Content is in §4, "Everywhere".

6. **Coming soon (new).** A slim section, not a big one: "What's next". Two groups, **Next up** (Sprint 3) and **After that** (Sprint 4). Each item is a small muted card with a "Coming soon" tag, no screenshots and no dates. Content is in §5. It should feel honest and alive, not like a promise of dates.

7. **Pricing (new on the home page).** Two cards side by side, matching the existing `/pricing` page, plus a link to it.
   - **Free · ₹0 · always:** everything in Ledge; 3 AI plans a month; 30 voice captures a month. Button: **Start free**.
   - **Premium · ₹89 a month:** everything in Free; no monthly cap on AI plans or voice captures; a fair-use guard of 30 AI requests a day. Line: "Upgrade any time in Settings."
   - Under the cards: "Cancel any time. Payments by Razorpay; your card and UPI details never reach Ledge."

8. **Private by design (small trust strip).** Three or four points with icons:
   - your data is yours and never sold or shown to anyone;
   - export everything (JSON, CSV, PDF);
   - delete your account and everything goes;
   - nightly backups;
   - AI only when you use it, and nothing is saved until you check it.

   No claim of encryption beyond this.

9. **FAQ.** Keep the accordion. The full list is in §6.

10. **Final call to action band.** One big line ("Your day, your money, your words. One place." or better options from you) and **Start free**.

11. **Footer.**
    - Wordmark and tagline.
    - Columns: **Product** (Tour, Capture, Pricing, What's next), **Legal** (Terms, Privacy, Refunds), **Ledge** (Contact, GitHub, Sign in).
    - "Built by Bhagya Charan Aela" with a link to the portfolio.
    - © line.
    - The legal pages exist at `/terms`, `/privacy`, `/refunds`, `/contact` and `/pricing`. Design the footer so these links are clearly visible; payment providers check for them.

## 4. What Ledge does today (every claim must stay true to this)

### Tasks & Plans

- **Quick add that understands you:** "pay rent tomorrow 5pm #home p1" fills the date, time, list and priority, shown as removable chips.
- **Clear views:** Overview, Today (overdue first), Upcoming (14 days), lists with progress, subtasks, priorities.
- **Repeats and routines:** daily, weekly, monthly, "every N days", with an optional end date. Frequent repeats sit in a Repeating card ("2 of 3 done").
- **Reminders on your phone, even with Ledge closed:** Done and Snooze right in the notification, quiet hours, and a morning nudge for tasks with a date but no time.
- **Plans:**
  - Type a goal in your own words. Ledge asks a few questions, then makes phases, dated tasks with how-to notes, subtasks and time estimates, one practice routine, milestones and resources.
  - You review it card by card. Nothing is added until you tap **Add plan**, and one Undo takes it all back.
  - It tracks progress with "Next: …".
  - Sample: "Start freelancing", 1 month, 30 min a day, 4 of 18 done, next "Write your pitch".
- **Fast everywhere:** Ctrl K jumps to anything and searches tasks and money together; keyboard shortcuts; Undo on every delete; Trash keeps things for 30 days.

### Money

- **One tracker modelled on a real budgeting sheet:** Summary, Income, EMIs & loans, Expenses, Investments, by month or year, with a cash-flow chart and the expense breakdown.
- **Safe to spend until salary:**
  - Set a monthly budget and Ledge shows "₹5,258 left · ₹175 a day until 31 Dec".
  - EMIs and bills still due are taken off first.
  - It can count from payday to payday (salary cycle) instead of calendar months.
- **Repeating money and a subscription finder:**
  - Rent, salary and Netflix repeat on their day and wait for your tick.
  - Ledge spots repeats ("Spotify, ₹119 around the 5th, three months running") and shows the yearly total of your subscriptions.
- **Bill and EMI reminders:** on the morning a payment is due, with **Paid** (logs it) and **Snooze**.
- **It learns:** change "Swiggy" to Food and Want once, and Ledge fills that in next time.
- **Made for rupees:** lakh grouping (₹1,23,456), Need versus Want, PDF reports (expense breakdown and cash flow).

### Journal

- **One private page per day,** with the day's facts already there (tasks done, money spent), an optional mood and a day picker.
- **Optional PIN lock.**

### Everywhere (the bento grid)

- **Voice capture:** hold + to speak tasks, expenses, EMIs and lists, in 11 languages. You check the cards before anything is saved; the audio is never stored.
- **Ledge Wrapped:** your year as a story (tasks done, busiest month, longest streak, savings rate, top categories, journal days, moods), ending with a share card that shows no amounts unless you turn them on.
- **Home:** one calm screen with a greeting, what's due, money left and today's journal.
- **Installs like an app:** add Ledge to your phone's home screen. It opens full screen and has an offline page. iPhone reminders need it on the Home Screen (iOS 16.4+).
- **Light and dark:** follows your phone.
- **Sign in with email or Google.**
- **Your data, your exit:** export everything; delete your account in Settings.
- **Undo and Trash:** nothing is lost by one wrong tap.

## 5. Coming soon (label every item "Coming soon"; no dates)

**Next up**

- **Bank SMS to Ledge:** forward bank and UPI messages; Ledge reads the amount, payee and date and puts a card in a To review pile. Nothing is saved until you confirm, and the same payment never counts twice.
- **Share into Ledge:** on Android, share any message or text straight into Ledge.
- **Statement import:** drop a bank statement (CSV or Excel); Ledge maps the columns and skips what's already there.

**After that**

- **Net worth:** investments and balances minus what's left on your loans, month by month.
- **Daily plan:** a short "Plan today" in the morning and "Close the day" in the evening.
- **Habits:** streaks, "4 of 7 this week" and a heatmap of your year.
- **On This Day:** your journal page from a month and a year ago.
- **Weekly review:** every Sunday, your week in tasks, routines, money and moods, with space to write.

## 6. FAQ (replace the current list)

- **Who is Ledge for?** Anyone who wants their tasks, money and journal in one private place and opens it many times a day. It's built for one person, not a team.
- **Is it free?** Yes. Everything in Ledge is free. The two AI features have monthly limits on Free (3 plans, 30 voice captures); Premium at ₹89 a month removes them.
- **Who can see my data?** Your tasks, money and journal are private to your account. They're never sold or shown to anyone. See the Privacy page for exactly what is stored and where.
- **Does the AI see my words?** Only when you use voice capture or Plans. What you say or type, with a little context, is sent to Groq to be understood. Ledge saves only what you choose to add.
- **Does voice capture listen all the time?** No. It listens only while you hold the + button, and the audio is never stored.
- **Will it remind me on my phone?** Yes, with notifications even when Ledge is closed, on Android and on desktop. On iPhone, add Ledge to your Home Screen first.
- **What if I delete something by mistake?** Every delete shows Undo for 6 seconds, and Trash keeps things for 30 days.
- **Can I get my data out?** All of it: JSON, CSV and PDF reports. You can also delete your account and everything with it.
- **Can I cancel Premium?** Any time, from Settings. Premium lasts until the end of the month you paid for. See Refunds for the details.

## 7. Screenshots and sizes

The app pictures must be real screenshots, taken from the app after your design is final, so draw clearly labelled placeholders at the exact sizes and frames you want. List them for me:

- each tab of the tour (phone and laptop);
- the hero phone;
- any bento visuals;
- light-mode app shots only, unless a section is dark and needs a dark shot.

## 8. Layouts and motion

- Breakpoints as today: 1080, 900, 720 and 600px.
- Design every new section at desktop (1440) and phone (390). No horizontal scroll; tap targets at least 44px.
- Motion stays quiet: scroll reveals, the tour's crossfade, the voice demo. With reduced motion, show the final state of every demo.
- Keep it fast: no video, no heavy effects.

## Don't

- Don't invent features, numbers, testimonials, user counts or logos of companies.
- Don't show dates for coming-soon items.
- Don't claim end-to-end encryption, bank connections, or that the AI acts on its own.
- Don't bring back the pill nav or add a dark theme for the site.

## Deliver

- The full page at desktop and phone width.
- The nav at the top of the page and after scrolling (both options from §1).
- A short note listing each section, its copy, and the screenshot placeholders with their sizes.
