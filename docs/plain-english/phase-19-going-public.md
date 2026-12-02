# Phase 19: getting Ledge ready for other people

**Status:** built on its own branch, waiting for O to merge it. Not yet tried with a real Razorpay account, real emails or on Oracle.

## What changed and why

- **Check your inbox.** Someone who signs up with an email must click a link sent to that address before they can sign in. This stops people signing up with an email that isn't theirs. Everyone who already had an account was marked as checked, so nobody is locked out.
- **Free and Premium.** Ledge is free. Two features cost money to run because they use an AI service (Groq): making plans and voice capture. On Free you get 3 plans and 30 voice captures each calendar month. Premium (₹89 a month) removes those monthly caps; a daily guard of 30 AI requests stays, so nobody can run up a huge bill. These limits are only switched on when the server has Razorpay keys, and the owner's account never has them.
- **Paying with Razorpay.** Razorpay is an Indian payment company. You pay on Razorpay's own window, so card and UPI details never reach Ledge. Ledge only believes Razorpay itself: it checks a secret signature on every message and asks Razorpay for the current state, so nothing the browser sends can turn Premium on. You can cancel in Settings › Plan and billing; Premium lasts until the paid month ends.
- **Public pages.** Pricing, Terms, Privacy, Refunds and Contact are open without signing in. Razorpay asks for these. Some details (name, address, contact email) are placeholders O fills in.
- **Owner view.** `/admin` shows the owner how many people use Ledge and what the AI costs, without showing anyone's tasks, money or journal.
- **Oracle guide.** `docs/guides/deploy-oracle.md` walks through putting Ledge on Oracle's free cloud server. Some facts in it are marked "(check)" because they could not be confirmed yet.

## What a careful review found and fixed

- If saving a payment message failed, Razorpay's retry would have been ignored. Now the retry is handled.
- Clicking Upgrade twice could leave someone paying while Ledge thought they were on Free. Now the second click reuses the first payment window.
- A message arriving late could have switched Premium back on after a cancellation. Now Ledge always asks Razorpay for the latest state.
- Voice recordings were still sent to the AI after the monthly limit was used up. Now they are stopped first.

## Not checked yet

A real payment in Razorpay's test mode, real verification emails, phone screens of the new pages, the end-to-end tests, and the Oracle steps.
