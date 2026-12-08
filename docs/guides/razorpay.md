# Setting up Razorpay for Ledge Premium

This guide sets up payments for Ledge Premium (₹89 a month or ₹799 a year), from an empty Razorpay account to taking real money. The code is already built (Phase 19, `docs/specs/going-public.md`); this is the part only O can do.

Lines marked **(check)** are dashboard names or rules that may have moved since this was written (December 2026). Razorpay's own docs win if they disagree.

## How it fits together

```
Settings › Plan and billing (your browser)
   │ 1. "₹89 a month" → the server asks Razorpay for a subscription (secret key, server only)
   ▼
Razorpay Checkout (a pop-up from checkout.razorpay.com)
   │ 2. the person pays; Checkout returns a signed answer
   ▼
Ledge server: confirmUpgrade checks the signature, asks Razorpay for the real status → Premium now
   ▲
   │ 3. later events (renewed, payment failed, cancelled, ended) arrive as signed webhooks
Razorpay → https://<your-domain>/api/billing/webhook
```

What to know:

- **Who decides Premium:** only the server. It trusts a signed answer or a signed webhook, and even then it asks Razorpay for the current status before saving. Nobody can make themselves Premium from the browser.
- **Statuses that count as Premium:**
  - `authenticated`: the first payment or mandate has been approved;
  - `active`;
  - `pending`: Razorpay is still retrying a failed renewal;
  - `cancelled`, until the end of the paid period.
- **Statuses that mean Free:** `created`, `halted`, `paused`, `expired`, `completed`.
- **Test and live are two separate worlds.** Keys, plans and webhooks are made once in **Test mode** and again in **Live mode**. Nothing carries over.

## Docs to read

| What                                              | Where                                                                       |
| ------------------------------------------------- | --------------------------------------------------------------------------- |
| Subscriptions overview, statuses and lifecycle    | https://razorpay.com/docs/payments/subscriptions/                           |
| Plans                                             | https://razorpay.com/docs/payments/subscriptions/create-plans/ (check)      |
| Checkout for subscriptions                        | https://razorpay.com/docs/payments/subscriptions/integration-guide/ (check) |
| Webhooks: setup, events, signature check          | https://razorpay.com/docs/webhooks/                                         |
| Test cards and UPI ids                            | https://razorpay.com/docs/payments/payments/test-card-details/              |
| Account activation (KYC)                          | https://razorpay.com/docs/payments/set-up/ (check)                          |
| Recurring payments rules in India (RBI e-mandate) | https://razorpay.com/docs/payments/recurring-payments/ (check)              |

The subscription statuses and the webhook pages are the most useful. The code follows them.

## Part 1. Test mode (do now; no server needed)

### 1.1 Create the account

1. Sign up at https://razorpay.com with your email and phone.
2. The dashboard opens in **Test mode**: the switch at the top says Test. Stay there for all of Part 1.

### 1.2 Test API keys

1. Go to **Account & Settings → API Keys** (or **Settings → API Keys**) **(check)** and click **Generate Test Key**.
2. Copy the **Key Id** (`rzp_test_...`) and the **Key Secret**. The secret is shown once. Keep it in a password manager.

### 1.3 Two plans

Go to **Subscriptions → Plans → Create Plan** **(check)**, still in Test mode.

| Plan    | Billing frequency | Amount | Name                    | Env var for its id        |
| ------- | ----------------- | ------ | ----------------------- | ------------------------- |
| Monthly | every 1 month     | ₹89    | Ledge Premium (monthly) | `RAZORPAY_PLAN_ID`        |
| Yearly  | every 1 year      | ₹799   | Ledge Premium (yearly)  | `RAZORPAY_PLAN_ID_YEARLY` |

Copy each plan id (`plan_...`). A plan can't be edited after it's made. If you get a price wrong, make a new plan and use its id.

Ledge creates monthly subscriptions for 120 cycles and yearly ones for 10. That's effectively "until cancelled".

### 1.4 Webhook secret

Make up a long random string, for example from a password manager (32 or more characters). This is `RAZORPAY_WEBHOOK_SECRET`. You enter the same string in the dashboard in Part 2. Razorpay doesn't create it for you.

### 1.5 Put it in your local `.env`

