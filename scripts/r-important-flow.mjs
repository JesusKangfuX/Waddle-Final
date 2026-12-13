// D-138 บัคสำคัญรอบ R (R-02 R-03 R-11 R-12 R-13 R-24 R-34) · โหมด mock
// ใช้: node scripts/r-important-flow.mjs   env: BASE_URL (ค่าเริ่มต้น http://localhost:3001), OUT (artifacts/flow-r-important)
import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { passModeGate } from "./flow-start.mjs";

const base = process.env.BASE_URL ?? "http://localhost:3001";
const out = process.env.OUT ?? "artifacts/flow-r-important";
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: process.env.CHANNEL ?? "chrome" });
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, locale: "th-TH", timezoneId: "Asia/Bangkok", isMobile: true, hasTouch: true });
page.setDefaultTimeout(8000);
// 12:00 น. เวลาไทย — ร้านตัวอย่างเปิด 09:00–20:00
let clock = new Date("2026-12-14T05:00:00Z").getTime();
await page.clock.setFixedTime(new Date(clock));
await page.addInitScript(() => { try { const k = "modhiw-prefs-v1"; const p = JSON.parse(localStorage.getItem(k) || "{}"); if (p.lang !== "en" && p.lang !== "th") { p.lang = "th"; localStorage.setItem(k, JSON.stringify(p)); } } catch {} });
const errors = [];
const checks = [];
page.on("pageerror", (e) => errors.push(String(e)));
page.on("console", (m) => m.type() === "error" && !/Download the React DevTools|tile\.openstreetmap|ERR_TUNNEL|status of 404/.test(m.text()) && errors.push(m.text()));
let n = 0;
const shot = async (name, full = false) => { n += 1; await page.screenshot({ path: `${out}/${String(n).padStart(2, "0")}-${name}.png`, fullPage: full }); };
const check = (ok, label) => { checks.push({ ok, label }); console.log(`${ok ? "✓" : "✗"} ${label}`); };
const go = async (path) => { await page.goto(`${base}${path}`, { waitUntil: "networkidle" }); await passModeGate(page); await page.waitForTimeout(900); };
const text = async () => page.locator("body").innerText();
const store = () => page.evaluate(() => { const a = localStorage.getItem("modhiw-demo:account"); return JSON.parse(localStorage.getItem(a ? `modhiw-demo:${a}` : "modhiw-demo")); });

await page.goto(`${base}/`, { waitUntil: "networkidle" });
await page.evaluate(() => localStorage.clear());
await page.reload({ waitUntil: "networkidle" });

/* R-24 จ่ายแล้วคนรับงานหายเงียบ → มีปุ่มแจ้งปัญหา */
await go("/tasks/t-1009");
const prob = page.getByRole("button", { name: /^แจ้งปัญหา$/ });
check((await prob.count()) === 1, "R-24 งานจ่ายแล้วมีปุ่ม แจ้งปัญหา");
check(/ติดต่อไม่ได้หรือหายเงียบ/.test(await text()), "R-24 บอกทางออกเมื่อติดต่อไม่ได้ (ไม่อ้างปุ่มเปลี่ยนคนที่ไม่มีแล้ว)");
await shot("paid-task");
await prob.click();
await page.waitForURL(/\/tasks\/t-1009\/dispute/);
check(true, "R-24 กดแล้วไปหน้าแจ้งปัญหา");

/* R-03 กด "ขายแล้ว" ตอนมีผู้ซื้อจ่ายเงินแล้ว → ไม่ยกเลิกออเดอร์ */
await go("/market/l-6");
await page.getByRole("button", { name: /^ขายแล้ว$/ }).click();
const dlg = page.getByRole("alertdialog").or(page.getByRole("dialog"));
check(/ผู้ซื้อจ่ายเงินผ่านแอปแล้ว ปิดไม่ได้/.test(await dlg.innerText()), "R-03 ถามยืนยันก่อนปิด + บอกเงื่อนไข");
await shot("sold-confirm");
await dlg.getByRole("button", { name: /^ขายแล้ว$/ }).click();
await page.waitForTimeout(800);
check(/มีผู้ซื้อจ่ายเงินแล้ว/.test(await text()), "R-03 มีผู้ซื้อจ่ายแล้ว ปิดประกาศไม่ได้");
let st = await store();
// ยังไม่มีอะไรบันทึกลงเครื่อง (null) = ข้อมูลตั้งต้น = ออเดอร์ยังจ่ายแล้วอยู่
check(st === null || (st.tasks.find((t) => t.id === "t-3005")?.status === "paid" && st.listings.find((l) => l.id === "l-6")?.status !== "sold"), "R-03 ออเดอร์ที่จ่ายแล้วไม่ถูกยกเลิก");
check(/ติดจอง/.test(await text()), "R-03 ประกาศยังติดจอง (ไม่ถูกปิด)");

