// จัดการงาน/โพสต์ของฉัน + หน้าติดตามงาน + แจ้งเตือน/โปรไฟล์ (D-067 ถึง D-073)
// 1) งานของฉัน: แยกย่อย กำลังเดิน · โพสต์ฟรีแลนซ์ · ขอยืม
// 2) แก้โพสต์หาฟรีแลนซ์ → ป้ายแก้ไขแล้ว + ข้อเสนอเดิมปิด · แก้ประกาศขอยืม · ลบโพสต์
// 3) หน้าติดตามงาน: การ์ดผู้รับงาน (โปรไฟล์ สถานะ แชท) + ตำแหน่ง
// 4) แจ้งเตือนแยกหมวด · หน้า + งานในมอขึ้นก่อน · โปรไฟล์ ≡ ไปตั้งค่า
// ใช้: node scripts/manage-flow.mjs   env: BASE_URL (ค่าเริ่มต้น http://localhost:3001), OUT (artifacts/flow-manage), CHANNEL (chrome)
import { chromium } from "@playwright/test";
import { supabaseStart, settleWait, uid } from "./flow-start.mjs";
import { mkdirSync } from "node:fs";

const base = process.env.BASE_URL ?? "http://localhost:3001";
const out = process.env.OUT ?? "artifacts/flow-manage";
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

await supabaseStart(page, base);
await go("/");
await page.evaluate(() => localStorage.clear());
await page.reload({ waitUntil: "networkidle" });
await wait(700);

/* ---------- 1) งานของฉัน แยกย่อย ---------- */
await go("/tasks");
const parts = page.getByRole("radiogroup", { name: "ประเภทงานที่กำลังดำเนินการ" });
check((await parts.getByRole("radio").count()) === 5, "งานของฉัน › กำลังดำเนินการ แยกย่อย: ทั้งหมด · รับแล้ว · รอคนรับ · โพสต์ · ขอยืม");
await parts.getByRole("radio", { name: /โพสต์/ }).click();
await wait(300);
check((await visible("ทำเว็บพอร์ตโฟลิโอ")) && !(await visible("ข้าวแกงป้าแดง")), "เลือก โพสต์ฟรีแลนซ์ → เห็นเฉพาะโพสต์หาฟรีแลนซ์");
await shot("tasks-posts");

/* ---------- 2) แก้โพสต์หาฟรีแลนซ์ ---------- */
await page.getByRole("button", { name: /ตัวเลือก: ทำเว็บพอร์ตโฟลิโอ/ }).click();
await wait(300);
check(await page.getByRole("dialog").getByText(/ข้อเสนอเดิม 2 รายการจะถูกปิด/).isVisible(), "เมนู ⋯ บอกว่าแก้แล้วข้อเสนอเดิมจะถูกปิด");
await page.getByRole("dialog").getByRole("link", { name: "แก้ไข" }).click();
await page.waitForURL(/\/freelance\/post\?edit=jp-1/, { timeout: 8000 });
await wait(700);
const titleBox = page.locator("#jp-title");
check((await titleBox.inputValue()).includes("ทำเว็บพอร์ตโฟลิโอ") && (await visible("ข้อเสนอเดิมทั้งหมด")), "ฟอร์มแก้ไขเติมข้อมูลเดิม + เตือนว่าข้อเสนอเดิมจะถูกปิด");
await titleBox.fill("ทำเว็บพอร์ตโฟลิโอสำหรับยื่นฝึกงาน (แก้งบใหม่)");
await page.getByRole("button", { name: "บันทึกและอัปเดตโพสต์" }).click();
await page.waitForURL(/\/freelance\/jobs\/jp-1$/, { timeout: 8000 });
await wait(800);
await shot("post-edited");
check((await visible("แก้ไขแล้ว")) && (await visible("(แก้งบใหม่)")) && (await visible("ข้อเสนอจากฟรีแลนซ์ (0)")), "บันทึกแล้ว: โพสต์อัปเดต ขึ้นป้ายแก้ไขแล้ว ข้อเสนอเดิมถูกปิด");

/* ---------- 2b) แก้ประกาศขอยืม ---------- */
await go("/tasks");
await parts.getByRole("radio", { name: /ขอยืม/ }).click();
await wait(300);
await page.getByRole("button", { name: /ตัวเลือก: ขอยืมเครื่องคิดเลข/ }).click();
await wait(300);
await page.getByRole("dialog").getByRole("link", { name: "แก้ไข" }).click();
await page.waitForURL(/\/request\/rq-1\?edit=1/, { timeout: 8000 });
await wait(700);
await page.locator("#er-title").fill("ขอยืมเครื่องคิดเลข fx-991 ใช้สอบบ่าย 2 โมง");
await page.getByRole("button", { name: "บันทึกและอัปเดตประกาศ" }).click();
await wait(700);
check((await visible("บ่าย 2 โมง")) && (await visible("แก้ไขแล้ว")), "แก้ประกาศขอยืมได้ ขึ้นป้ายแก้ไขแล้ว");

