import puppeteer from "puppeteer-core";
import { execSync } from "node:child_process";
const base = process.env.BASE ?? "http://localhost:3100";
const shots = process.env.SHOTS ?? "/tmp/portal-shots";
execSync(`mkdir -p ${shots}`);
const sql = (q) => execSync(`psql ${process.env.DATABASE_URL ?? "postgresql://smile702:devpassword@localhost:5432/smile702"} -Atc "${q.replace(/"/g, '\\"')}"`).toString().trim();

// reset two-step for test admins so this script can enroll them fresh
sql("update user_credentials set totp_secret_enc=null,totp_pending_enc=null,totp_enabled_at=null,totp_last_step=null where user_id in (select id from users where role='ADMIN')");
const b = await puppeteer.launch({ executablePath: process.env.CHROME_PATH ?? "/usr/bin/google-chrome", args: ["--no-sandbox"] });
let p;
const errs = [];
async function newPage() {
  const ctx = await b.createBrowserContext();
  p = await ctx.newPage();
  await p.setViewport({ width: 1280, height: 1000 });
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
  await p.type(sel, v);
}
async function submit(formIndex = 0, label) {
  const forms = await p.$$("main form");
  let btn;
  if (label) {
    for (const bt of await p.$$("main form button[type=submit]")) if ((await p.evaluate((e) => e.textContent, bt)).includes(label)) btn = bt;
  } else btn = await forms[formIndex].$("button[type=submit]");
  await btn.click();
  await sleep(1500);
  await p.waitForNetworkIdle({ idleTime: 300 }).catch(() => {});
}
async function login(email, pw) {
  await go("/login");
  await type("#f-email", email);
  await type("#f-password", pw);
  await submit();
  await p.waitForFunction(() => !location.pathname.startsWith("/login") || location.pathname === "/login/verify", { timeout: 15000 }).catch(() => {});
  await sleep(800);
  if (email.includes("admin") || email.includes("analyst")) await finishAdminTwoStep(email);
}

import { totp } from "./totp.mjs";
const twoStepSecrets = {};
const clickSubmit = (l) => submit(0, l);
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

// 1. Wrong password and lockout
await newPage();
await go("/login");
await type("#f-email", "dentist@example.com");
await type("#f-password", "wrong-password-1");
await submit();
check("wrong password shows generic error", (await text()).includes("don't match"));

// 2. Dentist login + overview
await login("dentist@example.com", "Smile702-dentist-dev!");
check("dentist lands on dashboard", p.url().endsWith("/dashboard"));
check("overview shows new request", (await text()).includes("Waiting for your answer"));
await shot("dashboard-overview");

// 3. Inbox + detail before accept: no patient identity
await go("/dashboard/referrals");
await shot("referral-inbox");
const newId = sql("select m.id from referral_matches m join referrals r on r.id=m.referral_id where r.reference='S7-SAMPLE2A'");
await go(`/dashboard/referrals/${newId}`);
let t = await text();
check("identity hidden before accept", !t.includes("Patient A") && t.includes("appear here after you accept"));
await shot("referral-detail-before");
await submit(0, "Accept request");
await sleep(1000);
t = await text();
check("identity shown after accept", t.includes("Patient A") && t.includes("(702) 555-0181"));
check("accept writes audit log", sql(`select count(*) from audit_logs where action='referral.patient_viewed' and metadata->>'matchId'='${newId}'`) !== "0");
await p.select("#f-outcome", "APPOINTMENT_SCHEDULED");
await submit(0, "Update status");
check("outcome saved", sql(`select outcome from referral_matches where id='${newId}'`) === "APPOINTMENT_SCHEDULED");
check("referral status follows", sql(`select status from referrals where reference='S7-SAMPLE2A'`) === "APPOINTMENT_SCHEDULED");
await shot("referral-detail-after");

// 4. Cross-practice access blocked
const otherId = sql("select m.id from referral_matches m join dentists d on d.id=m.dentist_id where d.slug<>'juniper-ridge-family-dental' limit 1");
if (otherId) {
  const res = await go(`/dashboard/referrals/${otherId}`);
  check("other practice's referral is 404", res.status() === 404);
} else console.log("SKIP cross-practice (no other matches yet)");

// 5. Profile, services, insurance, location, provider edits
await go("/dashboard/profile");
await type("#f-description", "A fictional family practice used to test the dentist dashboard. We see kids and adults, and we speak English and Spanish.");
await submit(0, "Save profile");
check("profile saved", (await text()).includes("Profile saved"));
await type("#f-phone", "123");
await submit(0, "Save profile");
check("profile validation error", (await text()).includes("10-digit phone"));
await shot("profile");

await go("/dashboard/services");
await submit(0, "Save services");
check("services saved", (await text()).includes("Services saved"));

