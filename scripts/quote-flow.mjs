// ราคาเริ่มต้น + ขอใบเสนอราคา (D-094 แทนแพ็กเกจ)
// 1) ลูกค้า: หน้าบริการเห็น "ราคาเริ่มต้น" + ช่วงราคางานที่รับจริง → ขอใบเสนอราคา (บอกรายละเอียด) → ฟรีแลนซ์ส่งราคา (ไม่ต่ำกว่าราคาเริ่มต้น)
//    → ปฏิเสธพร้อมเหตุผล → ได้ใบใหม่ → กดรับ → ชำระเงิน
// 2) ฟรีแลนซ์: ลูกค้าส่งคำขอมา → ส่งใบเสนอราคาต่ำกว่าราคาเริ่มต้นไม่ได้ · หน้าแก้ไขบริการมีราคาเริ่มต้นแทนแพ็กเกจ
// ใช้: node scripts/quote-flow.mjs   env: BASE_URL (ค่าเริ่มต้น http://localhost:3001), OUT (artifacts/flow-quote), CHANNEL (chrome)
import { chromium } from "@playwright/test";
import { supabaseStart } from "./flow-start.mjs";
import { mkdirSync } from "node:fs";

const base = process.env.BASE_URL ?? "http://localhost:3001";
const out = process.env.OUT ?? "artifacts/flow-quote";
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
const wait = (ms) => page.waitForTimeout(ms);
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

/* ---------- 1) หน้าบริการ: ราคาเริ่มต้นแทนแพ็กเกจ ---------- */
await go("/freelance/g-web-shop");
await shot("gig-page");
check((await visible("ราคาเริ่มต้น")) && (await visible("฿1,500")) && !(await visible("แพ็กเกจ")), "หน้าบริการ: แสดงราคาเริ่มต้น ฿1,500 ไม่มีแพ็กเกจแล้ว");
check(await visible("งานที่รับจริงล่าสุด"), "หน้าบริการ: มีช่วงราคางานที่รับจริง");
check((await visible("ทำอะไรได้บ้าง")) && (await visible("ขอแก้ได้ไม่จำกัด")), "หน้าบริการ: บอกขอบเขตงาน + ขอแก้ได้ไม่จำกัด");
check((await page.getByRole("button", { name: "ขอใบเสนอราคา" }).count()) === 1 && (await page.getByRole("button", { name: "ทักถามก่อน" }).count()) === 1, "แถบล่าง: ปุ่มหลัก “ขอใบเสนอราคา” + ปุ่มรอง “ทักถามก่อน”");
check(await visible("ตอบใน ~1 ชม."), "แถบล่างบอกเวลาที่ฟรีแลนซ์มักตอบ");

