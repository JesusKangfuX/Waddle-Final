// ทดสอบลำดับงานใหม่ + การถอนตัว + หมดเวลา + กล่องยืนยัน + คัดกรองอัตโนมัติ (ถ่ายภาพทุกขั้น 390px)
// ใช้: node scripts/runner-flow.mjs   env: BASE_URL (ค่าเริ่มต้น http://localhost:3001), OUT (artifacts/flow-runner)
import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { freshStart, isNoise, passModeGate, slow, settleWait } from "./flow-start.mjs";

const base = process.env.BASE_URL ?? "http://localhost:3001";
const out = process.env.OUT ?? "artifacts/flow-runner";
mkdirSync(out, { recursive: true });

const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, locale: "th-TH", isMobile: true, hasTouch: true });
// ทดสอบนี้เช็กข้อความภาษาไทย → ตรึงภาษาไทยไว้ (ค่าเริ่มต้นของแอปเป็นอังกฤษตั้งแต่ D-111)
await page.addInitScript(() => { try { const k = "modhiw-prefs-v1"; const p = JSON.parse(localStorage.getItem(k) || "{}"); if (p.lang !== "en" && p.lang !== "th") { p.lang = "th"; localStorage.setItem(k, JSON.stringify(p)); } } catch {} });
const errors = [];
const checks = [];
page.on("pageerror", (e) => errors.push(String(e)));
page.on("console", (m) => m.type() === "error" && !isNoise(m.text(), m.location().url) && errors.push(/Failed to load resource/.test(m.text()) ? `${m.text()} · ${m.location().url}` : m.text()));
let n = 0;
const shot = async (name, full = false) => {
  n += 1;
  const f = `${out}/${String(n).padStart(2, "0")}-${name}.png`;
  await page.screenshot({ path: f, fullPage: full });
  console.log("📸", f);
};
const wait = settleWait(page);
const check = (ok, label) => {
  checks.push({ ok, label });
  console.log(`${ok ? "✓" : "✗"} ${label}`);
};
const visible = async (text) => (await page.getByText(text, { exact: false }).count()) > 0;

// เริ่มจากข้อมูลเดโมตั้งต้น
await freshStart(page, base);
await wait(900);

// 1) หน้า ฝาก: "ส่งที่" เปลี่ยนจุดได้ทันที
await page.goto(`${base}/request/new`, { waitUntil: "networkidle" });
await wait(700);
await shot("home-deliver-to");
await page.locator("#home-deliver-to").click();
await wait(500);
await shot("home-deliver-to-sheet");
await page.getByRole("button", { name: /หน้าหอสมุด/ }).first().click();
await wait(500);
check(await page.locator("#home-deliver-to").getByText("หน้าหอสมุด").isVisible(), "เปลี่ยนจุด ส่งที่ จากหน้าฝากงานแล้วการ์ดแสดงชื่อใหม่");

// 2) โพสต์งานส่งพัสดุ → รอคนรับ (ยังไม่ต้องจ่าย)
await page.goto(`${base}/parcel?mode=send`, { waitUntil: "networkidle" });
await page.locator("#pc-what").fill("ชีทเลกเชอร์ 2 ชุด");
// ค่าหิ้ว: ระบบ "ให้คนรับงานเสนอราคา" ถอดออกแล้ว (B-44 · D-131) → ช่องค่าหิ้วขึ้นเลย เติมราคาแนะนำให้ก่อน
check((await page.locator("#pc-fee").inputValue()) === "15", "ช่องค่าหิ้วเติมราคาแนะนำให้ก่อน (ขนาด S ฿15)");
await page.locator("#pc-fee").fill("3");
await wait(250);
check(await page.getByText("ค่าหิ้วขั้นต่ำ ฿10 (จำนวนเต็มบาท)").isVisible(), "ค่าหิ้วต่ำกว่า ฿10 → เตือนทันที");
await page.locator("#pc-fee").fill("35");
await wait(250);
check(await page.getByRole("button", { name: /โพสต์งาน · ฿35/ }).isVisible(), "ตั้งค่าหิ้วเอง ฿35 → ยอดบนปุ่มเปลี่ยนตาม");
await page.locator("label[for=pc-ack]").click();
await page.getByRole("button", { name: /โพสต์งาน/ }).click();
await page.waitForURL(/\/tasks\/t-/, { timeout: 10000 });
await wait(1200);
check(await visible("฿35"), "งานที่โพสต์ใช้ค่าหิ้วที่คนฝากตั้งเอง (฿35)");
await shot("tracker-open-countdown", true);
check(await visible("รอคนรับงาน"), "งานใหม่อยู่สถานะ รอคนรับงาน (ยังไม่ต้องจ่าย)");
// งานรอคนรับไม่หมดอายุเอง (D-121) → ไม่มีตัวนับถอยหลัง
check(!(await visible("ปิดเองใน")), "งานรอคนรับไม่มีตัวนับถอยหลัง (ไม่หมดอายุเอง · D-121)");
const taskUrl = page.url();

