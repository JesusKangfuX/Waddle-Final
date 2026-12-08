// ทดสอบแท็บการเงิน (D-115): ลูกค้า/ไรเดอร์/ร้านค้า · ถอนเงิน · Host + ผู้ช่วย
// ใช้: BASE_URL=http://localhost:3000 NODE_PATH="$PWD/node_modules" node scripts/finance-flow.mjs
import { chromium } from "@playwright/test";
import { supabaseStart } from "./flow-start.mjs";
import { mkdirSync } from "node:fs";

const base = process.env.BASE_URL ?? "http://localhost:3001";
const out = process.env.OUT ?? "artifacts/flow-finance";
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, locale: "th-TH", isMobile: true, hasTouch: true });
await page.addInitScript(() => { try { const k = "modhiw-prefs-v1"; const p = JSON.parse(localStorage.getItem(k) || "{}"); if (p.lang !== "en" && p.lang !== "th") { p.lang = "th"; localStorage.setItem(k, JSON.stringify(p)); } } catch {} });
const errors = [];
const checks = [];
page.on("pageerror", (e) => errors.push(String(e)));
page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
const wait = (ms) => page.waitForTimeout(ms);
const check = (ok, label) => { checks.push({ ok, label }); console.log(`${ok ? "✓" : "✗"} ${label}`); };
let n = 0;
const shot = async (name) => { n += 1; await page.screenshot({ path: `${out}/${String(n).padStart(2, "0")}-${name}.png` }); };

await supabaseStart(page, base);
await page.goto(`${base}/`, { waitUntil: "networkidle" });
await page.evaluate(() => localStorage.clear());
await page.reload({ waitUntil: "networkidle" });

const setMode = async (label) => {
  await page.goto(`${base}/settings`, { waitUntil: "networkidle" });
  await wait(400);
  await page.getByRole("radio", { name: new RegExp(label) }).click();
  const ok = page.getByRole("button", { name: "เปลี่ยนโหมด" });
  if (await ok.isVisible({ timeout: 1500 }).catch(() => false)) await ok.click();
  else {
    // บัญชีเดโมยังไม่ยืนยันตัวตน → สลับโหมดตรงในข้อมูลเดโมแทน
    await page.keyboard.press("Escape");
    await page.evaluate((role) => { const d = JSON.parse(localStorage.getItem("modhiw-demo")); d.session.role = role; localStorage.setItem("modhiw-demo", JSON.stringify(d)); }, label === "รับงาน" ? "ant" : "shop");
  }
  await wait(900);
  await page.goto(`${base}/finance`, { waitUntil: "networkidle" });
  await wait(500);
};
// แท็บกลาง = การเงิน
await page.getByRole("link", { name: "การเงิน" }).click();
await page.waitForURL(/\/finance/, { timeout: 8000 });
await wait(700);
await shot("customer");
check((await page.getByRole("tab").count()) === 0, "หน้าการเงินไม่มีแท็บสลับ แต่ตามโหมดที่ใช้อยู่");
check((await page.getByText("รายได้ทั้งหมด").count()) === 0 && (await page.getByText("ค่าใช้จ่ายทั้งหมด").count()) > 0, "ลูกค้า = ค่าใช้จ่ายอย่างเดียว ไม่มีรายได้");
check((await page.getByRole("button", { name: /ถอน/ }).count()) === 0, "ลูกค้าไม่มีปุ่มถอนเงิน");

// ไรเดอร์
await setMode("รับงาน");
await shot("rider");
check((await page.getByTestId("rider-available").count()) > 0, "ไรเดอร์เห็นยอดที่ถอนได้");
check((await page.getByRole("link", { name: "รับออเดอร์" }).count()) > 0 && (await page.getByRole("link", { name: /สั่งจากตลาด/ }).count()) > 0 && (await page.getByRole("link", { name: /คุยกับแม่ค้า/ }).count()) > 0, "ไรเดอร์: รับออเดอร์ · สั่งตลาด นศ. · คุยกับแม่ค้า");
const riderBefore = Number(((await page.getByTestId("rider-available").textContent()) ?? "").replace(/\D/g, ""));
if (riderBefore >= 20) {
  await page.getByRole("button", { name: "ถอนเงิน" }).click();
  await page.getByLabel("จำนวนเงินที่ถอน").fill("20");
  await page.getByRole("button", { name: /^ถอน ฿?20/ }).click();
  await wait(700);
  const after = Number(((await page.getByTestId("rider-available").textContent()) ?? "").replace(/\D/g, ""));
  check(after === riderBefore - 20, "ไรเดอร์ถอนเงินแล้วยอดลดลง");
} else check(true, "ไรเดอร์ยอดถอนยังไม่ถึงขั้นต่ำ (ข้าม)");

