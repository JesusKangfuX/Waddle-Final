// เดิน flow "ประกาศขอยืมของ" (เสนอราคา) ครบวงจรแล้วถ่ายภาพทุกขั้น (390px)
// ใช้: node scripts/request-flow.mjs   env: BASE_URL (ค่าเริ่มต้น http://localhost:3001), OUT (artifacts/flow)
import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { freshStart, isNoise, slow, settleWait } from "./flow-start.mjs";

const base = process.env.BASE_URL ?? "http://localhost:3001";
const out = process.env.OUT ?? "artifacts/flow";
mkdirSync(out, { recursive: true });

const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, locale: "th-TH", isMobile: true, hasTouch: true });
// ทดสอบนี้เช็กข้อความภาษาไทย → ตรึงภาษาไทยไว้ (ค่าเริ่มต้นของแอปเป็นอังกฤษตั้งแต่ D-111)
await page.addInitScript(() => { try { const k = "modhiw-prefs-v1"; const p = JSON.parse(localStorage.getItem(k) || "{}"); if (p.lang !== "en" && p.lang !== "th") { p.lang = "th"; localStorage.setItem(k, JSON.stringify(p)); } } catch {} });
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
page.on("console", (m) => m.type() === "error" && !isNoise(m.text(), m.location().url) && errors.push(/Failed to load resource/.test(m.text()) ? `${m.text()} · ${m.location().url}` : m.text()));
let n = 0;
const shot = async (name, full = false) => {
  n += 1;
  const f = `${out}/${String(n).padStart(2, "0")}-${name}.png`;
  await page.screenshot({ path: f, fullPage: full });
  console.log("✓", f);
};
const wait = settleWait(page);

// 1) ฟอร์ม: ลองพิมพ์คำต้องห้ามก่อน → ระบบตรวจบล็อก
await freshStart(page, base, { path: "/request/new" });
await wait(800);
await shot("categories");
await page.getByRole("button", { name: /ขอยืมของ/ }).click();
await page.locator("#rq-title").fill("รับทำการบ้านแคลคูลัสให้หน่อย");
await wait(300);
await shot("blocked", true);
await page.locator("#rq-title").fill("ขอยืมเครื่องคิดเลข fx-991 ใช้สอบบ่ายนี้");
await page.locator("#rq-detail").fill("สอบ 13:00 คืนหลังสอบประมาณ 16:00");
await page.locator("#rq-budget").fill("40");
await page.locator("label[for=rq-ack]").click();
await wait(300);
await shot("form-ok", true);

// 2) โพสต์ → ห่านตรวจ → รอข้อเสนอ
await page.getByRole("button", { name: /โพสต์ประกาศขอยืม/ }).click();
await wait(700);
await shot("checking");
await page.waitForURL(/\/request\/rq-/, { timeout: 15000 });
await wait(1200);
await shot("waiting-offers");
await wait(6000);
await shot("first-offer", true);
await wait(14000);
await shot("three-offers", true);

// 3) ยอมรับข้อเสนอถูกสุด → ชำระ
await page.getByRole("button", { name: /^ยอมรับ/ }).first().click();
await wait(600);
await shot("confirm-accept");
await page.getByRole("button", { name: /ยืนยัน · ไปหน้าชำระเงิน/ }).click();
await page.waitForURL(/\/checkout/, { timeout: 10000 });
await wait(800);
await shot("checkout");
await page.getByRole("button", { name: /ชำระเงิน \(DEMO\)/ }).click();
await page.waitForURL(/\/tasks\//, { timeout: 10000 });
await wait(900);
await shot("tracker-paid", true);

// 4) จำลองคนรับงานเริ่มงาน → แจ้งส่งของ → คนฝากกด "ได้รับของแล้ว" (ยืนยันในกล่อง) → โอนเงินทันที → ห่านกลายร่าง
// B-138: รอปุ่มขั้นถัดไปขึ้นก่อนกด (เดิมรอตายตัว 0.7 วิ ปุ่มยังไม่เปลี่ยน กดแล้วไม่ติด)
await page.getByRole("button", { name: /จำลอง: คนรับงานเริ่มงาน/ }).click();
await page.getByRole("button", { name: /จำลอง: คนรับงานกดส่งของแล้ว/ }).waitFor({ timeout: 10000 });
await wait(300);
await page.getByRole("button", { name: /จำลอง: คนรับงานกดส่งของแล้ว/ }).click();
await page.getByRole("button", { name: /^ได้รับของแล้ว$/ }).waitFor({ timeout: 10000 });
await wait(300);
await shot("tracker-delivered", true);
await page.getByRole("button", { name: /^ได้รับของแล้ว$/ }).click();
await wait(500);
await shot("confirm-received");
await page.getByRole("button", { name: /ได้รับแล้ว โอนเงิน/ }).click();
await wait(700);
await shot("evolution-start");
await wait(2400);
await shot("evolution-done");
// B-138: ฉลองห่านเลเวลอัปขึ้นเฉพาะตอนเลเวลขึ้นจริง — ปกติพาไปหน้ารีวิวคนรับงานเลย
const yay = page.getByRole("button", { name: /เย้/ });
if (await yay.isVisible().catch(() => false)) await yay.click();
await page.getByText("งานเสร็จแล้ว!").waitFor({ timeout: 10000 });
await page.getByRole("link", { name: /^ไว้ทีหลัง$/ }).click();
await wait(500);

// 5) แชทกับคนรับงานที่เลือก + หน้าห่านของฉัน
await page.goto(`${base}/goose`, { waitUntil: "networkidle" });
await wait(900);
await shot("goose-page", true);
await page.goto(`${base}/chat`, { waitUntil: "networkidle" });
await wait(700);
await shot("chat-list", true);

console.log(errors.length ? `\nพบ error ${errors.length} รายการ:\n${errors.slice(0, 8).join("\n")}` : "\nไม่พบ error ในคอนโซล");
await browser.close();
