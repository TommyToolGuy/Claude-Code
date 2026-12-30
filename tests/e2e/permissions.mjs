// Permission tests: every signed-in page for every kind of user, plus server actions
// tried with the wrong account (by swapping the session cookie under an open form).
// Run against a freshly seeded database: npm run db:seed && node tests/e2e/permissions.mjs
import puppeteer from "puppeteer-core";
import { execSync } from "node:child_process";
import { totp } from "./totp.mjs";

const base = process.env.BASE ?? "http://localhost:3100";
const DB = process.env.DATABASE_URL ?? "postgresql://smile702:devpassword@localhost:5432/smile702";
const sql = (q) => execSync(`psql ${DB} -Atc "${q.replace(/"/g, '\\"')}"`).toString().trim();
const ADMIN_PW = "Smile702-admin-dev!";
const DENTIST_PW = "Smile702-dentist-dev!";
const COOKIE = "__Host-s702_session";

let failures = 0;
const check = (label, cond, extra = "") => {
  console.log(`${cond ? "PASS" : "FAIL"} ${label}${cond || !extra ? "" : ` (${extra})`}`);
  if (!cond) failures++;
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Fresh two-step enrollment for the sample admins.
sql("update user_credentials set totp_secret_enc=null,totp_pending_enc=null,totp_enabled_at=null,totp_last_step=null where user_id in (select id from users where role='ADMIN')");

// ── Ids from the sample data ──
const one = (q) => sql(q).split("\n")[0];
const juniper = one("select id from dentists where slug='juniper-ridge-family-dental'");
const centennial = one("select id from dentists where slug='centennial-hills-dental-care'");
const other = one(`select id from dentists where id not in ('${juniper}','${centennial}') and status='ACTIVE' order by slug limit 1`);
const ownLocation = one(`select id from dentist_locations where dentist_id='${juniper}' order by created_at limit 1`);
const otherLocation = one(`select id from dentist_locations where dentist_id='${other}' order by created_at limit 1`);
const ownMatch = one(`select id from referral_matches where dentist_id='${juniper}' order by created_at limit 1`);
const ownOffered = one(`select id from referral_matches where dentist_id='${juniper}' and status='OFFERED' order by created_at limit 1`);
// The sample data only sends requests to one practice, so add an offer for another practice (removed at the end).
const otherMatch = "e2eperm" + Date.now().toString(36);
const otherLoc = one(`select id from dentist_locations where dentist_id='${other}' order by created_at limit 1`);
sql(`insert into referral_matches (id, referral_id, dentist_id, location_id, rank, score, score_breakdown, status, offered_at, expires_at, updated_at)
  select '${otherMatch}', referral_id, '${other}', '${otherLoc}', 9, score, score_breakdown, 'OFFERED', now(), now() + interval '1 day', now()
  from referral_matches where dentist_id='${juniper}' and status='OFFERED' limit 1`);
const referralId = one("select referral_id from referral_matches order by created_at limit 1");
const patientLast = one(`select p.last_name from referrals r join patients p on p.id=r.patient_id where r.id='${referralId}'`);
if (!juniper || !centennial || !ownMatch || !otherMatch || !ownOffered) throw new Error("Sample data missing: run npm run db:seed first");

const b = await puppeteer.launch({ executablePath: process.env.CHROME_PATH ?? "/usr/bin/google-chrome", args: ["--no-sandbox"] });

async function signIn(email, pw) {
  const ctx = await b.createBrowserContext();
  const p = await ctx.newPage();
  await p.setViewport({ width: 1280, height: 900 });
  p.on("dialog", (d) => d.accept());
  if (!email) return p;
  await p.goto(base + "/login", { waitUntil: "networkidle0" });
  await p.type("#f-email", email);
  await p.type("#f-password", pw);
  await clickSubmit(p, "Sign in");
  await p.waitForFunction(() => !location.pathname.startsWith("/login") || location.pathname === "/login/verify", { timeout: 15000 }).catch(() => {});
  await sleep(500);
  if (p.url().includes("/account/security")) {
    await clickSubmit(p, "Set up two-step sign-in");
    await p.waitForSelector("[data-testid=totp-secret]", { timeout: 10000 });
    const s = (await p.$eval("[data-testid=totp-secret]", (e) => e.textContent)).replace(/\s/g, "");
    await p.type("#on-f-code", totp(s));
    await clickSubmit(p, "Turn on");
    await p.waitForFunction(() => location.pathname.startsWith("/admin"), { timeout: 10000 }).catch(() => {});
  }
  return p;
}

async function clickSubmit(p, label) {
  let btn;
  for (const bt of await p.$$("main form button[type=submit]")) if ((await p.evaluate((e) => e.textContent, bt)).includes(label)) { btn = bt; break; }
  if (!btn) throw new Error(`no button "${label}" on ${p.url()}`);
  await btn.click();
  await sleep(1200);
  await p.waitForNetworkIdle({ idleTime: 300 }).catch(() => {});
}

const tickLicenses = (p) => p.$$eval("main input[type=checkbox][name^='license.']", (els) => els.forEach((e) => (e.checked = true)));

async function visit(p, url) {
  const res = await p.goto(base + url, { waitUntil: "networkidle0" });
  const u = new URL(p.url());
  return { status: res?.status(), path: u.pathname, search: u.search, text: await p.evaluate(() => document.body.innerText) };
}

const pages = await Promise.all([
  signIn(null),
  signIn("dentist@example.com", DENTIST_PW),
  signIn("pending@example.com", DENTIST_PW),
  signIn("analyst@example.com", ADMIN_PW),
  signIn("operations@example.com", ADMIN_PW),
  signIn("admin@example.com", ADMIN_PW),
]);
const [anon, dentist, pending, analyst, operations, owner] = pages;
const who = new Map([[anon, "visitor"], [dentist, "dentist"], [pending, "pending dentist"], [analyst, "analyst"], [operations, "operations"], [owner, "owner"]]);
check("dentist signed in", dentist.url().includes("/dashboard"));
check("pending dentist signed in", pending.url().includes("/dashboard"));
for (const p of [analyst, operations, owner]) check(`${who.get(p)} signed in with two-step`, p.url().includes("/admin"), p.url());

// ── Admin pages: allowed (200 on the page) or sent back to /admin?denied=1 ──
const ADMIN_PAGES = [
  ["/admin", "analytics"],
  ["/admin/analytics", "analytics"],
  ["/admin/dentists", "dentists.view"],
  [`/admin/dentists/${juniper}`, "dentists.view"],
  ["/admin/referrals", "referrals.view"],
  [`/admin/referrals/${referralId}`, "referrals.view"],
  ["/admin/subscriptions", "billing.view"],
  ["/admin/verifications", "dentists.manage"],
  [`/admin/verifications/${centennial}`, "dentists.manage"],
  ["/admin/requests", "support.manage"],
  ["/admin/compliance", "compliance.view"],
  ["/admin/notifications", "compliance.view"],
  ["/admin/matching", "matching.manage"],
  ["/admin/team", "team.manage"],
  ["/admin/videos", "dentists.manage"],
];
const ALLOWED = {
  analyst: ["analytics", "dentists.view", "referrals.view", "billing.view"],
  operations: ["analytics", "dentists.view", "referrals.view", "billing.view", "dentists.manage", "support.manage", "compliance.view"],
  owner: ["analytics", "dentists.view", "referrals.view", "billing.view", "dentists.manage", "support.manage", "compliance.view", "matching.manage", "team.manage"],
};
for (const p of [anon, dentist, pending, analyst, operations, owner]) {
  const name = who.get(p);
  for (const [url, perm] of ADMIN_PAGES) {
    const r = await visit(p, url);
    if (name === "visitor" || name.includes("dentist")) {
      check(`${name} blocked from ${url}`, r.path === "/login", r.path + r.search);
    } else if (ALLOWED[name].includes(perm)) {
      check(`${name} can open ${url}`, r.path === url.split("?")[0] && r.status === 200, `${r.status} ${r.path}${r.search}`);
    } else {
      check(`${name} denied ${url}`, r.path === "/admin" && r.search.includes("denied=1"), r.path + r.search);
    }
  }
}

// Patient identity on the referral detail page: only roles with referrals.view_identity.
for (const [p, expect] of [[analyst, false], [operations, true], [owner, true]]) {
  const hidden = await visit(p, `/admin/referrals/${referralId}`);
  check(`${who.get(p)}: patient name hidden until revealed`, !hidden.text.includes(patientLast));
  const r = await visit(p, `/admin/referrals/${referralId}?reveal=1`);
  check(`${who.get(p)} ${expect ? "can reveal" : "cannot reveal"} patient name`, r.text.includes(patientLast) === expect);
}

// ── Dentist dashboard pages ──
const DASH = ["/dashboard", "/dashboard/referrals", "/dashboard/profile", "/dashboard/locations", "/dashboard/services", "/dashboard/insurance", "/dashboard/dentists", "/dashboard/verification", "/dashboard/billing", "/dashboard/settings", "/dashboard/video"];
for (const p of [anon, analyst, owner]) {
  for (const url of [...DASH, "/account/security"].filter((u) => p === anon || u !== "/account/security")) {
    const r = await visit(p, url);
    check(`${who.get(p)} blocked from ${url}`, r.path === "/login", r.path + r.search);
  }
}
for (const p of [dentist, pending]) {
  for (const url of [...DASH, "/account/security"]) {
    const r = await visit(p, url);
    check(`${who.get(p)} can open ${url}`, r.path === url && r.status === 200, `${r.status} ${r.path}${r.search}`);
  }
}

// ── Cross-practice reads ──
let r = await visit(dentist, `/dashboard/referrals/${ownMatch}`);
check("dentist can open own referral", r.path === `/dashboard/referrals/${ownMatch}` && r.status === 200, `${r.status}`);
r = await visit(dentist, `/dashboard/referrals/${otherMatch}`);
check("dentist cannot open another practice's referral", r.status === 404, `${r.status} ${r.path}`);
r = await visit(pending, `/dashboard/referrals/${ownMatch}`);
check("other practice cannot open this practice's referral", r.status === 404, `${r.status} ${r.path}`);
r = await visit(dentist, `/dashboard/locations/${otherLocation}`);
check("dentist cannot open another practice's office", r.status === 404, `${r.status} ${r.path}`);

// ── Server actions with the wrong account ──
const cookieOf = async (p) => (await p.browserContext().cookies()).find((c) => c.name === COOKIE)?.value;
async function actAs(p, as) {
  const value = await cookieOf(as);
  await p.browserContext().setCookie({ name: COOKIE, value, domain: new URL(base).hostname, path: "/", secure: true, httpOnly: true, sameSite: "Lax" });
}
async function restore(p, value) {
  await p.browserContext().setCookie({ name: COOKIE, value, domain: new URL(base).hostname, path: "/", secure: true, httpOnly: true, sameSite: "Lax" });
}

// Analyst approving a practice (page opened by the owner, submitted with the analyst's session).
{
  const ownerCookie = await cookieOf(owner);
  await visit(owner, `/admin/verifications/${centennial}`);
  await tickLicenses(owner);
  await actAs(owner, analyst);
  await clickSubmit(owner, "Approve and publish practice");
  check("analyst cannot approve a practice", sql(`select verification_status from dentists where id='${centennial}'`) === "PENDING");
  await restore(owner, ownerCookie);
}
// Operations adding an admin.
{
  const ownerCookie = await cookieOf(owner);
  await visit(owner, "/admin/team");
  await owner.type("#new-f-firstName", "Should");
  await owner.type("#new-f-lastName", "NotExist");
  await owner.type("#new-f-email", "intruder@example.com");
  await owner.type("#new-f-password", "Temp-password-123!");
  await actAs(owner, operations);
  await clickSubmit(owner, "Add admin");
  check("operations cannot add an admin", sql("select count(*) from users where email='intruder@example.com'") === "0");
  await restore(owner, ownerCookie);
}
// Operations changing matching rules.
{
  const ownerCookie = await cookieOf(owner);
  const before = sql("select count(*) from matching_configs");
  await visit(owner, "/admin/matching");
  const label = await owner.$$eval("main form button[type=submit]", (bs) => bs.map((b) => b.textContent.trim()).find((t) => /save/i.test(t)) ?? "");
  await actAs(owner, operations);
  if (label) await clickSubmit(owner, label);
  check("operations cannot change matching rules", label && sql("select count(*) from matching_configs") === before, label || "no save button found");
  await restore(owner, ownerCookie);
}
// A signed-out visitor submitting an admin form.
{
  const ownerCookie = await cookieOf(owner);
  await visit(owner, `/admin/verifications/${centennial}`);
  await tickLicenses(owner);
  await owner.browserContext().setCookie({ name: COOKIE, value: "signed-out", domain: new URL(base).hostname, path: "/", secure: true, httpOnly: true, sameSite: "Lax" });
  await clickSubmit(owner, "Approve and publish practice").catch(() => {});
  check("signed-out visitor cannot approve a practice", sql(`select verification_status from dentists where id='${centennial}'`) === "PENDING");
  await restore(owner, ownerCookie);
}
// A dentist submitting an admin form.
{
  const ownerCookie = await cookieOf(owner);
  await visit(owner, `/admin/verifications/${centennial}`);
  await tickLicenses(owner);
  await actAs(owner, dentist);
  await clickSubmit(owner, "Approve and publish practice").catch(() => {});
  check("dentist cannot approve a practice", sql(`select verification_status from dentists where id='${centennial}'`) === "PENDING");
  await restore(owner, ownerCookie);
}
// Dentist accepting another practice's request by changing the hidden id.
{
  const before = sql(`select status from referral_matches where id='${otherMatch}'`);
  await visit(dentist, `/dashboard/referrals/${ownOffered}`);
  await dentist.$$eval("input[name=matchId]", (els, id) => els.forEach((e) => (e.value = id)), otherMatch);
  await clickSubmit(dentist, "Accept request");
  check("dentist cannot accept another practice's request", sql(`select status from referral_matches where id='${otherMatch}'`) === before);
  check("own request left unchanged by the attempt", sql(`select status from referral_matches where id='${ownOffered}'`) === "OFFERED");
}
// Dentist editing another practice's office by changing the hidden id.
{
  const before = sql(`select name || '|' || address_line1 from dentist_locations where id='${otherLocation}'`);
  const ownCount = sql(`select count(*) from dentist_locations where dentist_id='${juniper}'`);
  await visit(dentist, `/dashboard/locations/${ownLocation}`);
  await dentist.$eval("input[name=id]", (e, id) => (e.value = id), otherLocation);
  await dentist.$eval("#f-addressLine1", (e) => (e.value = ""));
  await dentist.type("#f-addressLine1", "1 Hijack Way");
  await clickSubmit(dentist, "Save office");
  check("dentist cannot edit another practice's office", sql(`select name || '|' || address_line1 from dentist_locations where id='${otherLocation}'`) === before);
  const added = sql(`select count(*) from dentist_locations where dentist_id='${juniper}'`);
  if (added !== ownCount) sql(`delete from dentist_locations where dentist_id='${juniper}' and address_line1='1 Hijack Way'`);
}
// Pending practice (not yet verified) cannot see or accept requests.
{
  const r2 = await visit(pending, "/dashboard/referrals");
  check("pending practice has no referrals listed", !r2.text.includes(patientLast));
}

// Positive control: the same form works for the owner, so the denials above were real denials.
await visit(owner, `/admin/verifications/${centennial}`);
  await tickLicenses(owner);
await clickSubmit(owner, "Approve and publish practice");
check("owner can approve the practice (control)", sql(`select verification_status from dentists where id='${centennial}'`) === "VERIFIED");
await visit(owner, "/admin/team");
await owner.type("#new-f-firstName", "Control");
await owner.type("#new-f-lastName", "Admin");
await owner.type("#new-f-email", "control-admin@example.com");
await owner.type("#new-f-password", "Temp-password-123!");
await clickSubmit(owner, "Add admin");
check("owner can add an admin (control)", sql("select count(*) from users where email='control-admin@example.com'") === "1");
sql("delete from users where email='control-admin@example.com'");
await visit(dentist, `/dashboard/referrals/${ownOffered}`);
await clickSubmit(dentist, "Accept request");
check("dentist can accept own request (control)", sql(`select status from referral_matches where id='${ownOffered}'`) === "ACCEPTED");
sql(`delete from referral_matches where id='${otherMatch}'`);
await b.close();
console.log(failures ? `\n${failures} permission check(s) FAILED` : "\nAll permission checks passed");
process.exit(failures ? 1 : 0);
