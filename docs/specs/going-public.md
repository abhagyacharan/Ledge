# Going public (Sprint 2)

**Status:** planned 2026-12-02; building on `feat/going-public`. O's choices: `docs/decisions.md` (2026-12-02, Sprint 2 choices); roadmap: `docs/specs/money-first-roadmap.md` (Sprint 2 plan).

Ledge moves off the laptop to Oracle Cloud's free tier, can take sign-ups from other people safely, and can charge ₹89 a month for Premium through Razorpay. O is still expected to be the main (maybe only) user, so nothing here may make his own use worse.

## 1. Scope changes (O's OK, 2026-12-02)

- **§1 non-goals:** "billing" is no longer a non-goal: Free and Premium plans through Razorpay. O dictated it in chat.
- **§5 auth:** new email and password accounts must verify their email before they can sign in (O chose "required"). Existing accounts and Google accounts count as verified.

## 2. Plans and limits

| Plan      | Who                                                                       | Plans a month | Voice captures a month | Daily guard                  |
| --------- | ------------------------------------------------------------------------- | ------------- | ---------------------- | ---------------------------- |
| Unlimited | everyone, when billing is not configured (self-hosted, local development) | no cap        | no cap                 | yes (30 AI requests a day)   |
| Owner     | the account whose email is `OWNER_EMAIL`                                  | no cap        | no cap                 | yes                          |
| Free      | everyone else                                                             | 3             | 30                     | yes                          |
| Premium   | an account with a live Razorpay subscription                              | no cap        | no cap                 | yes (fair use, O 2026-12-02) |

- **Billing is configured** when `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` and `RAZORPAY_PLAN_ID` are all set. Without them nobody has limits and no billing screens show, exactly like today.
- **Months** are calendar months in the person's time zone (`user_settings.timezone`).
- **A plan** counts when it is created (a new draft). Soft-deleted plans still count, so deleting and starting again does not reset the allowance. Questions, follow-ups, "Add more tasks" and "Ask Ledge to change" inside a plan do not count against the 3 (they still count against the daily guard).
- **A voice capture** is one `voice_understand` request (one spoken or typed capture read into tasks and entries).
- **The daily guard** is today's `takeVoiceRequest` (20 a minute, `VOICE_DAILY_LIMIT` a day, default 30), shared by voice and the planner. Unchanged.
- **Counted on the server only,** before Groq is called. The browser only shows what the server says.

## 3. Payments (Razorpay)

Facts from Razorpay's docs (checked 2026-12-02): plans `POST /v1/plans`; subscriptions `POST /v1/subscriptions` (`plan_id`, `total_count`, `customer_notify`, `notes`), fetch `GET /v1/subscriptions/:id`, cancel `POST /v1/subscriptions/:id/cancel` with `cancel_at_cycle_end`; HTTP Basic auth with key id and secret. Checkout: `https://checkout.razorpay.com/v1/checkout.js` with `key` and `subscription_id`; the handler gets `razorpay_payment_id`, `razorpay_subscription_id`, `razorpay_signature`, where the signature is HMAC-SHA256 hex of `payment_id + "|" + subscription_id` (our stored id) keyed with the key secret. Webhooks: `X-Razorpay-Signature` is HMAC-SHA256 hex of the raw body keyed with the webhook secret; `x-razorpay-event-id` is unique per event; delivery is at least once, retried for 24 hours, 5 second timeout. Subscription events: `authenticated`, `activated`, `charged`, `pending`, `halted`, `cancelled`, `completed`, `paused`, `resumed`, `updated`; the subscription is at `payload.subscription.entity` (`id`, `status`, `current_start`, `current_end` in Unix seconds, `notes`, `plan_id`, `customer_id`). Statuses: `created`, `authenticated`, `active`, `pending`, `halted`, `paused`, `cancelled`, `expired`, `completed`. Localhost cannot receive webhooks.

