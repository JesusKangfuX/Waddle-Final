// เดิน flow สิทธิ์การใช้งาน: คนนอก (ดูอย่างเดียว) → ยืนยันบัตรประชาชน → ฝากงานได้แต่รับงาน/เปิดร้านไม่ได้
// → คน มจธ. สลับโหมดรับงาน → เปิดร้านคุกกี้ → เพิ่มสินค้า → ออเดอร์ DEMO → หน้าร้านฝั่งลูกค้า
// ใช้: node scripts/access-flow.mjs   env: BASE_URL (ค่าเริ่มต้น http://localhost:3001), OUT (artifacts/flow-access)
import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { freshStart, isNoise, slow } from "./flow-start.mjs";

const base = process.env.BASE_URL ?? "http://localhost:3001";
const out = process.env.OUT ?? "artifacts/flow-access";
mkdirSync(out, { recursive: true });

const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, locale: "th-TH", isMobile: true, hasTouch: true });
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
page.on("console", (m) => m.type() === "error" && !isNoise(m.text()) && errors.push(m.text()));
let n = 0;
const shot = async (name, full = false) => {
  n += 1;
  const f = `${out}/${String(n).padStart(2, "0")}-${name}.png`;
  await page.screenshot({ path: f, fullPage: full });
  console.log("✓", f);
};
const wait = (ms) => page.waitForTimeout(slow(ms));
const expectText = async (text, visible = true) => {
  const loc = page.getByText(text).first();
  if (visible) await loc.waitFor({ state: "visible", timeout: 8000 });
  else if ((await loc.count()) && (await loc.isVisible())) throw new Error(`ไม่ควรเห็น: ${text}`);
  console.log(visible ? "  เห็น:" : "  ไม่เห็น (ถูก):", text);
};
const png = { name: "card.png", mimeType: "image/png", buffer: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64") };
const login = async (button) => {
  await page.goto(`${base}/login`, { waitUntil: "networkidle" });
  await page.locator("#login-ack").click();
  await page.getByRole("button", { name: button }).click();
  await page.waitForURL(`${base}/`, { timeout: 10000 });
  await wait(700);
};

// 1) คนนอก เข้าด้วย Facebook → ดูได้อย่างเดียว
await freshStart(page, base, { persona: null, path: "/login" });
await wait(500);
await shot("login");
await login("Facebook");
await expectText("บัญชีนี้ดูได้อย่างเดียว");
await shot("external-home-view-only");

// 2) คนนอกไม่เห็นสวิตช์รับงานเลย (หน้าแรกไม่มีสวิตช์ · หน้า "ฉัน" แสดงเฉพาะคน มจธ.) และเข้า /ant ตรง ๆ ก็ถูกกั้น
if (await page.getByRole("radiogroup", { name: "สลับโหมด" }).count()) throw new Error("หน้าแรกไม่ควรมีสวิตช์โหมดแล้ว");
await page.goto(`${base}/profile`, { waitUntil: "networkidle" });
await wait(500);
if (await page.getByRole("radiogroup", { name: "สลับโหมด" }).count()) throw new Error("คนนอกไม่ควรเห็นสวิตช์รับงานในหน้า ฉัน");
console.log("  ไม่เห็น (ถูก): สวิตช์รับงาน (คนนอก)");
await page.goto(`${base}/ant`, { waitUntil: "networkidle" });
await expectText("รับงานได้เฉพาะคน มจธ.");
await wait(400);
await shot("external-runner-gate");

// 3) หน้าฝากงานถูกกัน
await page.goto(`${base}/request/new`, { waitUntil: "networkidle" });
await expectText("สถานะตอนนี้");
await shot("external-request-gate");

// 4) ยืนยันบัตรประชาชน
await page.goto(`${base}/verify`, { waitUntil: "networkidle" });
await wait(500);
await page.locator("#idno").fill("1234567890121");
await page.locator("#id-card").setInputFiles(png);
await page.locator("#selfie").setInputFiles(png);
await page.locator("#pdpa").click();
await shot("external-verify-form", true);
await page.getByRole("button", { name: "ส่งตรวจ" }).click();
await page.getByRole("button", { name: "DEMO: อนุมัติแทนแอดมิน" }).click();
await expectText("ยืนยันตัวตนสำเร็จ");
await wait(500);
await shot("external-verified", true);

// 5) ฝากงานได้แล้ว แต่ยังเปิดร้าน/รับงานไม่ได้
await page.goto(`${base}/`, { waitUntil: "networkidle" });
await wait(500);
await expectText("บัญชีนี้ดูได้อย่างเดียว", false);
await page.goto(`${base}/request/new`, { waitUntil: "networkidle" });
await expectText("สถานะตอนนี้", false);
await page.goto(`${base}/shop/new`, { waitUntil: "networkidle" });
await expectText("สถานะตอนนี้");
if (await page.getByRole("link", { name: "ยืนยันตัวตน" }).count()) throw new Error("คนนอกไม่ควรมีปุ่มยืนยันเพื่อเปิดร้าน");
await shot("external-shop-gate");

// 6) คน มจธ. → หน้า "ฉัน" → สลับโหมดรับงาน
await login("เข้าด้วยอีเมล @kmutt.ac.th");
await shot("kmutt-home", true);
await page.goto(`${base}/profile`, { waitUntil: "networkidle" });
await page.getByRole("radio", { name: /รับงาน/ }).click();
await page.waitForURL(`${base}/ant`, { timeout: 10000 });
await expectText("เปิดร้านของคุณ");
await wait(500);
await shot("kmutt-runner-home");

// 7) เปิดร้าน
await page.getByText("เปิดร้านของคุณ").click();
await page.waitForURL(/\/shop\/new/, { timeout: 10000 });
await page.locator("#shop-name").fill("คุกกี้บ้านฟ้า");
await page.locator("#shop-tag").fill("คุกกี้เนยสด อบทุกเช้า");
await page.locator("#allergens").fill("แป้งสาลี เนย ไข่");
await page.locator("#shop-ack").click();
await shot("shop-new", true);
await page.getByRole("button", { name: "เปิดร้าน" }).click();
await page.waitForURL(/\/shop\/manage/, { timeout: 10000 });

// 8) เพิ่มสินค้า + ออเดอร์ DEMO
// กดซ้ำได้ถ้ารอบแรกไม่ติด (หน้าเพิ่งโหลดข้อมูลร้านเสร็จ) — บันทึกไว้ให้เห็นว่าเกิดขึ้น
for (let attempt = 1; ; attempt += 1) {
  await page.getByRole("button", { name: "เพิ่มสินค้า" }).first().click();
  if (await page.locator("#p-name").waitFor({ timeout: 5000 }).then(() => true, () => false)) break;
  if (attempt === 3) throw new Error("กด เพิ่มสินค้า 3 ครั้งแล้วฟอร์มไม่เปิด");
  console.log(`  ⚠ กด เพิ่มสินค้า ครั้งที่ ${attempt} ฟอร์มไม่เปิด ลองใหม่`);
  await shot(`add-product-retry-${attempt}`);
}
await page.locator("#p-name").fill("คุกกี้เนยสด (กล่อง 6 ชิ้น)");
await page.locator("#p-price").fill("59");
await page.locator("#p-stock").fill("10");
await page.getByRole("dialog").getByRole("button", { name: "เพิ่มสินค้า" }).click();
await expectText("คุกกี้เนยสด (กล่อง 6 ชิ้น)");
await page.getByRole("button", { name: "DEMO: จำลองออเดอร์ใหม่" }).click();
await expectText("มีออเดอร์ใหม่เข้าร้าน");
await wait(600);
await shot("shop-manage", true);

// 9) กลับโหมดฝากงาน → เมนูตลาด → ร้านของนักศึกษา (ร้านใหม่ขึ้นแถวร้าน) → หน้าร้าน
await page.goto(`${base}/ant`, { waitUntil: "networkidle" });
await expectText("1 ออเดอร์รอส่ง");
await page.getByRole("link", { name: "ฉัน", exact: true }).click();
await page.waitForURL(/\/profile$/, { timeout: 10000 });
// สวิตช์จะขึ้นหลังรู้โหมดจริงแล้วเท่านั้น (ไม่มีแวบโชว์ "ฝากงาน" ผิด ๆ) — รอให้ขึ้นก่อนแล้วค่อยตรวจ
await page.getByRole("radiogroup", { name: "สลับโหมด" }).waitFor({ state: "visible", timeout: 8000 });
if ((await page.getByRole("radio", { name: /รับงาน/ }).getAttribute("aria-checked")) !== "true") throw new Error("หน้า ฉัน ควรแสดงว่าอยู่โหมดรับงาน");
console.log("  เห็น: หน้า ฉัน แสดงโหมดรับงานถูกต้อง");
await page.getByRole("radio", { name: /ฝากงาน/ }).click();
await page.waitForURL(`${base}/`, { timeout: 10000 });
await page.getByRole("navigation", { name: "บริการ" }).getByRole("link", { name: "ตลาด", exact: true }).click();
await page.waitForURL(/\/market$/, { timeout: 10000 });
const shopsRow = page.locator("#market-shops-title").locator("xpath=ancestor::section[1]");
await shopsRow.getByText("คุกกี้บ้านฟ้า").first().waitFor({ state: "visible", timeout: 8000 });
await shopsRow.scrollIntoViewIfNeeded();
await wait(400);
await shot("market-student-shops");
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
