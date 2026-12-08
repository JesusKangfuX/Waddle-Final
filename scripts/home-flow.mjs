// ทดสอบหน้าแรก (ฝากงานในมอ + จ้างฟรีแลนซ์) + หน้าเริ่มงาน + แท็บงานของฉัน (ถ่ายภาพ 390px)
// ใช้: node scripts/home-flow.mjs   env: BASE_URL (ค่าเริ่มต้น http://localhost:3001), OUT (artifacts/flow-home)
import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { freshStart, isNoise, slow } from "./flow-start.mjs";

const base = process.env.BASE_URL ?? "http://localhost:3001";
const out = process.env.OUT ?? "artifacts/flow-home";
mkdirSync(out, { recursive: true });

const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, locale: "th-TH", isMobile: true, hasTouch: true });
// ทดสอบนี้เช็กข้อความภาษาไทย → ตรึงภาษาไทยไว้ (ค่าเริ่มต้นของแอปเป็นอังกฤษตั้งแต่ D-111)
await page.addInitScript(() => { try { const k = "modhiw-prefs-v1"; const p = JSON.parse(localStorage.getItem(k) || "{}"); if (p.lang !== "en" && p.lang !== "th") { p.lang = "th"; localStorage.setItem(k, JSON.stringify(p)); } } catch {} });
const errors = [];
const checks = [];
page.on("pageerror", (e) => errors.push(String(e)));
page.on("console", (m) => m.type() === "error" && !isNoise(m.text()) && errors.push(m.text()));
let n = 0;
const shot = async (name, full = false) => {
  n += 1;
  const f = `${out}/${String(n).padStart(2, "0")}-${name}.png`;
  await page.screenshot({ path: f, fullPage: full });
  console.log("📸", f);
};
const wait = (ms) => page.waitForTimeout(slow(ms));
const check = (ok, label) => {
  checks.push({ ok, label });
  console.log(`${ok ? "✓" : "✗"} ${label}`);
};
const visible = async (text, scope = page) => (await scope.getByText(text, { exact: false }).count()) > 0;

await freshStart(page, base);
await wait(1200);

// 1) หน้าแรก (คน มจธ.) = ฝากงานในมอ + จ้างฟรีแลนซ์ + ทางเข้าตลาดทางเดียว (โปสเตอร์/ขายดี/ร้าน ย้ายไปหน้าตลาด)
await shot("home", true);
await shot("home-top");
check((await page.locator("#home-campus").count()) > 0 && (await page.locator("#home-freelance").count()) > 0, "หน้าแรกมี ฝากงานด่วนในมอ และ จ้างฟรีแลนซ์");
check((await page.locator("#home-food").count()) === 1 && (await page.locator("#home-activities").count()) === 1 && (await page.locator("#home-other").count()) === 1, "หน้าแรกมีบริการหลัก 6 อย่าง (Food · หาเพื่อนกิจกรรม · ตลาด · ฝากงานในมอ · ฟรีแลนซ์ · อื่น ๆ)");
await page.goto(`${base}/campus`, { waitUntil: "networkidle" });
check((await page.getByRole("link", { name: /ซื้ออาหาร/ }).count()) > 0 && (await page.getByRole("link", { name: /ปริ้นงาน/ }).count()) > 0, "หน้าฝากงานในมอ: งานในมอกดแล้วไปหน้าของเรื่องนั้นเลย");
await page.goto(`${base}/freelance`, { waitUntil: "networkidle" });
check((await page.getByRole("tab", { name: "เว็บไซต์และแอป" }).count()) > 0 && (await page.getByRole("tab", { name: /ทุกหมวด|อื่น ๆ/ }).count()) === 0, "หน้าจ้างฟรีแลนซ์: หมวดแบบ Fastwork ไม่มีปุ่มทุกหมวด/อื่น ๆ");
await page.goto(`${base}/`, { waitUntil: "networkidle" });
await wait(800);
check(!(await visible("ขายดีตอนนี้")) && (await page.locator("#home-market a").count()) === 1, "ตลาดนักศึกษาเหลือทางเข้าเดียว ไม่รกหน้าแรก");
check((await page.getByRole("link", { name: "โปรไฟล์ของฉัน" }).count()) === 0 && (await page.getByRole("radiogroup", { name: "สลับโหมด" }).count()) === 0, "ไม่มีโปรไฟล์มุมขวาบน (เข้าจากเมนูล่าง ฉัน) · ไม่มีสวิตช์โหมดบนหน้าแรก");

