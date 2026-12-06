// ทดสอบหน้าแรกแบบเมนู Grab (ฝากงานอย่างเดียว) + บริการทั้งหมด + หน้าตลาด + งานของฉัน (ถ่ายภาพ 390px)
// ใช้: node scripts/home-flow.mjs   env: BASE_URL (ค่าเริ่มต้น http://localhost:3001), OUT (artifacts/flow-home)
import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";

const base = process.env.BASE_URL ?? "http://localhost:3001";
const out = process.env.OUT ?? "artifacts/flow-home";
mkdirSync(out, { recursive: true });

const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, locale: "th-TH", isMobile: true, hasTouch: true });
const errors = [];
const checks = [];
page.on("pageerror", (e) => errors.push(String(e)));
page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
let n = 0;
const shot = async (name, full = false) => {
  n += 1;
  const f = `${out}/${String(n).padStart(2, "0")}-${name}.png`;
  await page.screenshot({ path: f, fullPage: full });
  console.log("📸", f);
};
const wait = (ms) => page.waitForTimeout(ms);
const check = (ok, label) => {
  checks.push({ ok, label });
  console.log(`${ok ? "✓" : "✗"} ${label}`);
};
const visible = async (text, scope = page) => (await scope.getByText(text, { exact: false }).count()) > 0;

await page.goto(`${base}/`, { waitUntil: "networkidle" });
await page.evaluate(() => localStorage.clear());
await page.reload({ waitUntil: "networkidle" });
await wait(1200);

// 1) หน้าแรก = เมนูฝากงานแบบ Grab (core feature อย่างเดียว)
await shot("home");
const postBar = page.getByRole("link", { name: /ฝากอะไรดี\? แตะเพื่อโพสต์งาน/ });
check((await postBar.count()) === 1, "มีแถบ ฝากอะไรดี? บนสุด");
check((await page.getByRole("radiogroup", { name: "สลับโหมด" }).count()) === 0, "หน้าแรกไม่มีสวิตช์ ฝากงาน/รับงาน (อยู่ในหน้า ฉัน)");
const pill = page.getByRole("link", { name: /รอคุณทำต่อ 2 งาน/ });
check((await pill.count()) === 1 && ((await pill.boundingBox())?.y ?? 999) < 80, "มุมซ้ายบนบอกว่า รอคุณทำต่อ 2 งาน");
const menu = page.getByRole("navigation", { name: "บริการ" });
check((await menu.getByRole("link").count()) === 10, "เมนูบริการ = การ์ดใหญ่ 2 + ปุ่ม 8 ช่อง");
check(!(await visible("ขายดีตอนนี้")) && (await page.locator("[aria-roledescription='สไลด์']").count()) === 0, "หน้าแรกไม่มีตลาด/โปสเตอร์ปนแล้ว (ไม่รก)");
check(!(await visible("Popular Now")) && !(await visible("New Product")) && !(await visible("View all")), "ไม่มีหัวข้อภาษาอังกฤษ");
// 1b) ฝากซ้ำ + ห่านอีกกี่งานกลายร่าง (ช่วงล่างของหน้าแรก)
const repeat = page.locator("#home-repeat-title").locator("xpath=ancestor::section[1]");
check((await repeat.getByRole("button", { name: /ฝากอีกครั้ง/ }).count()) >= 3, "มีงานล่าสุดให้ ฝากซ้ำ");
check(await visible("จะกลายร่างเป็น"), "มีแถบห่าน อีกกี่งานจะกลายร่าง");
await repeat.getByRole("button", { name: /ฝากอีกครั้ง: ข้าวแกงป้าแดง/ }).click();
await page.waitForURL(/\/cart$/, { timeout: 8000 }).catch(() => undefined);
await wait(800);
await shot("repeat-food-cart");
check(page.url().endsWith("/cart") && (await visible("ข้าวกะเพราหมูสับ")) && (await visible("ไข่ดาว")), "ฝากอีก (อาหาร) → เมนูเดิมพร้อมตัวเลือกอยู่ในตะกร้า");
await page.goto(`${base}/`, { waitUntil: "networkidle" });
await wait(500);
await repeat.getByRole("button", { name: /ฝากอีกครั้ง: ส่งชีทเลกเชอร์/ }).click();
await page.waitForURL(/\/parcel\?again=/, { timeout: 8000 }).catch(() => undefined);
await wait(700);
check((await page.locator("#pc-what").inputValue()) === "ส่งชีทเลกเชอร์", "ฝากอีก (พัสดุ) → ฟอร์มกรอกของเดิมไว้ให้");
await page.goto(`${base}/`, { waitUntil: "networkidle" });
await wait(500);
await repeat.getByRole("button", { name: /ฝากอีกครั้ง: หาคนช่วยถ่ายรูป/ }).click();
await page.waitForURL(/\/request\/new\?again=/, { timeout: 8000 }).catch(() => undefined);
await wait(700);
await shot("repeat-custom-form", true);
check((await page.locator("#rq-title").inputValue()).startsWith("หาคนช่วยถ่ายรูป") && (await page.locator("#rq-budget").inputValue()) === "300", "ฝากอีก (งานทั่วไป) → หัวข้อและค่าจ้างเดิมกรอกไว้ให้");
await page.goto(`${base}/`, { waitUntil: "networkidle" });
await wait(500);

