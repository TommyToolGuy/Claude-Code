// Practice intro videos: paywall, upload, phone alert, admin review, public playback.
// For the phone-alert check, start the site with NTFY_TOPIC=e2e-test NTFY_SERVER=http://localhost:3199
// (this script listens there); without them that check is skipped.
import puppeteer from "puppeteer-core";
import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import { totp } from "./totp.mjs";
const base = process.env.BASE ?? "http://localhost:3100";
const shots = process.env.SHOTS ?? "/tmp/video-shots";
execSync(`mkdir -p ${shots}`);
const DB = process.env.DATABASE_URL ?? "postgresql://smile702:devpassword@localhost:5432/smile702";
const sql = (q) => execSync(`psql ${DB} -Atc "${q.replace(/"/g, '\\"')}"`).toString().trim();
const VIDEO = readFileSync(new URL("./fixtures/sample-intro.mp4", import.meta.url));

const alerts = [];
const ntfy = createServer((req, res) => {
  let body = "";
  req.on("data", (c) => (body += c));
  req.on("end", () => {
    alerts.push({ auth: req.headers.authorization, body: JSON.parse(body || "{}") });
    res.end("{}");
  });
}).listen(3199);

sql("update user_credentials set totp_secret_enc=null,totp_pending_enc=null,totp_enabled_at=null,totp_last_step=null where user_id in (select id from users where role='ADMIN')");
const b = await puppeteer.launch({ executablePath: process.env.CHROME_PATH ?? "/usr/bin/google-chrome", args: ["--no-sandbox", "--autoplay-policy=no-user-gesture-required"] });
let p;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const text = () => p.evaluate(() => document.body.innerText);
const go = (u) => p.goto(base + u, { waitUntil: "networkidle0" });
const shot = (n, full = true) => p.screenshot({ path: `${shots}/${n}.png`, fullPage: full });
const check = (label, cond) => {
  console.log(`${cond ? "PASS" : "FAIL"} ${label}`);
  if (!cond) process.exitCode = 1;
};
async function newPage(width = 1280) {
  const ctx = await b.createBrowserContext();
  p = await ctx.newPage();
  await p.setViewport({ width, height: 900 });
  p.on("dialog", (d) => d.accept());
}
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
}
const secrets = {};
async function login(email, pw) {
  await go("/login");
  await type("#f-email", email);
  await type("#f-password", pw);
  await clickSubmit("Sign in");
  await p.waitForFunction(() => !location.pathname.startsWith("/login") || location.pathname === "/login/verify", { timeout: 15000 }).catch(() => {});
  await sleep(800);
  if (p.url().includes("/account/security")) {
    await clickSubmit("Set up two-step sign-in");
    await p.waitForSelector("[data-testid=totp-secret]", { timeout: 10000 });
    const s = (await p.$eval("[data-testid=totp-secret]", (e) => e.textContent)).replace(/\s/g, "");
    secrets[email] = s;
    await p.type("#on-f-code", totp(s));
    await clickSubmit("Turn on");
  } else if (p.url().includes("/login/verify")) {
    // A code can be used once: wait for the next 30-second step.
    await sleep(31000 - (Date.now() % 30000));
    await p.type("#f-code", totp(secrets[email]));
    await clickSubmit("Verify");
  }
}
/** Upload from inside the signed-in page (same origin, like the real uploader). */
const upload = (headers = {}, bytes = VIDEO) =>
  p.evaluate(
    async (b64, extra) => {
      const bin = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
      const r = await fetch("/api/portal/video", { method: "POST", headers: { "Content-Type": "video/mp4", "X-No-Patients": "yes", ...extra }, body: bin });
      return { status: r.status, body: await r.json().catch(() => ({})) };
    },
    Buffer.from(bytes).toString("base64"),
    headers,
  );

const juniper = sql("select id from dentists where slug='juniper-ridge-family-dental'");
sql(`delete from practice_videos where dentist_id='${juniper}'`);
sql("delete from rate_limits where key like 'video-upload:%'");

// ── Paywall: a practice without an active paid membership can't upload ──
await newPage();
await login("pending@example.com", "Smile702-dentist-dev!");
await go("/dashboard/video");
let t = await text();
check("no membership: page asks for a membership", t.includes("included with a paid membership") && t.includes("See membership plans"));
check("no membership: no upload form", !(await p.$("#video-file")));
const blocked = await upload();
check("no membership: server refuses the upload (402)", blocked.status === 402);
await shot("video-paywall");

// ── Practice with a membership uploads ──
await newPage();
await login("dentist@example.com", "Smile702-dentist-dev!");
await go("/dashboard/video");
t = await text();
check("member sees the upload form", Boolean(await p.$("#video-file")));
check("upload refused without the no-patients confirmation", (await upload({ "X-No-Patients": "" })).status === 400);
check("upload refused for a non-video file", (await upload({ "Content-Type": "application/pdf" })).status === 415);
const crossSite = await fetch(base + "/api/portal/video", { method: "POST", headers: { Origin: "https://evil.example", "Content-Type": "video/mp4", "X-No-Patients": "yes" }, body: VIDEO });
check("upload refused from another website", crossSite.status === 403);

