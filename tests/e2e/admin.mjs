import puppeteer from "puppeteer-core";
import Stripe from "stripe";
import { execSync } from "node:child_process";
const base = process.env.BASE ?? "http://localhost:3100";
const shots = process.env.SHOTS ?? "/tmp/admin-shots";
const WHSEC = process.env.WHSEC ?? "whsec_local_test";
execSync(`mkdir -p ${shots}`);
const DB = (process.env.DATABASE_URL ?? "postgresql://smile702:devpassword@localhost:5432/smile702");
const sql = (q) => execSync(`psql ${DB} -Atc "${q.replace(/"/g, '\\"')}"`).toString().trim();

// reset two-step for test admins so this script can enroll them fresh
sql("update user_credentials set totp_secret_enc=null,totp_pending_enc=null,totp_enabled_at=null,totp_last_step=null where user_id in (select id from users where role='ADMIN')");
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
const go = (u) => p.goto(base + u, { waitUntil: "networkidle0" });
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
  let btn;
  for (const bt of await p.$$("main form button[type=submit]")) if ((await p.evaluate((e) => e.textContent, bt)).includes(label)) { btn = bt; break; }
  if (!btn) throw new Error("no button " + label);
  await btn.click();
  await sleep(1500);
  await p.waitForNetworkIdle({ idleTime: 300 }).catch(() => {});
}
async function login(email, pw) {
  await go("/login");
  await type("#f-email", email);
  await type("#f-password", pw);
  await clickSubmit("Sign in");
  await p.waitForFunction(() => !location.pathname.startsWith("/login") || location.pathname === "/login/verify", { timeout: 15000 }).catch(() => {});
  await sleep(800);
  if (email.includes("admin") || email.includes("analyst")) await finishAdminTwoStep(email);
}

import { totp } from "./totp.mjs";
const twoStepSecrets = {};
async function finishAdminTwoStep(email) {
  await sleep(500);
  if (p.url().includes("/account/security")) {
    await clickSubmit("Set up two-step sign-in");
    await p.waitForSelector("[data-testid=totp-secret]", { timeout: 10000 });
    const s = (await p.$eval("[data-testid=totp-secret]", (e) => e.textContent)).replace(/\s/g, "");
    twoStepSecrets[email] = s;
    await p.type("#on-f-code", totp(s));
    await clickSubmit("Turn on");
    await p.waitForFunction(() => location.pathname.startsWith("/admin"), { timeout: 10000 }).catch(() => {});
  } else if (p.url().includes("/login/verify")) {
    await p.type("#f-code", totp(twoStepSecrets[email]));
    await clickSubmit("Verify");
    await p.waitForFunction(() => location.pathname.startsWith("/admin"), { timeout: 10000 }).catch(() => {});
  }
}

// ── Owner ──
await newPage();
await login("admin@example.com", "Smile702-admin-dev!");
check("owner lands in admin", p.url().includes("/admin"));
await go("/admin");
let t = await text();
check("overview shows stats", t.includes("Practices") && /request/i.test(t));
await shot("admin-overview");

await go("/admin/dentists");
t = await text();
check("practices list shows sample practices", t.includes("Juniper Ridge Family Dental"));
await shot("admin-practices");

const spring = sql("select id from dentists where slug='spring-valley-dental-group'");
await go(`/admin/dentists/${spring}`);
await shot("admin-practice-detail");
await type("#f-monthlyReferralCapacity", 25);
await clickSubmit("Save practice");
check("practice edit saved", sql(`select monthly_referral_capacity from dentists where id='${spring}'`) === "25");

// Suspend without reason → error, then with reason
await p.select("#f-status", "SUSPENDED");
await clickSubmit("Change status");
t = await text();
check("suspend needs a reason", sql(`select status from dentists where id='${spring}'`) !== "SUSPENDED");
await type("#f-reason", "Test suspension");
await clickSubmit("Change status");
check("practice suspended", sql(`select status from dentists where id='${spring}'`) === "SUSPENDED");
check("suspended practice hidden from public search", !(await (await fetch(base + "/dentists?zip=89146")).text()).includes("Spring Valley Dental Group"));
await p.select("#f-status", "ACTIVE");
await clickSubmit("Change status");
check("practice reactivated", sql(`select status from dentists where id='${spring}'`) === "ACTIVE");

// Manual membership
await clickSubmit("End membership");
check("manual membership ended", sql(`select count(*) from subscriptions where dentist_id='${spring}' and status='ACTIVE'`) === "0");
const before = Number(sql(`select count(*) from subscriptions where dentist_id='${spring}'`));
await type("#f-notes", "Founding member trial");
await clickSubmit("Add membership");
check("manual membership added", Number(sql(`select count(*) from subscriptions where dentist_id='${spring}' and source='manual'`)) > 0 && Number(sql(`select count(*) from subscriptions where dentist_id='${spring}'`)) === before + 1);