- **The plans** (₹89 monthly, and optionally ₹799 yearly, added 2026-12-04) are made once by O in the Razorpay Dashboard; their ids go in `RAZORPAY_PLAN_ID` and `RAZORPAY_PLAN_ID_YEARLY`. Switching period before paying cancels the unpaid subscription first. Rupees only for now (dollars parked in `docs/ideas.md`).
- **Upgrade:** Settings › Plan and billing › Upgrade. The server creates a subscription (`total_count` 120, `notes.userId`) and stores it as `created`; the browser opens Razorpay Checkout; on success the server checks the payment signature, then fetches the subscription from Razorpay and stores what Razorpay says. The browser's word alone never makes anyone Premium.
- **Webhook** `POST /api/billing/webhook`: read the raw body, check the signature (constant-time), ignore an event id already seen, find the subscription by its id (never by anything in the body other than that id), store its status and period. Unknown subscription ids are acknowledged and ignored. Answers 200 quickly; a bad signature answers 400.
- **Premium** while the stored status is `authenticated`, `active` or `pending` (Razorpay is still retrying a charge; these renew by themselves), or while time already paid for is still running: a `cancelled` subscription's `current_end`, or `paid_until` (below). Anything else is Free. One pure rule, `premiumState()` in `src/server/data/billing.ts`.
- **Cancel** (changed 2026-12-08, O): Settings › Plan and billing › Cancel, confirmed in a dialog. Ledge first records the end of the time already paid for in `paid_until` (`current_end`; `current_start` while a renewal charge is still `pending`), then cancels the Razorpay subscription **at once** (`cancel_at_cycle_end: false`), so it can never be charged again and the Razorpay dashboard shows Cancelled. Premium lasts until `paid_until`. No partial refunds; the Cancel dialog says so in plain words (nothing paid for this month or year comes back, Premium stays on until the paid date). (A cancel scheduled for the cycle end left the subscription showing active, with nothing in the API to confirm it.)
- **Resume** (2026-12-08): on a cancelled Premium still running, the page shows **Resume monthly** or **Resume yearly** (the plan it had) and **Change plan**, which lists both with their prices (2026-12-09, O: the price buttons read like paying again). The new subscription is created with `start_at` = `paid_until` (Unix seconds; started at once if that is under 10 minutes away), so nothing is charged twice; Razorpay takes a refundable ₹5 at approval (seen in test mode). The new row carries `paid_until`, so Premium lasts while it is unpaid; once approved (`authenticated`) it renews from that date.
- **Free counts after Premium:** when Premium ends partway through a month, Free counting starts at that moment, not on the 1st; then it resets on the 1st as usual. The page says when (`countedSince`).
- **Premium label:** a small Premium tag beside your name in the sidebar (a link to Plan and billing) and on the phone settings home, whose Plan and billing row says "Free", "Premium, renews …" or "Premium until …". The owner and servers without billing show none.
- **One subscription per person;** a second Upgrade while one is live is refused.
- **Never stored:** card or UPI details (they never reach Ledge).

## 4. Email verification

- Better Auth's email verification (check the installed version's docs in `node_modules/better-auth` before writing code): a link emailed on sign-up through `sendEmail()` (Resend; printed to the console in development), `requireEmailVerification` for email and password sign-in, the link signs the person in once opened.
- Sign-up then shows "Check your inbox" instead of entering the app. Signing in unverified shows a clear message with "Send the link again" (rate limited).
- A migration marks every existing user verified. Google sign-ins are verified by Google.
- Without `RESEND_API_KEY` in production, verification cannot work, so the server refuses sign-ups (same rule as Forgot password being hidden) and says so in the logs.

## 5. Public pages

Razorpay's website review asks for About, Contact, Pricing, Terms, Privacy and Refund pages. `/welcome` is the About page. New public pages, plain and readable, light and dark, outside the public page session's files:

