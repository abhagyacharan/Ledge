# Glossary

Plain meanings of words that appear in this project. Terms are in alphabetical order. New words are added whenever they first appear in a phase write-up.

**Accessibility audit.** An automatic inspection of each screen against the international rules (WCAG) for contrast, names for screen readers, structure and more.

**Accessible.** Usable by everyone, including people who use only a keyboard or a screen reader, or who have trouble seeing low-contrast text.

**Agent (subagent).** A helper copy of Claude that a Claude session starts for one piece of work. It begins with an empty memory, knows only the project notes (CLAUDE.md) and the written brief it is given, does the piece, and reports back. Ledge has two: the implementer, which writes code, and the reviewer, which checks it (docs/guides/agentic-workflow.md).

**API.** A doorway that programs use to talk to each other. A web address that returns data instead of a page.

**App Router.** The way Next.js decides which page to show for which web address, based on how folders are arranged.

**Archive.** Putting a list away without deleting it. Archived lists leave the side menu and can be brought back from Settings.

**Autosave.** Saving a change automatically, without a Save button. In Ledge, text saves when you click away; choices save when you make them.

**Backup.** A saved copy of the database, kept so you can recover from a disaster.

**Bento grid.** A grid of boxes of different sizes fitted together, like a Japanese lunch box. The public page uses one to show ten small features.

**Better Auth.** The ready-made login system used for sign-in, sign-up, and sessions.

**Bottom sheet.** A panel that slides up from the bottom of a phone screen, used here for the add and edit form. You can drag it down to close it.

**Briefing (Work page).** A short daily list of links about a topic you chose, with a line about each. A proposal only (`docs/specs/work.md`); not built.

**Build.** Turning the code into the finished, optimised version that actually runs for daily use.

**Cascade.** When deleting one record automatically deletes the records that depend on it, for example deleting a list deletes its tasks.

**Check constraint.** A rule built into a database table that rejects bad values, for example a priority above 3.

**CI/CD.** Short for "continuous integration and continuous delivery". Automatic checks run on every change you save to GitHub, and, if they pass, the change is put on the server without you typing anything. The checking half is set up (2026-11-23): GitHub runs the type check, lint, format check and all tests on every change and pull request. Putting changes on the server automatically is not set up yet.

**Cloudflare Tunnel.** A way to reach your home server from the internet without opening any door on your router. Your server connects out to Cloudflare, and Cloudflare passes visitors down that connection, with HTTPS included.

**Collation.** The rule a database uses to decide alphabetical order, for example whether capital letters count the same as small ones.

**Chip.** A small rounded button with a word on it, used for quick choices (a category, a payment method) or filters. A filled black chip is the chosen one.

**Command palette.** A search box that pops up (Ctrl+K or `/`) to jump to any view, list or tag, or to run an action, without using the menu.

**Commit.** A saved snapshot of the project in git, with a short note about what changed.

**Composite foreign key.** A link between two records that must match on two things at once. Ledge uses it so a task can only be linked to a list owned by the same person.

**Container.** A sealed box in which a program runs, so it cannot interfere with the rest of the computer. Made by Docker.

**Content Security Policy (CSP).** A set of instructions a website gives the browser about what it may load, for example "only things from this site, never inside another site's frame". It limits the damage if an attacker slips something into a page.

**Contrast.** How different the colour of text is from its background. Too little makes text hard to read, especially for people with low vision.

**Cookie.** A small piece of data a website stores in your browser, like a wristband that proves you are signed in.

**Day facts (journal).** The short lines at the top of a journal page ("4 done", "No-spend day"), worked out by Ledge from that day's tasks and money. They are plain counts and sums, not AI.

**Demo user.** The made-up account created by the seed command so every screen has something to show.

**Dependency.** An outside tool or library the app relies on instead of writing it from scratch.

**Design tokens.** A single list of named colours, sizes and spacing that the whole app draws from, so the look can be changed in one place.

**Detail drawer.** The panel that slides in from the side (full screen on a phone) when you open a task, to see and change everything about it.

