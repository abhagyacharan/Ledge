# Phase 19: getting Ledge ready for other people

**Status:** live since 10 December 2026. Ledge runs on Oracle's free cloud server, Razorpay approved the account, and a real ₹89 payment turned Premium on. Backups are copied off the server every night.

## What changed and why

- **Check your inbox.** Someone who signs up with an email must click a link sent to that address before they can sign in. This stops people signing up with an email that isn't theirs. Everyone who already had an account was marked as checked, so nobody is locked out.
- **Free and Premium.** Ledge is free. Two features cost money to run because they use an AI service (Groq): making plans and voice capture. On Free you get 3 plans and 30 voice captures each calendar month. Premium (₹89 a month, or ₹799 a year) removes those monthly caps; a daily guard of 30 AI requests stays, so nobody can run up a huge bill. These limits are only switched on when the server has Razorpay keys, and the owner's account never has them.
- **Paying with Razorpay.** Razorpay is an Indian payment company. You pay on Razorpay's own window, so card and UPI details never reach Ledge. Ledge only believes Razorpay itself: it checks a secret signature on every message and asks Razorpay for the current state, so nothing the browser sends can turn Premium on. You can cancel in Settings › Plan and billing; Premium lasts until the paid month or year ends. Cancelling stops Razorpay straight away, so you can never be charged again by mistake; Ledge itself remembers the date you paid up to and keeps you on Premium until then. Changed your mind? The same page has a big **Resume monthly** (or **Resume yearly**) button for the plan you had, and **Change plan** beside it to pick the other one. Either way the new subscription only starts on the day your paid time ends, so you never pay twice for the same days (Razorpay holds ₹5 for a moment to check your card, then gives it back). If Premium ends partway through a month, your Free allowance starts fresh that day instead of counting what you used on Premium. A small "Premium" tag beside your name shows when you are on Premium. For now Ledge charges in rupees only; prices in dollars for people outside India come later.
- **Public pages.** Pricing, Terms, Privacy, Refunds and Contact are open without signing in. Razorpay asks for these. Your name, city and contact email are filled in. On 9 December the pages were checked again: Privacy now names every outside service (Oracle Cloud, Cloudflare, Groq, Resend, Razorpay, Google sign-in, the push services), says some of them work outside India, keeps backups up to 8 weeks, and names who to write to with a complaint; Terms add that Ledge is for people 18 and over, that Indian law applies (courts in Hyderabad), and that price changes come with notice; Refunds explain resuming and how long a refund takes. They are plain-English drafts, not legal advice.
- **Owner view.** `/admin` shows the owner how many people use Ledge and what the AI costs, without showing anyone's tasks, money or journal. If the owner refunds someone (refunds are done on Razorpay's website, only for a charge made by mistake), an "End now" button on that person's row moves them to Free at once and stops their subscription, so they don't keep Premium they got their money back for.
- **Oracle guide.** `docs/guides/deploy-oracle.md` walks through putting Ledge on Oracle's free cloud server. Some facts in it are marked "(check)" because they could not be confirmed yet.

## Added after launch (9 December)

- **India only, said plainly.** Someone abroad still sees ₹89, because the price is the same for everyone. Razorpay, as set up here, takes Indian cards and UPI, so a foreign card would probably fail at checkout. The public page, /pricing and the Upgrade screen in Settings now say: "Premium is paid in Indian rupees, through Razorpay, for now from India only."
- **Asking for reminders.** The first time you open Home on a phone or computer that can show notifications, a small sheet slides up: "Get reminders on this device?" Tap Turn on and the phone asks its own question (allow notifications?). Tap Not now and Ledge stays quiet on that device for 30 days. Phones only show their permission question when you tap something, which is why Ledge asks first in its own words. An iPhone shows it only once Ledge is on the Home Screen.
- **Send feedback.** Settings › Send feedback has one box. Whatever you write is emailed to the owner, and replying to that email goes straight back to you. It needs the email service (Resend) on the server, and allows five messages a day per person so nobody can flood the inbox by accident.
- **Premium tag on Home.** On a phone, Premium accounts see a small Premium tag beside their photo at the top of Home (on a computer it was already beside the name in the sidebar). The owner account doesn't show it: the owner isn't paying, just unlimited.
- **Page not found.** A wrong address, or a page your account can't open (like the owner view), now shows one calm card in the middle of the screen with Go to Tasks and Go to Expenses. It never says whether the page exists, so nobody can tell which addresses are worth trying. The browser tab says "Page not found" too.
- **Server settings fix.** The server only passes the settings it lists by name into the app, and the Razorpay settings and `OWNER_EMAIL` were missing from that list, so billing stayed off on the server. They are listed now, and a test fails if a setting is ever added without being listed.

## What a careful review found and fixed

- If saving a payment message failed, Razorpay's retry would have been ignored. Now the retry is handled.
- Clicking Upgrade twice could leave someone paying while Ledge thought they were on Free. Now the second click reuses the first payment window.
- A message arriving late could have switched Premium back on after a cancellation. Now Ledge always asks Razorpay for the latest state.
- Voice recordings were still sent to the AI after the monthly limit was used up. Now they are stopped first.

## Not checked yet

Light mode, a practice restore of a backup on the Oracle server, and Google's check of the app's name and logo (the domain was verified on 10 December; Google is asked again after a day). Payments from outside India are not possible yet: only Indian payments work through Razorpay. The end-to-end tests were run in full on 9 December 2026 (see "How the tests work"); there is no browser test for payments.

## Version 1.0.0

This launch is Ledge **version 1.0.0**: the first version meant for other people. Settings › About shows the number.
