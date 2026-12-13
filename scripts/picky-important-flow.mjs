// D-136 บัคสำคัญจากการทดสอบแบบผู้ใช้จุกจิก (P-01 ถึง P-07) · โหมด mock
// ใช้: node scripts/picky-important-flow.mjs   env: BASE_URL (ค่าเริ่มต้น http://localhost:3001), OUT (artifacts/flow-picky-important)
import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";

const base = process.env.BASE_URL ?? "http://localhost:3001";
const out = process.env.OUT ?? "artifacts/flow-picky-important";
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: process.env.CHANNEL ?? "chrome" });
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, locale: "th-TH", isMobile: true, hasTouch: true });
page.setDefaultTimeout(8000);
await page.addInitScript(() => { try { const k = "modhiw-prefs-v1"; const p = JSON.parse(localStorage.getItem(k) || "{}"); if (p.lang !== "en" && p.lang !== "th") { p.lang = "th"; localStorage.setItem(k, JSON.stringify(p)); } } catch {} });
const errors = [];
const checks = [];
page.on("pageerror", (e) => errors.push(String(e)));
page.on("console", (m) => m.type() === "error" && !/Download the React DevTools|tile\.openstreetmap|ERR_TUNNEL/.test(m.text()) && errors.push(m.text()));
let n = 0;
const shot = async (name) => { n += 1; await page.screenshot({ path: `${out}/${String(n).padStart(2, "0")}-${name}.png`, fullPage: true }); };
const check = (ok, label) => { checks.push({ ok, label }); console.log(`${ok ? "✓" : "✗"} ${label}`); };
const go = async (path) => { await page.goto(`${base}${path}`, { waitUntil: "networkidle" }); await page.waitForTimeout(900); };
const text = async () => (await page.locator("main").innerText()).replace(/\s+/g, " ");
const navText = async () => (await page.locator("nav").last().innerText()).replace(/\s+/g, " ");

await go("/");
await page.evaluate(() => localStorage.clear());
await page.reload({ waitUntil: "networkidle" });

/* ---------- P-01 ดาวคนรับงานตรงกันทุกหน้า ---------- */
await go("/tasks/t-1001");
const taskStar = (await text()).match(/ฟูจิ\s*([\d.]+|ใหม่)/)?.[1];
await go("/users/u-ton");
const profStar = (await page.locator("body").innerText()).replace(/\s+/g, " ").match(/\d+ รีวิว (\d\.\d)/)?.[1];
check(taskStar && taskStar === profStar, `P-01 ดาวฟูจิหน้างาน (${taskStar}) = หน้าโปรไฟล์ (${profStar})`);

/* ---------- P-02 ดาวบริการบนการ์ด = หน้ารายละเอียด ---------- */
await go("/freelance/category/design");
const cardLine = await page.locator('a[href="/freelance/g-logo"]').first().innerText();
const cardStar = cardLine.match(/(\d\.\d)\s*·\s*จ้างแล้ว/)?.[1] ?? cardLine.match(/ใหม่/)?.[0];
await go("/freelance/g-logo");
const detailStar = (await text()).match(/(\d\.\d)\s*\(\d+ รีวิว\)/)?.[1];
check(cardStar && cardStar === detailStar, `P-02 การ์ด (${cardStar}) = หน้ารายละเอียด (${detailStar})`);

/* ---------- P-03 หน้าลงขายของในโหมดฝากงาน มีปุ่มสลับโหมด ---------- */
await go("/market/new");
check((await page.title()).startsWith("ลงขายของ"), `P-03 ชื่อแท็บ "${await page.title()}"`);
const sw = page.getByRole("button", { name: /สลับเป็นโหมดรับงาน/ });
check((await sw.count()) === 1, "P-03 มีปุ่มสลับเป็นโหมดรับงาน");
await shot("market-new-gate");
await sw.click();
await page.waitForTimeout(1200);
check((await page.getByPlaceholder(/./).count()) > 0 && (await text()).includes("ราคา"), "P-03 กดแล้วเห็นฟอร์มลงขายทันที");
await shot("market-new-form");
// กลับโหมดฝากงาน
await go("/settings");
await page.getByRole("radio", { name: /จ้าง\/ฝากงาน/ }).or(page.getByRole("button", { name: /จ้าง\/ฝากงาน/ })).first().click();
await page.waitForTimeout(800);

/* ---------- P-04 เมนูล่างไม่เปลี่ยนเป็นโหมดรับงานเอง ---------- */
await go("/ant");
const antNav = await navText();
check(antNav.includes("หน้าแรก") && !antNav.includes("งานที่รับ"), `P-04 /ant ในโหมดฝากงาน เมนูยังเป็นของโหมดฝากงาน (${antNav.slice(0, 50)})`);
await go("/shop/manage");
const shopNav = await navText();
check(shopNav.includes("หน้าแรก") && !shopNav.includes("ออเดอร์"), `P-04 /shop/manage เมนูยังเป็นของโหมดฝากงาน (${shopNav.slice(0, 50)})`);
await shot("ant-gate-nav");

/* ---------- P-05 แก้บริการของคนอื่นไม่ได้ ---------- */
await go("/ant/services/g-logo");
check((await text()).includes("ไม่ใช่บริการของคุณ") && (await page.getByRole("button", { name: /บันทึกการแก้ไข/ }).count()) === 0, "P-05 บริการของคนอื่น → ไม่ใช่บริการของคุณ ไม่มีปุ่มบันทึก");
await shot("gig-not-mine");
await go("/ant/services");
const myGig = await page.locator('a[href^="/ant/services/g-"]').first().getAttribute("href");
await go(myGig);
check((await page.getByRole("button", { name: /บันทึกการแก้ไข/ }).count()) === 1, `P-05 บริการของตัวเอง (${myGig}) ยังแก้ไขได้`);

/* ---------- P-06 ช่องเงินไม่แสดงทศนิยม ---------- */
await go("/gift");
const budget = page.getByPlaceholder(/เช่น 120/);
await budget.fill("12.75");
check((await budget.inputValue()) === "12.", `P-06 พิมพ์ 12.75 ช่องแสดง "${await budget.inputValue()}"`);
await budget.fill("1,500");
check((await budget.inputValue()).startsWith("1,5"), `P-06 ยังพิมพ์ 1,500 ได้ ("${await budget.inputValue()}")`);
await budget.fill("12.75");
await budget.blur();
await page.waitForTimeout(300);
check((await budget.inputValue()) === "12", "P-06 ออกจากช่องแล้วเหลือ 12");

/* ---------- P-07 หน้าการเงินมีประวัติจ่ายของงานตัวอย่าง ---------- */
await go("/finance");
const spent = await page.getByTestId("spent-total").innerText();
const fin = await text();
check(spent !== "฿0", `P-07 ค่าใช้จ่ายทั้งหมด ${spent}`);
check(fin.includes("฿250"), "P-07 กระเป๋ายังเหลือ ฿250");
check(/จ่าย “.+” \(DEMO\)/.test(fin), "P-07 มีรายการ จ่าย “…” (DEMO)");
await shot("finance");

check(errors.length === 0, `ไม่มี error ในคอนโซล ${errors.slice(0, 3).join(" | ")}`);
await browser.close();
const bad = checks.filter((c) => !c.ok);
console.log(`\n${checks.length - bad.length}/${checks.length} ผ่าน`);
process.exit(bad.length ? 1 : 0);
