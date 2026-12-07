# Database guide (plain English)

The platform stores its information in PostgreSQL. Prisma (the "ORM") turns the
schema in `prisma/schema.prisma` into database tables and gives the app a safe,
typed way to read and write them.

## Tables

| Table | What it holds |
|---|---|
| users | Sign-in accounts with a role: patient, dentist (practice staff) or admin |
| patients | Patient identity (name, email, phone). Kept apart from everything else |
| dentists | Dental practices (the businesses), their status and verification |
| practice_members | Which user accounts can manage which practice |
| practice_providers | Individual licensed dentists at a practice, with license verification |
| dentist_locations | Office addresses, coordinates, hours and confirmed availability |
| services / dentist_services | The 9 care categories and which practices offer them |
| insurance_plans / dentist_insurance | Insurance plans and which practices work with them (with "confirmed" dates) |
| service_areas / zip_codes | Markets we serve and ZIP code center points for distance search |
| referrals | A patient's request: ZIP, service, urgency, insurance. No identity here |
| referral_matches | Practices proposed or offered for a referral, with the score breakdown |
| referral_events | Timeline of everything that happens to a referral |
| matching_configs | Admin-adjustable matching weights (30/30/20/10/10 to start) |
| subscription_plans / subscriptions | Dentist membership plans and who is on which plan |
| reviews | Real patient reviews only (none are seeded) |
| notifications | Emails/texts sent. Never contain health details |
| consent_records | What a patient agreed to, when, and the exact wording they saw |
| audit_logs | Who did what, when |

## Rules built into the design

- **Identity is separate.** Referrals point to a patient record only after the patient shares contact details and consents.
- **Unverified data is labeled.** Practices, dentists, services, insurance and hours each carry a verification status or "confirmed" date. Availability starts as "unknown" and is never shown until a practice confirms it.
- **Referral capacity belongs to the practice**, not the plan. Paying more never buys more referrals.
- **Medicaid** is in the insurance list but switched off until the legal review is done.
- **Sample data** is flagged `is_sample_data` and labeled "Fictional sample practice" on the site.

## Common commands

| Command | What it does |
|---|---|
| `docker compose up -d` | Starts the local database |
| `npm run db:migrate` | Applies schema changes and records a migration |
| `npm run db:seed` | Loads fictional sample data (safe to re-run) |
| `npm run db:reset` | Wipes the local database and rebuilds it with sample data |
| `npm run db:studio` | Opens a browser view of the database |