**Display face.** The typeface used for big titles and big numbers. Ledge uses Bricolage Grotesque for these and a plainer face for ordinary text.

**Dither.** A picture made only of dots in a grid, where the size and spacing of the dots make the shading. The public site uses slow-moving orange dither patterns behind the hero phone and in the dark panels.

**Docker / Docker Compose.** A tool for running programs in containers, and a file format for describing which containers to run together.

**Double rule.** Two thin lines drawn under a final total, the accountant's way of saying "this is the bottom line". Ledge uses it under net savings and totals, and in its logo.

**Drag handle.** The grip (six dots) on the left of a task. You grab it to move the task, with a mouse, a finger or the keyboard.

**Drizzle.** The translator that lets the app read and write the database safely in code.

**EMI.** "Equated monthly instalment": the fixed amount you pay each month towards a loan. In Ledge's expense tracker, "EMIs & loans" also covers credit card bills and other debt payments.

**Embedding.** A list of numbers that a language model makes from a piece of text to capture its meaning. Texts that mean similar things get similar numbers. Needed for vector search; not used in Ledge yet.

**End-to-end test (e2e).** A robot that uses a real browser and clicks through the app the way a person would.

**Environment variable.** A setting kept outside the code (for example a secret or an address), so the same code can run in different places. Stored in the `.env` file.

**ESLint.** A tool that scans code for risky or sloppy patterns.

**Favicon.** The tiny icon in a browser tab, next to the page title. Ledge's turns light when the browser is in dark mode.

**Filter.** Hiding tasks that do not match your choice, for example only tasks with the tag "bills".

**Floating date and time.** A date or time stored without a time zone, read in the owner's time zone. Avoids daylight-saving mistakes.

**Focus ring.** The visible outline around the control that currently has the keyboard cursor, so you can see where you are when using Tab.

**Foreign key.** A link from one record to another, for example from a task to its list. The database refuses links to things that do not exist.

**Fractional index.** A short piece of text used to keep items in order. A new item dropped between two others gets text that sorts between them, so nothing else has to be renumbered.

**Full-text search.** Searching for words inside text, including word forms, rather than matching exact letters.

**Git / GitHub.** Git remembers every version of the project. GitHub is a website that stores a copy online.

**Glassmorphism (liquid glass).** A look where panels resemble frosted glass: slightly see-through, with what is behind them blurred. "Liquid glass" is Apple's name for its newest version. Tried in Ledge on 13 November 2026 and not kept.

**Goal.** In Ledge, a list that has a target date. The list heading shows how many days are left.

**Group by.** Splitting a list into headed blocks, for example by priority or by due date.

**Hashing.** Scrambling a password in a one-way process so that the original cannot be recovered from the stored result.

**Health check.** A small address (`/api/health`) that says "ok" only if the app can really reach its database. Docker and you use it to tell whether Ledge is working.

**HttpOnly.** A cookie rule: scripts on a web page are not allowed to read the cookie.

**HTTPS.** The encrypted version of web traffic. Needed for the "Secure" cookie rule. It shows as a padlock in the browser.

**Image (Docker).** The finished, packaged copy of a program that Docker starts containers from. Ledge's image is built from the Dockerfile.

**Inbox.** The old name of the default list. Since 2026-11-11 it is called **General**, and the Tasks Overview took its place in the menu.

**General.** The list every account has from the start. New tasks land here unless you choose another list. It cannot be deleted.

**Orchestrator.** The Claude session that runs the agentic workflow: it plans a feature, splits it into work packages, hands them to agents, checks what they send back, and writes the documents and the pull request.

**Overview (Tasks).** The first Tasks page: how many tasks are due today, late, coming up and done this week, plus today's tasks, what is coming, and each list's progress.

**Index (database).** A shortcut the database keeps so it can find records quickly, like an index at the back of a book.

**Integration test.** A test that checks several pieces working together, here including a real database.

**Invested.** Money you put into something that should grow (a fund, shares, a deposit, gold). Ledge counts it separately from spending, so it does not reduce your savings rate.

**Journal.** The private diary part of Ledge: one page per day, with that day's facts at the top, an optional mood and your own words. Added in Phase 11.

