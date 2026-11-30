# Claude Design prompt: public page update for Plans

Paste everything below the line into the Claude Design chat that made the Ledge site (`ledge-site-1.html` and `ledge-site-2.html`). It asks for changes to that canvas, not a new site. Once the design is final, it gets built into `src/modules/site/`.

---

Ledge has a new module, **Plans**, and the public page needs to show it. Please update the site design you made. Keep everything that isn't mentioned here exactly as it is.

## What changed since your canvas (so you design against the live page)

When your design was built, a few things moved. Please match the live version:

- **Light only.** The site has no dark theme.
- **The nav is a floating pill.** It hides on scroll down and comes back on scroll up. The wordmark is "Ledge." with the orange full stop. The links are The Problem · How It Works · Capture · FAQ.
- **The hero has two halves:**
  - the headline and buttons on the left;
  - a phone on the right showing a real app screenshot, with two floating callouts ("Quick add understood · Pay rent" and "In words, not just red · Overdue · 5 days").
- **Phone layout:**
  - the hero has no floating cards;
  - the Problem section is a Before/With switch;
  - How It Works is a timeline;
  - the voice demo is compact;
  - the footer is centred.
- **Breakpoints:** 1080, 900, 720 and 600px.
- **App pictures are real screenshots.** The mockups show real screenshots of the app, not drawn UI. New phone and laptop shots are taken from the app after the design is final, so draw placeholders at the right sizes.
- **The page order is:**
  1. Hero
  2. The problem
  3. How It Works ("One Friday in Ledge", dark panel)
  4. Capture ("Say it. Or type it.", dark, with the voice and type demo)
  5. Phone and laptop ("In your pocket. At your desk.", deep)
  6. FAQ
  7. Footer

## What Plans is (every claim on the page must stay true to this)

You type a goal in your own words, for example: "I want to start freelancing. I'm a beginner and people say it's more about sales than skills."

1. Ledge asks two quick basics: how long the plan should run (1 week to 3 months) and how much time you can give it (15 minutes a day to weekends only).
2. It asks 3 to 6 questions written for your goal, one per screen, as tap-to-answer choices, a 1 to 5 scale or a short answer. It may ask a few follow-ups.
3. It makes a plan:
   - **phases** (Week 1 · Your offer, Week 2 · Portfolio, Weeks 3–4 · Outreach);
   - **tasks**, each with a date, a priority, how-to notes, subtasks and a time estimate ("about 45 min");
   - **one repeating practice task**;
   - **milestones**;
   - **suggested resources**.
4. You review it card by card, keeping or cutting each task, and edit anything. Nothing is added until you tap **Add plan**, and one **Undo** takes it all back.
5. The plan lives on the **Plans** home with a progress ring and "Next: …". Its tasks are ordinary Ledge tasks, so they also show in Today and Upcoming.

**The AI:** Plans uses AI (Groq) to read your goal and answers. It suggests; you decide. The page must never imply it adds things on its own, or that it knows you beyond what you told it.

**Sample data** (use it everywhere Plans appears):

- **Plan "Start freelancing":** 1 month, 30 min a day, 4 of 18 done, 24 days left. Next: "Write your pitch".
- **Tasks:**
  - "Pick one offer you can sell" (Mon 24 Nov, High, about 45 min, 2 subtasks);
  - "Set your starter prices";
  - "Build two sample sites" (3 subtasks);
  - "Send 3 pitches every weekday" (repeats every weekday until 21 Dec);
  - milestone "Land a first paid client" (Sun 21 Dec).
- **Questions:**
  - "What kind of websites?" (SaaS, E-commerce, Landing pages, Portfolios);
  - "How good are you at web design?" (1 Never tried … 5 For a living).

## Changes to design

**1. New section: Plans.**

- Placed after How It Works and before Capture.
- Light, so the page alternates dark, light, dark instead of two dark panels in a row.
- **Eyebrow:** "New · Plans".
- **Headline**, around: "Have a goal? Get a plan." Offer 2 or 3 alternatives in the same voice as "Your life is in four places. None of them talk."
- **Lead:** one or two sentences: describe it in your words, answer a few questions, get dated tasks you check before adding.
- **The heart of it is a scripted demo in four steps.** It plays like the voice demo: it starts when scrolled into view, can be stepped through, and has a replay. The steps are:
  1. The goal being typed into a large text area.
  2. A question card with tap chips, one chip getting chosen. Show "Question 2 of 5" in mono.
  3. The plan appearing: the phase chips, then three or four task cards sliding in (date, priority word and icon, "about 45 min", the repeat line on the practice task, the milestone with its flag).
  4. "Add plan" pressed, then the Plans home card with the progress ring filling to 4 of 18, and an "Added 18 tasks · Undo" toast.
- **Under the demo**, three short points with line icons (sentence case):
  - "Questions written for your goal";
  - "Dates, phases and time for each task";
  - "Nothing added until you say so".
- **Layouts:**
  - Desktop: the demo inside a phone or a laptop frame. Your call on which reads better; show both if unsure.
  - Phone: the steps stack, readable at 375px. No sideways scroll.
- **Motion:** quiet. Respect reduced motion: show the finished plan, no typing.

**2. Nav.** Add "Plans": The Problem · How It Works · Plans · Capture · FAQ. Show how five links fit in the pill at 1080 and 900, and what happens on phones.

**3. Hero copy.** Bring Plans into the lead sentence without making it long. For example: "Tasks, money, a daily journal and plans for your goals, all aware of each other." Offer two versions. The headline "One calm place to run your day." stays.

**4. The problem section.**

- **Add a fourth "Before" card,** so "four places" is finally true. A goal living nowhere, for example: "Notes app · 'learn freelancing' · last opened in March".
- **On the With Ledge side, add one matching line:** "Start freelancing · 4 of 18 · next: Write your pitch".
- **Phone:** the Before/With switch still works.

**5. Voice demo** (Capture section). Add a third example that shows repeats, now that voice understands them:

- **Said:** "Take vitamin D3 every day from today"
- **Card:** New task, "Take vitamin D3", with the fields General · Today · Every day.
- **Button:** "Add 1".
- **Toast:** "Added 1 task".

**6. Phone and laptop section.** Leave room for the new screenshots:

- the phone Home now has a Plans card;
- the laptop sidebar lists Plans after Journal.

No copy change unless you think one line should mention Plans.

**7. FAQ.** Add two questions, in the existing style (short and plain):

- **"How does the planner work?"** Answer: it asks a few questions about your goal, suggests dated tasks, and you keep, edit or cut each one before anything is added.
- **"Does the AI see my words?"** Answer: voice capture and Plans send what you say or type to Groq to be understood. Ledge saves only what you choose to add. Everything else stays private to your account.

## Don't

- Don't mention Google sign-in, task reminders, push notifications or installing the app. They're not live yet.
- Don't add pricing, testimonials, numbers of users, logos of companies, or any claim not listed above.
- Don't add a dark theme, glass, gradients beyond what the page already has, or illustrations. Use line icons only.
- Don't make the demo call anything live. It's scripted.

## Deliver

- The updated canvas with the new Plans section at desktop (1440) and phone (375).
- The changed parts at 900px if they change there.
- The demo's four steps as separate frames, so the timing and states can be built from them.
- The new copy in one list at the end, so it can go straight into `content.ts`.
