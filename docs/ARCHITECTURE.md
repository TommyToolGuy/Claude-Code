# Architecture (plain English)

## What the platform is made of

| Part | What we use | Why |
|---|---|---|
| Website and dashboards | Next.js 16 (React, TypeScript) | One codebase serves the public site, the patient intake, the dentist portal, the admin dashboard and the server logic. |
| Styling | Tailwind CSS 4 + shadcn/ui-style components | Brand colors, spacing and shadows live in one file (`src/app/globals.css`), and every page reuses the same buttons, cards and fields. |
| Icons | Lucide (plus a custom tooth icon) | Clean line icons that match the brand. |
| Font | Manrope (bundled with the site) | No calls to Google Fonts, so no visitor data goes to a third party. |
| Database (Phase 2) | PostgreSQL with Prisma | Reliable, widely supported, and runs on AWS (RDS) with encryption at rest. |
| Sign-in (Phase 4) | Built-in email + password (PBKDF2-SHA256 hashes, database sessions with HttpOnly cookies, lockout after 5 wrong tries) | Works on Cloudflare Workers with no extra service. Kept in separate tables (`user_credentials`, `sessions`) so AWS Cognito can replace it later. Roles: DENTIST (owner/manager/staff per practice) and ADMIN. |
| Billing (Phase 5) | Stripe Checkout, Billing Portal and webhooks | Dentist subscriptions only. Patients never pay. Card details never touch our servers. Setup in `docs/STRIPE.md`. |
| Analytics (Phase 5) | First-party `analytics_events` table | No cookies, no IP addresses, no third-party scripts. A visitor hash rotates daily and is dropped when the browser sends Global Privacy Control. Never stores patient details. |

## Recommended environments

1. **Development (now):** runs on a laptop or this build environment with `npm run dev`. A local PostgreSQL database will be added in Phase 2 using Docker.
2. **Staging (before launch):** a private copy on AWS for testing with fictional data.
3. **Production (after security and privacy review):** AWS Amplify Hosting or ECS for the app, RDS PostgreSQL (encrypted, backed up daily), Cognito for sign-in, and Secrets Manager for keys. No production launch until the security and privacy review in Phase 7 is complete.

## Folder layout

```
src/
  app/                 Pages (each folder is a web address, e.g. app/how-it-works → /how-it-works)
  components/
    ui/                Reusable building blocks (Button, Input, Card, Badge, Accordion, Section)
    layout/            Header, footer, logo
    marketing/         Public-site sections (hero, steps, services, testimonials, etc.)
    icons/             Custom icons
  config/site.ts       Brand name, phone, email, navigation, disclosures — change them here
  content/             Text and data for the site (services, FAQs, photo slots)
  lib/                 Helpers (ZIP code checks, class-name utility)
docs/                  Documentation like this file
```

## Privacy rules built into the design

- The ZIP search only checks the ZIP in the browser and passes it in the page address. Nothing is stored yet.
- No advertising pixels or third-party scripts are installed. Analytics is first-party (page views, ZIP searches, match previews) and never stores patient details.
- Practices pay a flat membership, disclosed in the footer and on How It Works. No per-referral fee feature will be switched on without legal review (Nevada NRS 631.3465).
- Testimonials are marked as samples. Replace them only with real stories collected with written permission.


## Dentist portal privacy rules (Phase 4)

- Every portal query is filtered by the signed-in user's practice (`requirePractice()` in `src/server/auth/practice.ts`).
- A practice sees a request only after it was sent to them; backup matches are never visible.
- Patient name and contact details appear only after the practice accepts; each view writes a `referral.patient_viewed` audit log entry.
- If a practice declines or doesn't answer, the request is NOT passed to the next practice, because the patient only agreed to share with the practices named on their request. Asking the patient about the next practice needs notifications (Phase 6).
- New practices stay hidden until an admin checks each license on the Nevada State Board of Dental Examiners lookup and approves them (`/admin/verifications`).

## Admin roles (Phase 5)

Checked on the server for every admin page and action (`src/lib/permissions.ts`).

| Role | Can do |
|---|---|
| Owner | Everything, including plans and prices, matching rules and the admin team |
| Operations | Practices, verification, referrals (including patient contact details, logged), compliance logs |
| Analyst | Reports and read-only lists. Never sees patient names or contact details |

- Every view of a patient's identity by an admin writes a `referral.patient_viewed` audit entry (marked "by admin") (Compliance → Access history).
- An admin can offer a request to a backup practice only after recording that the patient agreed by phone; that consent is stored like the original one.
- Matching settings are versioned. Saving creates a new version; older versions can be reactivated.
- Plan features can't mention referrals or patient volume, so plans stay flat-fee.

## Notifications, privacy and security (Phase 6)

- **Outbox:** `src/server/notify` queues email/SMS rows in the same database transaction as the change, sends them after the response (`after()`), and the scheduled job retries failures. Providers: Amazon SES and Twilio over plain HTTPS (`src/lib/messaging.ts`); default "log" mode sends nothing. Wording in `src/lib/notification-templates.ts` never includes health details.
- **Referral flow:** `src/server/referral-flow.ts` tells practices about offers, tells patients about acceptance, and when no practice is still considering a request, asks the patient (by private link) to choose a backup practice. A backup never receives anything until the patient ticks the consent for that named practice.
- **Patient private links:** `/request/<token>` (hash stored, 60 days) show status and who received the information, and let the patient cancel or delete. Deleting erases identity, revokes consents, withdraws open offers and asks practices that accepted to delete their copy (NRS 603A.515).
- **Privacy requests:** `/privacy/request` → Admin → Privacy & messages, with 45-day deadlines and step-by-step guidance.
- **Two-step sign-in:** TOTP (`src/lib/totp.ts`), secrets AES-GCM encrypted (`src/server/crypto.ts`). Required for admins in production.
- **Scheduled jobs:** `src/server/jobs.ts` via `POST /api/cron` (Cloudflare Cron Trigger every 15 minutes through `cloudflare/worker.ts`).
- **Security headers:** CSP and private-page headers in `next.config.ts`. Rate limits are database-backed so they hold across Worker instances.

## Testing and launch prep (Phase 7)

- **Tests:** unit tests in `tests/*.test.ts` (Vitest); browser suites in `tests/e2e/` run by `npm run test:e2e`, including a permissions suite for every role and a crawl of every page at three screen sizes with an accessibility scan. See `docs/TESTING.md`.
- **CI:** `.github/workflows/ci.yml` builds a fresh database from the migrations, checks for schema drift, seeds twice, builds, and runs all tests.
- **Production data:** `npm run db:seed:prod` loads reference data only; `npm run admin:create-owner` creates the first Owner admin (`scripts/create-owner.ts`). A hosted database gets reference data only unless `SEED_SAMPLE_DATA=1` is set.
- **Colors for text:** brand blue and teal are kept for fills; text uses the darker `brand-600` / `teal-700` (and `teal-300` on navy) so it meets WCAG AA contrast on the light blue backgrounds.
- **Go-live steps:** `docs/LAUNCH-CHECKLIST.md`.
