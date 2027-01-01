# Private preview on Cloudflare, browser only

This guide puts Smile 702 on your Cloudflare account with the **fictional sample data**, using only your web browser. You don't need Terminal. Cloudflare builds the site straight from GitHub (the `smile702-platform` branch) every time new code is pushed.

The order matters. First you turn on Cloudflare's sign-in lock (Access), then you create the site, so it is never open to the public.

Time: about 30 minutes, plus about 10 minutes for the first build.

Keep these private: the Neon connection string, the sample passwords and the three secret keys. They go only into Cloudflare's boxes and your password manager, never into a chat or a code file.

Already done: Workers Paid, the Neon database (its tables already exist), and the Hyperdrive connection `smile702-db`. Its ID is in `wrangler.jsonc`.

---

## Part 1: Turn on Zero Trust (one time, about 5 minutes)

1. Open https://one.dash.cloudflare.com/ (Zero Trust). If you see a list of accounts, pick yours.
2. Choose a **team name**. It's only an internal name, e.g. `smile702`.
3. Choose the **Free** plan. Cloudflare asks for a card even for the Free plan, but doesn't charge it.

## Part 2: Lock every Worker before the site exists

1. Open https://dash.cloudflare.com/?to=/:account/workers-and-pages
2. Find the card called **Protect all Workers** and click **Enable Access**.
3. Choose **All traffic**. This covers the main address and any preview addresses.
4. Under **Authentication policy**, choose **Cloudflare account**. Only people who are members of your Cloudflare account can open it.
5. Click **Apply Access**.

From now on, every Worker on your account, including the one you create next, asks visitors to sign in first.

## Part 3: Create the site from GitHub

1. Still on **Workers & Pages**, click **Create application**. Choose the option to import a Git repository (**GitHub**). Sign in to GitHub if asked, and allow Cloudflare to see the `TommyToolGuy/Claude-Code` repository.
2. Pick the **Claude-Code** repository.
3. On the setup screen, enter the fields below. Some may be under **Advanced settings**.

   | Field | Value |
   |---|---|
   | Project / Worker name | `smile702` (must be exactly this; the build checks it) |
   | Branch | `smile702-platform` |
   | Build command | `npm run cf:workers-build` |
   | Deploy command | `npx opennextjs-cloudflare deploy` |
   | Root directory | leave empty (or `/`) |

4. Under **Build variables** (sometimes labeled "Variables and secrets" on the build screen), add these five. Use **Secret** (encrypted) for the last three.

   | Name | Value | Type |
   |---|---|---|
   | `NODE_VERSION` | `22` | Text |
   | `SEED_SAMPLE_DATA` | `1` | Text |
   | `DATABASE_URL` | Your Neon **direct** connection string. In Neon: Connect → turn Connection pooling **off** → copy. The host has no `-pooler` in it. | Secret |
   | `SEED_ADMIN_PASSWORD` | A new password for the sample admin sign-in (10+ characters, with a number or symbol) | Secret |
   | `SEED_DENTIST_PASSWORD` | A new password for the sample dentist sign-in | Secret |

5. Click **Deploy** (or **Save and Deploy**).

The first build takes about 10 minutes. It installs the code, checks the database tables, loads the fictional practices with your two passwords, builds the site and deploys it. You can watch it under the Worker's **Deployments** or **Builds** tab.

If the build screen didn't let you add variables before the first build, that build fails at the database step. That's fine: add the variables under the Worker's **Settings → Build → Variables and secrets**, then click **Retry build**.

## Part 4: Add the secret settings for the running site

The site needs three random keys while it runs. Make each one in your password manager:
- Use its "generate password" option.
- Set the length to **40 or more**, using letters, numbers and symbols.
- Save each one as its own entry, labeled with its name.

1. Open the Worker: **Workers & Pages → smile702 → Settings → Variables and Secrets → Add**.
2. Add these three, each with type **Secret**:
   - `APP_ENCRYPTION_KEY`
   - `IP_HASH_SALT`
   - `CRON_SECRET`
3. Add one more **Secret** named `SITE_URL`, with the site's address as the value, for example `https://smile702.<your-name>.workers.dev` (no slash at the end). Later, change it to your own domain. The 15-minute reminder emails use it for their links. Without it, expiring requests and reminders wait, and nothing is sent with a broken link.
4. Click **Deploy** to apply them.

Use type **Secret** even for `SITE_URL`: plain-text variables added in the dashboard are removed each time a new build deploys.

