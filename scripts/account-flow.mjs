// บัญชีแยกข้อมูลกันจริง (D-050)
// 1) อีเมล มจธ. ใหม่ = บัญชีว่าง (ไม่ได้งาน เงิน แชท ร้าน ของบัญชีตัวอย่าง)
// 2) บุคคลทั่วไป: ยืนยันตัวตนแล้ว ออกจากระบบ → เข้าใหม่ ยังยืนยันอยู่ · งานในมอเข้าไม่ได้
// 3) กลับเข้าบัญชีตัวอย่าง fah.example → ข้อมูลเดิมยังอยู่
// ใช้: node scripts/account-flow.mjs   env: BASE_URL (ค่าเริ่มต้น http://localhost:3001), OUT (artifacts/flow-account), CHANNEL (chrome)
import { chromium } from "@playwright/test";
import { settleWait } from "./flow-start.mjs";
import { mkdirSync } from "node:fs";

const base = process.env.BASE_URL ?? "http://localhost:3001";
const out = process.env.OUT ?? "artifacts/flow-account";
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
  await wait(700);
};
const btn = async (re) => {
  await page.getByRole("button", { name: re }).first().click();
  await wait(600);
};
const png = { name: "photo.png", mimeType: "image/png", buffer: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAIAAAABCAYAAAD0In+KAAAAEUlEQVR42mP8z8DwnwEIGAEAHg0C/1Yd9z0AAAAASUVORK5CYII=", "base64") };
const logout = async () => {
  await go("/settings");
  await btn(/ออกจากระบบ/);
  await page.getByRole("alertdialog").or(page.getByRole("dialog")).getByRole("button", { name: "ออกจากระบบ" }).click();
  await page.waitForURL(/\/welcome/, { timeout: 8000 });
  await wait(600);
};
const kmuttLogin = async (email) => {
  await go("/login");
  await page.locator("#login-email").fill(email);
  await page.locator("#login-ack").click();
  await btn(/ส่งรหัสเข้าอีเมล/);
  await btn(/กรอกและเข้าสู่ระบบ/);
  await page.waitForURL(/\/onboarding/, { timeout: 8000 });
  await wait(600);
  // หน้าแนะนำแอป 3 หน้า (ครั้งแรกของเครื่อง) → ข้าม
  const skipIntro = page.getByRole("button", { name: "ข้าม", exact: true });
  if (await skipIntro.isVisible().catch(() => false)) {
    await skipIntro.click();
    await wait(500);
  }
  // ยังไม่ครบ = "ไว้ทีหลัง" · ยืนยันครบแล้ว = "เริ่มใช้งาน"
  await btn(/ไว้ทีหลัง|เริ่มใช้งาน/);
  await page.waitForURL(/^https?:\/\/[^/]+\/(\?.*)?$/, { timeout: 8000 });
  await wait(900);
};
const googleLogin = async () => {
  await go("/login");
  await page.getByRole("radio", { name: /บุคคลทั่วไป/ }).click();
  await btn(/ดำเนินการต่อด้วย Google/); // ไม่ต้องติ๊กกล่อง (D-123)
  await page.waitForURL(/\/onboarding/, { timeout: 8000 });
  await wait(700);
};
const taskLinks = () => page.locator("main a[href^='/tasks/t-']:visible").count();

await go("/");
await page.evaluate(() => localStorage.clear());
await page.reload({ waitUntil: "networkidle" });
await wait(900);
check((await page.getByRole("link", { name: /รายการใหม่ งานของฉัน/ }).count()) > 0, "บัญชีตัวอย่าง (ฟ้า) มีงานค้าง → เลขแจ้งเตือนที่แท็บงานของฉัน");

/* ---------- 1) อีเมลใหม่ = บัญชีว่าง ---------- */
await logout();
await kmuttLogin("newbie.test@mail.kmutt.ac.th");
await shot("new-student-home");
check(!((await page.getByRole("link", { name: /รายการใหม่ งานของฉัน/ }).count()) > 0), "นักศึกษาใหม่: แท็บงานของฉันไม่มีเลขของบัญชีอื่น");
await go("/tasks");
check((await taskLinks()) === 0, "นักศึกษาใหม่: งานของฉันว่าง");
await go("/profile");
await shot("new-student-me");
check((await visible("Newbie")) && !(await visible("ร้านเล็ก ๆ ของฟ้า")), "นักศึกษาใหม่: หน้า ฉัน เป็นของตัวเอง (ไม่มีร้าน/รีวิวของฟ้า)");
await go("/ant/wallet");
check(!(await visible("ชาเย็นมดแดง")), "นักศึกษาใหม่: ไม่มีรายการเงินของบัญชีอื่น");

/* ---------- 2) บุคคลทั่วไป (Google): จ้างได้ทันที ไม่มีหน้ายืนยันเอกสาร (D-123) ---------- */
await logout();
await googleLogin();
check(!(await visible("ยังไม่ทำ")) && !(await visible("บัตรประชาชน")), "บุคคลทั่วไปใหม่: ไม่มีขั้นยืนยันเอกสาร");
await go("/verify");
check(!(await page.locator("#idno").count()) && (await visible("ไม่ต้องส่งเอกสาร")), "หน้าบัญชีบุคคลทั่วไป: ไม่มีฟอร์มบัตรประชาชน/พาสปอร์ต");
await logout();
await googleLogin();
await shot("outsider-relogin");
await go("/parcel");
await shot("outsider-campus-gate");
check(await visible("เฉพาะคน มจธ."), "บุคคลทั่วไป: เปิดฟอร์มงานในมอ → บอกว่าใช้ได้เฉพาะคน มจธ.");
await go("/tasks");
check((await taskLinks()) === 0, "บุคคลทั่วไป: ไม่เห็นงานของบัญชี มจธ.");

/* ---------- 2b) บุคคลทั่วไป: สมัครด้วยอีเมล + รหัสผ่าน → จ้างได้ทันที (D-122/D-123) ---------- */
await logout();
await go("/login");
await page.getByRole("radio", { name: /บุคคลทั่วไป/ }).click();
await wait(300);
await btn(/^สมัครสมาชิก$/);
check(await visible("ใส่ชื่อที่ใช้แสดง") && (await visible("ใส่อีเมล")), "สมัคร: กดโดยไม่กรอก → บอกทุกช่องที่ขาด");
await page.locator("#ext-name").fill("Ken Tanaka");
await page.locator("#ext-email").fill("someone@mail.kmutt.ac.th");
await page.locator("#ext-password").fill("short");
await page.locator("#login-ack-ext").click();
await btn(/^สมัครสมาชิก$/);
check((await visible("ให้เลือก “นักศึกษา / บุคลากร มจธ.”")) && (await visible("อย่างน้อย 8 ตัว")), "สมัคร: อีเมล มจธ. และรหัสผ่านสั้น ถูกปฏิเสธ");
await page.locator("#ext-email").fill("ken.tanaka@example.com");
await page.locator("#ext-password").fill("waddle2026");
await shot("signup-outsider");
await btn(/^สมัครสมาชิก$/);
await page.waitForURL(/\/onboarding/, { timeout: 8000 });
await wait(700);
check((await visible("อีเมล + รหัสผ่าน")) && !(await visible("ยังไม่ทำ")), "สมัครแล้ว: เห็นช่องทางเข้าสู่ระบบ ไม่มีขั้นยืนยันเอกสาร");
await logout();
await go("/login");
await page.getByRole("radio", { name: /บุคคลทั่วไป/ }).click();
await page.getByRole("tab", { name: /เข้าสู่ระบบ/ }).click();
await page.locator("#ext-email").fill("ken.tanaka@example.com");
await page.locator("#ext-password").fill("waddle2026");
await page.locator("#login-ack-ext").click();
await btn(/^เข้าสู่ระบบ$/);
await page.waitForURL(/\/onboarding/, { timeout: 8000 });
await wait(700);
check(await visible("Ken Tanaka"), "เข้าสู่ระบบด้วยรหัสผ่านอีกครั้ง: บัญชีเดิม");

/* ---------- 3) กลับบัญชีตัวอย่าง: ข้อมูลเดิมยังอยู่ ---------- */
await logout();
await kmuttLogin("fah.example@mail.kmutt.ac.th");
check((await page.getByRole("link", { name: /รายการใหม่ งานของฉัน/ }).count()) > 0, "กลับเข้าบัญชีตัวอย่าง: ข้อมูลเดิมยังอยู่");

const failed = checks.filter((c) => !c.ok);
console.log(`\nผ่าน ${checks.length - failed.length}/${checks.length} ข้อ`);
console.log(errors.length ? `พบ error ในคอนโซล ${errors.length} รายการ:\n${errors.slice(0, 8).join("\n")}` : "ไม่พบ error ในคอนโซล");
await browser.close();
process.exit(failed.length || errors.length ? 1 : 0);
