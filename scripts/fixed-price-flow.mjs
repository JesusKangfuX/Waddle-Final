// โพสต์หาฟรีแลนซ์: ตั้งราคาเดียว vs ให้ฟรีแลนซ์เสนอราคา (D-093)
// 1) ผู้จ้างโพสต์แบบตั้งราคาเดียว → คนขอรับงานได้ราคานั้น + ป้าย "รับตามราคาที่ตั้ง" / "เสนอราคาเอง"
// 2) โพสต์ให้เสนอราคา (มีช่วงงบ) ไม่มีปุ่ม "ขอรับงาน" · ไม่มีราคาที่ไม่มีใครตั้ง (เช่น ฿300 จาก "ไม่เกิน ฿1,000")
// 3) นักศึกษา มจธ. กด "ขอรับงาน" บนบอร์ด → ยืนยัน → เป็นคำขอ รอผู้จ้างเลือก (ไม่ใช่ได้งานทันที)
// ใช้: node scripts/fixed-price-flow.mjs   env: BASE_URL (ค่าเริ่มต้น http://localhost:3001), OUT (artifacts/flow-fixed-price), CHANNEL (chrome)
import { chromium } from "@playwright/test";
import { supabaseStart, settleWait } from "./flow-start.mjs";
import { mkdirSync } from "node:fs";

const base = process.env.BASE_URL ?? "http://localhost:3001";
const out = process.env.OUT ?? "artifacts/flow-fixed-price";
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
const dialog = () => page.getByRole("alertdialog").or(page.getByRole("dialog"));

await supabaseStart(page, base);
await go("/");
await page.evaluate(() => localStorage.clear());
await page.reload({ waitUntil: "networkidle" });
await wait(900);

/* ---------- 1) บอร์ดงาน: การ์ดบอกชัดว่าแบบไหน ---------- */
await go("/freelance/jobs");
const fixedCard = page.locator("li").filter({ hasText: "ออกแบบเมนูร้านกาแฟ" });
const rangeCard = page.locator("li").filter({ hasText: "หาช่างแต่งหน้า-ทำผม" });
check(
  ((await fixedCard.textContent()) ?? "").includes("ราคา ฿1,500") && (await fixedCard.getByRole("link", { name: "ขอรับงาน" }).count()) === 1,
  "บอร์ดงาน: โพสต์ตั้งราคาเดียวแสดง “ราคา ฿1,500” + ปุ่ม “ขอรับงาน”",
);
check(
  ((await rangeCard.textContent()) ?? "").includes("งบ ฿1,000–3,000") && (await rangeCard.getByRole("link", { name: /รับงาน/ }).count()) === 0,
  "บอร์ดงาน: โพสต์ให้เสนอราคาแสดงช่วงงบ และไม่มีปุ่มขอรับงาน (ไม่มีราคาที่ไม่มีใครตั้ง)",
);
await shot("board");

/* ---------- 2) โพสต์ให้เสนอราคา: ไม่มีปุ่มขอรับงานในหน้ารายละเอียด ---------- */
await go("/freelance/jobs/jp-4");
check(
  (await visible("ฟรีแลนซ์เสนอราคา")) && (await page.getByRole("button", { name: /ขอรับงาน/ }).count()) === 0,
  "หน้าโพสต์ให้เสนอราคา: บอกว่าฟรีแลนซ์เสนอราคา ไม่มีปุ่มขอรับงาน",
);

/* ---------- 3) นักศึกษา มจธ. กดขอรับงานจากบอร์ด ---------- */
// ข้อมูลเดโมปัจจุบันมีข้อเสนอของฉัน (฿1,400) ใน jp-2 อยู่แล้ว → ถอนก่อน แล้วค่อยขอรับงานตามราคาที่ตั้ง
await go("/freelance/jobs/jp-2");
if (await page.getByRole("button", { name: "ถอนข้อเสนอ" }).isVisible().catch(() => false)) {
  await page.getByRole("button", { name: "ถอนข้อเสนอ" }).click();
  await wait(400);
  await dialog().getByRole("button", { name: "ถอนข้อเสนอ" }).click();
  await wait(800);
}
await go("/freelance/jobs");
await fixedCard.getByRole("link", { name: "ขอรับงาน" }).click();
await page.waitForURL(/\/freelance\/jobs\/jp-2\?take=1/, { timeout: 8000 });
await wait(800);
check(await dialog().getByText("ขอรับงานนี้ · ฿1,500?").isVisible(), "กดขอรับงาน → ถามยืนยัน “ขอรับงานนี้ · ฿1,500?”");
check(((await dialog().textContent()) ?? "").includes("ผู้จ้างเป็นคนเลือก"), "กล่องยืนยันบอกว่าเป็นคำขอ ผู้จ้างเป็นคนเลือก");
await shot("take-confirm");
await dialog().getByRole("button", { name: "ส่งคำขอ" }).click();
await wait(1000);
check(await visible("ส่งคำขอแล้ว รอผู้จ้างเลือก"), "ส่งคำขอแล้ว → แจ้ง “ส่งคำขอแล้ว รอผู้จ้างเลือก” (ไม่ใช่ “รับงานแล้ว”)");
check((await visible("คุณขอรับงานนี้ตามราคาที่ตั้ง")) && (await visible("รอผู้จ้างเลือก")) && (await visible("฿1,500")), "หน้าโพสต์แสดงคำขอของฉัน ฿1,500 รอผู้จ้างตัดสินใจ");
await shot("take-sent");

