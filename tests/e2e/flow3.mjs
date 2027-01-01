// Patient request wizard: single practice, pay-myself, up to 3 practices, preferred practice and the no-match case.
// Any timeout (a step that never appears) or browser error fails the run.
import puppeteer from "puppeteer-core";
const base = process.env.BASE ?? "http://localhost:3100";
const b = await puppeteer.launch({ executablePath: process.env.CHROME_PATH ?? "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const p = await b.newPage();
await p.setViewport({ width: 1280, height: 1000 });
const errs = [];
p.on("pageerror", (e) => errs.push(e.message));
p.on("console", (m) => m.type() === "error" && errs.push(m.text()));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const heading = () => p.$eval("form h2", (e) => e.textContent);
const clickText = async (sel, text) => {
  const els = await p.$$(sel);
  for (const el of els) if ((await p.evaluate((e) => e.textContent, el)).includes(text)) return el.click();
  throw new Error("not found: " + text);
};
const nextBtn = () => p.click("form button[type=submit]");
const waitHeading = async (t) => p.waitForFunction((t) => document.querySelector("form h2")?.textContent.includes(t), { timeout: 15000 }, t);

async function start(url) {
  await p.goto(base + url, { waitUntil: "load" });
  await p.waitForSelector("form h2");
  await sleep(500);
}

// --- Flow A: exclusive referral from homepage ZIP
await start("/find-a-dentist?zip=89052");
console.log("A start:", await heading());
await nextBtn(); await sleep(200);
console.log("A no-service error:", await p.$eval("#err-service", (e) => e.textContent));
await clickText("label", "Dental Implants"); await nextBtn(); await waitHeading("How soon");
console.log("A focus on heading:", await p.evaluate(() => document.activeElement.tagName));
await clickText("label", "Within a week"); await nextBtn(); await waitHeading("pay");
await clickText("label", "I have dental insurance"); await p.select("#intake-plan", "delta-dental-ppo"); await nextBtn();
await waitHeading("matches");
const cards = await p.$$eval("fieldset li", (l) => l.map((x) => x.innerText.split("\n").slice(0, 3).join(" | ")));
console.log("A matches:", cards);
await nextBtn(); await waitHeading("reach you");
await nextBtn(); await sleep(300);
console.log("A contact errors:", await p.$$eval("[id^=err-]", (e) => e.map((x) => x.id)));
await p.type("#firstName", "Test"); await p.type("#lastName", "Fictional"); await p.type("#phone", "702-555-0199");
await p.click("#consentShare"); await p.click("#consentContact"); await p.click("#consentTerms");
await nextBtn();
await p.waitForFunction(() => location.pathname.endsWith("/confirmation"), { timeout: 15000 }); await sleep(1200);
console.log("A confirmation:", p.url().replace(base, ""), "|", (await p.$eval("main", (e) => e.innerText)).split("\n").slice(0, 4).join(" | "));

// --- Flow B: direct contact, nothing shared
await start("/find-a-dentist?zip=89117&service=endodontics");
console.log("B start:", await heading());
await clickText("label", "As soon as possible"); await nextBtn(); await waitHeading("pay");
await clickText("label", "pay myself"); await nextBtn(); await waitHeading("matches");
await clickText("label", "contact them myself"); await nextBtn();
await p.waitForFunction(() => location.pathname.endsWith("/confirmation"), { timeout: 15000 }); await sleep(1200);
console.log("B confirmation:", (await p.$eval("main", (e) => e.innerText)).split("\n").slice(0, 3).join(" | "));

// --- Flow C: multiple practices
await start("/find-a-dentist?zip=89103&service=general");
await clickText("label", "flexible"); await nextBtn(); await waitHeading("pay");
await clickText("label", "not sure"); await nextBtn(); await waitHeading("matches");
await clickText("label", "Contact up to 3"); await sleep(200);
await nextBtn(); await waitHeading("reach you");
console.log("C going to:", await p.$$eval("form section li", (l) => l.map((x) => x.textContent.slice(0, 40))));
await p.type("#firstName", "Multi"); await p.type("#lastName", "Sample"); await p.type("#email", "multi@example.com");
await p.evaluate(() => document.querySelector("input[name=preferredContact][value=email]").click());
await p.click("#consentShare"); await p.click("#consentContact"); await p.click("#consentTerms"); await nextBtn();
await p.waitForFunction(() => location.pathname.endsWith("/confirmation"), { timeout: 15000 }); await sleep(1200);
console.log("C confirmation:", (await p.$eval("main", (e) => e.innerText)).split("\n").slice(0, 3).join(" | "));

// --- Flow D: preferred practice from profile, and no-match case
await start("/find-a-dentist?practice=neon-valley-orthodontics&zip=89148&service=orthodontics");
await clickText("label", "flexible"); await nextBtn(); await waitHeading("pay");
await clickText("label", "not sure"); await nextBtn(); await waitHeading("matches");
console.log("D first card:", await p.$eval("fieldset li", (x) => x.innerText.split("\n").slice(0, 2).join(" | ")));
await start("/find-a-dentist?zip=89044&service=pediatric");
await clickText("label", "flexible"); await nextBtn(); await waitHeading("pay");
await clickText("label", "not sure"); await nextBtn(); await sleep(2500);
console.log("D2 heading:", await heading());

console.log("errors:", errs.length ? errs : "none");
if (errs.length) process.exitCode = 1;
await b.close();
