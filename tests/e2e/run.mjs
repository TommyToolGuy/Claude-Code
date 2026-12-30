// Runs the browser test suites against a running site, reseeding the local database
// between suites so each one starts from the same fictional sample data.
//
//   npm run build && npm start            (in another terminal; or `npm run cf:preview`)
//   npm run test:e2e                      (all suites)
//   npm run test:e2e -- permissions crawl (only some)
//
// Settings (environment variables):
//   BASE         site address (default http://localhost:3000)
//   CHROME_PATH  Chrome or Chromium to drive (default /usr/bin/google-chrome)
//   DATABASE_URL must be a database on this computer: the suites reseed it.
//   SHOTS        folder for screenshots (default a temporary folder)
//   The server should run with SMS_PROVIDER=log and STRIPE_WEBHOOK_SECRET=whsec_local_test
//   so the text-message and Stripe webhook checks can run.
import { execSync, spawnSync } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import "dotenv/config";

const SUITES = [
  ["flow3", "patient request flow"],
  ["admin", "admin dashboard (uses the request from flow3)", { reseed: false }],
  ["portal", "dentist dashboard"],
  ["phase6", "emails, texts, patient links, privacy requests, two-step sign-in"],
  ["permissions", "every page and action for every kind of user"],
  ["video", "practice intro videos: paywall, upload, phone alert, review, playback"],
  ["crawl", "every page at phone, tablet and desktop sizes + accessibility"],
];

const url = process.env.DATABASE_URL ?? "";
if (!/@(localhost|127\.0\.0\.1)[:/]/.test(url)) {
  console.error("DATABASE_URL must point at a database on this computer: the browser tests reseed it.");
  process.exit(1);
}
const env = { ...process.env, BASE: process.env.BASE ?? "http://localhost:3000" };
const shotsRoot = process.env.SHOTS ?? mkdtempSync(join(tmpdir(), "smile702-e2e-"));
const only = process.argv.slice(2);
const results = [];

for (const [name, label, opts = {}] of SUITES) {
  if (only.length && !only.includes(name)) continue;
  if (opts.reseed !== false || only.length) execSync("npm run -s db:seed", { stdio: "ignore", env });
  console.log(`\n▶ ${name}: ${label}`);
  const t = Date.now();
  const r = spawnSync("node", [join(import.meta.dirname, `${name}.mjs`)], { stdio: "inherit", env: { ...env, SHOTS: join(shotsRoot, name) } });
  results.push([name, r.status === 0, Math.round((Date.now() - t) / 1000)]);
}

execSync("npm run -s db:seed", { stdio: "ignore", env });
console.log("\nSummary");
for (const [name, ok, s] of results) console.log(`  ${ok ? "PASS" : "FAIL"}  ${name} (${s}s)`);
console.log(`Screenshots: ${shotsRoot}`);
process.exit(results.every(([, ok]) => ok) ? 0 : 1);