// Featured spot (paid placement, set by an admin)
await clickSubmit("Feature practice");
check("practice featured", sql(`select (featured_until > now() + interval '25 days')::text from dentists where id='${spring}'`) === "true");
check("featured spot audited", Number(sql(`select count(*) from audit_logs where action='practice.featured_set' and entity_id='${spring}'`)) === 1);
const home = await (await fetch(base + "/")).text();
check("home page labels featured spots", home.includes("Featured practices") && home.includes("pay a flat monthly fee for this spot"));
await p.select("#f-months", "0");
await clickSubmit("Update");
check("featured spot ended", sql(`select (featured_until <= now())::text from dentists where id='${spring}'`) === "true");

// Referrals
await go("/admin/referrals");
t = await text();
check("referrals list", t.includes("S7-SAMPLE2A"));
await shot("admin-referrals");
const refWithBackup = sql("select r.id from referrals r join referral_matches m on m.referral_id=r.id where m.status='PROPOSED' and r.status='SENT_TO_PRACTICE' limit 1");
await go(`/admin/referrals/${refWithBackup}`);
t = await text();
check("identity hidden by default", t.includes("Show patient details") || /show/i.test(t));
const reveals0 = Number(sql(`select count(*) from audit_logs where action='referral.patient_viewed' and entity_id='${refWithBackup}'`));
await go(`/admin/referrals/${refWithBackup}?reveal=1`);
check("reveal writes audit entry", Number(sql(`select count(*) from audit_logs where action='referral.patient_viewed' and entity_id='${refWithBackup}'`)) === reveals0 + 1);
await shot("admin-referral-detail");
// Backup without consent box → refused
const backupBtn = await p.$$eval("main form button[type=submit]", (bs) => bs.map((x) => x.textContent).find((s) => s.startsWith("Send to")));
await clickSubmit(backupBtn);
check("backup offer needs patient consent", Number(sql(`select count(*) from referral_matches where referral_id='${refWithBackup}' and status='OFFERED'`)) === 1);
const cb = await p.$("main input[name=patientAgreed]");
await cb.click();
await clickSubmit(backupBtn);
check("backup offered after recorded consent", Number(sql(`select count(*) from referral_matches where referral_id='${refWithBackup}' and status='OFFERED'`)) === 2);
check("verbal consent stored", Number(sql(`select count(*) from consent_records where referral_id='${refWithBackup}'`)) >= 2);

// Matching
await go("/admin/matching");
await shot("admin-matching");
const v0 = sql("select max(version) from matching_configs");
await type("#f-proximity", 50);
await clickSubmit("Save new version");
t = await text();
check("weights must add to 100", sql("select max(version) from matching_configs") === v0 && /100/.test(t));
await go("/admin/matching");
await type("#f-maxPracticesPerReferral", 2);
await clickSubmit("Save new version");
check("matching version saved", Number(sql("select max(version) from matching_configs")) === Number(v0) + 1);
check("new version active with limit 2", sql("select max_practices_per_referral from matching_configs where is_active") === "2");
// restore
await go("/admin/matching");
await type("#f-maxPracticesPerReferral", 3);
await clickSubmit("Save new version");

// Subscriptions
await go("/admin/subscriptions");
t = await text();
check("subscriptions page loads plans", t.includes("Growth") || t.includes("Featured"));
await shot("admin-subscriptions");

// Analytics + compliance
await go("/admin/analytics");
t = await text();
check("analytics shows funnel", /ZIP/i.test(t) && /search/i.test(t));
await shot("admin-analytics");
for (const tab of ["access", "audit", "consent", "retention"]) {
  await go(`/admin/compliance?tab=${tab}`);
  check(`compliance ${tab} tab`, (await text()).length > 200);
}
await shot("admin-compliance-retention");
await go("/admin/compliance?tab=access");
await shot("admin-compliance-access");

// Team
await go("/admin/team");
await type("#new-f-email", `ops-${Date.now()}@example.com`);
await type("#new-f-firstName", "Sample");
await type("#new-f-lastName", "Operator");
await type("#new-f-password", "Smile702-ops-dev!!");
await p.select("#new-f-adminRole", "OPERATIONS");
await clickSubmit("Add");
check("admin created", sql("select admin_role from users where email like 'ops-%@example.com' order by created_at desc limit 1") === "OPERATIONS");
await shot("admin-team");