// 2) ทางเข้าตลาด → หน้าตลาด: ร้านของนักศึกษา + ทุกหมวด
await page.locator("#home-market a").click();
await page.waitForURL(/\/market/, { timeout: 8000 });
await wait(800);
await shot("market-all", true);
check(await visible("ทุกหมวด") && await visible("หนังสือ"), "หน้าตลาดดูได้ทุกหมวด");
check((await page.locator("#home-student-shops-title").count()) > 0, "แถวร้านของนักศึกษาอยู่หน้าตลาด");

// 2b) โปสเตอร์ + ขายดีตอนนี้ (ย้ายจากหน้าแรกมาอยู่บนหน้าตลาด — พฤติกรรมเดิมตาม D-040..D-042)
await page.evaluate(() => window.scrollTo(0, 0));
const popular = page.locator("#home-popular-title").locator("xpath=ancestor::section[1]");
check((await page.locator("[aria-roledescription='สไลด์']").count()) >= 2, "หน้าตลาดมีโปสเตอร์เลื่อนดูได้");
check((await popular.locator("a[href]").count()) >= 4, "หน้าตลาดมีขายดีตอนนี้");
// 1b) Popular Now เลื่อนเองทุกช่วง และกดหยุดได้
await popular.evaluate((el) => el.scrollIntoView({ block: "center" }));
await wait(300);
// เอาเมาส์ออกจากแถบ (ชี้ค้าง = หยุดเลื่อนชั่วคราว ซึ่งถูกต้อง)
await page.mouse.move(195, 835);
const currentDot = async () => popular.locator("button[aria-current='true']").getAttribute("aria-label");
const dot0 = await currentDot();
// เลื่อนเองทุก 30 วิ: วัดเวลาจนจุดเปลี่ยน
const tPop = Date.now();
let dot1 = dot0;
while (dot1 === dot0 && Date.now() - tPop < 32_000) {
  await wait(250);
  dot1 = await currentDot();
}
const popSec = (Date.now() - tPop) / 1000;
check(dot0 === "ไปอันดับ 1" && dot1 === "ไปอันดับ 2" && popSec > 20, `ขายดีตอนนี้เริ่มที่ #1 แล้วเลื่อนเองไป #2 ทุก ~30 วิ (${dot0} → ${dot1} หลัง ${popSec.toFixed(1)} วิ)`);
await shot("popular-autoplay");
await page.getByRole("button", { name: "หยุดเลื่อนอัตโนมัติ" }).click();
await page.mouse.move(195, 835);
const dot2 = await currentDot();
await wait(4300);
check((await currentDot()) === dot2, "กดหยุดแล้วไม่เลื่อนเอง");
await page.getByRole("button", { name: "เล่นเลื่อนอัตโนมัติ" }).click();
await page.evaluate(() => window.scrollTo(0, 0));
await wait(300);

