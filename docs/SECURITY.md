# Security and privacy

This is a summary of what's built and what still needs a person to do before launch. It is **not** a HIPAA or legal compliance assessment. Have a Nevada healthcare attorney review it.

## Does HIPAA apply?

Probably not to Smile 702 by itself, but it depends on facts an attorney should confirm:

- HIPAA covers health care providers, health plans and clearinghouses (covered entities) and the businesses that handle health information **on their behalf** (business associates).
- Smile 702 collects information **from patients for itself** to connect them with a practice. That usually isn't "on behalf of" the practice, so Smile 702 is likely not a business associate. Practices become responsible for the information once they receive it.
- If a contract ever has Smile 702 do work for practices with their patients' information (for example, scheduling for them), Smile 702 could become a business associate and would need BAAs with practices and with its own vendors.
- Even if HIPAA doesn't apply, **Nevada's consumer health data law (NRS 603A.400–.550)** probably does (it exempts entities subject to HIPAA), and the **FTC Act and Health Breach Notification Rule** may. The platform is built to those rules: consent before collecting and before each share, no sale, a privacy policy with the required items, and rights to confirm, list recipients, stop sharing and delete, answered within 45 days.

Because it's cheap insurance, the build still uses vendors that offer BAAs (Neon Scale with BAA, Amazon SES, Twilio Security Edition) for anything that touches patient information. Cloudflare signs BAAs only on Enterprise plans; patient data passes through Workers in memory but isn't stored by Cloudflare.

**Never claim the site is "HIPAA compliant."**

## Controls that are built

| Area | What's in place |
| --- | --- |
| Encryption in transit | HTTPS only (Cloudflare), HSTS header, secure cookies |
| Encryption at rest | Database encrypted by the host (Neon/Supabase). Two-step keys are also encrypted field-by-field with `APP_ENCRYPTION_KEY` (AES-256-GCM) |
| Sign-in | PBKDF2-SHA256 password hashes at 100,000 rounds (see the note below), lockout after 5 wrong tries, sessions end after 7 days or 12 idle hours, password reset links work once for 60 minutes and sign out every device |
| Two-step sign-in | Required for all staff (admin) accounts; optional, recommended, for practices. Codes can't be reused; 5 wrong codes end the sign-in |
| Access control | Roles (Owner, Operations, Analyst; practice Owner, Manager, Staff), checked on the server for every page and action. Practices only see their own requests, and patient identity only after accepting |
| Audit log | Sign-ins, failed sign-ins, every view of patient details, every admin change, consent, deletion and privacy requests |
| Rate limits | Shared across all servers (database counters): sign-in, sign-up, password reset, patient requests, private links, privacy and contact forms |
| Input validation | Every form is validated on the server (zod); honeypot fields on public forms |
| Headers | Content Security Policy (no third-party scripts), no framing, no-sniff, strict referrer; private pages are `no-store`, `noindex` and `no-referrer` |
| Third parties | No ad pixels, no analytics vendors, no cookies for visitors. Maps load only on click. Messages never contain health details |
| Consent | Exact wording and version stored for every agreement; patients are asked by name before each practice receives their details |
| Retention | Patient identity deleted automatically after 24 months; privacy requests kept 24 months after closing; contact messages 12 months |
| Scheduled jobs | Every 15 minutes: expire offers, reminders, message retries, data deletion, clean-up |

**Practice intro videos:** uploads need a signed-in practice owner or manager with an active paid membership, checked on the server. They also need a same-site Origin, an MP4/MOV/WebM file of 95 MB or less, a no-patients confirmation, and at most 5 uploads a day. Files go to a private R2 bucket. Only an approved video is served publicly. Pending videos are visible only to admins and that practice's own team. Rejected and replaced files are deleted. The ntfy phone alert holds no practice or patient details and no approve link: approval needs an admin sign-in with two-step.

**Password hashing note (Dec 30):** Cloudflare Workers refuse PBKDF2 above 100,000 rounds, so hashes use 100,000. That is below OWASP's current guidance for PBKDF2-HMAC-SHA256 (600,000). It's acceptable for the private preview with sample accounts. Lockout after 5 wrong tries and database rate limits slow online guessing, but a stolen database would be easier to crack offline. Before real accounts, pick one of these:
- **Argon2id compiled to WebAssembly** (e.g. the `hash-wasm` package), tuned to fit Workers' CPU limits. This is the modern recommendation.
- **A secret "pepper":** HMAC each PBKDF2 hash with a key stored as a Worker secret (not in the database), so a database leak alone can't be cracked.

Either way, the stored format already records the scheme and rounds, so existing hashes can be upgraded at each user's next sign-in.

## Before launch (people tasks)

1. Attorney review of the privacy policy, terms, consent wording, dentist agreement and the HIPAA question above.
2. Sign BAAs where needed (Neon, AWS for SES, Twilio Security Edition).
3. Set strong secrets: `APP_ENCRYPTION_KEY`, `CRON_SECRET`, `IP_HASH_SALT`, and keep copies in a password manager.
4. Turn on database backups with point-in-time restore (Neon does this by default) and test a restore once.
5. In Cloudflare: "Always Use HTTPS", the WAF managed rules, and a rate-limiting rule on `/login` and `/find-a-dentist` (see DEPLOY-CLOUDFLARE.md).
6. Give each staff member their own account with the smallest role that works. Remove accounts the day someone leaves.
7. Run an independent security review / penetration test before taking real patient requests. The automated permission tests (`tests/e2e/permissions.mjs`) are a starting point, not a substitute. See `docs/LAUNCH-CHECKLIST.md`.

## Incident response

If you think patient or practice information was exposed:

1. **Contain.** Suspend affected accounts (Admin → Admin team / Practices). To sign everyone out, run `UPDATE sessions SET revoked_at = now() WHERE revoked_at IS NULL;` in the database console. Rotate any leaked keys (Stripe, AWS, Twilio, database password, `CRON_SECRET`). If needed, take the site offline by disabling the Worker's route in Cloudflare.
2. **Preserve evidence.** Export the audit log (Compliance → Audit log) and Cloudflare logs before they roll off. Don't delete anything.
3. **Assess.** What data, how many people, Nevada residents, when, and whether it was encrypted.
4. **Get advice the same day** from your attorney. Notification deadlines may apply:
   - Nevada data breach law (NRS 603A.220): notify affected residents without unreasonable delay; larger breaches also require notifying consumer reporting agencies.
   - FTC Health Breach Notification Rule, if it applies: notify individuals within 60 days; breaches of 500+ people also require notifying the FTC and, for 500+ residents of one state, the media.
   - If Smile 702 has become a HIPAA business associate: notify the practice (covered entity) without unreasonable delay and within 60 days.
5. **Notify** as advised, with what happened, what information, what you're doing, and what people can do.
6. **Fix and review.** Fix the cause, write down what happened and what changed, and update this document.

Keep a simple incident log (date, what happened, who was notified, when) even for small events.
