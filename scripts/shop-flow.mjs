// ทดสอบหน้าแรกใหม่ + Food + ตะกร้า (D-114): กระเป๋า/เติมเงิน · หัวใจที่ชื่นชอบ · ตะกร้ารวมร้านในศูนย์เดียวกัน · ป๊อปอัปแยกออเดอร์
// ใช้: BASE_URL=http://localhost:3000 NODE_PATH="$PWD/node_modules" node scripts/shop-flow.mjs
import { chromium } from "@playwright/test";
import { supabaseStart } from "./flow-start.mjs";
import { mkdirSync } from "node:fs";

const base = process.env.BASE_URL ?? "http://localhost:3001";
const out = process.env.OUT ?? "artifacts/flow-shop";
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
await wait(1200);

// หน้าแรก
await shot("home");
for (const name of ["Food", "ร้านค้า", "ตลาดนักศึกษา", "ฝากงานในมอ", "จ้างฟรีแลนซ์", "อื่น ๆ"]) check((await page.getByRole("link", { name }).count()) > 0, `หน้าแรกมีบริการ ${name}`);
check((await page.getByRole("link", { name: /ที่ชื่นชอบ/ }).count()) > 0, "มีหัวใจที่ชื่นชอบมุมบนขวา");
check((await page.getByLabel("ค้นหา").count()) > 0, "มีช่องค้นหา");
check((await page.getByTestId("wallet-balance").innerText()).includes("250"), "กระเป๋า Waddle แสดงยอด ฿250");
check((await page.locator("section[aria-roledescription]").count()) > 0, "มีป้ายโฆษณาเลื่อนซ้ายขวา");

// เติมเงิน
await page.getByRole("button", { name: "เติมเงิน" }).first().click();
await wait(500);
await page.getByRole("radio", { name: "200" }).click();
await page.getByRole("radio", { name: /SCB/ }).click();
await shot("topup");
await page.getByRole("button", { name: /^เติมเงิน ฿200/ }).click();
await wait(800);
check((await page.getByTestId("wallet-balance").innerText()).includes("450"), "เติมเงิน ฿200 แล้วยอดเป็น ฿450");

// Food: หมวด/แบรนด์/โรงอาหาร
await page.goto(`${base}/food`, { waitUntil: "networkidle" });
await wait(800);
await shot("food");
check((await page.getByText("หมวดหมู่ยอดนิยม").count()) === 0 && (await page.getByText("ร้านลับฟีโบ้").count()) === 0, "Food: ไม่มีหมวดหมู่ยอดนิยม · ไม่มีร้านลับฟีโบ้");
check(await page.getByText("แบรนด์แนะนำ").isVisible(), "Food: แบรนด์แนะนำ");
check((await page.getByRole("radio", { name: /N19/ }).count()) === 1, "Food: มีโรงอาหาร N19");
check((await page.getByText("บ้านนา").count()) === 0, "Food: ไม่มีร้านบ้านนา ประชาอุทิศ");

// หัวใจร้าน
await page.getByRole("button", { name: /^เก็บ.*ไว้ในที่ชื่นชอบ/ }).first().click();
await wait(500);
await page.goto(`${base}/favorites`, { waitUntil: "networkidle" });
await wait(600);
check((await page.getByRole("link", { href: /food/ }).count().catch(() => 1)) >= 1 && (await page.locator('a[href^="/food/"]').count()) >= 1, "ร้านที่กดหัวใจไปอยู่หน้าที่ชื่นชอบ");

// หัวใจเมนู
await page.goto(`${base}/food/mh-female-dorm-01`, { waitUntil: "networkidle" });
await wait(600);
await page.getByRole("button", { name: /^เก็บ.*ไว้ในที่ชื่นชอบ/ }).nth(1).click();
await wait(500);
await page.goto(`${base}/favorites`, { waitUntil: "networkidle" });
await wait(600);
check(await page.getByText("เมนูที่ชอบ").isVisible(), "กดหัวใจเมนูอาหารได้ → ไปอยู่หน้าที่ชื่นชอบ (เมนูที่ชอบ)");

// ตะกร้า: 2 ร้านในหอหญิง รวมตะกร้าเดียว
async function addFirstItem(storePath) {
  await page.goto(`${base}${storePath}`, { waitUntil: "networkidle" });
  await wait(600);
  const item = page.locator('a[href*="/food/"][href*="-m"]').first();
  await item.click();
  await wait(700);
  // เลือกตัวเลือกบังคับ (ถ้ามี) ตัวแรกของทุกกลุ่ม
  for (const g of await page.locator("fieldset").all()) {
    const req = (await g.innerText()).includes("ต้องเลือก");
    if (req) await g.locator('[role="radio"],[role="checkbox"]').first().click();
  }
  await page.getByRole("button", { name: /ใส่ตะกร้า/ }).click();
  await wait(900);
}
await addFirstItem("/food/mh-female-dorm-01");
await addFirstItem("/food/mh-actual-s6-27");
check(page.url().includes("/food/mh-actual-s6-27") && (await page.getByRole("dialog").count()) === 0, "ร้านหอหญิงอีกร้าน ใส่ตะกร้าเดียวกันได้ ไม่มีป๊อปอัป");
check((await page.getByRole("link", { name: /ตะกร้า \d/ }).count()) === 1, "มีตะกร้าลอยมุมขวาล่าง");
await shot("fab");
await page.getByRole("link", { name: /ตะกร้า \d/ }).click();
await wait(900);
await shot("cart-multi");
check(await page.getByText(/สั่งรวม 2 ร้านในที่เดียวกัน/).isVisible(), "ตะกร้าแจ้งสั่งรวม 2 ร้านค่าหิ้วครั้งเดียว");

// ร้านคนละที่ (KAMU KAMU) → ป๊อปอัปแยกออเดอร์
await page.goto(`${base}/food/st-c-kamu`, { waitUntil: "networkidle" });
await wait(600);
await page.locator('a[href*="/food/st-c-kamu/"]').first().click();
await wait(700);
for (const g of await page.locator("fieldset").all()) {
  if ((await g.innerText()).includes("ต้องเลือก")) await g.locator('[role="radio"],[role="checkbox"]').first().click();
}
await page.getByRole("button", { name: /ใส่ตะกร้า/ }).click();
await wait(700);
await shot("split-dialog");
check(await page.getByText("ร้านนี้อยู่คนละที่กับของในตะกร้า").isVisible(), "ร้านคนละโรงอาหาร → ป๊อปอัปแจ้งแยกออเดอร์/ค่าไรเดอร์เพิ่ม");

console.log(`\n${checks.filter((c) => c.ok).length}/${checks.length} ผ่าน`);
if (errors.length) console.log("errors:", errors.slice(0, 5));
await browser.close();
process.exit(checks.every((c) => c.ok) ? 0 : 1);
