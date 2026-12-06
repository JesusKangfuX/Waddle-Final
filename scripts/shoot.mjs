// ถ่ายภาพหน้าจอ 390px ด้วย Playwright (ใช้ Chrome ในเครื่อง — DECISIONS D-005)
// ใช้: node scripts/shoot.mjs /route [/route2 ...]   หรือ   node scripts/shoot.mjs --all
// env: BASE_URL (ค่าเริ่มต้น http://localhost:3000), OUT (artifacts/screens), REDUCED=1, VIEWPORT_ONLY=1, SETUP=<js>
import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { ROUTES } from "./routes.mjs";

const base = process.env.BASE_URL ?? "http://localhost:3000";
const outDir = process.env.OUT ?? "artifacts/screens";
const args = process.argv.slice(2);
// Git Bash บน Windows แปลง "/dev/x" เป็น "D:/Git/dev/x" — แปลงกลับ
const normalize = (r) => r.replace(/\\/g, "/").replace(/^[A-Za-z]:\/.*?Git(?=\/)/, "");
const targets = args.includes("--all") ? ROUTES : args.map((r) => ({ path: normalize(r) }));
if (targets.length === 0) {
  console.error("ระบุ route อย่างน้อยหนึ่งอัน หรือ --all");
  process.exit(1);
}
mkdirSync(outDir, { recursive: true });

const slug = (p) => (p === "/" ? "home" : p.replace(/^\//, "").replace(/[/?=&:]+/g, "_"));

const browser = await chromium.launch({ channel: "chrome" });
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 1,
  locale: "th-TH",
  isMobile: true,
  hasTouch: true,
  reducedMotion: process.env.REDUCED ? "reduce" : "no-preference",
});
let problems = 0;
for (const t of targets) {
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(`console: ${m.text()}`);
  });
  const url = base + t.path;
  const res = await page.goto(url, { waitUntil: "networkidle" });
  if (t.setup) await page.evaluate(t.setup);
  if (process.env.SETUP) await page.evaluate(process.env.SETUP);
  if (t.setup || process.env.SETUP) await page.reload({ waitUntil: "networkidle" });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(Number(process.env.WAIT ?? 700));
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  const name = t.name ?? slug(t.path);
  await page.screenshot({ path: `${outDir}/${name}.png`, fullPage: !process.env.VIEWPORT_ONLY });
  const status = res?.status() ?? 0;
  const flags = [];
  if (status >= 400) flags.push(`HTTP ${status}`);
  if (overflow > 0) flags.push(`ล้นแนวนอน ${overflow}px`);
  if (errors.length) flags.push(...errors.slice(0, 3));
  if (flags.length) problems++;
  console.log(`${flags.length ? "✗" : "✓"} ${t.path} → ${outDir}/${name}.png ${flags.join(" | ")}`);
  await page.close();
}
await browser.close();
process.exit(problems && process.env.STRICT ? 1 : 0);
