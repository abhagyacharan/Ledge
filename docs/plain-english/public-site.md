# The public site about Ledge

_First built on 21 November 2026. Rebuilt from your new design on 3 December 2026._

## What it is

Anyone who opens Ledge's web address without being signed in sees a **public page** that explains what Ledge is, with real pictures of the app. People who are signed in still go straight to their Home page, exactly as before.

The page lives at `/welcome`. When a signed-out visitor opens the plain address (`/`), Ledge quietly shows them the same page without changing the address. There is now a second public page, **Install** at `/install`, which shows how to put Ledge on a phone's home screen. Every other page of the app (Tasks, Money, Journal and so on) still sends a signed-out visitor to sign-in. The part of Ledge that decides this is called the proxy (`src/proxy.ts`); `/install` was added to its list of pages anyone may open.

## Where the design came from

You designed both pages in Claude Design (the canvas "Ledge site", finished on 2 December). The briefs that list every fact the pages may claim are `docs/design/prompts/site-redesign.md` and `docs/design/prompts/site-install.md`. The pages were then rebuilt by hand inside the app, so they are served from the same place and use the app's own fonts and logo. This rebuild **replaces** the earlier public page completely; nothing from the December update of the old page was kept (your choice, 2 December).

## The home page, from top to bottom

1. **The top bar.** The Ledge logo on the left. Plain text links in the middle (Product, Capture, Pricing, FAQ, Install), with no pill or box around them. Sign in and an orange Start free button on the right. At the very top the bar is see-through. Once you scroll, a thin line appears under it. Scroll down to read and it slides away; scroll up a little and it comes back. On a phone the links fold into a menu button that opens a sheet.
2. **The hero.** The headline "Your day and your money, in one _calm_ place." (the word "calm" in a slanted serif letter style), one line about what Ledge is, a See how it works button that glides down to the tour, and a How to install link. On the right, a phone showing the real Home screen, with two small cards beside it: a reminder notification ("Pay electricity bill" with Done and Snooze) and the safe-to-spend number. Behind the phone there is a soft orange pattern of dots (a "dither": a picture made only of dots in a grid) that moves slowly.
3. **The problem.** "Your life is in four places. None of them talk." A grey Before card (a to-do app full of overdue tasks, a spreadsheet nobody updates, an old notes journal, a goal in a note) next to a white With Ledge card (a journal page that already knows the day's tasks, money and plan). These two cards are drawings, not screenshots. On a phone a Before | With Ledge switch shows one card at a time.
4. **The product tour** (a dark panel). "Plan it. Pay it. _Write_ it down." Three tabs: **Tasks & Plans**, **Money** and **Journal**. Each tab shows a short list of what that part does, with a real laptop screenshot and a real phone screenshot. The tabs change by themselves every 7 seconds until you pick one; hovering pauses them. Arrow keys move between tabs.
5. **Say it. Or _type_ it.** (a dark panel). A pretend voice demo that plays the real voice flow on its own: the button fills, the words appear, cards show what Ledge understood, then Add with Undo. You can pick one of three example sentences. The **Type** tab uses the app's real quick-add reader, so typing "send invoice friday #freelance p1" shows exactly the chips the app would, and you can remove a chip. No microphone is used and nothing is sent anywhere.
6. **The small things, done _properly_.** A grid of ten cards (a "bento" grid: boxes of different sizes fitted together). Ledge Wrapped shows the real share picture from the app, with no amounts. The others are small drawings: voice in 11 languages, one calm Home, installs like an app (with a How to install link), light and dark, email or Google, your data and your exit, reminders even with Ledge closed, Undo and Trash, and Ctrl K.
7. **What's next.** "Being built _now_." Three cards marked Building now (bank SMS into Ledge, Share into Ledge, statement import) and five marked Coming soon (net worth, daily plan, habits, On This Day, weekly review). No dates anywhere, on purpose.
8. **Pricing.** Free (₹0, free forever) and Premium (₹89 a month, billed monthly). Free has 3 AI plans and 30 voice captures a month; Premium takes those caps off, with a fair-use limit of 30 AI requests a day. Your design had a Monthly / Yearly switch; it is left out because there is no yearly plan yet, and showing made-up yearly prices would not be true.
9. **Private by design.** Five short promises: your data is never sold, export everything, delete your account and everything goes, backed up every night, and AI only when you use it.
10. **FAQ.** Nine questions, one open at a time.
11. **The last call.** An orange band: "Start tonight. _Thank yourself tomorrow._" with Start now and How to install. It is joined to the footer below it.
12. **The footer** (dark). The Ledge logo drawn very large, sitting on the footer's line, with three columns of links beside it: Product (Tour, Capture, Pricing, What's next, Install on your phone), Legal (Terms, Privacy, Refunds) and Ledge (Contact, GitHub, Sign in). Under it: the small logo and "The everyday ledger.", "Built by Bhagya Charan Aela" (linking to your site) and "© 2026 Ledge".

