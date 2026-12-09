# Stripe setup (dentist memberships)

Smile702 bills **practices** a flat monthly membership. Patients are never charged,
and no price is tied to referrals or patient volume (NRS 631.3465). Stay in
**test mode** until the security/privacy review and attorney review are done.

## 1. Get test keys

1. Create a Stripe account, switch the dashboard to **Test mode**.
2. Developers → API keys → copy the **Secret key** (`sk_test_…`).
3. Set it on the server only. Never put it in a `NEXT_PUBLIC_` variable.
   - Local: `STRIPE_SECRET_KEY=sk_test_…` in `.env`
   - Cloudflare: `npx wrangler secret put STRIPE_SECRET_KEY`

## 2. Add the webhook

1. Developers → Webhooks → **Add endpoint**.
2. URL: `https://<your-domain>/api/stripe/webhook` (the admin Subscriptions page shows the exact address).
3. Events:
   - `customer.subscription.created`, `.updated`, `.deleted`, `.paused`, `.resumed`
   - `invoice.finalized`, `invoice.paid`, `invoice.payment_failed`, `invoice.voided`, `invoice.marked_uncollectible`
4. Copy the **Signing secret** (`whsec_…`) into `STRIPE_WEBHOOK_SECRET`
   (`npx wrangler secret put STRIPE_WEBHOOK_SECRET` on Cloudflare).

Local testing: `stripe listen --forward-to localhost:3000/api/stripe/webhook`
prints a temporary `whsec_…` to use instead.

Every event is verified by signature and stored by id, so a repeated delivery is
ignored. If processing fails the endpoint returns 500 and Stripe retries.

## 3. Connect each plan

Admin → Subscriptions → **Connect to Stripe** on each plan. This creates a Stripe
product and a monthly price and saves its id. Changing a plan's price later
clears the link; press Connect again to create a new price (existing members keep
their old price until you move them in Stripe).

## 4. Customer portal

Settings → Billing → Customer portal: allow updating payment methods, viewing
invoices, cancelling (at period end) and switching between your plan prices.
Practices reach it from Dashboard → Billing → **Manage billing**.

## 5. Founding-member rates

Create coupons + promotion codes in Stripe (for example 25% off forever).
Checkout has promotion codes turned on, so a practice types the code at checkout.

## How statuses work

| Stripe | Smile702 | Gets referrals? |
| --- | --- | --- |
| active | Active | Yes |
| trialing | Trialing | Yes |
| past_due | Past due (banner shown to the practice) | Yes, grace period while Stripe retries |
| unpaid / paused | Unpaid | No |
| incomplete | Incomplete | No |
| canceled / incomplete_expired | Canceled | No |

Set Stripe's retry schedule (Settings → Billing → Subscriptions and emails) to
end with **cancel** or **mark unpaid** so a failed card doesn't stay past due forever.

Admins can also give a practice a **manual** membership (comped or invoiced
offline) from Admin → Practices → a practice. Manual memberships never touch Stripe.
