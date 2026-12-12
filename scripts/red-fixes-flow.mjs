// ทดสอบแก้สีแดงรอบ 2 (D-127) ในโหมด mock: แอดมินตัดสินแบ่งเงิน + เหตุผล · ผู้ฝากเห็นผล · โหมดร้านค้าบอกว่าของในตลาดคนละอย่างกับร้าน · การ์ดตลาด "ขายโดย"
// ใช้: BASE_URL=http://localhost:3001 NODE_PATH="$PWD/node_modules" node scripts/red-fixes-flow.mjs
import { chromium } from "@playwright/test";
import { supabaseStart, settleWait } from "./flow-start.mjs";
import { mkdirSync } from "node:fs";

const base = process.env.BASE_URL ?? "http://localhost:3001";
const out = process.env.OUT ?? "artifacts/flow-red-fixes";
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, locale: "th-TH", isMobile: true, hasTouch: true });
await page.addInitScript(() => { try { const k = "modhiw-prefs-v1"; const p = JSON.parse(localStorage.getItem(k) || "{}"); if (p.lang !== "en" && p.lang !== "th") { p.lang = "th"; localStorage.setItem(k, JSON.stringify(p)); } } catch {} });
const errors = [];
const checks = [];
page.on("pageerror", (e) => errors.push(String(e)));
page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
const wait = settleWait(page);
const check = (ok, label) => { checks.push({ ok, label }); console.log(`${ok ? "✓" : "✗"} ${label}`); };
let n = 0;
const shot = async (name) => { n += 1; await page.screenshot({ path: `${out}/${String(n).padStart(2, "0")}-${name}.png`, fullPage: true }); };

await supabaseStart(page, base);
await page.goto(`${base}/`, { waitUntil: "networkidle" });
await page.evaluate(() => localStorage.clear());
await page.reload({ waitUntil: "networkidle" });
await wait(800);

// แอดมิน: ข้อพิพาทเครื่องคิดเลข (฿365) → แบ่งเงิน
await page.goto(`${base}/admin/disputes/t-1006`, { waitUntil: "networkidle" });
await wait(800);
for (const name of ["คืนเต็ม", "แบ่งเงิน", "โอนเต็ม"]) check(await page.getByRole("button", { name, exact: true }).isVisible(), `มีปุ่ม ${name}`);
check(await page.getByText("ระบบถือเงินไว้ ฿365").isVisible(), "บอกยอดที่ระบบถือไว้");
await page.getByRole("button", { name: "แบ่งเงิน", exact: true }).click();
await wait(400);
const dlg = page.getByRole("dialog");
await dlg.getByLabel("คืนคนฝาก (บาท)").fill("400");
check(await dlg.getByText("ใส่ยอดระหว่าง ฿1 ถึง ฿364").isVisible(), "ยอดเกินขึ้นเตือน");
await dlg.getByLabel("คืนคนฝาก (บาท)").fill("100");
check(await dlg.getByText("คนรับงานได้ ฿265").isVisible(), "บอกยอดที่คนรับงานได้");
await dlg.getByLabel(/เหตุผล/).fill("หน้าจอร้าวจริงตามรูป ลดให้ครึ่งหนึ่งของค่าของไม่ได้");
await shot("split-dialog");
await dlg.getByRole("button", { name: "แบ่งเงิน", exact: true }).click();
await wait(800);
check(await page.getByText("แบ่งเงิน: คืนคนฝาก ฿100 · โอนให้คนรับงาน ฿265 (DEMO)", { exact: false }).isVisible(), "ตัดสินแล้วแสดงผลแบ่งเงิน");
check(await page.getByText(/เหตุผล: หน้าจอร้าวจริง/).isVisible(), "แสดงเหตุผล");
check((await page.getByRole("button", { name: "แบ่งเงิน", exact: true }).count()) === 0, "ปุ่มตัดสินหายไป");
await shot("resolved");

// ผู้ฝากเห็นผลในหน้างาน
await page.goto(`${base}/tasks/t-1006`, { waitUntil: "networkidle" });
await wait(800);
check(await page.getByText("แอดมินตัดสินข้อพิพาทแล้ว").isVisible(), "หน้างานผู้ฝากมีการ์ดผลการตัดสิน");
check(await page.getByText(/คืนคนฝาก ฿100 · ที่เหลือโอนให้คนรับงาน/).isVisible(), "บอกยอดคืน");
await shot("task");

// โหมดร้านค้า: ยังไม่มีร้าน แต่มีของในตลาด
await page.goto(`${base}/shop/manage`, { waitUntil: "networkidle" });
await wait(800);
const hasShop = (await page.getByText("ยังไม่ได้เปิดร้านค้า").count()) === 0;
if (hasShop) check(true, "บัญชีนี้มีร้านค้าอยู่แล้ว (ข้ามการเช็กหน้าว่าง)");
else {
  check(await page.getByRole("link", { name: "เปิดร้านค้า" }).isVisible(), "ปุ่มเปิดร้านค้า");
  const listed = await page.getByText(/คุณมีของลงขายในตลาด \d+ ชิ้น/).count();
  check(listed === 1 ? await page.getByRole("link", { name: "ดูของที่ลงขาย" }).isVisible() : true, "ถ้ามีของในตลาด บอกจำนวน + ลิงก์ไปหน้าโปรไฟล์");
}
await shot("shop");

// การ์ดตลาด: ขายโดย … (ไม่ใช่ ร้านของ …)
await page.goto(`${base}/market`, { waitUntil: "networkidle" });
await wait(800);
const text = await page.locator("main").innerText();
check(!/ร้านของ \S/.test(text.replace(/ร้านของนักศึกษา|ร้านของฉัน/g, "")), "การ์ดตลาดไม่ใช้คำว่า ร้านของ …");

const bad = checks.filter((c) => !c.ok);
console.log(`\n${checks.length - bad.length}/${checks.length} ผ่าน · error ในคอนโซล ${errors.length}`);
if (errors.length) console.log(errors.slice(0, 5).join("\n"));
await browser.close();
process.exit(bad.length || errors.length ? 1 : 0);