// 2) แตะแล้วไปหน้าของเรื่องนั้นทันที
const goes = [
  [() => page.getByRole("link", { name: /ฝากอะไรดี\? แตะเพื่อโพสต์งาน/ }), /\/request\/new$/, "แถบ ฝากอะไรดี? → หน้าโพสต์งาน"],
  [() => menu.getByRole("link", { name: /ฝากซื้ออาหาร/ }), /\/food$/, "การ์ด ฝากซื้ออาหาร → หน้าร้านอาหาร"],
  [() => menu.getByRole("link", { name: /รับ-ส่งพัสดุ/ }), /\/parcel$/, "การ์ด รับ-ส่งพัสดุ → ฟอร์มพัสดุ"],
  [() => menu.getByRole("link", { name: "ช่วยยกของ", exact: true }), /category=carry/, "ปุ่ม ช่วยยกของ → ฟอร์มหมวดนั้น"],
  [() => menu.getByRole("link", { name: "ตลาด", exact: true }), /\/market$/, "ปุ่ม ตลาด → หน้าตลาดนักศึกษา"],
  [() => menu.getByRole("link", { name: "ทั้งหมด", exact: true }), /\/services$/, "ปุ่ม ทั้งหมด → หน้ารวมทุกบริการ"],
];
for (const [link, url, label] of goes) {
  await page.goto(`${base}/`, { waitUntil: "networkidle" });
  await wait(400);
  await link().click();
  await page.waitForURL(url, { timeout: 8000 }).catch(() => undefined);
  check(url.test(page.url()), label);
}
await wait(600);
await shot("services", true);
check((await visible("ยืม · ซื้อ · ขาย")) && (await visible("ของหาย / เจอของ")) && (await visible("จองที่นั่งห้องสมุด")), "หน้าบริการทั้งหมดมีครบทุกเรื่อง แบ่งกลุ่ม");

// 3) หน้าตลาด: โปสเตอร์ + หมวด + ขายดีตอนนี้ + ร้านของนักศึกษา + สินค้าทั้งหมด
await page.goto(`${base}/market`, { waitUntil: "networkidle" });
await wait(1000);
await shot("market", true);
check((await page.locator("[aria-roledescription='สไลด์']").count()) >= 2, "ตลาดมีโปสเตอร์เลื่อนดูได้");
const popular = page.locator("#market-popular-title").locator("xpath=ancestor::section[1]");
check((await popular.locator("a[href]").count()) >= 4, "ขายดีตอนนี้ มีสินค้าเลื่อนดูได้");
check((await visible("ร้านของนักศึกษา")) && (await visible("สินค้าทั้งหมด")), "มีร้านของนักศึกษาและสินค้าทั้งหมด");

// 3b) ขายดีตอนนี้ เลื่อนเองทุกช่วง และกดหยุดได้
await popular.evaluate((el) => el.scrollIntoView({ block: "center" }));
await wait(300);
await page.mouse.move(195, 835);
const currentDot = async () => popular.locator("button[aria-current='true']").getAttribute("aria-label");
const dot0 = await currentDot();
await wait(4500);
const dot1 = await currentDot();
check(dot0 !== dot1, `ขายดีตอนนี้ เลื่อนเองทุกช่วง (${dot0} → ${dot1})`);
await page.getByRole("button", { name: "หยุดเลื่อนอัตโนมัติ" }).click();
await page.mouse.move(195, 835);
const dot2 = await currentDot();
await wait(4300);
check((await currentDot()) === dot2, "กดหยุดแล้วไม่เลื่อนเอง");
await page.getByRole("button", { name: "เล่นเลื่อนอัตโนมัติ" }).click();
await page.evaluate(() => window.scrollTo(0, 0));
await wait(300);