await go("/dashboard/insurance");
const firstSelect = await p.$eval("main select", (e) => e.id);
await p.select(`#${firstSelect.replace(/\./g, "\\.")}`, "OUT_OF_NETWORK_ACCEPTED");
await submit(0, "Save insurance");
check("insurance saved", (await text()).includes("Insurance saved"));
await shot("insurance");

await go("/dashboard/locations");
await shot("locations");
const locLink = await p.$eval('a[href^="/dashboard/locations/c"]', (e) => e.getAttribute("href"));
await go(locLink);
await p.click('input[name="hours.sat.closed"]').catch(() => {});
await submit(0, "Save office");
t = await text();
check("location validation or save", t.includes("Office saved") || t.includes("Enter opening and closing times"));
await shot("location-edit");

await go("/dashboard/dentists");
await p.type("#new-f-fullName", "Dr. Sample Second");
await p.type("#new-f-licenseNumber", "NV-TEST-77");
await submit(0, "Add dentist");
await sleep(2000);
check("provider added", (await text()).includes("Dr. Sample Second"));
await shot("dentists");

for (const u of ["/dashboard/verification", "/dashboard/billing", "/dashboard/settings"]) {
  const r = await go(u);
  check(`${u} loads`, r.status() === 200);
}
await shot("settings");
await go("/dashboard/billing");
await shot("billing");

// 6. Dentist can't open admin
await go("/admin/verifications");
check("dentist blocked from admin", p.url().includes("/login"));

// 7. Registration of a new practice
await newPage();
const email = `newpractice${Date.now()}@example.com`;
await go("/for-dentists");
await shot("for-dentists");
await go("/for-dentists/join");
await submit(0, "Create practice account");
check("registration shows field errors", (await text()).includes("Enter the practice name"));
await type("#f-practiceName", "Sample Test Dental Studio");
await type("#f-practicePhone", "702-555-0199");
await type("#f-addressLine1", "100 Example Way");
await type("#f-city", "Henderson");
await type("#f-zip", "89052");
await type("#f-dentistName", "Dr. Test Sample");
await type("#f-licenseNumber", "nv-55555");
await p.click("#f-services-general");
await p.click("#f-services-cosmetic");
await type("#f-firstName", "Testy");
await type("#f-lastName", "McTest");
await type("#f-email", email);
await type("#f-password", "a-good-password-9");
await type("#f-confirmPassword", "a-good-password-9");
await p.click("#f-agreeAgreement-on");
await p.click("#f-attest-on");
await shot("registration-filled");
await submit(0, "Create practice account");
await p.waitForFunction(() => location.pathname === "/dashboard", { timeout: 15000 }).catch(() => {});
await sleep(1000);
check("registration lands on dashboard", (await text()).includes("Welcome, Testy"));
await shot("dashboard-new-practice");
const newSlug = sql(`select d.slug from dentists d join practice_members pm on pm.dentist_id=d.id join users u on u.id=pm.user_id where u.email='${email}'`);
check("new practice is hidden from public", (await go(`/dentists/${newSlug}`)).status() === 404);

// Finish checklist quickly: description + hours/availability
await go("/dashboard/profile");
await type("#f-description", "A fictional test practice created by the automated registration test. Not a real dental office.");
await submit(0, "Save profile");
await go("/dashboard/locations");
const nl = await p.$eval('a[href^="/dashboard/locations/c"]', (e) => e.getAttribute("href"));
await go(nl);
await p.select("#f-availability", "ACCEPTING_NEW_PATIENTS");
await submit(0, "Save office");
await go("/dashboard/verification");
await submit(0, "Submit for verification");
check("submitted for review", (await text()).includes("Submitted") || (await text()).includes("reviewing"));
await shot("verification-submitted");

// 8. Admin approves it
await newPage();
await login("admin@example.com", "Smile702-admin-dev!");
check("admin lands in admin", /\/admin(\/|$)/.test(new URL(p.url()).pathname));
await go("/admin/verifications");
await shot("admin-queue");
const newDentistId = sql(`select id from dentists where slug='${newSlug}'`);
await go(`/admin/verifications/${newDentistId}`);
await submit(0, "Approve and publish practice");
check("approve requires license checks", (await text()).includes("Confirm this license"));
for (const cb of await p.$$('input[type=checkbox][name^="license."]')) await cb.click();
await shot("admin-review");
await submit(0, "Approve and publish practice");
await sleep(1000);
check("practice approved", sql(`select status||'/'||verification_status from dentists where id='${newDentistId}'`) === "ACTIVE/VERIFIED");
check("approved practice is public", (await go(`/dentists/${newSlug}`)).status() === 200);

// 9. Sign out
await go("/admin/verifications");
await (await p.$("aside form button")).click();
await sleep(1500);
check("signed out", (await go("/admin/verifications")) && p.url().includes("/login"));

console.log("errors:", errs.length ? errs : "none");
await b.close();
