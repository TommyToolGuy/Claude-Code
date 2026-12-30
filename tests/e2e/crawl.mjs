// Visits every page at phone/tablet/desktop sizes as visitor, dentist and admin.
// Reports HTTP errors, horizontal overflow, console errors, broken links and axe accessibility issues.
import puppeteer from "puppeteer-core";
import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { totp } from "./totp.mjs";
const base = process.env.BASE ?? "http://localhost:3100";
const shots = process.env.SHOTS ?? "/tmp/crawl";
execSync(`mkdir -p ${shots}`);
const DB = (process.env.DATABASE_URL ?? "postgresql://smile702:devpassword@localhost:5432/smile702");
const sql = (q) => execSync(`psql ${DB} -Atc "${q.replace(/"/g, '\\"')}"`).toString().trim();
const AXE = readFileSync(createRequire(import.meta.url).resolve("axe-core/axe.min.js"), "utf8");
sql("update user_credentials set totp_secret_enc=null,totp_pending_enc=null,totp_enabled_at=null,totp_last_step=null where user_id in (select id from users where role='ADMIN')");

const VIEWPORTS = [
  { name: "phone", width: 390, height: 844, isMobile: true, hasTouch: true },
  { name: "tablet", width: 820, height: 1180, isMobile: true, hasTouch: true },
  { name: "desktop", width: 1366, height: 900 },
];
const slug = sql("select slug from dentists where status='ACTIVE' order by slug limit 1");
const dentistMatch = sql("select m.id from referral_matches m join dentists d on d.id=m.dentist_id where d.slug='juniper-ridge-family-dental' order by m.created_at limit 1");
const loc = sql("select l.id from dentist_locations l join dentists d on d.id=l.dentist_id where d.slug='juniper-ridge-family-dental' limit 1");
const practiceId = sql("select id from dentists where slug='juniper-ridge-family-dental'");
const pendingId = sql("select id from dentists where verification_status='PENDING' limit 1");
const refId = sql("select id from referrals order by created_at limit 1");

const PUBLIC = ["/", "/how-it-works", "/find-a-dentist", "/dentists?zip=89123", `/dentists/${slug}`, "/for-dentists", "/for-dentists/join", "/about", "/contact", "/privacy/request",
  "/legal/privacy", "/legal/terms", "/legal/cookies", "/legal/patient-consent", "/legal/dentist-agreement", "/login", "/login/forgot", "/request/deleted", "/no-such-page"];
const DENTIST = ["/dashboard", "/dashboard/referrals", `/dashboard/referrals/${dentistMatch}`, "/dashboard/profile", "/dashboard/locations", `/dashboard/locations/${loc}`, "/dashboard/services",
  "/dashboard/insurance", "/dashboard/dentists", "/dashboard/verification", "/dashboard/billing", "/dashboard/settings", "/dashboard/video", "/account/security"];
const ADMIN = ["/admin", "/admin/verifications", ...(pendingId ? [`/admin/verifications/${pendingId}`] : []), "/admin/dentists", `/admin/dentists/${practiceId}`, "/admin/referrals", `/admin/referrals/${refId}`,
  "/admin/matching", "/admin/subscriptions", "/admin/analytics", "/admin/compliance", "/admin/compliance?tab=audit", "/admin/compliance?tab=consent", "/admin/compliance?tab=retention",
  "/admin/requests", "/admin/requests?tab=messages", "/admin/notifications", "/admin/team", "/admin/videos"];

