// D-133 บุคคลทั่วไปใช้บริการในมอได้: ฝากงานในมอ · สั่งอาหาร · ซื้อของตลาด · สร้างกิจกรรม/ประกาศของหาย · ยังลงขายไม่ได้
// ใช้: node scripts/outsider-campus-flow.mjs   env: BASE_URL (ค่าเริ่มต้น http://localhost:3001), OUT (artifacts/flow-outsider-campus)
import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { settleWait } from "./flow-start.mjs";

const base = process.env.BASE_URL ?? "http://localhost:3001";
const out = process.env.OUT ?? "artifacts/flow-outsider-campus";
mkdirSync(out, { recursive: true });

const browser = await chromium.launch({ channel: process.env.CHANNEL ?? "chrome" });
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, locale: "th-TH", isMobile: true, hasTouch: true });
// เช็กข้อความภาษาไทย → ตรึงภาษาไทยไว้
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

/* ---------- เข้าเป็นบุคคลทั่วไป (Google) ---------- */
await go("/");
await page.evaluate(() => localStorage.clear());
await page.reload({ waitUntil: "networkidle" });
await go("/settings");
await btn(/ออกจากระบบ/);
await page.getByRole("alertdialog").or(page.getByRole("dialog")).getByRole("button", { name: "ออกจากระบบ" }).click();
await page.waitForURL(/\/welcome/, { timeout: 8000 });
await go("/login");
await page.getByRole("radio", { name: /บุคคลทั่วไป/ }).click();
await wait(300);
check(await visible("ฝากงานในมอ"), "หน้าเข้าสู่ระบบบุคคลทั่วไปบอกว่าฝากงานในมอได้");
await btn(/ดำเนินการต่อด้วย Google/);
await page.waitForURL(/\/onboarding/, { timeout: 8000 });

/* ---------- หน้าแรก ---------- */
await go("/");
await shot("home");
check(await visible("ส่งที่ (ในมอ)"), "หน้าแรกของบุคคลทั่วไปมีจุดส่งในมอ (หน้าแรกเต็ม)");
check(!(await visible("หารายได้กับ Waddle")), "บุคคลทั่วไปไม่เห็นการ์ดหารายได้ (รับงานไม่ได้)");

