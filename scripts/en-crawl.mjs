// ตรวจทุกหน้าในภาษาอังกฤษ (ค่าเริ่มต้นตั้งแต่ D-111): ข้อความไทยที่ยังเหลือบนจอ + error ในคอนโซล
// ใช้: node scripts/en-crawl.mjs   env: BASE_URL (ค่าเริ่มต้น http://localhost:3001), CHANNEL (chrome), OUT (artifacts/en-crawl)
import { chromium } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";
import { ROUTES } from "./routes.mjs";

const base = process.env.BASE_URL ?? "http://localhost:3001";
const out = process.env.OUT ?? "artifacts/en-crawl";
mkdirSync(out, { recursive: true });
const EXTRA = ["/settings", "/profile", "/freelance", "/freelance/jobs", "/freelance/jobs?tab=campus", "/campus",
  "/market", "/sos", "/safety", "/verify", "/onboarding", "/ant", "/ant/jobs", "/chat", "/tasks", "/search?q=noodle"];
// /dev/* = หน้าสำหรับนักพัฒนา (ไม่มีลิงก์ในแอป) · หน้า 404 ตั้งใจ error
const paths = [...new Set([...ROUTES.map((r) => r.path), ...EXTRA])].filter((p) => !p.startsWith("/dev/") && !p.includes("does-not-exist"));

const browser = await chromium.launch({ channel: process.env.CHANNEL ?? "chrome" });
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, locale: "en-US", isMobile: true, hasTouch: true });
let errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
page.on("console", (m) => m.type() === "error" && !/Download the React DevTools/.test(m.text()) && errors.push(m.text()));

const thaiOnPage = () =>
  page.evaluate(() => {
    const TH = /[ก-ฺเ-๛]/; // ตัวอักษรไทย (ไม่นับ ฿ ที่ใช้ในภาษาอังกฤษด้วย)
    const found = [];
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let t = w.nextNode(); t; t = w.nextNode()) {
      const p = t.parentElement;
      if (!p || !TH.test(t.nodeValue ?? "") || p.closest("[translate='no'],script,style,textarea")) continue;
      const r = p.getBoundingClientRect();
      if (!r.width && !r.height) continue;
      found.push((t.nodeValue ?? "").trim());
    }
    document.querySelectorAll("[placeholder],[aria-label],[title]").forEach((el) => {
      for (const a of ["placeholder", "aria-label", "title"]) {
        const v = el.getAttribute(a);
        if (v && TH.test(v) && !el.closest("[translate='no']")) found.push(`${a}=${v}`);
      }
    });
    return found;
  });

await page.goto(`${base}/`, { waitUntil: "networkidle" });
await page.evaluate(() => localStorage.clear());
const report = [];
let bad = 0;
for (const path of paths) {
  errors = [];
  try {
    await page.goto(`${base}${path}`, { waitUntil: "networkidle", timeout: 30000 });
  } catch (e) {
    errors.push(`goto: ${e.message.split("\n")[0]}`);
  }
  await page.waitForTimeout(1500);
  const lang = await page.evaluate(() => document.documentElement.lang).catch(() => "?");
  const left = await thaiOnPage().catch(() => ["(evaluate failed)"]);
  const title = await page.title().catch(() => "");
  const thTitle = /[ก-ฺเ-๛]/.test(title) ? [`<title>=${title}`] : [];
  const row = { path, lang, thai: [...new Set([...thTitle, ...left])], errors: [...new Set(errors)] };
  report.push(row);
  const ok = row.lang === "en" && !row.thai.length && !row.errors.length;
  if (!ok) bad += 1;
  console.log(`${ok ? "✓" : "✗"} ${path}  lang=${row.lang}${row.thai.length ? `  thai(${row.thai.length}): ${row.thai.slice(0, 6).join(" | ")}` : ""}${row.errors.length ? `  errors: ${row.errors.slice(0, 2).join(" | ")}` : ""}`);
}
writeFileSync(`${out}/report.json`, JSON.stringify(report, null, 1));
console.log(`\n${paths.length - bad}/${paths.length} หน้าเป็นอังกฤษล้วนและไม่มี error`);
await browser.close();
process.exit(bad ? 1 : 0);
