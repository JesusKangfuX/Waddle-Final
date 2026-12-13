// D-137 บัคเล็กน้อยจากการทดสอบแบบผู้ใช้จุกจิก (P-08 ถึง P-19) · โหมด mock
// ใช้: node scripts/picky-minor-flow.mjs   env: BASE_URL (ค่าเริ่มต้น http://localhost:3001), OUT (artifacts/flow-picky-minor)
import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";

const base = process.env.BASE_URL ?? "http://localhost:3001";
const out = process.env.OUT ?? "artifacts/flow-picky-minor";
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: process.env.CHANNEL ?? "chrome" });
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, locale: "th-TH", timezoneId: "Asia/Bangkok", isMobile: true, hasTouch: true });
page.setDefaultTimeout(8000);
await page.clock.setFixedTime(new Date("2026-12-14T05:00:00Z"));
await page.addInitScript(() => { try { const k = "modhiw-prefs-v1"; const p = JSON.parse(localStorage.getItem(k) || "{}"); if (p.lang !== "en" && p.lang !== "th") { p.lang = "th"; localStorage.setItem(k, JSON.stringify(p)); } } catch {} });
const errors = [];
const checks = [];
page.on("pageerror", (e) => errors.push(String(e)));
page.on("console", (m) => m.type() === "error" && !/Download the React DevTools|tile\.openstreetmap|ERR_TUNNEL|status of 404/.test(m.text()) && errors.push(m.text()));
let n = 0;
const shot = async (name, full = false) => { n += 1; await page.screenshot({ path: `${out}/${String(n).padStart(2, "0")}-${name}.png`, fullPage: full }); };
const check = (ok, label) => { checks.push({ ok, label }); console.log(`${ok ? "✓" : "✗"} ${label}`); };
const go = async (path) => { await page.goto(`${base}${path}`, { waitUntil: "networkidle" }); await page.waitForTimeout(900); };
const box = (loc) => loc.boundingBox();

await go("/");
await page.evaluate(() => localStorage.clear());
await page.reload({ waitUntil: "networkidle" });

/* P-08 เวลาบนการ์ดกิจกรรมไม่ตัดบรรทัด */
await go("/activities");
const times = page.locator("p:has(svg.lucide-clock) > span.whitespace-nowrap");
const tb = await box(times.first());
check((await times.count()) > 0 && tb && tb.height < 22, `P-08 เวลาบนการ์ดอยู่บรรทัดเดียว (สูง ${tb?.height}px)`);
await shot("activities");

/* P-09 หัวข้อหน้าออเดอร์ร้าน */
await go("/shop/orders");
check((await page.locator("h1").first().innerText()) === "ออเดอร์ร้าน", "P-09 /shop/orders หัวข้อ ออเดอร์ร้าน");

/* P-10 แจ้งเตือนไม่บังปุ่มย้อนกลับ */
await go("/parcel");
await page.getByRole("button", { name: /โพสต์งาน/ }).click();
await page.waitForTimeout(400);
const t = await box(page.locator('[role=status] button').first());
const back = await box(page.getByRole("button", { name: "ย้อนกลับ" }).first());
check(t && back && t.y >= back.y + back.height, `P-10 แจ้งเตือน (y=${Math.round(t?.y ?? -1)}) อยู่ใต้ปุ่มย้อนกลับ (ล่าง ${Math.round((back?.y ?? 0) + (back?.height ?? 0))})`);
await shot("toast");

/* P-11 ไม่มี "ราคาปกติ" ซ้ำทุกแถว · ป้ายอันดับเข้าชุด */
await go("/food/st-padaeng/m-2");
check((await page.getByText("ราคาปกติ").count()) === 0, "P-11 ระดับความเผ็ดไม่เขียน ราคาปกติ");
await go("/food/st-padaeng");
const ranks = await page.locator("text=/^(อันดับ \\d|#\\d)$/").allInnerTexts();
check(ranks.length >= 2 && ranks.every((r) => r.startsWith("อันดับ")), `P-11 ป้ายขายดี: ${ranks.slice(0, 3).join(", ")}`);

/* P-12 ไม่มีคำอังกฤษบนแบนเนอร์ */
await go("/");
check((await page.getByText("Food Service").count()) === 0, "P-12 หน้าแรกไม่มี Food Service");
await go("/freelance");
check((await page.getByText("Freelance · KMUTT").count()) === 0 && (await page.getByText("ฟรีแลนซ์ · มจธ.").count()) > 0, "P-12 แบนเนอร์ฟรีแลนซ์เป็นภาษาไทย");
await shot("freelance-banner");