/* ---------- 4) ผู้จ้างโพสต์แบบตั้งราคาเดียว ---------- */
await go("/freelance/post");
check((await page.getByRole("radio", { name: /ให้ฟรีแลนซ์เสนอราคา/ }).getAttribute("aria-checked")) === "true", "ฟอร์มโพสต์: ค่าเริ่มต้นคือให้ฟรีแลนซ์เสนอราคา");
await page.getByRole("radiogroup", { name: "หมวดงาน" }).getByRole("radio", { name: /เว็บ/ }).click();
await page.locator("#jp-title").fill("ทำเว็บแนะนำชมรมดนตรี");
await page.locator("#jp-detail").fill("อยากได้เว็บหน้าเดียวแนะนำชมรม ตารางซ้อม และฟอร์มสมัครสมาชิก");
await page.getByRole("radio", { name: /ตั้งราคาเดียว/ }).click();
await wait(300);
check((await page.locator("#jp-fixed").isVisible()) && (await page.getByRole("radio", { name: /ไม่เกิน ฿1,000/ }).count()) === 0, "เลือกตั้งราคาเดียว → มีช่องราคา และซ่อนช่วงงบ");
await page.locator("#jp-ack").click();
check(await page.getByRole("button", { name: /^โพสต์งาน$/ }).isDisabled(), "ยังไม่ใส่ราคา → กดโพสต์ไม่ได้");
await page.locator("#jp-fixed").fill("2000");
await page.locator("#jp-title").click();
await shot("post-fixed-form");
await page.getByRole("button", { name: /^โพสต์งาน$/ }).click();
await page.waitForURL(/\/freelance\/jobs\/jp_/, { timeout: 8000 }).catch(() => {});
await wait(1000);
await shot("post-fixed-proposals");
const quick = await page.getByText("รับตามราคาที่ตั้ง", { exact: true }).count();
check((await visible("฿2,000 · ราคาเดียว")) && quick >= 1, `โพสต์แล้ว: แสดง “฿2,000 · ราคาเดียว” และมีคนขอรับงานตามราคา (${quick} ราย)`);
check((await page.getByRole("button", { name: "เลือกข้อเสนอนี้ · ฿2,000" }).count()) === quick, "คำขอรับงานตามราคาทุกอันเป็น ฿2,000 พอดี");
check(await visible("ดูโปรไฟล์และผลงานแล้วเลือกคนที่ใช่"), "คำอธิบายบอกให้เลือกคนจากโปรไฟล์และผลงาน");

/* ---------- 5) บอร์ดแยกกัน (D-097): โพสต์ของฉันในบอร์ดฟรีแลนซ์มีปุ่มโพสต์งานใหม่ ---------- */
await go("/freelance/jobs?tab=mine");
check((await page.getByRole("link", { name: "โพสต์งานใหม่" }).count()) === 1 && (await visible("ทำเว็บแนะนำชมรมดนตรี")) && !(await visible("งานในมอที่รอคนรับ")), "บอร์ดฟรีแลนซ์ › โพสต์ของฉัน: เห็นโพสต์ของฉัน + โพสต์งานใหม่ได้ ไม่มีงานในมอปน");

const failed = checks.filter((c) => !c.ok);
console.log(`\nผ่าน ${checks.length - failed.length}/${checks.length} ข้อ`);
console.log(errors.length ? `พบ error ในคอนโซล ${errors.length} รายการ:\n${errors.slice(0, 8).join("\n")}` : "ไม่พบ error ในคอนโซล");
await browser.close();
process.exit(failed.length || errors.length ? 1 : 0);