**Keyboard shortcut.** A key or key combination that does something without the mouse, such as `q` for quick add.

**Lint.** Running ESLint.

**Lockup.** A logo's symbol and its name placed together in fixed positions, as one picture.

**Localhost.** The name for "this very computer". `http://localhost:3000` is the app running on your own computer.

**Maskable icon.** An app icon drawn as a plain square with the picture well inside it, because phones cut their own shape (a circle, a rounded square) out of it.

**Migration.** A small numbered file describing one change to the database's structure. Running all of them in order builds the database from nothing.

**Module list (registry).** The single file listing all modules, from which the side menu is built.

**Module.** One self-contained part of the app, such as tasks or expenses.

**Need or want.** An optional label on an expense: was it something you needed, or something you wanted? The journal uses it to show how much of a day went on wants.

**Net savings.** Money in, minus EMIs and loans, minus living expenses, for the period you are looking at.

**Next.js.** The toolkit used to build the app's pages and server side.

**OAuth.** The standard behind "Continue with Google": Google confirms who you are and tells Ledge your name and email, so you need no separate Ledge password. Ledge never sees your Google password.

**Off-site backup.** A copy of your backups kept somewhere other than the server (a cloud drive, another computer, a second disk), so one disaster cannot destroy both the data and its backup.

**Optimistic update.** Showing the result of your action instantly, before the server confirms it, and quietly undoing it if the server says no.

**Overdue.** A task whose due date has passed, or whose due time today has passed. Shown with an icon, red text and the word "Overdue".

**Paise.** One hundredth of a rupee. Ledge stores every amount as a whole number of paise (₹28,000.00 is 2800000) so money never suffers the tiny rounding mistakes that decimals cause.

**Password minimum.** The shortest password allowed. In Ledge it is 10 characters.

**PDF.** A document file that looks the same on every computer and phone and prints well. Ledge can save two expense reports as PDFs.

**Period picker.** The arrows and menus under the expense tabs that choose which month, or which whole year, you are looking at. The choice is kept in the web address.

**Phase.** One numbered stage of the build plan.

**Playwright.** The tool that runs end-to-end tests.

**PostgreSQL (Postgres).** The database, the organised filing cabinet for all your information.

**Prettier.** A tool that tidies the layout of code so it is consistent.

**Proxy.** The quick doorman at the front of the app. In Ledge it only checks that a login wristband exists.

**Pull request.** A proposed change on GitHub, kept on its own branch until someone accepts ("merges") it into main. The automatic checks run on it first, so problems show before the change goes in.

**Purge (clean-up).** Erasing items that have been in the Trash longer than 30 days.

**Quick add.** The round "+" button (or the `q` key) that opens a small box for adding tasks one after another.

**PWA (installable web app).** Short for "progressive web app". A website that you can add to your phone's home screen so it opens full screen with its own icon, like an app, while staying the same website. Planned; not built yet.

**Plans (planner).** The Plans module: you describe a goal, answer a few questions, and Ledge's AI drafts a plan of dated tasks in phases for you to keep or cut before anything is saved. Each plan keeps its own page and history.

**Radix.** A set of building blocks for interface parts such as menus and dialogs that work well with keyboards and screen readers.

**RAG.** Short for "retrieval-augmented generation". First find the pieces of your data that matter for a question, then give them to a language model so it can write an answer. Planned for search; not built yet.

**Rate limit.** A cap on how many attempts are allowed in a short time, to stop automated guessing.

**Reduced motion.** A setting on your computer or phone that asks apps not to animate. Ledge obeys it.

**requireUser().** A small helper run at the start of every private page and action. It confirms who you are, or sends you to Sign in.

**Resend.** The email service Ledge uses to send password-reset links. It needs a key and a domain you have proved is yours.

**Reset link.** The one-time web address in a Forgot password email. It works once, for 60 minutes, and opens the page where you choose a new password.

**Restore.** Putting a backup back, so the database matches how it was when the backup was taken. Anything saved after the backup is lost.

**Routine (tasks).** A task that repeats more than once a week, such as a daily skincare task. Today and Upcoming keep routines in their own Repeating card so they do not bury one-off tasks.

