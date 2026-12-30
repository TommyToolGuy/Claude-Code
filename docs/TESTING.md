# Testing

Three layers, all using fictional sample data only.

| Command | What it checks | Time |
|---|---|---|
| `npm run lint` and `npm run typecheck` | Code style and TypeScript types | 1 min |
| `npm test` | Unit tests: matching engine, admin permissions matrix, Stripe status and webhook signatures, passwords, form rules, message wording (no health details), email/text providers, two-step codes, distances, hours and search filters | seconds |
| `npm run test:e2e` | Real browser tests against a running site (below) | about 10 min |

## Browser tests (`tests/e2e/`)

Each suite drives Chrome through the site like a person would.

| Suite | Covers |
|---|---|
| `flow3` | Patient request wizard: one practice, paying myself, up to 3 practices, a preferred practice, no-match case |
| `admin` | Admin dashboard as Owner and Analyst: verification, practices, referrals, backups, matching rules, plans, Stripe webhook (locally signed), analytics |
| `portal` | Dentist registration, profile, offices, services, insurance, licenses, verification, accepting and declining requests |
| `phase6` | Emails and texts in the outbox, private patient links (choose a backup, cancel, delete), privacy requests, password reset, two-step sign-in, scheduled jobs |
| `permissions` | Every admin and dashboard page for 6 kinds of user (visitor, dentist, practice under review, Analyst, Operations, Owner); patient names hidden from Analysts; forged requests with the wrong account (wrong admin role, signed out, dentist on admin forms, another practice's request or office), each with a control that proves the same form works for the right account |
| `video` | Practice intro videos: no upload without an active paid membership (page and server), the no-patients confirmation, file type, other-website uploads refused, real upload with progress, phone alert content (no practice name, no approve button), private until approved, admin review on a phone-sized screen, public playback with seeking, a rejected replacement leaves the old video live. For the alert check, start the site with `NTFY_TOPIC=e2e-test NTFY_SERVER=http://localhost:3199` |
| `crawl` | Every page at phone (390px), tablet (820px) and desktop sizes: errors, sideways scrolling, broken links, and an automated accessibility scan (axe, WCAG 2 AA) |

### Running them on your computer

1. Start the database and load sample data: `npm run db:deploy && npm run db:seed`.
2. Build and start the site with test settings:
   ```
   npm run build
   SMS_PROVIDER=log STRIPE_WEBHOOK_SECRET=whsec_local_test npm start
   ```
3. In another terminal: `npm run test:e2e` (or only some suites: `npm run test:e2e -- permissions crawl`).

Settings: `BASE` (site address, default `http://localhost:3000`), `CHROME_PATH` (default `/usr/bin/google-chrome`; on a Mac use `"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"`), `SHOTS` (screenshot folder). The suites reseed the database between runs, so they refuse to run unless `DATABASE_URL` points at a database on your computer.

To test the Cloudflare version instead, run `npm run cf:build` and `npx wrangler dev --port 8788` with a `.dev.vars` file (see `DEPLOY-CLOUDFLARE.md`), then `BASE=http://localhost:8788 npm run test:e2e`.

## Continuous integration

`.github/workflows/ci.yml` runs on every push to `main` or `smile702-platform` and on pull requests: lint, type check, a fresh database built from the migrations, a check that the schema has no changes missing a migration, the seed run twice, unit tests, a production build, then all browser tests. Screenshots and the server log are kept for 7 days under the run's "Artifacts".

## Database checks done in Phase 7

- Fresh install: all migrations apply cleanly to an empty database.
- No drift: `prisma migrate diff` from the migrated database to `schema.prisma` is empty.
- Seed is repeatable: running it twice gives the same row counts.
- Production seed (`npm run db:seed:prod`) loads reference data only (0 practices, 0 users) and leaves admin edits alone when re-run.
- `npm run admin:create-owner` refuses example addresses, weak passwords, existing accounts, and a second Owner.