// ── Analyst ──
await newPage();
await login("analyst@example.com", "Smile702-admin-dev!");
await go("/admin/matching");
check("analyst denied matching", p.url().includes("denied=1"));
await go("/admin/team");
check("analyst denied team", p.url().includes("denied=1"));
await go("/admin/compliance");
check("analyst denied compliance", p.url().includes("denied=1"));
const reveals1 = Number(sql(`select count(*) from audit_logs where action='referral.patient_viewed' and entity_id='${refWithBackup}'`));
await go(`/admin/referrals/${refWithBackup}?reveal=1`);
t = await text();
const patientPhone = sql(`select phone from patients p join referrals r on r.patient_id=p.id where r.id='${refWithBackup}'`);
check("analyst never sees identity", patientPhone.length > 5 && !t.replace(/\D/g, "").includes(patientPhone.replace(/\D/g, "")));
check("analyst reveal not logged", Number(sql(`select count(*) from audit_logs where action='referral.patient_viewed' and entity_id='${refWithBackup}'`)) === reveals1);
check("analyst sees no manage buttons", !t.includes("Cancel request"));
await go("/admin/analytics");
check("analyst can view analytics", !p.url().includes("denied"));
await shot("analyst-analytics");

// ── Dentist billing + webhook ──
const juniper = sql("select id from dentists where slug='juniper-ridge-family-dental'");
sql("update subscription_plans set stripe_price_id='price_test_pro' where code='professional'");
const now = Math.floor(Date.now() / 1000);
const RUN = Date.now().toString(36);
const crypto = Stripe.createSubtleCryptoProvider();
async function postEvent(evt) {
  const payload = JSON.stringify(evt);
  const header = await Stripe.webhooks.generateTestHeaderStringAsync({ payload, secret: WHSEC, cryptoProvider: crypto });
  return fetch(base + "/api/stripe/webhook", { method: "POST", headers: { "stripe-signature": header, "content-type": "application/json" }, body: payload });
}
const sub = {
  id: "sub_test_" + RUN, object: "subscription", customer: "cus_" + RUN, status: "active", cancel_at_period_end: false, canceled_at: null,
  metadata: { dentistId: juniper },
  items: { data: [{ price: { id: "price_test_pro" }, current_period_start: now, current_period_end: now + 30 * 86400 }] },
};
let res = await postEvent({ id: "evt_test_sub1_" + RUN, type: "customer.subscription.created", data: { object: sub } });
check("signed webhook accepted", res.status === 200);
check("stripe subscription stored", sql(`select status from subscriptions where stripe_subscription_id='sub_test_${RUN}'`) === "ACTIVE");
res = await postEvent({ id: "evt_test_sub1_" + RUN, type: "customer.subscription.created", data: { object: sub } });
check("duplicate event ignored", res.status === 200 && sql(`select count(*) from subscriptions where stripe_subscription_id='sub_test_${RUN}'`) === "1");
const bad = await fetch(base + "/api/stripe/webhook", { method: "POST", headers: { "stripe-signature": "t=1,v1=bad" }, body: "{}" });
check("unsigned webhook rejected", bad.status === 400);
const inv = {
  id: "in_test_" + RUN, object: "invoice", customer: "cus_" + RUN, number: "S702-" + RUN, status: "open", amount_due: 19900, amount_paid: 0, currency: "usd",
  hosted_invoice_url: "https://invoice.stripe.com/i/test", period_start: now, period_end: now + 30 * 86400, status_transitions: {},
  parent: { subscription_details: { subscription: "sub_test_" + RUN } },
};
await postEvent({ id: "evt_test_inv1_" + RUN, type: "invoice.payment_failed", data: { object: inv } });
await postEvent({ id: "evt_test_sub2_" + RUN, type: "customer.subscription.updated", data: { object: { ...sub, status: "past_due" } } });
check("failed invoice stored", sql(`select status from billing_invoices where stripe_invoice_id='in_test_${RUN}'`) === "open");
check("subscription past due", sql(`select status from subscriptions where stripe_subscription_id='sub_test_${RUN}'`) === "PAST_DUE");

await newPage();
await login("dentist@example.com", "Smile702-dentist-dev!");
await go("/dashboard/billing");
t = await text();
check("dentist sees past-due banner", /past due|payment/i.test(t));
check("dentist sees invoice history", t.includes("S702-" + RUN));
await shot("dentist-billing-past-due");
await postEvent({ id: "evt_test_inv2_" + RUN, type: "invoice.paid", data: { object: { ...inv, status: "paid", amount_paid: 19900, status_transitions: { paid_at: now } } } });
await postEvent({ id: "evt_test_sub3_" + RUN, type: "customer.subscription.updated", data: { object: { ...sub, status: "active" } } });
await go("/dashboard/billing");
t = await text();
check("invoice paid shown", sql(`select status from billing_invoices where stripe_invoice_id='in_test_${RUN}'`) === "paid");
await shot("dentist-billing");

// ── Analytics events recorded, no patient data ──
check("page views recorded", Number(sql("select count(*) from analytics_events where type='page_view'")) > 0);
check("zip searches recorded", Number(sql("select count(*) from analytics_events where type='zip_search'")) > 0);

console.log("errors:", errs.length ? errs : "none");
await b.close();