/* P-13 แผ่นข้างแบนเนอร์ตลาดจาง ตัวหนังสือไม่โผล่ */
await go("/market");
const dims = await page.evaluate(() => [...document.querySelectorAll('[aria-label="โปสเตอร์ตลาดนักศึกษา"] article')].map((a) => getComputedStyle(a).opacity));
check(dims.filter((o) => o === "1").length >= 1 && dims.filter((o) => o === "1").length <= 2 && dims.some((o) => Number(o) < 1), `P-13 แผ่นกลางเต็ม แผ่นอื่นจาง (${dims.join(",")})`);
await shot("market-poster");

/* P-14 พื้นที่กดใหญ่ขึ้น */
const heartHit = await page.evaluate(() => {
  const b = document.querySelector('button[aria-label^="เก็บ"][aria-pressed]');
  if (!b) return 0;
  const r = b.getBoundingClientRect();
  const s = getComputedStyle(b, "::after");
  return r.width - 2 * parseFloat(s.left || "0");
});
check(heartHit >= 40, `P-14 หัวใจกดได้กว้าง ${Math.round(heartHit)}px`);
await go("/pickup-points");
const nav = page.getByRole("link", { name: /นำทาง/ }).first();
const nb = await box(nav);
const inCard = await nav.evaluate((a) => a.closest("li")?.classList.contains("border"));
check(nb && nb.height >= 40 && inCard, `P-14 ปุ่มนำทางสูง ${nb?.height}px อยู่ในการ์ด`);
await shot("pickup");

/* P-15 แท็บงานแยก 2 กลุ่ม */
await go("/tasks");
const group = page.getByRole("radiogroup", { name: "ประเภทงานที่กำลังดำเนินการ" });
const txt = (await group.innerText()).replace(/\s+/g, " ");
check(txt.includes("งานทั้งหมด") && txt.includes("มีคนรับ") && (await group.locator("span.w-px").count()) === 1, `P-15 แท็บ: ${txt}`);
await shot("tasks-tabs");

/* P-16 หน้า 404 */
await go("/nope-404");
check((await page.title()).startsWith("ไม่พบหน้านี้") && (await page.getByRole("button", { name: "ย้อนกลับ" }).count()) === 1, `P-16 ชื่อแท็บ "${await page.title()}" + ปุ่มย้อนกลับ`);
await shot("404");

/* P-17 h1 หน้าละ 1 อัน · id ไม่ซ้ำ */
for (const r of ["/", "/food", "/chat/th-1", "/nope-404", "/freelance/g-logo", "/freelance/jobs/jp-1", "/market"]) {
  await go(r);
  const h1 = await page.locator("h1").count();
  const dup = await page.evaluate(() => { const m = {}; for (const e of document.querySelectorAll("[id]")) m[e.id] = (m[e.id] || 0) + 1; return Object.keys(m).filter((k) => m[k] > 1); });
  check(h1 === 1 && dup.length === 0, `P-17 ${r}: h1=${h1} id ซ้ำ=${dup.join(",") || "-"}`);
}

/* P-19 เบอร์ในมอบนหน้า SOS */
await go("/sos?task=t-1001");
check((await page.locator('a[href="tel:02-470-8207"]').count()) === 1 && (await page.locator('a[href="tel:02-470-8441"]').count()) === 1, "P-19 มีเบอร์ รปภ. และหน่วยบริการสุขภาพ มจธ.");
await shot("sos", true);

/* เดโม: เติมเงินตั้งต้นมาก่อนรายการจ่าย */
await go("/finance");
const rows = await page.locator("main li").allInnerTexts();
check(rows.length > 1 && /เติมเงินครั้งแรก/.test(rows[rows.length - 1]), `การเงิน: เติมเงินครั้งแรกอยู่ล่างสุด (เก่าสุด)`);

check(errors.length === 0, `ไม่มี error ในคอนโซล ${errors.slice(0, 3).join(" | ")}`);
await browser.close();
const bad = checks.filter((c) => !c.ok);
console.log(`\n${checks.length - bad.length}/${checks.length} ผ่าน`);
process.exit(bad.length ? 1 : 0);