**Rollback.** Putting the screen back the way it was when a change that already appeared on screen could not be saved.

**Route (tunnel).** One line in a Cloudflare tunnel that sends visitors of one name (such as ledge.your-domain) to one program on the server. One tunnel can have many routes.

**Safe area.** The part of a phone screen that is not covered by the notch, the rounded corners or the home bar. Ledge keeps its buttons inside it.

**Salary cycle.** The days from one payday to the day before the next. Counting money this way keeps one salary and everything spent from it together, instead of splitting them across two calendar months. Optional in Ledge's Expense Tracker.

**SameSite = Lax.** A cookie rule: the browser does not attach the cookie to most requests started from other websites.

**Savings rate.** Net savings as a percentage of the money that came in. 47.4% means you kept about 47 paise of every rupee.

**Scaffold.** The starting skeleton of a project, with the tools and folders in place but little content.

**Screen reader.** Software that reads a screen aloud for people who cannot see it well. It relies on every control having a proper name.

**Section.** A heading inside a list that grouped tasks. Removed on 2026-11-11 to keep the app simple.

**Secure (cookie).** A cookie rule: only send the cookie over HTTPS.

**Seed data.** Sample records created on purpose so every screen can be tried out with something to show.

**Seed.** The command (`pnpm db:seed`) that fills the app with sample data for development.

**Selected task.** The task the keyboard cursor is on. It shows a ring around it, and keys such as `x` and `e` act on it.

**Server action.** A function that runs on the server when you do something in the page (such as adding a task).

**Session.** The server's record that you are signed in. Your cookie points to it.

**shadcn/ui.** A collection of ready-made interface parts (buttons, menus, and so on) that can be restyled.

**Skeleton (loading).** Grey placeholder bars shown while a page loads, shaped like the real content so nothing jumps.

**Soft delete.** Marking something as deleted without erasing it, so it can be restored from Trash.

**Sort.** Choosing the order tasks are shown in: your own manual order, due date, priority or newest first.

**Strict mode (TypeScript).** The most careful setting of TypeScript's mistake-catching.

**Subtask.** A small step under a task. Only one level is allowed. Ticking all subtasks does not tick the parent.

**Table.** One drawer in the database, holding one kind of thing, such as tasks.

**Tag.** A label you could stick on tasks, such as "bills". Removed on 2026-11-11; lists and priorities do the grouping now.

**Tab bar (bottom).** The bar along the bottom of a phone screen with the app's main parts (Home, Tasks, Expenses, Journal), like a native app. In Ledge it is a floating, rounded pill with the round + button beside it.

**Tailwind CSS.** The styling system used for colours, spacing and text sizes.

**Tap target.** The area you can press with a finger. It should be at least 44 pixels square so it is easy to hit.

**Test database.** A second, throwaway database used only by automated tests, so tests never touch your real data.

**Toast.** A short message that pops up briefly, for example "Added to Home", sometimes with an Undo button.

**Token.** The small pieces of text an AI model reads and writes, roughly three quarters of a word each. AI services charge by the number of tokens, which is how Ledge estimates what voice and plans cost.

**Transaction.** A group of database changes that either all happen or none do.

**Trash.** Where deleted tasks and lists wait before they are erased for good, so a mistake can be undone.

**Trigger.** A small rule stored in the database that runs automatically whenever something is added or changed, and can refuse the change.

**Type checking.** The mistake-finding pass that TypeScript performs on all the code.

**TypeScript.** The web language used for the code, with extra checks for mistakes.

**Undo.** A button in a toast that reverses what you just did, for a few seconds.

**UUID.** A long random identifier (like `3f2b8c1e-…`) used instead of 1, 2, 3, so IDs cannot be guessed.

**Verified email.** An email address the person has proved is theirs, here by opening a reset link. Google joins an existing account only when its email is verified.

**Validation.** Checking that information is acceptable (for example, that an email looks like an email) before using it.

**Vector search (vector database).** Search by meaning instead of spelling, by comparing embeddings. A vector database stores those embeddings. For Ledge the plan is the pgvector add-on inside the existing PostgreSQL database; not built yet.

