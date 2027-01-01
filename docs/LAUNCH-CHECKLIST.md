# Launch checklist

Work through this list in order before Smile 702 takes real patient requests.
Each item says who usually does it. Nothing here is legal advice: the legal items
need a Nevada attorney.

The rule from the project spec still applies: **no production launch until the
security and privacy review (section 3) is done.**

## 1. Business and legal (Will + attorney)

- [ ] Final name and domain chosen; Nevada business name/entity registered.
- [ ] Attorney review of every page marked "Draft": privacy policy, terms, cookie policy, patient consent wording, dentist agreement (`src/content/legal/`). Remove the "Draft" banners only after sign-off.
- [ ] Attorney answer on the open questions recorded in the legal brief and `docs/SECURITY.md`:
  - [ ] Flat monthly membership fees are not a "fee for referral" (NRS 631.3465). Referral fees stay **off**.
  - [ ] Whether Smile 702 is a HIPAA business associate of member practices (the site does **not** claim HIPAA compliance).
  - [ ] Nevada consumer health data law (NRS 603A.400–.550) duties: consent wording, the 45-day privacy request deadline, the deletion process.
  - [ ] The Medicaid plan stays inactive until reviewed (anti-kickback question).
  - [ ] "Featured"/"Sponsored" wording and the paid-placement disclosure on the site (home page Featured row, Sponsored box on /dentists, notes in site config, About and For Dentists). Also the price and number of featured spots.
  - [ ] Patient data retention period (currently 24 months, `RETENTION_MONTHS` in `src/app/find-a-dentist/actions.ts` and the cron job).
- [ ] Signed business associate agreements (BAAs) where the attorney says they're needed: database host (Neon and Supabase each offer a BAA only on certain paid plans; check their current HIPAA pages), AWS (for SES), Twilio.
- [ ] Real business contact details in `src/config/site.ts` (phone, email, address) replacing the 555 sample number.
- [ ] Licensed photos added (`public/images/`, listed in `src/content/images.ts`). The sample "stories" section is removed or replaced with real, consented reviews only.

## 2. Accounts and keys (Will)

Keep every key in a password manager. Never paste a key into a code file or a chat.

| What | Where it goes | Guide |
|---|---|---|
| Production database (Neon or Supabase, US West) | Hyperdrive + your computer for migrations | `DEPLOY-CLOUDFLARE.md` step 1 |
| `IP_HASH_SALT`, `APP_ENCRYPTION_KEY`, `CRON_SECRET` | `wrangler secret put` | `DEPLOY-CLOUDFLARE.md` step 5 |
| `SITE_URL` | Cloudflare secret | `DEPLOY-CLOUDFLARE-BROWSER.md` Part 4 (links in scheduled emails) |
| `NEXT_PUBLIC_SITE_URL` | `.env.production` before building | `DEPLOY-CLOUDFLARE.md` "Your own domain" |
| Stripe **live** keys + webhook secret | `wrangler secret put` | `STRIPE.md` |
| Amazon SES (email) keys, verified sending domain | `wrangler secret put` | `NOTIFICATIONS.md` |
| Twilio (texts), A2P 10DLC registration approved | `wrangler secret put` | `NOTIFICATIONS.md` |
| Google Maps keys (optional), restricted to your domain | `wrangler secret put` / `.env.production` | `.env.example` |

- [ ] Stripe products synced from Admin → Plans & subscriptions, with **live** prices checked against the "For dentists" page.
- [ ] Stripe webhook pointed at `https://yourdomain.com/api/stripe/webhook`; a test event shows as received.
- [ ] Test email and test text received on your own phone/email (Admin → Sent messages shows "sent").

## 3. Security and privacy review (Will + reviewer)

- [ ] Stronger password hashing for real accounts (Argon2id via WebAssembly, or PBKDF2 plus a secret pepper). Today it is 100,000 PBKDF2 rounds, the most Cloudflare Workers allow, which is below OWASP's 600,000. See `SECURITY.md`.

- [ ] All automated checks pass on the exact commit you deploy (GitHub → Actions → CI is green; see `TESTING.md`).
- [ ] Independent security review / penetration test of the production-like site, including the patient request form, private patient links (`/request/...`), the dentist dashboard and the admin dashboard. Fix anything rated medium or higher before launch.
- [ ] Confirm no ad pixels, analytics vendors or other third-party scripts were added. The Content Security Policy in `next.config.ts` blocks them; don't loosen it without a privacy review.
- [ ] Every staff member has their own account, the smallest role that works (Owner / Operations / Analyst), and two-step sign-in set up.
- [ ] Incident plan in `SECURITY.md` read; attorney's phone number written into it.

## 4. Infrastructure (Will, with the deploy guide)

- [ ] Workers Paid plan (recommended for CPU time; see `DEPLOY-CLOUDFLARE.md`).
- [ ] Database created; `npm run db:deploy`, `npm run db:seed:prod`, `npm run admin:create-owner` run against it. **No sample data in production.**
- [ ] Database backups with point-in-time restore turned on, and one test restore done into a scratch database.
- [ ] Custom domain connected; "Always Use HTTPS" on.
- [ ] Cloudflare WAF managed rules on; rate-limiting rules for `/login`, `/find-a-dentist` and `/privacy/request`; Bot Fight Mode on.
- [ ] The Cron Trigger shows runs every 15 minutes (Workers → smile702 → Settings → Triggers; logs show no "cron failed").
- [ ] Email deliverability: SPF, DKIM and DMARC records for the sending domain.

## 5. Content and listings (Will / operations)

- [ ] Remove the fictional sample practices (they are never loaded by `db:seed:prod`; if a staging database was used for a demo, don't copy it to production).
- [ ] Each real practice signs up through "For dentists", agrees to the dentist agreement, and is approved only after its licenses are checked on the Nevada State Board of Dental Examiners lookup.
- [ ] Insurance participation is confirmed by each practice; nothing is filled in on their behalf.
- [ ] Practices know that requests go out only after the patient agrees to share their details with that practice by name.

## 6. Launch day

- [ ] Deploy (`npm run cf:deploy`) from a commit with green CI.
- [ ] Smoke test on the live domain from a phone: home page, search by ZIP, one practice profile, a test request to a test practice you control (then delete it via the patient link), dentist sign-in, admin sign-in with two-step.
- [ ] Check Admin → Sent messages: the test request produced messages with no health details.
- [ ] Watch Cloudflare → Workers → Logs for errors for the first day.

## 7. After launch (monthly)

- [ ] Review Admin → Privacy & messages: every request answered well inside 45 days.
- [ ] Review Admin → Compliance → Audit log for unexpected admin activity.
- [ ] Remove accounts of anyone who left; review roles.
- [ ] Update dependencies (`npm outdated`, `npm audit`), run CI, deploy.
- [ ] Re-check practice license expiry dates (Admin → Practices).
