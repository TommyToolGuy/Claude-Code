# Smile 702 — Dental Referral Platform

A free-for-patients service that connects people in Las Vegas and Henderson with verified, participating dental practices. "Smile 702" is the working brand name; change it in `src/config/site.ts` and `src/components/layout/logo.tsx`.

## Run it on your computer

1. Install Node.js 22 or newer from https://nodejs.org.
2. In this folder, run `npm install` (one time).
3. Copy `.env.example` to `.env.local`.
4. Run `npm run dev` and open http://localhost:3000.

Other commands: `npm run build` (production build), `npm run lint` (code checks).

## Build phases

| Phase | Scope | Status |
|---|---|---|
| 1 | Next.js app, design system, header/footer, Homepage, How It Works | Done |
| 2 | Database, schema, migrations, sample data, dentist profiles, location search | Next |
| 3 | Patient intake wizard, referrals, matching engine, search results | |
| 4 | Dentist registration, dashboard, verification, referral management | |
| 5 | Admin dashboard, roles, analytics, subscriptions | |
| 6 | Integrations, notifications, security controls, consent workflows | |
| 7 | Full testing and deployment documentation | |

Pages from later phases show an "In development" screen so no link is broken.

## Important

- All practice and patient data is fictional sample data. Phone numbers use the reserved 555 range.
- Photo slots show placeholders. Add licensed photos in `public/images/` and list them in `src/content/images.ts`.
- Legal pages will be drafts that require attorney review.

See `docs/ARCHITECTURE.md` for how the platform is put together.
