# Smile 702 — Dental Referral Platform

A free-for-patients service that connects people in Las Vegas and Henderson with verified, participating dental practices. "Smile 702" is the working brand name; change it in `src/config/site.ts` and `src/components/layout/logo.tsx`.

## Run it on your computer

1. Install Node.js 22 or newer from https://nodejs.org, and Docker Desktop from https://www.docker.com/products/docker-desktop.
2. In this folder, run `npm install` (one time).
3. Copy `.env.example` to `.env` (the database line already matches the local database).
4. Start the database: `docker compose up -d`
5. Create the tables and load fictional sample practices: `npm run db:migrate` then `npm run db:seed`
6. Run `npm run dev` and open http://localhost:3000. Try http://localhost:3000/dentists?zip=89052

To put the site online with Cloudflare, follow `docs/DEPLOY-CLOUDFLARE.md`.

Sample sign-ins on your computer (created by `npm run db:seed`, local database only):
- Dentist: `dentist@example.com` / `Smile702-dentist-dev!` (Juniper Ridge Family Dental, with sample referrals)
- Practice waiting for review: `pending@example.com` / `Smile702-dentist-dev!`
- Admin (Owner): `admin@example.com` / `Smile702-admin-dev!` (full admin dashboard at /admin)
- Admin (Analyst, read-only, no patient identity): `analyst@example.com` / `Smile702-admin-dev!`
- Admin (Operations: practices, referrals, privacy requests; no billing, matching or team): `operations@example.com` / `Smile702-admin-dev!`

Staff accounts must set up two-step sign-in (an authenticator app) the first time they sign in to a production build. To skip it on your own computer only, add `ADMIN_REQUIRE_TWO_STEP=false` to `.env`. Re-running `npm run db:seed` resets the sample accounts.

Stripe billing is optional locally; see `docs/STRIPE.md`. Emails and texts are not sent until you connect a provider; until then you can read them in Admin → Sent messages (see `docs/NOTIFICATIONS.md`). Security controls and the incident plan are in `docs/SECURITY.md`.

Other commands: `npm run build` (production build), `npm run lint` (code checks), `npm run typecheck`, `npm test` (unit tests), `npm run test:e2e` (browser tests; see `docs/TESTING.md`). See `docs/DATABASE.md` for database commands.

**Going live:** follow `docs/LAUNCH-CHECKLIST.md`, then `docs/DEPLOY-CLOUDFLARE.md` (Terminal) or `docs/DEPLOY-CLOUDFLARE-BROWSER.md` (browser only).

## Build phases

| Phase | Scope | Status |
|---|---|---|
| 1 | Next.js app, design system, header/footer, Homepage, How It Works | Done |
| 2 | Database, schema, migrations, sample data, dentist profiles, location search | Done |
| 3 | Patient intake wizard, referrals, matching engine, search results | Done |
| 4 | Dentist registration, dashboard, verification, referral management | Done |
| 5 | Admin dashboard, roles, analytics, subscriptions | Done |
| 6 | Integrations, notifications, security controls, consent workflows | Done |
| 7 | Full testing and deployment documentation | Done |

## Important

- All practice and patient data is fictional sample data. Phone numbers use the reserved 555 range.
- Photo slots show placeholders. Add licensed photos in `public/images/` and list them in `src/content/images.ts`.
- Legal pages will be drafts that require attorney review.

See `docs/ARCHITECTURE.md` for how the platform is put together.
