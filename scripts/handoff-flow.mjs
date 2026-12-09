// ส่งมอบโดยไม่มีรหัส 4 หลัก (D-101): วางไว้ให้ต้องมีรูป · อีกฝ่ายไม่ตอบ → ระบบโอนอัตโนมัติ
// คนรับงานรับงานในมอ (ราคาตั้งไว้) → คนฝากจ่าย (DEMO) → เริ่มงาน → "วางไว้ให้" ไม่มีรูปแจ้งส่งไม่ได้ → แนบรูป → แจ้งส่ง
// → เห็นเวลาโอนอัตโนมัติ → DEMO เลยเวลา → ได้เงิน + แจ้งเตือน
// ใช้: node scripts/handoff-flow.mjs   env: BASE_URL (ค่าเริ่มต้น http://localhost:3001), OUT (artifacts/flow-handoff), CHANNEL (chrome)
import { chromium } from "@playwright/test";
import { supabaseStart, settleWait } from "./flow-start.mjs";
import { mkdirSync } from "node:fs";

const base = process.env.BASE_URL ?? "http://localhost:3001";
const out = process.env.OUT ?? "artifacts/flow-handoff";
mkdirSync(out, { recursive: true });

const browser = await chromium.launch({ channel: process.env.CHANNEL ?? "chrome" });
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, locale: "th-TH", isMobile: true, hasTouch: true });
// ทดสอบนี้เช็กข้อความภาษาไทย → ตรึงภาษาไทยไว้ (ค่าเริ่มต้นของแอปเป็นอังกฤษตั้งแต่ D-111)
await page.addInitScript(() => { try { const k = "modhiw-prefs-v1"; const p = JSON.parse(localStorage.getItem(k) || "{}"); if (p.lang !== "en" && p.lang !== "th") { p.lang = "th"; localStorage.setItem(k, JSON.stringify(p)); } } catch {} });
const errors = [];
const checks = [];
page.on("pageerror", (e) => errors.push(String(e)));
page.on("console", (m) => m.type() === "error" && !/Download the React DevTools/.test(m.text()) && errors.push(m.text()));
let n = 0;
const shot = async (name) => {
  n += 1;
  await page.screenshot({ path: `${out}/${String(n).padStart(2, "0")}-${name}.png`, fullPage: true });
};
const wait = settleWait(page);
const check = (ok, label) => {
  checks.push({ ok, label });
  console.log(`${ok ? "✓" : "✗"} ${label}`);
};
const visible = async (text) => (await page.getByText(text, { exact: false }).count()) > 0;
const go = async (path) => {
  await page.goto(`${base}${path}`, { waitUntil: "networkidle" });
  await wait(800);
};
const btn = async (re) => {
  await page.getByRole("button", { name: re }).first().click();
  await wait(700);
};
const dialog = () => page.getByRole("alertdialog").or(page.getByRole("dialog"));
const png = { name: "drop.png", mimeType: "image/png", buffer: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAIAAAABCAYAAAD0In+KAAAAEUlEQVR42mP8z8DwnwEIGAEAHg0C/1Yd9z0AAAAASUVORK5CYII=", "base64") };

await supabaseStart(page, base);
await go("/");
await page.evaluate(() => localStorage.clear());
await page.reload({ waitUntil: "networkidle" });
await wait(900);

// โหมดรับงาน
await go("/settings");
await page.getByRole("radio", { name: /รับงาน/ }).click();
await wait(400);
await dialog().getByRole("button", { name: "เปลี่ยนโหมด" }).click();
await page.waitForURL(/\/ant$/, { timeout: 8000 });
await wait(600);
check((await page.getByRole("link", { name: "โปรไฟล์ของฉัน" }).count()) === 1 && (await page.getByRole("link", { name: /โหมดรับงาน/ }).count()) === 0, "หน้าแรกโหมดรับงาน: รูปโปรไฟล์ข้างกระดิ่ง ไม่มีป้ายโหมดรับงาน (D-102)");

// รับงานที่คนฝากตั้งราคาไว้
await go("/freelance/jobs?tab=campus");
await page.getByRole("button", { name: /รับงานทันที: ช่วยยกกล่องหนังสือ/ }).click();
await wait(400);
await dialog().getByRole("button", { name: "รับงาน" }).click();
await page.waitForURL(/\/ant\/jobs\//, { timeout: 8000 });
await wait(700);
await btn(/จำลอง: คนฝากชำระเงิน/);
await btn(/^เริ่มงาน$/);

// วางไว้ให้ → ต้องมีรูป
await page.getByRole("radio", { name: /วางไว้ให้/ }).click();
await wait(300);
await page.getByRole("button", { name: "สินค้าถึงแล้ว", exact: true }).click();
await wait(600);
check((await visible("ถ่ายรูปตอนวางของก่อนแจ้งส่ง")) && (await dialog().count()) === 0, "วางไว้ให้แต่ไม่มีรูป → แจ้งส่งไม่ได้ บอกให้ถ่ายรูป");
await page.locator("#handoff-photo").setInputFiles(png);
await wait(500);
await page.getByRole("button", { name: "สินค้าถึงแล้ว", exact: true }).click();
await wait(400);
check(await dialog().getByText(/วางของไว้ให้.*แล้ว\?/).isVisible(), "กล่องยืนยันถามว่า วางของไว้ให้แล้ว?");
await dialog().getByRole("button", { name: "สินค้าถึงแล้ว", exact: true }).click();
await wait(900);
await shot("delivered");
check((await visible("ระบบโอนเงินให้คุณอัตโนมัติ")) && (await visible("อีก 12 ชม.")), "แจ้งส่งแล้ว: บอกว่าคนฝากไม่ตอบใน 12 ชม. ระบบโอนให้อัตโนมัติ");

// เลยเวลา → โอนอัตโนมัติ
// ข้อความ "โอนเงินอัตโนมัติ" อยู่ใน toast (~2.6 วิ) → จับทันทีหลังกด ไม่รอให้หน้าโหลดข้อมูลใหม่เสร็จก่อน
// (โหมด supabase การดึงข้อมูลหลังโอน + ฉากห่านกลายร่าง อาจนานเกินอายุ toast)
await page.getByRole("button", { name: /DEMO: เลยเวลา/ }).first().click();
const autoToast = await page
  .getByText("โอนเงินอัตโนมัติ", { exact: false })
  .first()
  .waitFor({ state: "attached", timeout: 15000 })
  .then(() => true, () => false);
await wait(1500);
await shot("auto-released");
check(!(await visible("DEMO: เลยเวลา")) && autoToast, "เลยเวลา → ระบบโอนอัตโนมัติ งานจบ");
await go("/notifications");
check(await visible("ได้รับเงินแล้ว (โอนอัตโนมัติ)"), "แจ้งเตือน: ได้รับเงินแล้ว (โอนอัตโนมัติ)");

// หน้าแชทไม่มีปุ่มเปลี่ยนโหมด (D-102)
await go("/chat");
check((await page.getByRole("link", { name: "เปลี่ยนโหมด" }).count()) === 0, "หน้าแชทไม่มีปุ่มเปลี่ยนโหมด (D-102)");

const failed = checks.filter((c) => !c.ok);
console.log(`\nผ่าน ${checks.length - failed.length}/${checks.length} ข้อ`);
console.log(errors.length ? `พบ error ในคอนโซล ${errors.length} รายการ:\n${errors.slice(0, 8).join("\n")}` : "ไม่พบ error ในคอนโซล");
await browser.close();
process.exit(failed.length || errors.length ? 1 : 0);