// ร้านค้า: ยังไม่มีร้าน → เปิดร้าน → เป็น Host
await setMode("ร้านค้า");
check((await page.getByRole("link", { name: "เปิดร้าน" }).count()) > 0, "ยังไม่มีร้าน → ชวนเปิดร้าน (เป็น Host)");
await page.getByRole("link", { name: "เปิดร้าน" }).click();
await page.waitForURL(/\/shop\/new/);
await wait(600);
await page.locator("#shop-name").fill("คุกกี้บ้านฟ้า");
await page.locator("#shop-tag").fill("คุกกี้เนยสด อบทุกเช้า");
await page.locator("#allergens").fill("แป้งสาลี เนย ไข่");
await page.locator("#shop-ack").click();
await page.getByRole("button", { name: "เปิดร้าน" }).click();
await page.waitForURL(/\/shop\/manage/, { timeout: 10000 });
await page.goto(`${base}/finance`, { waitUntil: "networkidle" });
await wait(500);
await shot("shop");
check((await page.getByText("คุณคือ Host (เจ้าของร้าน)").count()) > 0, "เจ้าของร้านเป็น Host");
check((await page.getByTestId("shop-available").count()) > 0 && (await page.getByText("รับออเดอร์/สินค้า").count()) > 0 && (await page.getByText("จัดหน้าร้าน").count()) > 0 && (await page.getByText("คุยลูกค้า/ไรเดอร์").count()) > 0, "ร้านมี รายได้ · ออเดอร์ · แชท · จัดหน้าร้าน");
await page.getByLabel("เลือกเพื่อนที่จะชวน").selectOption({ index: 1 });
await page.getByRole("button", { name: /ชวน$/ }).click();
await wait(600);
check((await page.getByText("ผู้ช่วย", { exact: true }).count()) > 0, "Host ชวนเพื่อนเป็นผู้ช่วยได้");
await page.getByRole("button", { name: /ออกจากทีม/ }).first().click();
await wait(500);
check((await page.getByText("ผู้ช่วย", { exact: true }).count()) === 0, "Host เอาผู้ช่วยออกได้");
// โหมดที่ 3 = ร้านค้า (ตั้งค่า → สลับโหมด)
await page.goto(`${base}/settings`, { waitUntil: "networkidle" });
await wait(500);
check((await page.getByRole("radio").filter({ hasText: /^จ้าง\/ฝากงาน|รับงาน|ร้านค้า/ }).count()) >= 3, "ตั้งค่ามี 3 โหมด: จ้าง/ฝากงาน · รับงาน · ร้านค้า");
await page.getByRole("radio", { name: /ร้านค้า/ }).waitFor();
await page.goto(`${base}/shop/manage`, { waitUntil: "networkidle" });
await wait(600);
await shot("shop-mode");
check((await page.getByRole("navigation", { name: "เมนูหลักโหมดร้านค้า" }).getByRole("link", { name: "การเงิน" }).count()) === 1, "โหมดร้านค้ามีเมนูล่างของร้าน");
await page.goto(`${base}/`, { waitUntil: "networkidle" });
await wait(800);
check(/\/shop\/manage/.test(page.url()), "โหมดร้านค้า: หน้าแรกพากลับร้านของฉัน");
await browser.close();
const failed = checks.filter((c) => !c.ok);
console.log(`
${checks.length - failed.length}/${checks.length} ผ่าน`);
if (errors.length) console.log("console errors:", errors.slice(0, 5));
process.exit(failed.length ? 1 : 0);