// 4) เลือกหมวด → ขายดีและสินค้าทั้งหมดเป็นหมวดนั้น
await page.getByRole("radio", { name: /เครื่องดื่ม/ }).click();
await wait(800);
await shot("market-drink", true);
const all = page.locator("#market-all-title").locator("xpath=ancestor::section[1]");
check((await visible("ชาไทยบ้านปั้น", popular)) && (await visible("ชาไทยบ้านปั้น", all)), "เลือกหมวดเครื่องดื่ม → แสดงเครื่องดื่ม");
check(!(await visible("สติกเกอร์ห่าน", popular)) && !(await visible("สติกเกอร์ห่าน", all)), "หมวดอื่นถูกกรองออก");
await page.getByRole("radio", { name: /ทุกหมวด/ }).click();
await wait(300);

// 5) โปสเตอร์: กดจุดเลื่อนไปแผ่นถัดไป
await page.getByRole("button", { name: "ไปโปสเตอร์ที่ 2" }).click();
await wait(700);
check((await page.getByRole("button", { name: "ไปโปสเตอร์ที่ 2" }).getAttribute("aria-current")) === "true", "กดจุดแล้วเลื่อนไปโปสเตอร์ที่ 2");

// 6) ค้นหาในตลาด → เหลือแต่ผลลัพธ์
await page.locator("#market-search").fill("สติกเกอร์");
await wait(900);
await shot("market-search", true);
check((await visible("สติกเกอร์ห่านมดหิ้ว")) && (await visible("ผลการค้นหา")), "ค้นหาแล้วแสดงผลลัพธ์");
check((await page.locator("[aria-roledescription='สไลด์']").count()) === 0, "ระหว่างค้นหาซ่อนโปสเตอร์/ขายดี ให้อ่านผลง่าย");

// 7) ปุ่ม + ฝาก ตรงกลาง → หน้าฝากอะไรดี? มีครบทุกแบบ
await page.goto(`${base}/`, { waitUntil: "networkidle" });
await wait(500);
await page.getByRole("link", { name: /ฝากงาน — โพสต์ว่าต้องการอะไร/ }).click();
await page.waitForURL(/\/request\/new/, { timeout: 8000 });
await wait(600);
check((await visible("บริการสำเร็จรูป")) && (await visible("ใครว่างก็กดรับได้")) && (await visible("ให้คนเสนอราคา")), "ปุ่ม + ฝาก → หน้าฝากอะไรดี? มีครบทุกแบบ");

// 8) เมนู งานของฉัน: ติดตามงานอย่างเดียว · งานที่รอเราทำขึ้นบนสุด
await page.goto(`${base}/`, { waitUntil: "networkidle" });
await wait(500);
await page.getByRole("link", { name: "งานของฉัน", exact: true }).click();
await page.waitForURL(/\/tasks/, { timeout: 8000 });
await wait(900);
await shot("tasks-mine", true);
check(await page.getByRole("heading", { name: "งานของฉัน" }).isVisible(), "เมนูล่าง งานของฉัน เปิดหน้างานของฉัน");
check(await visible("รอคุณทำต่อ"), "งานที่รอเราทำ (จ่ายเงิน/กดรับของ) ขึ้นบนสุด");
check(await visible("งานที่กำลังเดิน"), "แสดงงานที่กำลังเดิน");
const mineList = page.locator("#mine-tasks").locator("xpath=ancestor::section[1]");
check((await visible("ขอยืมเครื่องคิดเลข", mineList)) && !(await visible("ประกาศขอยืมที่รอข้อเสนอ")), "ประกาศขอยืมของเราอยู่ในรายการเดียวกับงานอื่น (ไม่แยกหัวข้อ)");
check(await visible("คนเสนอให้ยืม"), "มีคนเสนอให้ยืมแล้ว → ขึ้นในกล่อง รอคุณทำต่อ");
await page.goto(`${base}/tasks?tab=mine`, { waitUntil: "networkidle" });
await wait(700);
check(await page.getByRole("heading", { name: "งานของฉัน" }).isVisible(), "ลิงก์เก่า ?tab=mine ยังเปิดหน้างานของฉันได้");

// 9) หน้าอื่นที่ใช้ธีมใหม่
await page.goto(`${base}/tasks/t-1001`, { waitUntil: "networkidle" });
await wait(900);
await shot("tracker", true);
await page.goto(`${base}/food/st-ploy-cookie`, { waitUntil: "networkidle" });
await wait(700);
await shot("student-store", true);

const failed = checks.filter((c) => !c.ok);
console.log(`\nผ่าน ${checks.length - failed.length}/${checks.length} ข้อ`);
console.log(errors.length ? `พบ error ในคอนโซล ${errors.length} รายการ:\n${errors.slice(0, 8).join("\n")}` : "ไม่พบ error ในคอนโซล");
await browser.close();
process.exit(failed.length || errors.length ? 1 : 0);