/* ---------- 2) ขอใบเสนอราคา ---------- */
await page.getByRole("button", { name: "ขอใบเสนอราคา" }).click();
await wait(600);
check(await dialog().getByText("ไม่ต่ำกว่าราคาเริ่มต้น ฿1,500").isVisible(), "ฟอร์มขอใบเสนอราคาบอกว่าราคาจะไม่ต่ำกว่าราคาเริ่มต้น");
await dialog().getByRole("button", { name: "ส่งคำขอใบเสนอราคา" }).click();
await wait(500);
check(await visible("เล่ารายละเอียดอย่างน้อย 10 ตัวอักษร"), "ส่งเปล่า ๆ → บอกให้เล่ารายละเอียดก่อน");
await dialog().getByRole("radiogroup", { name: "เว็บกี่หน้า" }).getByRole("radio", { name: "2–5 หน้า" }).click();
await page.locator("#qr-detail").fill("ร้านกาแฟเล็ก ๆ อยากได้หน้าเมนูกับแผนที่ร้าน มีรูปเมนูให้ครบแล้ว");
await page.locator("#qr-budget").fill("1000");
await wait(300);
check(await visible("ต่ำกว่าราคาเริ่มต้น ฿1,500"), "งบต่ำกว่าราคาเริ่มต้น → เตือนว่าใบเสนอราคาจะไม่ต่ำกว่านั้น");
await shot("request-form");
await dialog().getByRole("button", { name: "ส่งคำขอใบเสนอราคา" }).click();
await page.waitForURL(/\/chat\//, { timeout: 8000 });
await wait(1000);
check((await visible("คุณขอใบเสนอราคา")) && (await visible("งบ ฿1,000")) && (await visible("อยากได้ใน 7 วัน")), "แชท: การ์ดคำขอแสดงรายละเอียด งบ และวันที่อยากได้");
check(await visible("ได้รับรายละเอียดแล้วครับ"), "ฟรีแลนซ์ตอบรับคำขอ (เดโม)");
check((await page.getByRole("button", { name: "ขอใบเสนอราคา" }).count()) === 0, "ส่งคำขอแล้ว ไม่มีปุ่มขอซ้ำในแชท");
await shot("chat-request");

/* ---------- 3) ใบเสนอราคา ≥ ราคาเริ่มต้น · ปฏิเสธพร้อมเหตุผล ---------- */
await page.getByRole("button", { name: /DEMO: ฟรีแลนซ์ส่งใบเสนอราคา/ }).click();
await wait(900);
const card = page.locator("div.border-orange-500").last();
check(((await card.textContent()) ?? "").includes("฿1,500"), "ใบเสนอราคาไม่ต่ำกว่าราคาเริ่มต้น (งบ ฿1,000 → เสนอ ฿1,500)");
await card.getByRole("button", { name: "ปฏิเสธ" }).click();
await wait(600);
await dialog().getByRole("radio", { name: "แพงไป" }).click();
await page.getByLabel(/บอกเพิ่ม/).fill("งบมี 1,200");
await dialog().getByRole("button", { name: "ปฏิเสธใบเสนอราคานี้" }).click();
await wait(900);
check((await visible("เหตุผลที่ปฏิเสธ: แพงไป · งบมี 1,200")) && (await visible("ผู้จ้างปฏิเสธใบเสนอราคา ฿1,500 · เหตุผล: แพงไป")), "ปฏิเสธพร้อมเหตุผล → ฟรีแลนซ์เห็นเหตุผลในแชท");
await shot("declined");
await page.getByRole("button", { name: /DEMO: ฟรีแลนซ์ส่งใบเสนอราคา/ }).click();
await wait(900);
check((await page.getByRole("button", { name: "ยอมรับ ไปชำระเงิน" }).count()) === 1, "ฟรีแลนซ์ส่งใบใหม่ได้หลังโดนปฏิเสธ (ยังไม่ต่ำกว่าราคาเริ่มต้น)");
await page.getByRole("button", { name: "ยอมรับ ไปชำระเงิน" }).click();
await wait(600);
await dialog().getByRole("button", { name: "ยืนยัน ไปชำระเงิน" }).click();
await page.waitForURL(/\/checkout/, { timeout: 8000 }).catch(() => {});
check(/\/checkout/.test(page.url()), "กดรับใบเสนอราคา → ไปชำระเงิน");

/* ---------- 4) บริการที่ยังไม่มีประวัติ: ใช้ราคาในผลงานตัวอย่าง ---------- */
await go("/freelance/g-gift");
check((await visible("ยังไม่มีประวัติงานในแอป")) && (await visible("งานนี้ ฿")), "บริการที่ยังไม่มีประวัติ: บอกให้ดูราคาจริงในผลงานตัวอย่าง");

/* ---------- 5) ฟรีแลนซ์: รับคำขอ → ส่งใบเสนอราคา (ต่ำกว่าราคาเริ่มต้นไม่ได้) ---------- */
await go("/settings");
await page.getByRole("radio", { name: /รับงาน/ }).click();
await wait(400);
await dialog().getByRole("button", { name: "เปลี่ยนโหมด" }).click();
await page.waitForURL(/\/ant$/, { timeout: 8000 });
await wait(800);
await page.getByRole("button", { name: /จำลอง: ลูกค้าทักมาถามบริการของฉัน/ }).click();
await page.waitForURL(/\/chat\//, { timeout: 8000 });
await wait(1000);
check(await visible("ลูกค้าบอกรายละเอียดงานมาแล้ว"), "ฟรีแลนซ์เห็นการ์ดคำขอใบเสนอราคาจากลูกค้า");
await page.getByRole("log").getByRole("button", { name: "ส่งใบเสนอราคา" }).click();
await wait(600);
await page.locator("#q-scope").fill("สไลด์ 12 หน้า + ไอคอนและกราฟ");
await page.locator("#q-price").fill("300");
await wait(300);
check((await visible("ไม่ต่ำกว่าราคาเริ่มต้น ฿400")) && (await dialog().getByRole("button", { name: "ส่งใบเสนอราคา" }).isDisabled()), "ใส่ราคาต่ำกว่าราคาเริ่มต้น ฿400 → ส่งไม่ได้");
await page.locator("#q-price").fill("900");
await shot("seller-quote-form");
await dialog().getByRole("button", { name: "ส่งใบเสนอราคา" }).click();
await wait(900);
check((await visible("ใบเสนอราคาของคุณ")) && (await visible("฿900")), "ส่งใบเสนอราคา ฿900 ได้ (ไม่มีเพดาน)");

/* ---------- 5b) สถานะรับงานอยู่ที่ ตั้งค่า (D-095) ---------- */
await go("/ant");
check(!(await visible("สถานะรับงาน")) && (await page.getByRole("navigation", { name: "ทางลัด" }).count()) === 1, "หน้าแรกโหมดรับงาน: ไม่มีกล่องสถานะรับงานแล้ว มีทางลัดแทน");
await go("/settings");
check((await visible("สถานะรับงาน")) && (await page.locator("#ant-online").count()) === 1 && (await page.locator("#gigs-open").count()) === 1, "ตั้งค่า: มีสวิตช์เปิด/ปิดรับงานในมอและงานฟรีแลนซ์");
await page.locator("#ant-online").click();
await wait(500);
await go("/ant");
check(await visible("ปิดรับงานในมออยู่"), "ปิดรับงานในมอที่ตั้งค่า → หน้าแรกบอกสั้น ๆ พร้อมลิงก์ไปเปิด");

/* ---------- 6) หน้าแก้ไขบริการ: ราคาเริ่มต้นแทนแพ็กเกจ ---------- */
await go("/ant/services/g-slide");
check((await page.locator("#gig-min").inputValue()) === "400" && !(await visible("แพ็กเกจ")), "แก้ไขบริการ: ช่องราคาเริ่มต้น (฿400) ไม่มีแพ็กเกจแล้ว");
await page.locator("#gig-min").fill("600");
await page.getByRole("button", { name: "บันทึกการแก้ไข" }).click();
await wait(1000);
await go("/freelance/g-slide");
check(await visible("฿600"), "บันทึกแล้ว หน้าบริการแสดงราคาเริ่มต้นใหม่ ฿600");

const failed = checks.filter((c) => !c.ok);
console.log(`\nผ่าน ${checks.length - failed.length}/${checks.length} ข้อ`);
console.log(errors.length ? `พบ error ในคอนโซล ${errors.length} รายการ:\n${errors.slice(0, 8).join("\n")}` : "ไม่พบ error ในคอนโซล");
await browser.close();
process.exit(failed.length || errors.length ? 1 : 0);