- `/pricing`: Free and Premium side by side (§2), "Start free" and "Upgrade in Settings".
- `/terms`, `/privacy`, `/refunds`, `/contact`: drafted in plain English by Claude, **for O to read before going live** (not legal advice). Privacy says what is stored, that the owner can see account emails and usage counts but never reads content, that AI features send the request's text to Groq, and that payments are handled by Razorpay. Refunds: cancel any time; Premium lasts to the end of the paid month; no partial refunds; a full refund only for a mistaken charge reported within 7 days (O, 2026-12-02). Contact details come from `src/config/legal.ts` (O fills in name, email and city; placeholders until then).
- Sign-up says "By creating an account you agree to the Terms and Privacy policy" with links.
- Links to these from `/welcome` belong to the public page session; noted for it, not done here.

## 6. Owner view

`/admin`, only for `OWNER_EMAIL` (everyone else gets a 404): number of accounts, sign-ups in the last 30 days, Free and Premium counts, and per account: email, joined, plan, AI requests and estimated AI cost this month. Counts only; never tasks, money, journal or AI text.

**End Premium now** (2026-12-08, O): a Premium account's row has an "End now" button, confirmed in a dialog. It is for after a refund in the Razorpay dashboard (refunds happen there; Ledge does not refund). It cancels the Razorpay subscription at once if it still renews and sets `ended_by_owner_at`, which makes the account Free from that moment whatever Razorpay reports later; a new subscription clears it. The action (`src/modules/billing/admin-actions.ts`) is the only one that takes another person's id, and it refuses anyone but `OWNER_EMAIL`.

## 7. Oracle Cloud Always Free

- A guide, `docs/guides/deploy-oracle.md`: account (card check, not charged), an Ampere A1 (ARM) machine (suggest 2 OCPU and 12 GB, within the free 4 and 24), Ubuntu, the firewall (no inbound ports: Cloudflare Tunnel only), Docker, cloning, `.env.production`, `docker compose up -d --build` (builds natively on ARM), the tunnel route, `BACKUP_AGE_RECIPIENT`, copying backups off the machine, moving the laptop's data with `restore.sh`, the free-tier caveats ("out of host capacity" in busy regions; idle free machines can be reclaimed, so keep the backups off the machine), and moving to a paid provider later (same Compose file plus a restore).
- The Dockerfile and compose services must build and run on `linux/arm64` (check every base image and the `age` package).

## 8. Environment

New: `OWNER_EMAIL`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, `RAZORPAY_PLAN_ID` (all optional). The key id is passed to the browser by the server for Checkout; the secrets never reach the browser.

## 9. Not in this sprint

GST invoices (Razorpay sends receipts), coupons and trials, yearly plans, changing the price for existing subscribers, journal end-to-end encryption (parked), the `/welcome` footer links.

---

## Build plan

### wp1: data and entitlements

Model: opus
Depends on: none
Files: `src/server/db/schema/billing.ts` (new) and `src/server/db/schema/index.ts`, migration `0024_*` (tables plus "existing users verified"), `src/server/env.ts`, `.env.example`, `.env.production.example`, `src/server/entitlements.ts` (new), `src/server/data/billing.ts` (new), `src/proxy.ts` (matcher: `pricing|terms|privacy|refunds|contact|api/billing/webhook`), tests beside them.
Do: tables `billing_subscriptions` (user_id unique FK cascade, razorpay_subscription_id unique, status, plan_id, current_start, current_end, cancel_at_cycle_end, timestamps) and `billing_events` (event id primary key, received_at). Env parsing (`billingConfig()` returns the four Razorpay values or null; `ownerEmail()`). `getEntitlement(userId)` → `{ tier: "unlimited" | "owner" | "free" | "premium", plansUsed, plansLimit, voiceUsed, voiceLimit, periodEnd? }` and `checkAllowance(userId, "plan" | "voice")` → ok or `{ reason: "limit_month" }`, counting this calendar month in the person's time zone (§2). Data functions: upsert subscription from a Razorpay subscription object (by subscription id only), `recordEventOnce(eventId)`, `getSubscription(userId)`, `isPremiumStatus(status, currentEnd, now)` (pure).
Done when: migration applies on a fresh and the dev database; pure tests for tier resolution, premium status rules and month boundaries in a non-UTC zone; integration tests for counting (soft-deleted plans count) and ownership; typecheck, lint, tests pass.
Out of scope: Razorpay API calls, UI, auth config.

