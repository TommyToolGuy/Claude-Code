# Putting Smile 702 on Cloudflare

**Prefer the browser?** `docs/DEPLOY-CLOUDFLARE-BROWSER.md` does the same without Terminal: Cloudflare builds the site from GitHub (Workers Builds) using `npm run cf:workers-build`.

The site runs on **Cloudflare Workers** (using the OpenNext adapter). The database is a normal PostgreSQL database hosted by **Neon** or **Supabase**, and Cloudflare **Hyperdrive** connects the two quickly and safely.

> **Before real patients use it:** right now the site holds fictional sample data only. Do not collect real patient information until (1) an attorney has reviewed the referral model and legal pages, (2) a security/privacy review is done, and (3) you have signed business associate agreements (BAAs) where needed. As of Dec 2026, Cloudflare generally offers a BAA only on Enterprise contracts, Neon requires its Scale plan plus a signed BAA, and Supabase requires a paid plan with its HIPAA add-on. Check each vendor's current terms.

## What you need

- A Cloudflare account. The **Workers Paid plan ($5/month)** is recommended: the free plan allows only 10 ms of processing per page view, which is too tight for database pages. Hyperdrive is included.
- A Neon (neon.tech) or Supabase (supabase.com) account. The free tier is fine for testing.
- Node.js 22+ on your computer, and this code (`npm install` once).

## One-time setup (about 20 minutes)

1. **Create the database.** In Neon or Supabase, create a project in a US West region (closest to Las Vegas). Copy the PostgreSQL connection string. It looks like `postgresql://user:password@host/dbname?sslmode=require`.
   - Supabase: use the "Direct connection" or "Session pooler" string, not the "Transaction pooler" one.

2. **Create the tables, the reference data and your owner account.** In this folder run (paste your string in place of `...`):
   ```
   DATABASE_URL="postgresql://..." npm run db:deploy
   DATABASE_URL="postgresql://..." npm run db:seed:prod
   DATABASE_URL="postgresql://..." npm run admin:create-owner
   ```
   - `db:seed:prod` loads only reference data: services, insurance plan names, Las Vegas and Henderson ZIP codes, membership plans and matching rules. No sample practices and no sample sign-ins. It's safe to run again; it never undoes changes made in the admin dashboard.
   - `admin:create-owner` asks for your email, name and a temporary password, and creates the first Owner admin. You set up two-step sign-in the first time you sign in. Add the rest of the team from Admin → Admin team.
   - **Private staging/demo site only:** to load the fictional sample practices on a hosted database, run `SEED_SAMPLE_DATA=1 SEED_ADMIN_PASSWORD="..." SEED_DENTIST_PASSWORD="..." npm run db:seed` instead. Never do this on the live database.

3. **Log in to Cloudflare from your computer:**
   ```
   npx wrangler login
   ```

4. **Create the Hyperdrive connection:**
   ```
   npx wrangler hyperdrive create smile702-db --connection-string="postgresql://..."
   ```
   It prints an `id`. Open `wrangler.jsonc` and replace `REPLACE_WITH_YOUR_HYPERDRIVE_ID` with it.

5. **Add the IP-scrambling secret** (any long random string; `openssl rand -hex 32` makes one):
   ```
   npx wrangler secret put IP_HASH_SALT
   ```
   (If the Worker doesn't exist yet, Wrangler offers to create it. Say yes.)

   Then add the other secrets the same way (each command asks you to paste the value):
   ```
   npx wrangler secret put APP_ENCRYPTION_KEY     # openssl rand -base64 32  (save a copy in your password manager)
   npx wrangler secret put CRON_SECRET            # openssl rand -hex 24
   npx wrangler secret put NEXT_PUBLIC_SITE_URL   # https://yourdomain.com (used in email links)
   ```
   Email, text and Stripe keys are added the same way when you're ready: see `docs/NOTIFICATIONS.md` and `docs/STRIPE.md`.

6. **Deploy:**
   ```
   npm run cf:deploy
   ```
   It prints a `*.workers.dev` address. Open it and check the homepage, `/dentists?zip=89123`, and a test request at `/find-a-dentist`.

## Each later update

Run `npm run cf:deploy` again. If the database schema changed, run step 2's `db:deploy` command first.

## Your own domain

In the Cloudflare dashboard: Workers & Pages → smile702 → Settings → Domains & Routes → Add → Custom domain (for example `smile702.com`). The domain must be on your Cloudflare account. Then put `NEXT_PUBLIC_SITE_URL=https://yourdomain.com` in a `.env.production` file in this folder (it is baked in when the site is built) and deploy again.

## Recommended protections (Cloudflare dashboard)

- **Rate limiting:** Security → WAF → Rate limiting rules. Add a rule for paths starting with `/find-a-dentist` (for example, 20 requests per minute per IP). The app also limits requests itself, but that limit is per server copy and resets.
- **Bot Fight Mode:** Security → Bots → turn on.
- Don't add analytics or ad pixels to request pages without a privacy review.

## Test the Cloudflare version on your computer

```
npm run cf:preview
```
Opens a local copy that runs the same way Cloudflare does, at http://localhost:8787. It uses the `localConnectionString` in `wrangler.jsonc` (your local database).

## If something goes wrong

- **"No database connection"**: the Hyperdrive id in `wrangler.jsonc` is missing or wrong.
- **Pages load but show no dentists**: step 2 (seed) wasn't run against the hosted database.
- **See live errors**: `npx wrangler tail`, or Workers & Pages → smile702 → Logs.

## Technical notes

- `DEPLOY_TARGET=cloudflare` (set by the `cf:*` scripts) swaps in a Workers build of the Prisma database client (`src/generated/prisma-cf`, "small" query compiler) and trims build tools out of the upload (`outputFileTracingExcludes` in `next.config.ts`). 
- Each request gets its own database client, as Workers require. Hyperdrive pools the actual connections.
- The Worker entry is `cloudflare/worker.ts`: it reuses OpenNext's handler for web requests and adds a `scheduled()` handler. The Cron Trigger in `wrangler.jsonc` (every 15 minutes) calls `POST /api/cron` with `CRON_SECRET`, which expires unanswered offers, sends reminders, retries failed messages and deletes data past its retention date. Test locally with `npx wrangler dev --test-scheduled` and open `/__scheduled`.
- Upload size as of Phase 6: about 13.3 MB uncompressed (3.4 MB compressed). Since September 2026 Cloudflare's only size limit is 64 MB uncompressed on every plan, so size isn't a concern. Workers Paid ($5/month) is still recommended because the free plan allows only 10 ms of CPU time per request.
- Next.js "Cache Components" is turned off until the adapter supports it.