/* R-34 ออเดอร์ตลาดนัดรับเอง ผู้ขายถอนตัว → ยกเลิกออเดอร์ ประกาศกลับมาขาย */
await go("/market/l-1");
await page.getByRole("button", { name: /ใส่ตะกร้า/ }).first().click();
await page.waitForTimeout(600);
await go("/cart");
await shot("cart-market", true);
await page.getByRole("radio", { name: /นัดรับเอง/ }).click().catch(() => {});
await page.getByRole("button", { name: /^(สั่งเลย|ชำระเงิน)/ }).click();
await page.waitForURL(/\/(checkout|tasks)/, { timeout: 8000 });
await page.waitForTimeout(800);
if (/checkout/.test(page.url())) {
  await page.getByRole("button", { name: /ชำระเงิน|ยืนยันการชำระ/ }).last().click();
  await page.waitForURL(/\/tasks\//, { timeout: 8000 });
  await page.waitForTimeout(800);
}
const mkId = page.url().match(/\/tasks\/([^/?#]+)/)?.[1];
await page.getByRole("button", { name: /จำลอง: .*ถอนตัว/ }).click();
await page.waitForTimeout(900);
st = await store();
const mk = st.tasks.find((t) => t.id === mkId);
check(mk?.status === "cancelled" && /ผู้ขายยกเลิกออเดอร์/.test(mk?.closedReason ?? ""), `R-34 ผู้ขายถอนตัว = ยกเลิกออเดอร์ (${mk?.status} · ${mk?.closedReason})`);
check(st.listings.find((l) => l.id === "l-1")?.status === "available", "R-34 ประกาศกลับมาเปิดขาย");
await shot("market-seller-withdraw", true);

/* R-11 ออเดอร์ร้านนักศึกษาที่ไม่จ่ายใน 15 นาที → ยกเลิก + คืนสต็อก */
st = await store();
const before = st.menu.find((m) => m.id === "m-ck2")?.stock;
await page.evaluate(() => {
  const a = localStorage.getItem("modhiw-demo:account");
  const key = a ? `modhiw-demo:${a}` : "modhiw-demo";
  const d = JSON.parse(localStorage.getItem(key));
  d.cart = { ...d.cart, storeId: "st-ploy-cookie", fulfil: "pickup", roundId: null,
    lines: [{ lineId: "ln-r11", itemId: "m-ck2", storeId: "st-ploy-cookie", storeName: "คุกกี้บ้านพลอย", name: "บราวนี่หนึบ", art: "dessert", basePrice: 45, options: [], qty: 2, note: "" }] };
  localStorage.setItem(key, JSON.stringify(d));
});
await go("/cart");
await page.getByRole("radio", { name: /นัดรับเอง/ }).click().catch(() => {});
await page.getByRole("button", { name: /^(สั่งเลย|ชำระเงิน)/ }).click();
await page.waitForURL(/\/(checkout|tasks)/, { timeout: 8000 });
await page.waitForTimeout(600);
st = await store();
const shopOrder = st.tasks.find((t) => t.storeId === "st-ploy-cookie" && t.status === "awaiting_payment" && !/^t-\d{4}$/.test(t.id));
check(Boolean(shopOrder) && st.menu.find((m) => m.id === "m-ck2")?.stock === before - 2, "R-11 กดสั่งแล้วหักสต็อก รอจ่าย");
clock += 20 * 60_000;
await page.clock.setFixedTime(new Date(clock));
await go("/tasks");
st = await store();
const after = st.tasks.find((t) => t.id === shopOrder?.id);
check(after?.status === "cancelled" && st.menu.find((m) => m.id === "m-ck2")?.stock === before, `R-11 ไม่จ่ายใน 15 นาที ยกเลิก + คืนสต็อก (${after?.status})`);

/* R-02 เวลาเปิดร้าน: ตรวจรูปแบบ · แก้ทีหลังได้ · หน้าจัดการบอกตามจริง */
await go("/shop/new");
await page.locator("#shop-name").fill("คุกกี้บ้านฟ้า");
await page.locator("#allergens").fill("แป้งสาลี เนย ไข่");
await page.locator("#hours").fill("9 โมงเช้า ถึง 2 ทุ่ม");
await page.locator("#shop-ack").click();
await page.getByRole("button", { name: "เปิดร้าน" }).click();
await page.waitForTimeout(500);
check(/ใส่เวลาแบบ 09:00–20:00/.test(await text()) && /\/shop\/new/.test(page.url()), "R-02 เวลาที่อ่านไม่ออก เปิดร้านไม่ได้");
await page.locator("#hours").fill("00:00–01:00 น.");
await page.getByRole("button", { name: "เปิดร้าน" }).click();
await page.waitForURL(/\/shop\/manage/, { timeout: 10000 });
await page.waitForTimeout(800);
check(/นอกเวลาเปิด · ลูกค้าสั่งไม่ได้ตอนนี้/.test(await text()), "R-02 หน้าจัดการร้านบอกว่านอกเวลาเปิด (ไม่บอกว่าเปิดอยู่)");
await shot("shop-outside-hours");
await page.getByRole("button", { name: /แก้ไข/ }).first().click();
await page.locator("#shop-set-hours").fill("08:00–23:00");
await page.getByRole("button", { name: /^บันทึก$/ }).click();
await page.waitForTimeout(800);
check(/ร้านเปิดอยู่ รับออเดอร์/.test(await text()) && /เวลาเปิด: 08:00–23:00/.test(await text()), "R-02 แก้เวลาเปิดทีหลังได้");
await shot("shop-hours-edited");

/* R-12 / R-13 แอดมิน */
await go("/admin/users");
const row = page.locator("ul > li").filter({ has: page.getByRole("button", { name: "ระงับบัญชี" }) }).nth(1);
const who = (await row.locator("span.font-semibold").first().innerText()).trim();
await row.getByRole("button", { name: "ระงับบัญชี" }).click();
const adlg = page.getByRole("alertdialog").or(page.getByRole("dialog"));
check((await adlg.innerText()).includes(`ระงับบัญชี “${who}”`), `R-13 กล่องยืนยันบอกชื่อคนที่จะโดนระงับ (${who})`);
await adlg.getByRole("button", { name: "ระงับบัญชี" }).click();
await page.waitForTimeout(800);
check((await page.getByText("ถูกระงับ", { exact: true }).count()) >= 1 && (await page.getByRole("button", { name: "ยกเลิกระงับ" }).count()) >= 1, "R-12 เห็นป้ายถูกระงับ + ปุ่มยกเลิกระงับ");
await shot("admin-users");
await go("/report");
await page.getByRole("radio").first().click();
await page.locator("#report-detail").fill("มีคนโกงในกลุ่มไลน์ซื้อขาย");
await page.getByRole("button", { name: /ส่งรายงาน/ }).click();
await page.waitForTimeout(800);
await go("/admin/reports");
const card = page.locator("div").filter({ hasText: "มีคนโกงในกลุ่มไลน์ซื้อขาย" }).filter({ has: page.getByRole("combobox") }).last();
check((await card.count()) > 0 && (await card.getByRole("button", { name: "ระงับบัญชี" }).count()) === 0, "R-13 รายงานเรื่องทั่วไปไม่มีปุ่มระงับ (ไม่ระงับคนรายงาน)");
await shot("admin-reports");

const failed = checks.filter((c) => !c.ok);
console.log(`\n${checks.length - failed.length}/${checks.length} ผ่าน · page errors: ${errors.length}`);
if (errors.length) console.log(errors.slice(0, 5).join("\n"));
await browser.close();
process.exit(failed.length || errors.length ? 1 : 0);