### wp2: limits and owner view

Model: sonnet
Depends on: wp1
Files: `src/server/voice.ts`, `src/server/planner.ts` and the plan-creating action in `src/modules/planner/actions.ts`, the voice sheet and plans flow error states (`src/modules/voice/components/`, `src/modules/planner/components/flow/`), `src/app/(app)/admin/` (new), `src/server/data/admin.ts` (new), tests.
Do: call `checkAllowance` before Groq: voice understand (§2) and new plan drafts; a new failure `limit_month` with a friendly message ("You've used your 30 voice captures this month." / "You've made 3 plans this month.") and an "Upgrade to Premium" link to `/settings/billing` shown only when billing is configured. The owner view (§6).
Done when: tests show a Free user is stopped at 31 captures and the 4th plan while Premium, Owner and Unlimited are not; the daily guard still applies; `/admin` is a 404 for others; error and empty states exist.
Out of scope: billing screens, Razorpay.

### wp3: Razorpay billing

Model: opus
Depends on: wp1
Files: `src/server/razorpay.ts` (new: fetch client, signature checks), `src/app/api/billing/webhook/route.ts` (new), `src/modules/billing/` (new: actions, schema, components), `src/app/(app)/settings/billing/` (new page and loading), `src/modules/account/sections.ts` (one new section), `next.config.ts` (CSP for Checkout: verify the exact hosts in Razorpay's docs), tests.
Do: §3 in full. Settings › Plan and billing: current plan, this month's usage bars, Upgrade (opens Checkout), after payment a verified refresh, renew or end date, Cancel with a confirm dialog. Hidden when billing is not configured. The Checkout script loads only on that page.
Done when: unit tests for both signatures (valid, tampered, wrong secret), webhook idempotency, status mapping, a forged body with someone else's subscription id changes nothing for the forger; the page works in test mode up to opening Checkout; typecheck, lint, tests pass.
Out of scope: limits wiring, public pages.

### wp4: email verification

Model: sonnet
Depends on: wp1 (the migration marks existing users verified)
Files: `src/server/auth.ts`, `src/modules/auth/` (verify-email template beside `reset-email.ts`, sign-up and sign-in forms), `src/app/(auth)/` (a "check your inbox" state or page, and the verified landing), tests.
Do: §4, with the sign-up terms line linking `/terms` and `/privacy`.
Done when: sign-up sends the link (development outbox), unverified sign-in is refused with the message and a resend, opening the link signs in, Google still works, existing users are unaffected; e2e spec for the flow written; typecheck, lint, tests pass.
Out of scope: billing, public pages.

### wp5: public pages

Model: sonnet
Depends on: wp1 (proxy matcher)
Files: `src/app/(legal)/` (new route group: layout, `pricing`, `terms`, `privacy`, `refunds`, `contact`), `src/config/legal.ts` (new), a small shared prose component inside the route group.
Do: §5. Readable at phone and desktop width, light and dark, a link home and between the pages, metadata titles.
Done when: each page renders signed out and signed in, passes the axe check in the e2e a11y spec (add the URLs), copy follows §5.
Out of scope: `src/modules/site/`, `src/app/(site)/` (the public page session's files).

### wp6: Oracle Cloud deploy

Model: sonnet
Depends on: none
Files: `docs/guides/deploy-oracle.md` (new), `Dockerfile`, `docker-compose.yml`, `scripts/` only if something is x86-only.
Do: §7.
Done when: every base image and package used has an arm64 build (named in the guide), the guide is complete and step by step for a beginner, nothing changes for the existing laptop deploy.
Out of scope: application code.

Order: wp1 alone first; then wp2 to wp6 in parallel worktrees (wp6 can start at once).