const b = await puppeteer.launch({ executablePath: process.env.CHROME_PATH ?? "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const problems = [];
const add = (who, vp, url, what) => problems.push(`${who}/${vp} ${url}: ${what}`);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function session(who) {
  const ctx = await b.createBrowserContext();
  const p = await ctx.newPage();
  if (who === "visitor") return { ctx, p };
  const email = who === "admin" ? "admin@example.com" : "dentist@example.com";
  const pw = who === "admin" ? "Smile702-admin-dev!" : "Smile702-dentist-dev!";
  await p.setViewport({ width: 1280, height: 900 });
  await p.goto(base + "/login", { waitUntil: "networkidle0" });
  await p.type("#f-email", email);
  await p.type("#f-password", pw);
  await p.click("main form button[type=submit]");
  await sleep(2500);
  if (p.url().includes("/account/security")) {
    await p.click("main form button[type=submit]");
    await p.waitForSelector("[data-testid=totp-secret]");
    const s = (await p.$eval("[data-testid=totp-secret]", (e) => e.textContent)).replace(/\s/g, "");
    await p.type("#on-f-code", totp(s));
    for (const bt of await p.$$("main form button[type=submit]")) if ((await p.evaluate((e) => e.textContent, bt)).includes("Turn on")) await bt.click();
    await sleep(2500);
  }
  return { ctx, p };
}

const links = new Set();
for (const [who, urls] of [["visitor", PUBLIC], ["dentist", DENTIST], ["admin", ADMIN]]) {
  const { ctx, p } = await session(who);
  const errs = [];
  p.on("pageerror", (e) => errs.push(e.message));
  p.on("console", (m) => m.type() === "error" && !m.text().includes("404") && errs.push(m.text()));
  for (const vp of VIEWPORTS) {
    await p.setViewport(vp);
    for (const url of urls) {
      errs.length = 0;
      const res = await p.goto(base + url, { waitUntil: "networkidle0" });
      const status = res?.status();
      if (url === "/no-such-page" ? status !== 404 : status !== 200 && status !== 304) add(who, vp.name, url, `HTTP ${status}`);
      if (new URL(p.url()).pathname !== url.split("?")[0] && url !== "/no-such-page") add(who, vp.name, url, `redirected to ${p.url().replace(base, "")}`);
      const overflow = await p.evaluate(() => {
        const w = document.documentElement.clientWidth;
        if (document.documentElement.scrollWidth <= w + 1) return null;
        const wide = [...document.querySelectorAll("body *")]
          .filter((e) => e.getBoundingClientRect().right > w + 1 && getComputedStyle(e).position !== "fixed" && !e.closest("[class*=overflow-x-auto]"))
          .slice(0, 3)
          .map((e) => `${e.tagName.toLowerCase()}.${String(e.className).split(" ").slice(0, 3).join(".")}`);
        return wide.length ? `${document.documentElement.scrollWidth}px > ${w}px: ${wide.join(", ")}` : null;
      });
      if (overflow) add(who, vp.name, url, `horizontal overflow ${overflow}`);
      if (errs.length) add(who, vp.name, url, `console: ${errs.slice(0, 2).join(" | ").slice(0, 200)}`);
      if (vp.name === "phone") {
        await p.screenshot({ path: `${shots}/${who}-${url.replace(/[^a-z0-9]+/gi, "_").slice(0, 60) || "home"}.png`, fullPage: true });
        for (const h of await p.$$eval("a[href^='/']", (as) => as.map((a) => a.getAttribute("href")))) links.add(h.split("#")[0]);
      }
      if (vp.name === "desktop") {
        await p.evaluate(AXE);
        const r = await p.evaluate(async () => (await window.axe.run(document, { runOnly: ["wcag2a", "wcag2aa"] })).violations.map((v) => `${v.id}(${v.nodes.length}): ${v.nodes[0]?.target.join(" ")}`));
        for (const v of r) add(who, "a11y", url, v);
      }
    }
  }
  await ctx.close();
}

// Broken internal links (as a visitor; signed-in pages are expected to redirect to /login)
for (const l of links) {
  if (!l || l.startsWith("/dashboard") || l.startsWith("/admin") || l.startsWith("/account")) continue;
  const r = await fetch(base + l, { redirect: "manual" });
  if (r.status >= 400) add("links", "-", l, `HTTP ${r.status}`);
}
console.log(`checked ${PUBLIC.length + DENTIST.length + ADMIN.length} pages x ${VIEWPORTS.length} sizes, ${links.size} links`);
console.log(problems.length ? problems.join("\n") : "no problems");
if (problems.length) process.exitCode = 1;
await b.close();