Never change `APP_ENCRYPTION_KEY` later. If you lose it, every admin has to set up two-step sign-in again.

## Part 5: Check the lock and try the site

1. On the Worker's page, find its address. It looks like `https://smile702.<your-name>.workers.dev`.
2. Open it in a **private/incognito window**. You should see a Cloudflare sign-in page, not the site. That means the lock works. Sign in with your Cloudflare account email (Cloudflare emails you a code).
3. Try these:
   - The home page.
   - `/dentists?zip=89123` (fictional practices should appear).
   - A test request at `/find-a-dentist`.
4. Go to `/login` and sign in as `admin@example.com` with your `SEED_ADMIN_PASSWORD`. Set up two-step sign-in with an authenticator app. You'll see your test request in Admin → Referrals, and the messages it would have sent in Admin → Sent messages. Nothing is really emailed or texted in the preview.
5. Dentist view: sign in as `dentist@example.com` with your `SEED_DENTIST_PASSWORD`.

## Part 6: Tidy up after the first good build

Go to **Workers & Pages → smile702 → Settings → Build → Variables and secrets** and delete these three:
- `SEED_SAMPLE_DATA`
- `SEED_ADMIN_PASSWORD`
- `SEED_DENTIST_PASSWORD`

If you leave them, every new build reloads the sample data and resets the sample sign-ins, including two-step sign-in. Keep `DATABASE_URL` and `NODE_VERSION`: later builds still use them to apply database updates.

Also under **Settings → Build**, turn off builds for other (non-production) branches if that option is on. You only need `smile702-platform`.

## Part 7: Intro videos and phone alerts

Practices with a paid membership can upload a short intro video from **Dashboard → Intro video**. Nothing appears on the site until you approve it. Videos are stored in Cloudflare R2.

**Cost (checked Dec 30, 2026):** R2's free allowance each month is 10 GB of storage, 1 million uploads and 10 million reads, and downloads are free. A video is at most 95 MB, so about 100 approved videos fit in the free 10 GB. Above that, storage costs $0.015 per GB a month, rising to $0.0185 from Jan 1, 2027. Check the [R2 pricing page](https://developers.cloudflare.com/r2/pricing/) for current prices.

Do steps 1 and 2 **before** pushing the video code. The deploy needs the bucket to exist.

1. **Turn on R2:** open **Storage & databases → R2 object storage** (or go to https://dash.cloudflare.com/?to=/:account/r2). If asked, accept R2's terms. Your card is already on file.
2. **Create the bucket:** click **Create bucket**, name it exactly `smile702-videos`, leave the location on Automatic, and click **Create bucket**. Don't turn on public access: the site plays videos through its own address.
3. **Phone alerts (ntfy):**
   - Make a new topic name just for Smile 702. Use your password manager's generator, with **letters and numbers only and 30 or more characters**. Anyone who knows a ntfy topic name can read it, so treat it like a password, and don't reuse the one from your other site.
   - In the ntfy app on your phone, tap **+**, enter that topic name and subscribe.
   - In Cloudflare, open **Workers & Pages → smile702 → Settings → Variables and Secrets → Add**. Type **Secret**, name `NTFY_TOPIC`, and paste the topic name as the value. Click **Deploy**.
   - Optional: if you use your own ntfy server or a ntfy access token, add `NTFY_SERVER` (for example `https://ntfy.example.com`) and `NTFY_TOKEN` the same way.
4. **What you'll get:** when a practice uploads, your phone shows "Smile 702: video to review". Tap **Review video**. You'll sign in to the Cloudflare lock and then the site admin, if you're not already signed in. Then watch the video and tap **Approve and publish** or **Reject** (with a reason the practice sees). The alert itself never contains a button that approves anything, so someone who sees your topic can't approve a video.

## Later updates

Nothing to do. When new code is pushed to `smile702-platform` on GitHub, Cloudflare rebuilds and redeploys by itself. Database updates are applied as part of the build.

## If something goes wrong

- **Build failed:** open the build in the Worker's Deployments/Builds tab and copy the last ~20 lines of the log into the chat. Check first that they don't show your connection string; if they do, remove it.
- **The site opens without a sign-in page:** go back to Part 2 and check that **Protect all Workers** shows as enabled with **All traffic**.
- **"Something went wrong" on every page after deploy:** the Part 4 keys are probably missing. Add them and click Deploy.