// 3) มีคนรับงาน → ถึงคิวจ่าย → จ่าย → พักเงิน
await page.getByRole("button", { name: /จำลอง: มีคนกดรับงาน/ }).click();
await wait(700);
await shot("tracker-awaiting-payment", true);
check(await visible("รอจ่าย"), "หลังคนรับงานเปลี่ยนเป็น รอจ่าย");
await page.getByRole("link", { name: /ชำระเงิน \(DEMO\)/ }).click();
await page.waitForURL(/\/checkout/, { timeout: 10000 });
await wait(800);
await shot("checkout-receipt", true);
await page.getByRole("button", { name: /ชำระเงิน \(DEMO\)/ }).click();
await page.waitForURL(/\/tasks\//, { timeout: 10000 });
await wait(800);
check(await visible("ชำระแล้ว · เงินที่ระบบถือไว้"), "ใบสรุปแสดง ชำระแล้ว · เงินที่ระบบถือไว้");
await shot("tracker-paid-receipt", true);

// 4) คนรับงานมีเหตุฉุกเฉิน ถอนตัว → งานกลับไปรอคนรับ (คืนเงิน)
await page.getByRole("button", { name: /จำลอง: คนรับงานมีเหตุฉุกเฉิน ถอนตัว/ }).click();
await wait(800);
await shot("tracker-runner-left", true);
check(await visible("รอคนรับงาน"), "คนรับงานถอนตัวแล้วงานกลับขึ้นบอร์ด (รอคนรับงาน)");

// 5) ยกเลิกต้องยืนยันอีกครั้ง
await page.getByRole("button", { name: /^ยกเลิกงาน$/ }).click();
await wait(400);
await shot("confirm-cancel");
check(await visible("ยกเลิกงานนี้จริงไหม?"), "กดยกเลิกแล้วมีกล่องยืนยัน");
await page.getByRole("button", { name: "ไม่ยกเลิก" }).click();
await wait(300);

// 6) งานรอคนรับไม่หมดอายุเอง (D-121) → ไม่มีปุ่มจำลองหมดเวลา (B-137) · ยกเลิกจริง → ฝากซ้ำได้
check((await page.getByRole("button", { name: /จำลอง: หมดเวลาทันที/ }).count()) === 0, "ไม่มีปุ่มจำลองหมดเวลาในงาน (งานไม่หมดอายุเอง · B-137)");
await page.getByRole("button", { name: /^ยกเลิกงาน$/ }).click();
await wait(400);
await page.getByRole("alertdialog").or(page.getByRole("dialog")).getByRole("button", { name: /ยกเลิกงาน|ยืนยัน/ }).last().click();
await wait(900);
await shot("after-cancel", true);
check(await visible("ยกเลิกงานนี้แล้ว"), "ยกเลิกแล้วหน้างานบอกว่ายกเลิกแล้ว");
await page.goto(taskUrl, { waitUntil: "networkidle" });
await wait(700);
await shot("tracker-cancelled", true);
check(await visible("ฝากซ้ำ"), "งานที่ยกเลิกมีปุ่มฝากซ้ำ");

// 7) ฝั่งคนรับงาน: รับงานต้องยืนยัน → หายจากบอร์ด → ถอนตัว → กลับขึ้นบอร์ด (บอร์ดงานในมออยู่ที่ /ant/board)
await page.goto(`${base}/ant/board`, { waitUntil: "networkidle" });
await passModeGate(page);
await wait(800);
await page.getByRole("tab", { name: /งานรอคนรับ/ }).click();
await wait(500);
await shot("ant-board", true);
const firstJob = page.getByRole("tabpanel").locator("a[href^='/ant/jobs/']").first();
const jobTitle = (await firstJob.locator("p").first().textContent())?.trim() ?? "";
await firstJob.click();
await page.waitForURL(/\/ant\/jobs\//, { timeout: 8000 });
await wait(700);
await page.getByRole("button", { name: /รับงานนี้/ }).click();
await wait(400);
await shot("ant-confirm-accept");
await page.getByRole("button", { name: /^รับงาน$/ }).click();
await wait(800);
await shot("ant-awaiting-payment", true);
check(await visible("รอคนฝากชำระเงินก่อน"), "คนรับแล้วต้องรอคนฝากจ่ายก่อนเริ่ม");
const jobUrl = page.url();
await page.goto(`${base}/ant/board`, { waitUntil: "networkidle" });
await passModeGate(page);
await page.getByRole("tab", { name: /งานรอคนรับ/ }).click();
await wait(500);
check(!(await page.getByRole("tabpanel").getByText(jobTitle, { exact: true }).count()), `งาน "${jobTitle}" หายจากบอร์ดหลังมีคนรับ`);
await page.goto(`${base}/ant/jobs`, { waitUntil: "networkidle" });
await passModeGate(page);
// แท็บ "รออีกฝ่าย" ถอดออกแล้ว — งานที่รับแสดงในหมวด "ทั้งหมด" (ค่าเริ่มต้น)
await wait(500);
check(await visible(jobTitle) && (await visible("รอคนฝากจ่ายเงินให้ระบบถือไว้")), "งานที่รับแล้วขึ้นในงานที่รับ พร้อมบอกว่ารออะไร");
await shot("ant-home-doing");
await page.goto(jobUrl, { waitUntil: "networkidle" });
await wait(700);
await page.getByRole("button", { name: /ยกเลิก \/ ถอนตัวจากงาน/ }).click();
await wait(400);
await page.locator("label[for=wd-busy]").click();
await shot("ant-confirm-withdraw");
await page.getByRole("alertdialog").or(page.getByRole("dialog")).getByRole("button", { name: /^ยืนยัน$/ }).click();
await page.waitForURL(/\/ant$/, { timeout: 8000 });
await page.goto(`${base}/ant/board`, { waitUntil: "networkidle" });
await passModeGate(page);
await page.getByRole("tab", { name: /งานรอคนรับ/ }).click();
await wait(600);
await shot("ant-board-after-withdraw", true);
check((await page.getByText(jobTitle, { exact: true }).count()) > 0, `ถอนตัวแล้ว "${jobTitle}" กลับขึ้นบอร์ดให้คนอื่นรับ`);

// 7b) รับงานได้ทันทีจากการ์ด (ยืนยัน 1 ครั้ง) + เรียงตามค่าหิ้ว
await page.locator("#ant-sort").selectOption("fee");
await wait(300);
await shot("ant-board-sorted", true);
await page.getByRole("button", { name: /^รับงานทันที/ }).first().click();
await wait(400);
await shot("ant-quick-accept");
await page.getByRole("button", { name: /^รับงาน$/ }).click();
await page.waitForURL(/\/ant\/jobs\//, { timeout: 8000 });
await wait(600);
check(await visible("รอคนฝากชำระเงินก่อน"), "กดรับงานจากการ์ดได้ทันที แล้วไปหน้างาน");

// 7c) (ตลาดเปลี่ยนเป็นตะกร้าแล้ว D-130 — ทดสอบใน market-room-flow / shop-flow แทน)

// 8) คัดกรองอัตโนมัติในฟอร์มและแชท
await page.goto(`${base}/request/new`, { waitUntil: "networkidle" });
await page.getByRole("button", { name: /ฝากซื้อของ/ }).click();
await page.locator("#rq-title").fill("เหงาจัง หาเพื่อนคุยตอนดึก มาหาที่ห้องหน่อย");
await wait(400);
await shot("moderation-block-lonely", true);
check(await visible("โพสต์นี้ไม่ได้"), "โพสต์หาคู่/แก้เหงาถูกบล็อกทันที");
await page.locator("#rq-title").fill("ค.ว.ย ส่งช้า");
await wait(300);
check(await visible("มีคำหยาบหรือคำด่า"), "คำหยาบที่ใส่จุดเลี่ยงถูกจับได้");
await page.goto(`${base}/chat/th-1`, { waitUntil: "networkidle" });
await wait(700);
await page.locator("#chat-input").fill("มึงส่งช้ามาก");
await page.locator("#chat-input").press("Enter");
await wait(700);
await shot("chat-profanity-blocked");
check(!(await page.getByText("มึงส่งช้ามาก", { exact: true }).count()), "แชทคำหยาบส่งไม่ออก");

const failed = checks.filter((c) => !c.ok);
console.log(`\nผ่าน ${checks.length - failed.length}/${checks.length} ข้อ`);
console.log(errors.length ? `พบ error ในคอนโซล ${errors.length} รายการ:\n${errors.slice(0, 8).join("\n")}` : "ไม่พบ error ในคอนโซล");
await browser.close();
process.exit(failed.length || errors.length ? 1 : 0);
