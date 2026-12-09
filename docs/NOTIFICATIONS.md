# Email and text messages

## What gets sent

| Who | When | Email | Text |
| --- | --- | --- | --- |
| Practice team | New patient request | ✓ | ✓ if the practice saved an alert number |
| Practice team | Request expires in under 12 hours | ✓ | ✓ |
| Practice team | Registration received, approved, sent back | ✓ | |
| Practice team | A patient they accepted deleted their information | ✓ | |
| Patient | Request received (with private link) | ✓ if given | ✓ if they ticked the text box |
| Patient | A practice accepted | ✓ | ✓ |
| Patient | Practice couldn't take it: choose another (we never share until they do) | ✓ | ✓ |
| Patient | No practice could take it | ✓ | ✓ |
| Anyone | Password reset, password changed, two-step turned on/off | ✓ | |
| Privacy requester | Request received, with the 45-day answer date | ✓ | |
| Owners and Operations staff | New privacy request or contact message | ✓ | |

**Privacy rule:** messages never contain a patient's name, contact details, type of care, insurance or anything else about their health. Practices get a link to sign in; patients get a private link (`/request/…`) that works for 60 days. This keeps health information out of inboxes, lock screens and the providers' logs.

All messages go through an outbox (Admin → **Sent messages**). They're sent right after the page responds, and failed ones are retried up to 5 times by the scheduled job. Once a message is sent, its address is masked and its contents cleared.

## Test mode (default)

With `EMAIL_PROVIDER` unset (or `log`), nothing is sent. Each message shows up in Admin → Sent messages with a **Preview**, so you can click through every flow before connecting a real provider.

## Email: Amazon SES

Amazon SES is HIPAA eligible under the AWS Business Associate Addendum, and works from Cloudflare Workers.

1. In AWS, open **Amazon SES** in one region (for example `us-west-2`) and **verify your domain** (SES shows DNS records to add in Cloudflare DNS; add the DKIM records and a custom MAIL FROM domain).
2. Ask AWS to move SES out of the sandbox (SES → Account dashboard → Request production access). In the sandbox you can only send to addresses you verified.
3. If HIPAA applies (see `docs/SECURITY.md`), accept the **AWS Business Associate Addendum** in **AWS Artifact** before sending real patient messages.
4. Create an IAM user with only the `ses:SendEmail` permission and make an access key.
5. Add the settings (locally in `.env`, on Cloudflare with `npx wrangler secret put NAME`):
   - `EMAIL_PROVIDER=ses`
   - `EMAIL_FROM="Smile702 <no-reply@yourdomain.com>"`
   - `AWS_SES_REGION`, `AWS_SES_ACCESS_KEY_ID`, `AWS_SES_SECRET_ACCESS_KEY`
6. Add SPF/DMARC records for your domain so messages land in inboxes.

## Text messages: Twilio

Texts are **off** by default.

1. Create a Twilio account and buy a local Las Vegas (702/725) number.
2. Register the number for **A2P 10DLC** (required by US carriers for business texting). Describe the use as "appointment request updates, no marketing", and give the opt-in wording shown on the patient form.
3. Create a **Messaging Service**, add the number, and keep Advanced Opt-Out on (Twilio handles STOP/HELP replies).
4. If HIPAA applies, Twilio signs a BAA only on its **Security or Enterprise Edition**. Upgrade first.
5. Settings: `SMS_PROVIDER=twilio`, `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_MESSAGING_SERVICE_SID`.

Patients only get texts if they tick the optional box (saved as a consent record). Practices only get texts at the alert number they enter in Settings.

## Google Maps (optional)

- `GOOGLE_MAPS_API_KEY` (server only): looks up the exact position of office addresses when a practice saves one. Restrict the key to the Geocoding API. Without it, the ZIP code's center is used.
- `NEXT_PUBLIC_GOOGLE_MAPS_EMBED_KEY`: adds a **Show map** button on practice pages. The map only loads when someone clicks it. Restrict the key to the Maps Embed API and to your domain.

Google never receives anything about patients: only practice office addresses.
