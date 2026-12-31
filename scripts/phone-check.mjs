import puppeteer from "puppeteer-core";
import fs from "node:fs";

const out = "/tmp/cc-v1";
fs.mkdirSync(out, { recursive: true });

const browser = await puppeteer.launch({
  executablePath: "/usr/local/bin/google-chrome",
  headless: true,
  args: ["--no-sandbox", "--disable-gpu"],
});
const page = await browser.newPage();
const errors = [];
page.on("pageerror", (err) => errors.push(err.message));
await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
await page.goto("http://127.0.0.1:43123/", { waitUntil: "networkidle0" });
await page.evaluate(() => localStorage.clear());
await page.reload({ waitUntil: "networkidle0" });
await new Promise((r) => setTimeout(r, 400));
await page.screenshot({ path: `${out}/01-consent.png` });
await page.click("[data-yes]");
await new Promise((r) => setTimeout(r, 400));
await page.screenshot({ path: `${out}/02-level1.png` });

const startedOnLevel1 = await page.evaluate(() => window.__cc.level() === 1 && window.__cc.mode() === "campaign");
console.log("starts on level 1", startedOnLevel1);

await page.evaluate(() => window.__cc.fold("E"));
await new Promise((r) => setTimeout(r, 700));
await page.screenshot({ path: `${out}/03-level1-folded.png` });
await page.evaluate(() => window.__cc.go());
await new Promise((r) => setTimeout(r, 1400));
await page.screenshot({ path: `${out}/04-level1-win.png` });
console.log("level1 won", await page.evaluate(() => window.__cc.won()));

await page.evaluate(() => {
  localStorage.setItem(
    "crease-courier-v2",
    JSON.stringify({
      ...JSON.parse(localStorage.getItem("crease-courier-v2") || "{}"),
      consent: "granted",
      unlocked: 40,
      coins: 80,
      seenHub: true,
    }),
  );
});
await page.reload({ waitUntil: "networkidle0" });
await new Promise((r) => setTimeout(r, 300));
await page.screenshot({ path: `${out}/05-hub.png` });

await page.click("[data-levels]");
await new Promise((r) => setTimeout(r, 250));
await page.screenshot({ path: `${out}/06-levels.png` });
await page.click(".level-tile:nth-child(5)");
await new Promise((r) => setTimeout(r, 350));
await page.screenshot({ path: `${out}/07-level5-window.png` });
const coach = await page.$(".coach");
if (coach) await page.click(".stage");
await page.evaluate(() => window.__cc.fold("N"));
await new Promise((r) => setTimeout(r, 700));
await page.evaluate(() => window.__cc.go());
await new Promise((r) => setTimeout(r, 1600));
console.log("level5 won", await page.evaluate(() => window.__cc.won()));
await page.screenshot({ path: `${out}/08-level5-win.png` });

await page.evaluate(() => window.__cc.startDaily());
await new Promise((r) => setTimeout(r, 400));
await page.screenshot({ path: `${out}/09-daily.png` });
const dailyLevel = await page.evaluate(() => window.__cc.mode());
console.log("daily mode", dailyLevel);

await page.evaluate(() => window.__cc.startEndless());
await new Promise((r) => setTimeout(r, 400));
await page.screenshot({ path: `${out}/10-endless.png` });
console.log("endless mode", await page.evaluate(() => window.__cc.mode()));

await page.goto("http://127.0.0.1:43123/", { waitUntil: "networkidle0" });
await page.click("[data-town]");
await new Promise((r) => setTimeout(r, 300));
await page.screenshot({ path: `${out}/11-town.png` });
await page.click("[data-hub]");
await page.click("[data-shop]");
await new Promise((r) => setTimeout(r, 250));
await page.screenshot({ path: `${out}/12-shop.png` });

await browser.close();
if (errors.length) {
  console.error(errors);
  process.exit(1);
}
if (!startedOnLevel1) process.exit(1);
console.log("phone check done");
