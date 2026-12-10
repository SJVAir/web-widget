// Before/after screenshots of the widget in its 290x390 embed, on white, light
// grey, dark and black host pages, plus an HTML contact sheet.
//
//   npx -y playwright@latest install chromium   (once)
//   AFTER=http://localhost:5199 BEFORE=http://localhost:5198 OUT=<dir> \
//     node scripts/screenshots.mjs [cases.json]
//
// AFTER / BEFORE are dev-server origins (the widget lives under /static/widget/).
// Leave BEFORE unset to skip the "before" column. cases.json is an array of
// { name, query, hash, before, clock, click }. `query` is the "after" query
// string, `hash` the old-style "#/<id>" (used for "before" when `before` is
// true), `clock` an ISO time to freeze Date at (both sides), `click` text of a
// button to click, `mean` a value to show in place of the loaded reading's (set
// through the dev-only window.__widget, to check that wide values fit).
// Playwright is resolved from the npx cache, not package.json.
import { createRequire } from "node:module";
import { execSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const AFTER = process.env.AFTER || "http://localhost:5199";
const BEFORE = process.env.BEFORE || "";
const OUT = process.env.OUT;
if (!OUT) {
  console.error("OUT is required: the directory to write screenshots to (OUT=<dir>).");
  process.exit(1);
}
const BASE = "/static/widget/";
const BACKGROUNDS = { white: "#ffffff", "light-grey": "#e5e7eb", dark: "#1f2937", black: "#000000" };

const FRESH = "2026-12-08T17:20:00-08:00";
// Three hours past now: the newest local reading is then at least two hours
// older than the hour the widget expects, so it always shows as stale.
const STALE = new Date(Date.now() + 3 * 60 * 60 * 1000).toISOString();
const DEFAULT_CASES = [
  { name: "pm25-good", id: "2z-ccVc8TdytlSryxnY0FA", before: true, clock: FRESH },
  { name: "pm25-moderate", id: "hOD5819lT9ue8p8Vv41bdA", before: true, clock: FRESH },
  { name: "pm25-usg", id: "2jjfe5VORoSx-bPDIwKm0g", before: true, clock: FRESH },
  { name: "pm25-unhealthy", id: "oU6RelAxR8avOmiNouDsQA", before: true, clock: FRESH },
  { name: "pm25-no-hourly-data", id: "AdW_hx7rT2CRI7rKT6BpeA", before: true, clock: FRESH },
  { name: "o3-aqlite", id: "qEHz2BYhQOGzrwVv5E27qA", query: "pollutant=o3", clock: FRESH },
  { name: "aqlite-no-pollutant", id: "xwZITAiSR5OHoGl77PtYNA", clock: FRESH },
  { name: "purpleair-pollutant-o3", id: "u7MaI94TT1mNy8mtdlL9uQ", query: "pollutant=o3", clock: FRESH },
  { name: "purpleair-temperature", id: "u7MaI94TT1mNy8mtdlL9uQ", query: "pollutant=temperature", clock: FRESH },
  { name: "old-hash-url", id: "hOD5819lT9ue8p8Vv41bdA", hash: true, before: true, clock: FRESH },
  { name: "stale-offline", id: "2z-ccVc8TdytlSryxnY0FA", before: true, clock: STALE },
  { name: "guidelines-open", id: "hOD5819lT9ue8p8Vv41bdA", clock: FRESH, click: "Activity Guidelines" },
  { name: "error-unknown-monitor", id: "not-a-real-monitor", before: true, clock: FRESH },
  { name: "error-long-id", id: "aVeryLongMonitorIdentifierWithNoBreaks1234567890", clock: FRESH },
  { name: "wide-pm25", id: "hOD5819lT9ue8p8Vv41bdA", before: true, clock: FRESH, mean: 125.4 },
  { name: "wide-pm25-hazardous", id: "hOD5819lT9ue8p8Vv41bdA", before: true, clock: FRESH, mean: 225.4 },
  { name: "wide-o3", id: "qEHz2BYhQOGzrwVv5E27qA", query: "pollutant=o3", clock: FRESH, mean: 604.9 },
];
const cases = process.argv[2] ? JSON.parse(readFileSync(process.argv[2], "utf8")) : DEFAULT_CASES;

let chromium;
try {
  ({ chromium } = await import("playwright"));
} catch {
  // Fall back to the npx cache.
  let cache = "";
  try {
    cache = execSync("ls -d ~/.npm/_npx/*/node_modules/playwright | head -1", {
      stdio: ["ignore", "pipe", "ignore"],
    }).toString().trim();
  } catch {}
  if (!cache) {
    console.error("Playwright not found. Run `npx -y playwright@latest install chromium` first.");
    process.exit(1);
  }
  ({ chromium } = createRequire(join(cache, "x.js"))("playwright"));
}

mkdirSync(OUT, { recursive: true });

const widgetUrl = (origin, c, side) => {
  const base = origin + BASE;
  if (c.hash || side === "before") return `${base}#/${c.id}`;
  return `${base}?monitor=${c.id}${c.query ? "&" + c.query : ""}`;
};
const hostHtml = (src, bg) =>
  `<!doctype html><body style="margin:0;padding:16px;background:${bg}">` +
  `<iframe src="${src}" allowtransparency="true" style="width:290px;height:390px;border:0"></iframe>`;

const browser = await chromium.launch();
const rows = [];
for (const c of cases) {
  const row = { name: c.name, shots: {} };
  for (const [side, origin] of [["before", BEFORE], ["after", AFTER]]) {
    if (!origin || (side === "before" && !c.before)) continue;
    for (const [bgName, bg] of Object.entries(BACKGROUNDS)) {
      const context = await browser.newContext({ viewport: { width: 322, height: 422 }, timezoneId: "Asia/Tokyo" });
      if (c.clock) await context.clock.setFixedTime(new Date(c.clock));
      const page = await context.newPage();
      page.on("pageerror", (e) => console.error(c.name, side, "pageerror", e.message));
      await page.route("**/__host", (r) =>
        r.fulfill({ contentType: "text/html", body: hostHtml(widgetUrl(origin, c, side), bg) }));
      await page.goto(origin + "/__host");
      const frame = page.frameLocator("iframe");
      await frame.locator("body").waitFor();
      await page.waitForTimeout(2500);
      if (c.mean !== undefined) {
        await page.frames()[1].evaluate((mean) => {
          const w = window.__widget;
          if (w?.reading) w.reading = { ...w.reading, mean };
        }, c.mean);
        await page.waitForTimeout(300);
      }
      if (c.click) {
        await frame.getByText(c.click, { exact: false }).first().click();
        await page.waitForTimeout(600);
      }
      const file = join(OUT, `${c.name}.${side}.${bgName}.png`);
      await page.screenshot({ path: file });
      row.shots[`${side}.${bgName}`] = `${c.name}.${side}.${bgName}.png`;
      await context.close();
    }
  }
  rows.push(row);
  console.log("done", c.name);
}
await browser.close();

const cell = (f, label) =>
  f ? `<figure><img src="${f}"><figcaption>${label}</figcaption></figure>` : `<figure class="na">n/a</figure>`;
const html = `<!doctype html><meta charset="utf-8"><title>Widget before/after</title>
<style>body{font:13px system-ui;margin:20px}h2{margin:24px 0 6px}.r{display:flex;gap:12px;flex-wrap:wrap}
figure{margin:0}figcaption{color:#555}.na{width:322px;color:#999;align-self:center;text-align:center}</style>
<h1>Widget before / after</h1>
${rows.map((r) => `<h2>${r.name}</h2><div class="r">${[
  ...Object.keys(BACKGROUNDS).flatMap((bg) => [[`before.${bg}`, `before, ${bg}`], [`after.${bg}`, `after, ${bg}`]]),
].map(([k, l]) => cell(r.shots[k], `${r.name} - ${l}`)).join("")}</div>`).join("\n")}`;
writeFileSync(join(OUT, "contact-sheet.html"), html);
console.log("wrote", join(OUT, "contact-sheet.html"));