In the `feat/going-public` checkout (`C:\dev\Ledge\.claude\worktrees\money-first`, until it's merged), add to `.env`:

```
RAZORPAY_KEY_ID=rzp_test_...
RAZORPAY_KEY_SECRET=...
RAZORPAY_WEBHOOK_SECRET=...
RAZORPAY_PLAN_ID=plan_...
RAZORPAY_PLAN_ID_YEARLY=plan_...
```

All four of the first lines, or none: with any missing, billing stays off and nobody has limits. `.env` is gitignored. **Never put these in a committed file** (the repo is public).

**Leave `OWNER_EMAIL` unset for this test, or set it to a different address.** The owner account has no limits and doesn't see the Upgrade buttons, so you can't test paying with it.

### 1.6 Try a payment

1. `pnpm db:up`, `pnpm db:migrate`, then `pnpm dev`.
2. Sign in with a test account (not the `OWNER_EMAIL` one). Open **Settings › Plan and billing**. It should say Free, with **₹89 a month** and **₹799 a year** buttons.
3. Open the browser's developer tools on the **Console** tab before clicking.
4. Click **₹89 a month**. Razorpay Checkout opens.
5. Pay with a test card or test UPI id from the test-cards page above. For subscriptions, use one marked as supporting recurring payments or e-mandates. Approve on Razorpay's mock bank page.
6. **Expected:**
   - Checkout closes;
   - a "You're on Premium" message appears;
   - the page shows **Premium**;
   - the monthly limits are gone (try a 4th plan).
7. **Cancel:** click **Cancel Premium** and confirm. It should say "Cancelled. Premium stays on until …" and a Premium tag stays beside your name. In the Razorpay dashboard (**Subscriptions**) the subscription now shows **Cancelled**: Ledge cancels it in Razorpay at once, so it can never be charged again, and keeps you on Premium itself until the paid time ends.
   - **Resume:** the same page now shows **Resume monthly** (or **Resume yearly**, matching your plan) and **Change plan**, which lists both plans. Either way Checkout says a refundable ₹5 is taken now, and the first real charge is on the day your paid time ends. In the dashboard the new subscription starts on that date.
8. **Yearly:** use a second test account, click **₹799 a year** and repeat.

**Watch the console.** Any red line saying _Refused to load…_ or _violates the Content Security Policy_ means a Razorpay host is missing from `next.config.ts`. Copy the full line and send it to Claude. These hosts are the part the code couldn't check without a real Checkout:

```
script-src  https://checkout.razorpay.com
connect-src https://api.razorpay.com https://lumberjack.razorpay.com
frame-src   https://api.razorpay.com https://checkout.razorpay.com
img-src     https://*.razorpay.com
```

### 1.7 Optional: try the webhook locally

Razorpay can't reach `localhost`. To test webhooks before deploying:

1. Run a temporary tunnel: `cloudflared tunnel --url http://localhost:3000`. It prints an `https://….trycloudflare.com` address.
2. Add a test-mode webhook (see 2.2) with that address plus `/api/billing/webhook`.
3. Pay or cancel again. The dev server's console should log no "webhook save failed" errors, and the dashboard's webhook page should show the deliveries answered with **200**.

Delete that webhook afterwards: the address changes every run. You can skip this; Part 2 does the same check on the real server.

## Part 2. On the deployed server (still Test mode)

Do this once Ledge is online at its real address (Oracle or the home server).

### 2.1 Server settings

Add the same five `RAZORPAY_*` lines to the **server's** `.env`. Set `OWNER_EMAIL` to your own account's email: you then see `/admin` and have no limits. Restart:

```
docker compose up -d
```

### 2.2 Add the webhook

Go to **Account & Settings → Webhooks → Add New Webhook** **(check)**, in Test mode:

- **Webhook URL:** `https://<your-domain>/api/billing/webhook`
- **Secret:** the same string as `RAZORPAY_WEBHOOK_SECRET`
- **Alert email:** yours, so you hear about failing deliveries
- **Active events:** tick every `subscription.*` event:
  - `subscription.authenticated`
  - `subscription.activated`
  - `subscription.charged`
  - `subscription.pending`
  - `subscription.halted`
  - `subscription.paused` and `subscription.resumed`
  - `subscription.cancelled`
  - `subscription.completed`
  - `subscription.updated`

  Ledge ignores everything else, so payment and order events aren't needed.

### 2.3 Check it end to end

1. On the live site, with a second account (not the owner), pay with a test card as in 1.6.
2. In the dashboard's webhook page, the deliveries should show **200**.
   - **400** means the secret in the dashboard and in `.env` differ.
   - **404** means billing is off on the server (a `RAZORPAY_*` line is missing).
   - **500** means a temporary fault. Razorpay retries, and the next delivery should succeed.
3. Cancel, and check the page still says Premium until the period ends, and the dashboard shows the subscription Cancelled.
4. Open `/admin` with the owner account. You should see the accounts with Free or Premium next to them.

## Part 3. Activation (start now; it takes days)

Razorpay won't let you switch to Live mode until the account is activated. Start this while you test.

### 3.1 What they ask for (check)

- **Business type:** individual, or sole proprietorship without GST, is fine to start.
- **PAN**, and **Aadhaar or another address proof**.
- **Bank account** in your name, for payouts. They send a small test deposit to confirm it.
- **Business category:** software / SaaS, with a description such as "Subscription to a personal productivity web app (tasks, money tracking, journal)".
- **Website:** your live Ledge address.

**GST:** you don't need to register while yearly turnover stays under ₹20 lakh, but ask a CA once money comes in.

### 3.2 What their website review checks

Razorpay reads the site. Everything below is already built; it just needs to be **online** and filled in:

- [ ] **Pricing** is visible without signing in (`/pricing`): ₹89 a month, ₹799 a year.
- [ ] **Terms**, **Privacy**, **Refund and cancellation policy** and **Contact** pages (`/terms`, `/privacy`, `/refunds`, `/contact`), linked from the footer.
- [ ] **Your real details** in `src/config/legal.ts`: replace `[Your name]`, `[your-email@example.com]` and `[Your city]`, and read the four drafted pages once. They're plain-English drafts, not legal advice.
- [ ] **A contact email you actually read.** Razorpay and customers both use it.
- [ ] **What is being sold matches** the description you gave Razorpay.
- [ ] **The legal pages are reachable while signed out.** Merge PR #15 (the new public site) so the footer links work.

If they ask for changes, they email you. Reply with what was changed and the page address.

### 3.3 Subscriptions in Live mode (check)

On some accounts Subscriptions and recurring card payments need to be switched on separately after activation. If **Subscriptions** is missing or greyed out in Live mode, ask Razorpay support to enable it for your account.

## Part 4. Going live

Only after activation, and after Part 2 passed in Test mode.

1. Switch the dashboard to **Live mode**.
2. **Live API keys:** generate them in **API Keys** (`rzp_live_...`).
3. **Live plans:** make the same two again (₹89 every month, ₹799 every year) and copy the new plan ids.
4. **Live webhook:** add it again with the same URL and events. Use a **new** secret, different from the test one.
5. On the server, replace all five `RAZORPAY_*` values with the live ones and run `docker compose up -d`.
6. **Real check:** buy Premium yourself with a second account and a real card or UPI for ₹89. Watch for:
   - the Premium badge;
   - a **200** on the webhook page;
   - the payment under **Transactions**.

   Then cancel it. Refund it from the dashboard (**Payments → the payment → Refund**) if you like.

7. Keep the test keys somewhere for future testing on a development machine. Never put live keys on a laptop `.env`.

## Before you go public: checklist

- [ ] Test mode: monthly and yearly payment, cancel, and webhook deliveries all at 200 (Parts 1 and 2)
- [ ] No CSP errors in the console during Checkout
- [ ] `src/config/legal.ts` filled in, and the four legal pages read
- [ ] PR #15 merged; `/pricing`, `/terms`, `/privacy`, `/refunds` and `/contact` open while signed out
- [ ] Account activated; Subscriptions available in Live mode
- [ ] Live keys, live plans and a live webhook with its own secret on the server
- [ ] One real ₹89 payment end to end, then cancelled
- [ ] Email verification works (Resend domain set up), so the people paying have real addresses
- [ ] Off-machine backups running (`docs/guides/deploy.md` §9.2): paying users' data matters more now
- [ ] **Decide:** should Premium start at `authenticated` (as now), or only once the first charge succeeds (`active`)? With UPI AutoPay the gap can be a while. Tell Claude if you want it changed.

## Day to day

- **Someone was charged by mistake:** the policy promises a full refund if they write within 7 days.
  1. Refund the payment in the dashboard (**Payments**, open it, **Refund**). It shows in their account in about 5–7 working days. Razorpay usually keeps its fee.
  2. In Ledge, open **/admin** and press **End now** on their row. They move to Free straight away and their subscription is cancelled, so it can't charge again. (Without this they would keep Premium until their paid date.)
- **Someone says they paid but Ledge says Free:**
  1. Find their subscription in the dashboard (**Subscriptions**, search by email) and look at its status.
  2. Check the webhook page for failed deliveries.
  3. A failed delivery can be **resent** from there. Ledge handles each event once, and re-reads the real status from Razorpay, so resending is safe.
- **A renewal payment fails:** Razorpay retries for a few days (status `pending`, still Premium). Then it moves to `halted`, which means Free. Nothing for you to do.
- **Changing the price later:** make a new plan and put its id in `.env`. Existing subscribers stay on their old plan until they cancel.
- **Leaked secret:** regenerate the key (or the webhook secret) in the dashboard, update the server's `.env`, then run `docker compose up -d`.
