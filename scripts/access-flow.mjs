// เดิน flow สิทธิ์การใช้งาน: คนนอก (ดูอย่างเดียว) → ยืนยันบัตรประชาชน → ฝากงานได้แต่รับงาน/เปิดร้านไม่ได้
// → คน มจธ. สลับโหมดรับงาน → เปิดร้านคุกกี้ → เพิ่มสินค้า → ออเดอร์ DEMO → หน้าร้านฝั่งลูกค้า
// ใช้: node scripts/access-flow.mjs   env: BASE_URL (ค่าเริ่มต้น http://localhost:3001), OUT (artifacts/flow-access)
import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { freshStart, isNoise, slow, settleWait } from "./flow-start.mjs";

const base = process.env.BASE_URL ?? "http://localhost:3001";
const out = process.env.OUT ?? "artifacts/flow-access";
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
const expectText = async (text, visible = true) => {
  const loc = page.getByText(text).first();
  if (visible) await loc.waitFor({ state: "visible", timeout: 8000 });
  else if ((await loc.count()) && (await loc.isVisible())) throw new Error(`ไม่ควรเห็น: ${text}`);
  console.log(visible ? "  เห็น:" : "  ไม่เห็น (ถูก):", text);
};
// 1) เข้าสู่ระบบ: ต้องเป็นอีเมลมหาวิทยาลัย @mail.kmutt.ac.th เท่านั้น
await freshStart(page, base, { persona: null, path: "/login" });
await wait(500);
await shot("login");
await page.locator("#login-email").fill("someone@gmail.com");
await page.locator("#login-ack").click();
await page.getByRole("button", { name: /ส่งรหัสเข้าอีเมล/ }).click();
await expectText("ใช้อีเมลมหาวิทยาลัยที่ลงท้ายด้วย @mail.kmutt.ac.th");
await shot("login-wrong-email");
await page.locator("#login-email").fill("fah.example@mail.kmutt.ac.th");
await page.getByRole("button", { name: /ส่งรหัสเข้าอีเมล/ }).click();
await expectText("รหัสยืนยัน 6 หลัก");
await page.locator("#login-code").fill("000000");
await page.getByRole("button", { name: "เข้าสู่ระบบ", exact: true }).click();
await wait(500);
if (!page.url().endsWith("/login")) throw new Error("รหัสผิดไม่ควรเข้าได้");
await page.getByRole("button", { name: "กรอกให้" }).click();
await shot("login-code");
await page.getByRole("button", { name: "เข้าสู่ระบบ", exact: true }).click();
// หลังเข้าสู่ระบบ → หน้าตั้งค่าบัญชี (บอกว่ายืนยันอะไรแล้ว) → เริ่มใช้งาน
await page.waitForURL(/\/onboarding/, { timeout: 10000 });
await wait(600);
await shot("onboarding");
await page.getByRole("button", { name: /เริ่มใช้งาน|ไว้ทีหลัง/ }).click();
await page.waitForURL(`${base}/`, { timeout: 10000 });
await wait(700);

// 2) หน้า "ฉัน" = หน้าบัญชี (มีปุ่มแก้ไขโปรไฟล์) + ลิงก์ทีมอยู่ในตั้งค่าเท่านั้น
await page.goto(`${base}/profile`, { waitUntil: "networkidle" });
await expectText("แก้ไขโปรไฟล์");
await expectText("หน้า Admin (เดโม)", false);
await shot("profile-me", true);
await page.getByRole("button", { name: "ตั้งค่า" }).click();
await page.waitForURL(/\/settings/, { timeout: 8000 });
await expectText("จุดนัดรับ");
await expectText("fah.example@mail.kmutt.ac.th");
await shot("settings", true);