/* ---------- 2c) ลบโพสต์ ---------- */
await go("/tasks");
await parts.getByRole("radio", { name: /โพสต์/ }).click();
await wait(300);
await page.getByRole("button", { name: /ตัวเลือก: ทำเว็บพอร์ตโฟลิโอ/ }).click();
await wait(300);
await page.getByRole("dialog").getByRole("button", { name: "ลบโพสต์" }).click();
await wait(300);
check(await visible("ลบแล้วกู้คืนไม่ได้"), "ลบโพสต์ต้องยืนยันอีกครั้ง");
await page.getByRole("dialog").last().getByRole("button", { name: "ลบโพสต์" }).click();
await wait(700);
check(!(await visible("ทำเว็บพอร์ตโฟลิโอ")) && (await visible("ไม่มีโพสต์หาฟรีแลนซ์ที่เปิดอยู่")), "ยืนยันแล้วโพสต์หายจากงานของฉัน");

/* ---------- 3) หน้าติดตามงาน: ผู้รับงาน + ตำแหน่ง ---------- */
await go("/tasks/t-1001");
const runner = page.getByRole("region", { name: "คนรับงานนี้" });
check(
  (await runner.getByText("ต้น", { exact: true }).count()) > 0 && (await runner.getByRole("button", { name: /แชทกับต้น/ }).count()) === 1 && (await runner.getByRole("list", { name: "ขั้นของงาน" }).count()) === 1,
  "มีคนรับงาน: การ์ดบอกว่าใคร อยู่ขั้นไหน แชทได้",
);
// ตำแหน่งคนรับงานย้ายไปหน้า /tasks/:id/track (ปุ่ม "ดูตำแหน่งคนรับงาน")
check((await runner.getByRole("button", { name: "ดูตำแหน่งคนรับงาน" }).count()) === 1, "กำลังมาส่ง: มีปุ่มดูตำแหน่งคนรับงาน");
await shot("tracker-runner");
await runner.getByRole("button", { name: "ดูตำแหน่งคนรับงาน" }).click();
await page.waitForURL(/\/tasks\/t-1001\/track/, { timeout: 8000 });
check(true, "กดดูตำแหน่ง → หน้าติดตามตำแหน่ง");
await go("/tasks/t-1001");
await runner.getByRole("link", { name: /ต้น/ }).first().click();
await page.waitForURL(new RegExp(`/users/${uid("u-ton")}`), { timeout: 8000 });
check(true, "แตะการ์ดผู้รับงาน → ไปหน้าโปรไฟล์");
await go("/tasks/t-1001");
await page.getByRole("region", { name: "คนรับงานนี้" }).getByRole("button", { name: /แชทกับต้น/ }).click();
await page.waitForURL(/\/chat\//, { timeout: 8000 });
check(true, "ปุ่มแชทพาไปห้องแชทกับคนรับงาน");

/* ---------- 4) แจ้งเตือน · หน้า + · โปรไฟล์ ---------- */
await go("/notifications");
const notiCats = page.getByRole("radiogroup", { name: "หมวดแจ้งเตือน" });
check((await notiCats.getByRole("radio", { name: /แชท/ }).count()) === 0 && !(await visible("ข้อความใหม่จากต้น")), "แจ้งเตือนไม่มีหมวดแชท (แชทมีแท็บของตัวเองแล้ว)");
await notiCats.getByRole("radio", { name: /งาน/ }).first().click();
await wait(300);
check(await visible("ส่งมอบแล้ว รอปล่อยเงิน"), "แจ้งเตือนแยกหมวด: เลือกงาน → เห็นแจ้งเตือนงาน");

await go("/request/new");
const campusY = (await page.locator("#pick-campus").boundingBox())?.y ?? 0;
const freelanceY = (await page.locator("#pick-freelance").boundingBox())?.y ?? 0;
check(freelanceY > 0 && freelanceY < campusY, "หน้า + : จ้างฟรีแลนซ์ขึ้นก่อนฝากงานในมอ (D-081)");

await go("/profile");
await page.getByRole("button", { name: "ตั้งค่า" }).click();
await page.waitForURL(/\/settings/, { timeout: 8000 });
check(true, "โปรไฟล์: ปุ่ม ≡ มุมขวาบน → ตั้งค่า");

const failed = checks.filter((c) => !c.ok);
console.log(`\nผ่าน ${checks.length - failed.length}/${checks.length} ข้อ`);
if (errors.length) console.log("error ในคอนโซล:\n" + errors.join("\n"));
else console.log("ไม่พบ error ในคอนโซล");
await browser.close();
process.exit(failed.length || errors.length ? 1 : 0);