// 3) โปสเตอร์: กดจุดเลื่อนไปแผ่นถัดไป
await page.getByRole("button", { name: "ไปโปสเตอร์ที่ 2" }).click();
await wait(1200);
await shot("home-poster-2");
check((await page.getByRole("button", { name: "ไปโปสเตอร์ที่ 2" }).getAttribute("aria-current")) === "true", "กดจุดแล้วเลื่อนไปโปสเตอร์ที่ 2");
// 3b) โปสเตอร์เลื่อนเองทุก 10 วิ และวนกลับแผ่นแรกเมื่อสุดแผ่นสุดท้าย
const posterDot = async () => page.locator("button[aria-label^='ไปโปสเตอร์ที่'][aria-current='true']").getAttribute("aria-label");
await page.getByRole("button", { name: "ไปโปสเตอร์ที่ 3" }).click();
await wait(1200); // รอให้เลื่อนนุ่ม ๆ ไปถึงแผ่นที่ 3 ก่อน
await page.getByRole("region", { name: "โปสเตอร์ตลาดนักศึกษา" }).evaluate((el) => el.scrollIntoView({ block: "center" }));
await page.mouse.move(195, 835);
// รอจนจุดเปลี่ยน (ไม่เกินที่กำหนด) แล้วคืนตำแหน่งใหม่ + เวลาที่ใช้
const nextDot = async (from, maxMs) => {
  const t0 = Date.now();
  while (Date.now() - t0 < maxMs) {
    const d = await posterDot();
    if (d !== from) return { d, ms: Date.now() - t0 };
    await wait(250);
  }
  return { d: from, ms: maxMs };
};
const step1 = await nextDot("ไปโปสเตอร์ที่ 3", 20_000);
check(step1.d === "ไปโปสเตอร์ที่ 1", `สุดแผ่นสุดท้ายแล้ววนกลับแผ่นแรก (${step1.d})`);
const step2 = await nextDot("ไปโปสเตอร์ที่ 1", 12_000);
check(step2.d === "ไปโปสเตอร์ที่ 2" && step2.ms > 8_000, `เลื่อนไปทางขวาเองทุก ~10 วิ (${step2.d} หลัง ${(step2.ms / 1000).toFixed(1)} วิ)`);
await page.evaluate(() => window.scrollTo(0, 0));


// 3) ปุ่ม + ตรงกลาง → หน้าเริ่มงาน (ฝากงานในมอ + จ้างฟรีแลนซ์)
await page.goto(`${base}/`, { waitUntil: "networkidle" });
await wait(500);
check((await page.getByRole("link", { name: "การเงิน" }).count()) > 0 && (await page.getByRole("link", { name: /ฝากงานหรือจ้างฟรีแลนซ์/ }).count()) === 0, "แถบเมนูกลาง = การเงิน (ไม่ใช่ปุ่มจ้าง/ฝาก)");
await page.goto(`${base}/request/new`, { waitUntil: "networkidle" });
await wait(700);
await shot("errand-picker", true);
check(await visible("จ้างหรือฝากอะไรดี?"), "ปุ่ม + พาไปหน้าเริ่มงานทันที");
check((await page.locator("#home-deliver-to").count()) > 0, "หน้าฝากมีจุด ส่งที่");
check((await page.getByRole("link", { name: "ฝากซื้ออาหาร" }).count()) > 0 && (await page.getByRole("button", { name: /ขอยืมของ/ }).count()) > 0, "หน้าฝากรวมบริการสำเร็จรูปและฝากงานอื่น ๆ ไว้ตารางเดียว");
check((await page.getByRole("link", { name: "สอนพิเศษ" }).count()) > 0, "หน้าเริ่มงานมีหมวดจ้างฟรีแลนซ์ด้วย");