/* ---------- ฝากงานในมอ ---------- */
await go("/request/new");
await shot("picker");
check(!(await visible("งานในมอใช้ได้เฉพาะคน มจธ.")), "หน้าเลือกงานไม่ล็อกงานในมอ");
await page.locator('section[aria-labelledby="pick-campus"] ul button').first().click();
await wait(800);
check((await page.locator("#rq-title").count()) === 1, "เปิดฟอร์มฝากงานในมอได้");
await page.locator("#rq-title").fill("ปากกาไฮไลต์ 3 สี");
if (await page.locator("#rq-place").count()) await page.locator("#rq-place").fill("สหกรณ์");
if (await page.locator("#rq-items").count()) await page.locator("#rq-items").fill("60");
if (await page.locator("#rq-budget").count()) await page.locator("#rq-budget").fill("15");
await page.getByText(/ยืนยันว่าไม่ใช่/).first().click();
await wait(300);
await shot("form");
await page.getByRole("button", { name: /^โพสต์/ }).last().click();
await page.waitForURL(/\/tasks\//, { timeout: 10000 }).catch(() => {});
await wait(1000);
await shot("posted");
check(/\/tasks\//.test(page.url()), "บุคคลทั่วไปโพสต์งานในมอได้");

await go("/campus");
check(!(await visible("งานในมอใช้ได้เฉพาะคน มจธ.")), "หน้า /campus เปิดได้");

/* ---------- สั่งอาหาร ---------- */
// ผลไม่ขึ้นกับเวลาที่รัน: ตั้งนาฬิกาหน้าเว็บเป็นเที่ยงวันเวลาไทย (ร้านคุกกี้เปิด)
await page.clock.setFixedTime(new Date("2026-12-14T05:00:00Z"));
await go("/food/st-ploy-cookie/m-ck2");
await shot("food-item");
await page.getByRole("button", { name: /ใส่ตะกร้า|เพิ่มลงตะกร้า/ }).last().click();
await wait(1000);
check(!(await visible("สั่งอาหารในมอได้เฉพาะคน มจธ.")), "ใส่อาหารลงตะกร้าได้ ไม่ขึ้นเตือนเฉพาะคน มจธ.");
await go("/cart");
await shot("cart");
check(!(await visible("เฉพาะคน มจธ.")) && (await visible("คุกกี้")), "หน้าตะกร้าเปิดได้และมีของที่ใส่ไว้");
await page.getByRole("button", { name: /^ชำระเงิน/ }).last().click();
await page.waitForURL(/\/(checkout|tasks)/, { timeout: 10000 }).catch(() => {});
await wait(1000);
const payNow = page.getByRole("button", { name: /ชำระเงิน \(DEMO\)/ });
if (await payNow.count()) {
  await payNow.last().click();
  await page.waitForURL(/\/tasks\//, { timeout: 10000 }).catch(() => {});
  await wait(1000);
}
await shot("food-ordered");
check(/\/tasks\//.test(page.url()) && !(await visible("ใช้ได้เฉพาะคน มจธ.")), "บุคคลทั่วไปสั่งอาหารสำเร็จ (ได้หน้าติดตามออเดอร์)");

/* ---------- ตลาดนักศึกษา ---------- */
await go("/market");
const firstListing = page.locator('a[href^="/market/l-"]').first();
if (await firstListing.count()) {
  await firstListing.click();
  await wait(1000);
  await shot("market-listing");
  check(!(await visible("ซื้อขายได้เฉพาะคน มจธ.")), "หน้าสินค้าตลาดไม่บอกว่าซื้อไม่ได้");
} else check(false, "หาสินค้าในตลาดไม่เจอ");

/* ---------- กิจกรรม · ของหาย ---------- */
await go("/activities");
check((await page.getByRole("link", { name: /สร้างกิจกรรม/ }).count()) > 0, "บุคคลทั่วไปเห็นปุ่มสร้างกิจกรรม");
await go("/lost-found");
check((await page.getByRole("link", { name: /ลงประกาศ/ }).count()) > 0, "บุคคลทั่วไปเห็นปุ่มลงประกาศของหาย");

/* ---------- ยังลงขายไม่ได้ ---------- */
await go("/market/new");
await shot("market-new");
check(await visible("ลงขายในตลาดได้เฉพาะคน มจธ."), "ลงขายในตลาดยังเฉพาะคน มจธ.");

/* ---------- หน้ารวมบริการ · งานของฉัน ---------- */
await go("/services");
await shot("services");
const foodTile = page.locator('a[href="/food"]').first();
check((await foodTile.count()) > 0 && !((await foodTile.textContent()) ?? "").includes("เฉพาะคน มจธ."), "หน้ารวมบริการ: สั่งอาหารไม่ล็อก");
const shopTile = page.locator('a[href="/shop/new"]').first();
check(((await shopTile.textContent()) ?? "").includes("เฉพาะคน มจธ."), "หน้ารวมบริการ: เปิดร้านยังล็อก");
await go("/tasks");
await shot("tasks");
check((await page.getByRole("radio", { name: /รอคนรับ/ }).count()) + (await page.getByRole("tab", { name: /รอคนรับ/ }).count()) + (await page.getByText("รอคนรับ").count()) > 0, "งานของฉันมีหมวดรอคนรับ");

const failed = checks.filter((c) => !c.ok);
console.log(`\n${checks.length - failed.length}/${checks.length} ผ่าน`);
if (errors.length) console.log("console errors:", errors.slice(0, 5));
await browser.close();
process.exit(failed.length || errors.length ? 1 : 0);