// 6) คน มจธ. → สลับโหมดรับงาน (สวิตช์อยู่หน้า ตั้งค่า ที่เดียว + ถามยืนยันก่อน · D-059)
await page.goto(`${base}/`, { waitUntil: "networkidle" });
await wait(600);
await shot("kmutt-home", true);
await page.goto(`${base}/settings`, { waitUntil: "networkidle" });
await wait(600);
await page.getByRole("radio", { name: /รับงาน/ }).click();
await expectText("คุณแน่ใจไหมที่จะเปลี่ยนโหมด?");
await page.getByRole("dialog").getByRole("button", { name: "เปลี่ยนโหมด" }).click();
await page.waitForURL(`${base}/ant`, { timeout: 10000 });
await expectText("ลงขายของ"); // ทางลัดบนหน้าแรกโหมดรับงาน (D-095)
await wait(500);
await shot("kmutt-runner-home");

// 7) เปิดร้าน
await page.getByRole("link", { name: /เปิดร้าน/ }).first().click();
await page.waitForURL(/\/shop\/new/, { timeout: 10000 });
await page.locator("#shop-name").fill("คุกกี้บ้านฟ้า");
await page.locator("#shop-tag").fill("คุกกี้เนยสด อบทุกเช้า");
await page.locator("#allergens").fill("แป้งสาลี เนย ไข่");
await page.locator("#shop-ack").click();
await shot("shop-new", true);
await page.getByRole("button", { name: "เปิดร้าน" }).click();
await page.waitForURL(/\/shop\/manage/, { timeout: 10000 });

// 8) เพิ่มสินค้า + ออเดอร์ DEMO
await wait(800);
await page.getByRole("tab", { name: "สินค้า" }).click();
await page.getByRole("button", { name: "เพิ่มสินค้า" }).first().click();
await page.locator("#p-name").fill("คุกกี้เนยสด (กล่อง 6 ชิ้น)");
await page.locator("#p-price").fill("59");
await page.locator("#p-stock").fill("10");
await page.getByRole("dialog").getByRole("button", { name: "เพิ่มสินค้า" }).click();
await expectText("คุกกี้เนยสด (กล่อง 6 ชิ้น)");
await page.getByRole("tab", { name: /ออเดอร์/ }).click();
await page.getByRole("button", { name: "DEMO: จำลองออเดอร์ใหม่" }).click();
await expectText("มีออเดอร์ใหม่เข้าร้าน");
await wait(600);
await shot("shop-manage", true);

// 9) กลับโหมดฝากงาน (ป้ายโหมดรับงาน → หน้า ตั้งค่า) → ร้านของนักศึกษาบนหน้าตลาด → หน้าร้าน
await page.goto(`${base}/ant`, { waitUntil: "networkidle" });
await page.getByRole("link", { name: "ร้านของฉัน (1)" }).waitFor({ timeout: 8000 }); // ทางลัดบอกออเดอร์รอส่ง (D-095)
// ไม่มีป้ายโหมดรับงานบนหน้าแรกแล้ว (D-102) — เปลี่ยนโหมดที่ ตั้งค่า
await page.goto(`${base}/settings`, { waitUntil: "networkidle" });
await page.getByRole("radio", { name: /จ้าง\/ฝากงาน/ }).click();
await page.getByRole("dialog").getByRole("button", { name: "เปลี่ยนโหมด" }).click();
await page.waitForURL(`${base}/`, { timeout: 10000 });
await page.goto(`${base}/market`, { waitUntil: "networkidle" });
await expectText("คุกกี้บ้านฟ้า"); // สินค้าร้านของนักศึกษาอยู่ในรายการสินค้าหน้าตลาด (D-114)
await wait(400);
await shot("home-student-shops");
await page.goto(`${base}/food/st-ploy-cookie`, { waitUntil: "networkidle" });
await expectText("ร้านของนักศึกษา มจธ.");
await wait(500);
await shot("student-store", true);

await browser.close();
const real = errors.filter((e) => !/Download the React DevTools/.test(e));
if (real.length) {
  console.log("ERRORS:\n" + real.join("\n"));
  process.exit(1);
}
console.log("access flow OK — ไม่มี error ใน console");