// 7b) แท็บ งานของฉัน = งานที่ฉันฝาก/จ้างล้วน ๆ + ปุ่มแก้ไข/ยกเลิกบนการ์ด
await page.goto(`${base}/`, { waitUntil: "networkidle" });
await wait(500);
await page.getByRole("link", { name: /งานของฉัน/ }).click();
await page.waitForURL(/\/tasks/, { timeout: 8000 });
await wait(900);
await shot("tasks-mine", true);
check((await visible("งานของฉัน")) && (await visible("งานที่กำลังเดิน")) && (await page.getByRole("tab").count()) === 0, "แท็บงานของฉันแสดงงานของฉันล้วน ๆ");
// งานที่ยังไม่มีคนรับอยู่ในหมวด "หาคนรับ" (D-080)
await page.getByRole("radiogroup", { name: "ประเภทงานที่กำลังดำเนินการ" }).getByRole("radio", { name: /หาคนรับ/ }).click();
await wait(300);
await page.getByRole("button", { name: /^แก้ไขข้อมูล: หาคนช่วยถ่ายรูป/ }).click();
await wait(400);
await page.locator("#et-fee").fill("350");
await page.locator("#et-note").fill("ใช้มือถือของเราได้ ช่วงเช้าวันเสาร์ หน้าหอประชุม มีน้ำให้");
await shot("task-edit-sheet");
await page.getByRole("button", { name: "บันทึก", exact: true }).click();
await wait(700);
check(await visible("฿350"), "แก้ไขข้อมูลงานที่ยังไม่มีคนรับได้ (ค่าหิ้วเปลี่ยนเป็น ฿350)");
check((await page.getByRole("button", { name: /^ยกเลิกการฝาก: หาคนช่วยถ่ายรูป/ }).count()) === 1, "ปุ่มยกเลิกวางข้างปุ่มแก้ไขข้อมูลบนการ์ดงานที่รอคนรับ");
await page.getByRole("button", { name: /^ยกเลิกการฝาก: หาคนช่วยถ่ายรูป/ }).click();
await wait(600);
await shot("task-cancel-confirm");
check(await visible("ยกเลิกการฝากงานนี้?"), "กดยกเลิกการฝากมีกล่องยืนยัน");
await page.getByRole("alertdialog").or(page.getByRole("dialog")).getByRole("button", { name: "ยกเลิกการฝาก", exact: true }).click();
await wait(700);
check((await page.getByRole("button", { name: /^แก้ไขข้อมูล: หาคนช่วยถ่ายรูป/ }).count()) === 0, "ยกเลิกแล้วงานออกจากรายการกำลังดำเนินการ");
await page.getByRole("radio", { name: /หมดเวลา/ }).click();
await wait(400);
await shot("tasks-unclaimed", true);
check(await visible("หาคนช่วยถ่ายรูป"), "งานที่ยกเลิก/หมดเวลาไปอยู่แท็บ ไม่มีคนรับ / หมดเวลา");
await page.getByRole("button", { name: /^ฝากซ้ำ: หาคนช่วยถ่ายรูป/ }).click();
await wait(700);
check((await page.getByRole("button", { name: /^แก้ไขข้อมูล: หาคนช่วยถ่ายรูป/ }).count()) > 0, "กดฝากซ้ำแล้วงานกลับมารอคนรับ");
await page.getByRole("radio", { name: /หมดเวลา/ }).click();
await wait(300);
const delBtn = page.getByRole("button", { name: /^ลบ: / }).first();
const delName = (await delBtn.getAttribute("aria-label")) ?? "";
await delBtn.click();
await wait(300);
await page.getByRole("alertdialog").or(page.getByRole("dialog")).getByRole("button", { name: "ลบ", exact: true }).click();
await wait(600);
check((await page.getByRole("button", { name: delName, exact: true }).count()) === 0, "ลบงานที่หมดเวลาออกจากรายการได้");
await page.getByRole("radio", { name: /ประวัติ/ }).click();
await wait(400);
await shot("tasks-history", true);
check((await visible("ซักผ้า")) && !(await visible("ผู้รับผิดชอบงาน")), "ประวัติแสดงงานที่สำเร็จ และการ์ดไม่แสดงชื่อผู้รับผิดชอบ (ดูในหน้ารายละเอียด)");

// 8) หน้าอื่นที่ใช้ธีมใหม่
await page.goto(`${base}/request/new`, { waitUntil: "networkidle" });
await wait(600);
await shot("request-new", true);
await page.goto(`${base}/tasks/t-1001`, { waitUntil: "networkidle" });
await wait(900);
await shot("tracker", true);
await page.goto(`${base}/food/st-ploy-cookie`, { waitUntil: "networkidle" });
await wait(700);
await shot("student-store", true);

const failed = checks.filter((c) => !c.ok);
console.log(`\nผ่าน ${checks.length - failed.length}/${checks.length} ข้อ`);
console.log(errors.length ? `พบ error ในคอนโซล ${errors.length} รายการ:\n${errors.slice(0, 8).join("\n")}` : "ไม่พบ error ในคอนโซล");
await browser.close();
process.exit(failed.length || errors.length ? 1 : 0);
