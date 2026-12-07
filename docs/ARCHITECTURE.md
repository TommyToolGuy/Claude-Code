# Architecture (plain English)

## What the platform is made of

| Part | What we use | Why |
|---|---|---|
| Website and dashboards | Next.js 16 (React, TypeScript) | One codebase serves the public site, the patient intake, the dentist portal, the admin dashboard and the server logic. |
| Styling | Tailwind CSS 4 + shadcn/ui-style components | Brand colors, spacing and shadows live in one file (`src/app/globals.css`), and every page reuses the same buttons, cards and fields. |
| Icons | Lucide (plus a custom tooth icon) | Clean line icons that match the brand. |
| Font | Manrope (bundled with the site) | No calls to Google Fonts, so no visitor data goes to a third party. |
| Database (Phase 2) | PostgreSQL with Prisma | Reliable, widely supported, and runs on AWS (RDS) with encryption at rest. |
| Sign-in (Phase 4/5) | AWS Cognito | Separate roles for patients, dentists and admins, with AWS's HIPAA-eligible service list and BAA available. |
| Billing (Phase 5) | Stripe | Dentist subscriptions only. Patients never pay. |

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
- No analytics, advertising pixels or third-party scripts are installed. Any added later must never receive patient information.
- Practices pay a flat membership, disclosed in the footer and on How It Works. No per-referral fee feature will be switched on without legal review (Nevada NRS 631.3465).
- Testimonials are marked as samples. Replace them only with real stories collected with written permission.