**View.** One way of looking at your tasks, such as Today, Upcoming, All tasks, Completed, a list or a tag. Also the name of the button that opens the sort, group and filter panel.

**Vitest.** The tool that runs the small automatic tests.

**Web app manifest.** A small file that tells a phone what to call an app, which icons to use and how to open it when it is added to the home screen.

**Work package.** One piece of a feature, small enough for one agent: which files it may change, what to build, and how to tell it is done.

**Worker (tests).** A background process that runs tests. Reusing one worker for all test files saves start-up time.

**Worktree.** A second working copy of the same Git project in another folder, on its own branch. Agents working at the same time each get one, so they never edit the same files.

**Zod.** The tool that does validation, with the same rules used in the browser and on the server.

**Groq.** A company that runs AI models very fast. Ledge's voice capture sends your recording there to be turned into words, and the words there to be understood.

**Language model.** An AI that reads and writes sentences. In voice capture it turns what you said into a list of tasks and entries to add.

**Rate limit (voice).** A cap on how many voice requests one person can make: 20 a minute and 300 a day, so nothing can run up a bill by accident.

**Speech-to-text.** Turning a recording of someone speaking into written words.

**Structured output.** Asking an AI to answer in a strict, fixed format (like a form with set boxes) instead of free text, so the app can read the answer reliably.

**Transcript.** The written words of what was said in a recording.

**Whisper.** A speech-to-text model. Ledge uses the copy that Groq runs.

**Hash.** A scrambled fingerprint of a password or PIN. The app can check a typed PIN against it, but nobody can turn the hash back into the PIN.

**PIN.** A short number code. The journal uses a 4-digit one so only you can open it on a signed-in device.

**PWA (progressive web app).** A website that can be installed on a phone like an app: its own icon, full screen, no browser bars. Same code and same data as the website.

**Service worker.** A small script a phone keeps running in the background for a website. Ledge's only keeps fixed files and shows an offline page; it never stores your personal data.

**Manifest.** A small file that tells a phone a website's name, icon and colours when it is added to the home screen.

**Cache.** A stored copy of something so it loads faster next time. Ledge only caches files that hold no personal information.

- **User agent**: a short line every browser sends with each request, naming itself and the system it runs on ("Chrome on Windows"). Settings uses it to name your signed-in devices.
- **Crop**: cutting a picture down to the part you want. The crop sheet in Settings cuts a square from your photo before it is saved.

**Push notification.** A message a website or app sends to your phone or computer that pops up even when the app is closed. Ledge uses them for task reminders. The message travels through the phone maker's push service (Google, Apple or Mozilla), encrypted so that service cannot read it.

**Push subscription.** The private address a browser gives Ledge when you turn on reminders on that device. Ledge sends notifications to it. Each browser on each device has its own.

**VAPID keys.** A pair of keys (one public, one secret) that prove a push notification really comes from your Ledge server. You make them once with `pnpm push:keys` and put them in the server's settings.

**Quiet hours.** A time window (for example 11 pm to 7 am) when reminders wait instead of ringing; they arrive when the window ends.

**Snooze.** Asking a reminder to come back later. In Ledge it comes back after 10 minutes.

**age (encryption tool).** A small, well-known program that locks a file with a public key so only the matching private key can open it. Ledge's backups use it when `BACKUP_AGE_RECIPIENT` is set (Phase 18).

**Expected entry (unconfirmed).** A money entry Ledge adds by itself on the day a repeat is due. It is greyed out and left out of totals until you confirm it, because it may not have happened yet.

**Safe to spend.** Your budget for the month or salary cycle, minus what you have spent and the bills still to come before it ends, shown as what is left and how much that is per day.

**gitleaks.** A tool that scans the code and its history for passwords, API keys and tokens, so none is published by mistake.

- **Webhook:** a message one service sends to another when something happens, for example Razorpay telling Ledge "this person paid".
- **Subscription:** a payment that repeats every month until cancelled.
- **Email verification:** proving an email address is yours by clicking a link sent to it.