// Real uploader in the page
const input = await p.$("#video-file");
await input.uploadFile(new URL("./fixtures/sample-intro.mp4", import.meta.url).pathname);
await p.click("input[name=noPatients]");
for (const bt of await p.$$("main button")) if ((await p.evaluate((e) => e.textContent, bt)).includes("Upload video")) { await bt.click(); break; }
await p.waitForFunction(() => document.body.innerText.includes("Your video was uploaded"), { timeout: 20000 }).catch(() => {});
await sleep(1000);
t = await text();
check("uploader shows success", t.includes("Your video was uploaded"));
check("upload listed as waiting for review", t.includes("Waiting for review"));
await shot("video-uploaded");
const vid = sql(`select id from practice_videos where dentist_id='${juniper}' and status='PENDING'`);
check("pending video row created", /^[a-z0-9]{20,40}$/.test(vid));
check("upload audited", sql(`select count(*) from audit_logs where action='practice.video_uploaded' and entity_id='${vid}'`) === "1");

// Phone alert
await sleep(500);
if (alerts.length) {
  const a = alerts.at(-1).body;
  check("phone alert sent to the topic", a.topic === "e2e-test");
  check("phone alert links to the review page", a.click?.endsWith(`/admin/videos/${vid}`) && a.actions?.[0]?.action === "view");
  check("phone alert has no practice name and no approve button", !JSON.stringify(a).includes("Juniper") && !a.actions.some((x) => x.action === "http"));
} else console.log("SKIP phone alert (start the site with NTFY_TOPIC=e2e-test NTFY_SERVER=http://localhost:3199)");

// Not public before approval
const anonBefore = await fetch(`${base}/api/videos/${vid}`);
check("pending video not playable by the public", anonBefore.status === 404);
const ownView = await p.evaluate(async (id) => (await fetch(`/api/videos/${id}`, { headers: { Range: "bytes=0-99" } })).status, vid);
check("practice can preview its own pending video (range request)", ownView === 206);
await go("/dentists/juniper-ridge-family-dental");
check("profile has no video before approval", !(await text()).includes("Meet the practice"));

// ── Admin reviews on a phone-sized screen ──
await newPage(390);
await login("admin@example.com", "Smile702-admin-dev!");
await go(`/admin/videos/${vid}`);
t = await text();
check("review page shows the practice and decision buttons", t.includes("Juniper Ridge Family Dental") && t.includes("Approve and publish") && t.includes("Reject"));
await shot("video-review-phone");
await clickSubmit("Reject");
check("reject needs a reason", sql(`select status from practice_videos where id='${vid}'`) === "PENDING");
await clickSubmit("Approve and publish");
check("video approved", sql(`select status from practice_videos where id='${vid}'`) === "APPROVED");
check("approval audited", sql(`select count(*) from audit_logs where action='practice.video_approved' and entity_id='${vid}'`) === "1");

// Test alert button shows what ntfy answered
if (alerts.length) {
  await go("/admin/videos");
  check("alerts panel shows a topic hint, not the topic", (await text()).includes('starts "e2e", ends "st", 8 characters') && !(await text()).includes("e2e-test"));
  const before = alerts.length;
  await clickSubmit("Send test alert");
  check("test alert reaches ntfy", alerts.length === before + 1 && alerts.at(-1).body.title === "Smile 702: test alert");
  check("test alert result shown", (await text()).includes("ntfy accepted the test alert (HTTP 200)"));
  check("upload audit records the alert result", sql(`select metadata->>'phoneAlert' from audit_logs where action='practice.video_uploaded' and entity_id='${vid}'`) === "sent");
}

// ── Public ──
const anon = await fetch(`${base}/api/videos/${vid}`);
check("approved video is public", anon.status === 200 && anon.headers.get("content-type") === "video/mp4" && (await anon.arrayBuffer()).byteLength === VIDEO.length);
const ranged = await fetch(`${base}/api/videos/${vid}`, { headers: { Range: "bytes=100-199" } });
check("range requests work for seeking", ranged.status === 206 && ranged.headers.get("content-range") === `bytes 100-199/${VIDEO.length}` && (await ranged.arrayBuffer()).byteLength === 100);
await newPage();
await go("/dentists/juniper-ridge-family-dental");
check("profile shows the approved video", (await text()).includes("Meet the practice"));
const playable = await p.$eval("#video-title + video", async (v) => {
  await new Promise((r) => (v.readyState >= 1 ? r() : v.addEventListener("loadedmetadata", r, { once: true })));
  return v.duration;
});
check("video plays in the browser (has a duration)", playable > 2);
await (await p.$("#video-title")).scrollIntoView();
await shot("video-profile", false);

// ── A rejected replacement: old video stays live, rejected file is removed ──
await newPage();
await login("dentist@example.com", "Smile702-dentist-dev!");
await go("/dashboard/video");
const second = await upload();
check("second upload accepted", second.status === 200);
const vid2 = second.body.id;
await newPage(390);
await login("admin@example.com", "Smile702-admin-dev!");
await go(`/admin/videos/${vid2}`);
await type("#f-note", "Please re-record without the patient chart visible");
await clickSubmit("Reject");
check("second video rejected with reason", sql(`select status||':'||review_note from practice_videos where id='${vid2}'`).startsWith("REJECTED:Please re-record"));
check("first video still live", (await fetch(`${base}/api/videos/${vid}`)).status === 200);
check("rejected video not playable", (await fetch(`${base}/api/videos/${vid2}`)).status === 404);

await b.close();
ntfy.close();
