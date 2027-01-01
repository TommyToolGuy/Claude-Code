import puppeteer from "puppeteer-core";
import { execSync } from "node:child_process";
import { totp } from "./totp.mjs";
const base = process.env.BASE ?? "http://localhost:3100";
const shots = process.env.SHOTS ?? "/tmp/p6shots";
const CRON = process.env.CRON_SECRET ?? "local-cron-secret-0123456789abcdef";
execSync(`mkdir -p ${shots}`);
const DB = (process.env.DATABASE_URL ?? "postgresql://smile702:devpassword@localhost:5432/smile702");
const sql = (q) => execSync(`psql ${DB} -Atc "${q.replace(/"/g, '\\"')}"`).toString().trim();

const b = await puppeteer.launch({ executablePath: process.env.CHROME_PATH ?? "/usr/bin/google-chrome", args: ["--no-sandbox"] });
let p;
const errs = [];
async function newPage() {
  const ctx = await b.createBrowserContext();
  p = await ctx.newPage();
  await p.setViewport({ width: 1280, height: 1000 });
  p.on("dialog", (d) => d.accept());
  p.on("pageerror", (e) => errs.push(e.message));
  p.on("console", (m) => m.type() === "error" && !m.text().includes("404") && errs.push(m.text()));
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const text = () => p.evaluate(() => document.body.innerText);
const go = (u) => p.goto(u.startsWith("http") ? u : base + u, { waitUntil: "networkidle0" });
const shot = (n) => p.screenshot({ path: `${shots}/${n}.png`, fullPage: true });
const check = (label, cond) => {
  console.log(`${cond ? "PASS" : "FAIL"} ${label}`);
  if (!cond) process.exitCode = 1;
};
async function type(sel, v) {
  await p.$eval(sel, (e) => (e.value = ""));
  await p.type(sel, String(v));
}
async function clickSubmit(label) {
  for (const bt of await p.$$("main form button[type=submit]")) {
    if ((await p.evaluate((e) => e.textContent, bt)).includes(label)) {
      await bt.click();
      await sleep(1500);
      await p.waitForNetworkIdle({ idleTime: 300 }).catch(() => {});
      return;
    }
  }
  throw new Error("no button " + label);
}
async function waitFor(q, want = (v) => v && v !== "0", tries = 20) {
  for (let i = 0; i < tries; i++) {
    const v = sql(q);
    if (want(v)) return v;
    await sleep(500);
  }
  return sql(q);
}
const linkFrom = (preview, path) => preview.match(new RegExp(`https?://[^\\s]+${path}[^\\s]*`))?.[0];

// ── Security headers and cron endpoint ──
let res = await fetch(base + "/");
check("CSP header on pages", (res.headers.get("content-security-policy") ?? "").includes("frame-ancestors 'none'"));
res = await fetch(base + "/request/notatoken");
check("private links: no-referrer + no-store", res.headers.get("referrer-policy") === "no-referrer" && res.headers.get("cache-control")?.includes("no-store"));
check("cron rejects without secret", (await fetch(base + "/api/cron", { method: "POST" })).status === 401);

// ── 1. Patient sends a request with email and text updates ──
await newPage();
const waitHeading = (t) => p.waitForFunction((t) => document.querySelector("form h2")?.textContent.includes(t), { timeout: 15000 }, t);
const clickText = async (sel, t) => {
  for (const el of await p.$$(sel)) if ((await p.evaluate((e) => e.textContent, el)).includes(t)) return el.click();
  throw new Error("not found " + t);
};
const nextBtn = () => p.click("form button[type=submit]");
await go("/find-a-dentist?zip=89146");
await p.waitForSelector("form h2");
await clickText("label", "General Dentistry");
await nextBtn();
await waitHeading("How soon");
await clickText("label", "Within a week");
await nextBtn();
await waitHeading("pay");
await clickText("label", "pay myself");
await nextBtn();
await waitHeading("matches");
await nextBtn();
await waitHeading("reach you");
await p.type("#firstName", "Phase");
await p.type("#lastName", "Six");
await p.type("#phone", "702-555-0177");
await p.type("#email", "phase6.patient@example.com");
await sleep(200);
check("SMS updates opt-in shown once phone entered", Boolean(await p.$("#updatesBySms")));
await p.click("#updatesBySms");
await p.click("#consentShare");
const shownContactConsent = await p.$eval("#consentContact", (e) => e.closest("label")?.innerText.trim() ?? "");
await p.click("#consentContact");
await p.click("#consentTerms");
await nextBtn();
await p.waitForFunction(() => location.pathname.endsWith("/confirmation"), { timeout: 20000 });
const ref = new URL(p.url()).searchParams.get("ref");
const refId = sql(`select id from referrals where reference='${ref}'`);
check("contact consent stored is the sentence the patient ticked", shownContactConsent.length > 20 && sql(`select text_snapshot from consent_records where referral_id='${refId}' and type::text like 'CONTACT_BY_%'`) === shownContactConsent);
check("request created", Boolean(refId));
check("SMS updates consent stored", sql(`select count(*) from consent_records where referral_id='${refId}' and type='STATUS_UPDATES_BY_SMS'`) === "1");
check("consent version recorded", sql(`select count(*) from consent_records where referral_id='${refId}' and version='2027-01-draft-3'`) !== "0");
await waitFor(`select count(*) from notifications where template='practice_new_request' and channel='EMAIL' and status='SENT' and created_at > now() - interval '1 minute'`);
const prPreview = sql(`select preview_text from notifications where template='practice_new_request' and channel='EMAIL' order by created_at desc limit 1`);
check("practice alert sent, links to portal only", prPreview.includes("/dashboard/referrals/") && !/Phase|Six|0177|phase6/.test(prPreview));
check("practice message: address cleared after send", sql(`select count(*) from notifications where template='practice_new_request' and status='SENT' and recipient is not null`) === "0");
await waitFor(`select count(*) from notifications where referral_id='${refId}' and template='patient_request_received' and status='SENT'`, (v) => v === "2");
check("patient got email + text", sql(`select string_agg(channel::text, ',' order by channel) from notifications where referral_id='${refId}' and template='patient_request_received'`) === "EMAIL,SMS");
const recvPreview = sql(`select preview_text from notifications where referral_id='${refId}' and template='patient_request_received' and channel='EMAIL'`);
const link1 = linkFrom(recvPreview, "/request/");
check("patient email has private link", Boolean(link1));

// ── 2. Patient link shows who has their info ──
await go(link1);
let t = await text();
check("patient page shows reference", t.includes(ref));
check("patient page lists practice that received it", t.includes("Who has your information") && t.includes("Waiting for the practice"));
await shot("patient-request");
check("bad token shows expired page", await (async () => {
  await go("/request/" + "x".repeat(43));
  return (await text()).includes("expired or isn't valid");
})());

// ── 3. Offer expires → cron → patient asked to choose; choosing needs consent ──
sql(`update referral_matches set expires_at = now() - interval '1 minute' where referral_id='${refId}' and status='OFFERED'`);
res = await fetch(base + "/api/cron", { method: "POST", headers: { authorization: `Bearer ${CRON}` } });
const cronJson = await res.json();
check("cron runs with secret", res.status === 200 && cronJson.expiredOffers >= 1);
check("patient NOT auto-sent to backup", sql(`select count(*) from referral_matches where referral_id='${refId}' and status='OFFERED'`) === "0");
await waitFor(`select count(*) from notifications where referral_id='${refId}' and template='patient_choose_next' and status='SENT'`);
const link2 = linkFrom(sql(`select preview_text from notifications where referral_id='${refId}' and template='patient_choose_next' and channel='EMAIL'`), "/request/");
check("patient asked to choose another practice", Boolean(link2));
await go(link2);
t = await text();
check("choose-another section shown", t.includes("Choose another practice"));
await shot("patient-choose-next");
const firstChoose = await p.$$eval("main form button[type=submit]", (bs) => bs.map((x) => x.textContent).find((s) => s.startsWith("Send my request to")));
await clickSubmit(firstChoose);
check("choosing needs consent tick", sql(`select count(*) from referral_matches where referral_id='${refId}' and status='OFFERED'`) === "0");
await (await p.$("main input[name=agree]")).click();
await clickSubmit(firstChoose);
check("backup offered after patient consent", sql(`select count(*) from referral_matches where referral_id='${refId}' and status='OFFERED'`) === "1");
check("patient-link consent recorded", sql(`select count(*) from referral_events where referral_id='${refId}' and type='offered' and data->>'via'='patient_link'`) === "1");
res = await fetch(base + "/api/cron", { method: "POST", headers: { authorization: `Bearer ${CRON}` } });
check("cron is safe to repeat (no duplicate choose emails)", sql(`select count(*) from notifications where referral_id='${refId}' and template='patient_choose_next' and channel='EMAIL'`) === "1");

// ── 4. Delete my data ──
await go(link2);
await (await p.$("main input[name=confirm]")).click();
await clickSubmit("Delete my information");
await p.waitForFunction(() => location.pathname === "/request/deleted", { timeout: 10000 }).catch(() => {});
check("delete redirects to confirmation", p.url().endsWith("/request/deleted"));
check("patient identity erased", sql(`select p.email is null and p.phone is null and p.deleted_at is not null from patients p join referrals r on r.patient_id=p.id where r.id='${refId}'`) === "t");
check("open offers withdrawn", sql(`select count(*) from referral_matches where referral_id='${refId}' and status in ('OFFERED','PROPOSED')`) === "0");
check("consents revoked", sql(`select count(*) from consent_records where referral_id='${refId}' and revoked_at is null`) === "0");
await go(link1);
check("links stop working after deletion", (await text()).includes("expired or isn't valid"));

// ── 5. Privacy request + contact form ──
await go("/privacy/request");
await p.select("#f-type", "DELETE");
await type("#f-name", "Pat Example");
await type("#f-email", "pat.privacy@example.com");
await type("#f-reference", "nonsense");
await clickSubmit("Send privacy request");
check("privacy form validates reference", (await text()).includes("References look like"));
await type("#f-reference", ref);
await clickSubmit("Send privacy request");
check("privacy request saved with 45-day due date", sql(`select (due_at::date - created_at::date) from privacy_requests where email='pat.privacy@example.com' order by created_at desc limit 1`) === "45");
await waitFor(`select count(*) from notifications where template='privacy_request_received' and status='SENT'`);
check("requester acknowledged + admins alerted", sql(`select count(*) from notifications where template='admin_privacy_request'`) !== "0");
await shot("privacy-request");
await go("/contact");
await type("#f-name", "Casey Contact");
await type("#f-email", "casey@example.com");
await p.select("#f-topic", "dentist");
await type("#f-message", "I'd like to learn about joining.");
await clickSubmit("Send message");
check("contact message saved", sql(`select count(*) from contact_messages where email='casey@example.com'`) !== "0");
await shot("contact");
await go("/about");
check("about page live", (await text()).includes("Finding a dentist shouldn"));
await go("/legal/privacy");
check("privacy policy draft live", (await text()).includes("Your rights and choices"));

// ── 6. Password reset ──
await go("/login/forgot");
await type("#f-email", "nobody@example.com");
await clickSubmit("Email me a reset link");
check("unknown email gets the same answer", (await text()).includes("If an account uses that email"));
await type("#f-email", "dentist@example.com");
await clickSubmit("Email me a reset link");
await waitFor(`select count(*) from notifications where template='auth_password_reset' and status='SENT'`);
const resetLink = linkFrom(sql(`select preview_text from notifications where template='auth_password_reset' order by created_at desc limit 1`), "/login/reset");
check("reset email has link", Boolean(resetLink));
await go(resetLink);
await type("#f-password", "Smile702-new-pass-1!");
await type("#f-confirm", "Smile702-new-pass-1!");
await clickSubmit("Save new password");
await p.waitForFunction(() => location.search.includes("reset=1"), { timeout: 10000 }).catch(() => {});
check("password reset done", p.url().includes("/login?reset=1"));
await go(resetLink);
await type("#f-password", "Another-pass-22!");
await type("#f-confirm", "Another-pass-22!");
await clickSubmit("Save new password");
check("reset link works once", (await text()).includes("expired or was already used"));

// ── 7. Optional two-step for a dentist ──
await go("/login");
await type("#f-email", "dentist@example.com");
await type("#f-password", "Smile702-new-pass-1!");
await clickSubmit("Sign in");
await p.waitForFunction(() => location.pathname.startsWith("/dashboard"), { timeout: 15000 }).catch(() => {});
check("dentist signs in with new password", p.url().includes("/dashboard"));
await go("/account/security");
await clickSubmit("Set up two-step sign-in");
await p.waitForSelector("[data-testid=totp-secret]", { timeout: 10000 });
const dSecret = (await p.$eval("[data-testid=totp-secret]", (e) => e.textContent)).replace(/\s/g, "");
await shot("two-step-setup");
await type("#on-f-code", "000000");
await clickSubmit("Turn on");
check("wrong setup code rejected", (await text()).includes("didn't match"));
await type("#on-f-code", totp(dSecret));
await clickSubmit("Turn on");
check("two-step enabled", sql("select totp_enabled_at is not null from user_credentials c join users u on u.id=c.user_id where u.email='dentist@example.com'") === "t");
check("secret stored encrypted", sql("select totp_secret_enc like 'v1.%' from user_credentials c join users u on u.id=c.user_id where u.email='dentist@example.com'") === "t");
await newPage();
await go("/login");
await type("#f-email", "dentist@example.com");
await type("#f-password", "Smile702-new-pass-1!");
await clickSubmit("Sign in");
await p.waitForFunction(() => location.pathname === "/login/verify", { timeout: 10000 }).catch(() => {});
check("password alone goes to code page", p.url().includes("/login/verify"));
await go("/dashboard");
check("dashboard blocked until code entered", p.url().includes("/login"));
await go("/login/verify");
await type("#f-code", "123456");
await clickSubmit("Verify");
check("wrong code rejected", (await text()).includes("didn't work"));
await sleep(31000); // next 30-second window so the setup code isn't reused
await type("#f-code", totp(dSecret));
await clickSubmit("Verify");
await p.waitForFunction(() => location.pathname.startsWith("/dashboard"), { timeout: 10000 }).catch(() => {});
check("code completes sign-in", p.url().includes("/dashboard"));
await go("/dashboard/settings");
await type("#alert-f-alertPhone", "702-555-0100");
await clickSubmit("Save alert number");
check("practice alert number saved", sql("select alert_phone from dentists where slug='juniper-ridge-family-dental'") === "7025550100");

// ── 8. Admin must set up two-step; admin inbox + sent messages ──
await newPage();
await go("/login");
await type("#f-email", "admin@example.com");
await type("#f-password", "Smile702-admin-dev!");
await clickSubmit("Sign in");
await sleep(1500);
await go("/admin/analytics");
check("admin without two-step is sent to setup", p.url().includes("/account/security?required=1"));
await shot("admin-two-step-required");
await clickSubmit("Set up two-step sign-in");
await p.waitForSelector("[data-testid=totp-secret]");
const aSecret = (await p.$eval("[data-testid=totp-secret]", (e) => e.textContent)).replace(/\s/g, "");
await type("#on-f-code", totp(aSecret));
await clickSubmit("Turn on");
await p.waitForFunction(() => location.pathname === "/admin", { timeout: 10000 }).catch(() => {});
check("admin continues after setup", new URL(p.url()).pathname === "/admin");
await go("/admin/requests");
t = await text();
check("privacy request listed with due date", t.includes("Pat Example") && t.includes("Due"));
await clickSubmit("Save");
await p.select(`select[name=status]`, "COMPLETED");
await clickSubmit("Save");
check("closing needs a written answer", sql("select status from privacy_requests where email='pat.privacy@example.com'") !== "COMPLETED");
await shot("admin-privacy-requests");
await go("/admin/requests?tab=messages");
check("contact message listed", (await text()).includes("Casey Contact"));
await clickSubmit("Mark handled");
check("message handled", sql("select count(*) from contact_messages where email='casey@example.com' and handled_at is not null") !== "0");
await go("/admin/notifications");
t = await text();
check("sent messages log shows masked addresses", t.includes("•••") && !t.includes("phase6.patient@example.com"));
await shot("admin-sent-messages");

console.log("errors:", errs.length ? errs : "none");
await b.close();