## The Install page

- **Header.** "Ledge on your home screen. _Thirty_ seconds." No app store, same account, opens like an app.
- **Android / iPhone switch.** It picks iPhone if you are on an iPhone or iPad, Android otherwise, and remembers your choice in this browser if you switch (stored under the name `ledge-install-platform`).
- **The steps.** Five steps for each phone. On a laptop: a numbered list on the left ("Step 2 of 5" above it) and a large phone frame on the right; click a step, or scroll past it, and the phone changes. On a phone: the phone frame on top and one card per step under it, with dots, a Back button and Next, and you can swipe the phone sideways.
- **The pictures are placeholders for now.** Your design asked for real screenshots, taken on a real Android phone and a real iPhone. Until you send them, each step shows a plain card with the step's icon and name, so nobody mistakes it for a real screen. The orange ring that marks where to tap only appears once a real screenshot is in. To add them: save them in `public/site/install/` (iPhone 1179 × 2556 pixels, Android 1080 × 2400 pixels, light mode, any personal numbers blanked) and add each file's path as `src` on its step in `src/modules/site/content.ts`. The tap positions from your design are already there, written as a percentage across and down the picture.
- **You're in.** Three cards: turn on reminders, opens full screen, same account everywhere.
- **Trouble?** Four common problems, one open at a time.
- **The last call.** "Don't have an account yet?" with Start free and "Already signed up? Open Ledge".
- **The same footer** as the home page. Its section links go back to the home page.

## Things to know

- **Only the real logo.** Everywhere a logo appears it is the original Ledge logo from `public/brand/` (the L on the orange double line, and the word Ledge). Your design drew a few other marks: a letter-L tile in the notification cards and a Google "G" in the sign-in card. Those were replaced with the real app icon and a plain person icon.
- **Pages that come with going public.** The footer links to Terms, Privacy, Refunds and Contact, the pricing section links to the full pricing page, and Upgrade to Premium goes to Settings › Billing. Those pages come with the separate `feat/going-public` work (Sprint 2). Until that is merged they show "not found". The prices here must stay the same as in `src/config/legal.ts` on that branch.
- **Always light.** The pages are always shown in their light colours, even when your phone or the app is set to dark mode. The dark panels (the tour, the voice demo, Premium and the footer) are part of the design.
- **Movement.** Sections arrive with a short blur and fade the first time they scroll into view, then stay sharp. The dot patterns move slowly and only while on screen. If a visitor's device asks for less motion, nothing moves: every section shows its final state, the tour does not change by itself, the dot patterns are still and the tap ring does not pulse.
- **The phone layout is our own.** The phone version in your design stacked every desktop piece at full size, so the page ran to about 15 screens and some text touched the screen edge. You asked (3 December) for a better phone layout, with creative freedom. On phones now:
  - the hero phone is smaller and fades out at the bottom, with the reminder and safe-to-spend cards back on top of it;
  - each tour tab shows its words first, then a cropped phone picture that fades out;
  - the bento cards are plain tiles without their small drawings (too small to read), Wrapped sits beside its picture, and Reminders shows one notification;
  - the five "After that" items fold into one card with lines between them;
  - the footer links read left to right and the small logo is gone (the big one is enough);
  - on Install the phone frame is smaller, so the step card and its Next button show on the same screen.
    The fix for the text touching the edge also helps the tour on tablets and small laptops.
- **Screen sizes.** Both pages were checked at 1440, 1080, 900, 720, 600 and 390 pixels wide. Nothing scrolls sideways at any of them, and every button and link on a phone is at least 44 pixels tall or wide (big enough for a thumb).
- **The app pictures.** Every screenshot of the app was taken from the real app with the demo account by a script (`tests/e2e/site-shots.spec.ts`): Home, Plans, Money and Journal on a phone, the plan page, Money and Journal on a laptop, and the Wrapped share picture. The script sets a ₹35,000 budget so safe to spend shows. Run it before 5 pm India time, or the electricity bill in the demo shows as overdue. The numbers the page quotes next to the hero phone come from those screenshots, so update them in `src/modules/site/content.ts` whenever the screenshots are taken again.
- **All the words in one place.** Every sentence, link, price and FAQ answer lives in `src/modules/site/content.ts`, so wording can change without touching the layout.
- **From the sign-in page.** Sign-in and sign-up still have a "See what Ledge does" link to the public page.
- **Checked.** Automatic tests check that signed-out visitors see the page at `/`, that the tour tabs and the Type demo work, that both pages stay light and have no accessibility problems on a light or a dark device (checked with a tool called axe), that the FAQ opens one answer at a time, that the top bar hides and comes back, that the Install switch remembers your phone, and that on a phone nothing scrolls sideways, the menu works and the step cards move with Next and Back.
