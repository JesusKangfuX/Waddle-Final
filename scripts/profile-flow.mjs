// ทดสอบหน้าโปรไฟล์ร้าน (แบบตะกร้า TikTok): แบนเนอร์ ติดตาม แจ้งเตือนของใหม่ รีวิว จัดหน้าร้าน ฐานลูกค้า (ถ่ายภาพ 390px)
// ใช้: node scripts/profile-flow.mjs   env: BASE_URL (ค่าเริ่มต้น http://localhost:3001), OUT (artifacts/flow-profile)
import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { freshStart, isNoise, slow, uid, settleWait } from "./flow-start.mjs";

const base = process.env.BASE_URL ?? "http://localhost:3001";
const out = process.env.OUT ?? "artifacts/flow-profile";
mkdirSync(out, { recursive: true });

const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, locale: "th-TH", isMobile: true, hasTouch: true });
// ทดสอบนี้เช็กข้อความภาษาไทย → ตรึงภาษาไทยไว้ (ค่าเริ่มต้นของแอปเป็นอังกฤษตั้งแต่ D-111)
await page.addInitScript(() => { try { const k = "modhiw-prefs-v1"; const p = JSON.parse(localStorage.getItem(k) || "{}"); if (p.lang !== "en" && p.lang !== "th") { p.lang = "th"; localStorage.setItem(k, JSON.stringify(p)); } } catch {} });
const errors = [];
const checks = [];
page.on("pageerror", (e) => errors.push(String(e)));
page.on("console", (m) => m.type() === "error" && !isNoise(m.text(), m.location().url) && errors.push(/Failed to load resource/.test(m.text()) ? `${m.text()} · ${m.location().url}` : m.text()));
let n = 0;
const shot = async (name, full = false) => {
  n += 1;
  const f = `${out}/${String(n).padStart(2, "0")}-${name}.png`;
  await page.screenshot({ path: f, fullPage: full });
  console.log("📸", f);
};
const wait = settleWait(page);
const check = (ok, label) => {
  checks.push({ ok, label });
  console.log(`${ok ? "✓" : "✗"} ${label}`);
};
const visible = async (text) => (await page.getByText(text, { exact: false }).count()) > 0;
const followers = async () => Number((await page.locator("dt", { hasText: "ผู้ติดตาม" }).locator("xpath=../dd").textContent())?.trim());
// รูป PNG 2x1 สำหรับทดสอบอัปโหลดแบนเนอร์
const png = { name: "banner.png", mimeType: "image/png", buffer: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAIAAAABCAYAAAD0In+KAAAAEUlEQVR42mP8z8DwnwEIGAEAHg0C/1Yd9z0AAAAASUVORK5CYII=", "base64") };

await freshStart(page, base);
await wait(800);

// 1) หน้าตลาด → สินค้าของร้าน → "ดูหน้าร้าน" → หน้าโปรไฟล์ร้าน (รีดีไซน์ D-114: แถวร้านนักศึกษาบนหน้าตลาดถูกรวมเข้ารายการสินค้า)
await page.goto(`${base}/market`, { waitUntil: "networkidle" });
await wait(800);
await shot("home-sellers");
const ployItem = page.locator('a[href="/market/l-16"]').first();
check((await ployItem.count()) > 0 && (await ployItem.textContent())?.includes("พลอย") === true, "สินค้าในตลาดบอกว่าเป็นร้านของใคร");
await ployItem.click();
await page.waitForURL(/\/market\/l-16/, { timeout: 8000 });
await wait(600);
await page.getByRole("link", { name: /ดูหน้าร้าน/ }).first().click();
await page.waitForURL(new RegExp(`/users/${uid("u-ploy")}`), { timeout: 8000 });
await wait(900);
await shot("storefront-ploy", true);
await shot("storefront-ploy-top");
check(await visible("คุกกี้โฮมเมด อบสดทุกเช้า"), "แบนเนอร์หลังรูปโปรไฟล์มีข้อความของร้าน");
check(await visible("สินค้าแนะนำ"), "มีสินค้าแนะนำ (ปักหมุด) บนหน้าร้าน");
check((await page.getByRole("tab", { name: /สินค้า/ }).count()) > 0, "มีแท็บสินค้า รีวิว ข้อมูล");

// 2) ติดตาม/เลิกติดตาม → ตัวเลขผู้ติดตามเปลี่ยน
const before = await followers();
await page.getByRole("button", { name: /กำลังติดตาม/ }).click();
await wait(500);
const afterUnfollow = await followers();
check(afterUnfollow === before - 1, `เลิกติดตามแล้วผู้ติดตามลดลง (${before} → ${afterUnfollow})`);
await page.getByRole("button", { name: /^ติดตาม/ }).click();
await wait(500);
check((await followers()) === before, "กดติดตามอีกครั้ง ผู้ติดตามกลับมา");

// 3) ร้านลงของใหม่ → ผู้ติดตามได้แจ้งเตือน
await page.getByRole("button", { name: /จำลอง: ร้านนี้ลงของใหม่/ }).click();
await wait(600);
await page.goto(`${base}/notifications`, { waitUntil: "networkidle" });
await wait(600);
check(await visible("ของใหม่จาก พลอย"), "ติดตามแล้วได้แจ้งเตือนเมื่อร้านลงของใหม่");
await shot("notification-new-item");

// 4) รีวิวหน้าโปรไฟล์ (คำหยาบถูกบล็อก)
await page.goto(`${base}/users/${uid("u-ploy")}`, { waitUntil: "networkidle" });
await wait(700);
await page.getByRole("tab", { name: /รีวิว/ }).click();
await wait(300);
await page.getByRole("button", { name: /เขียนรีวิว/ }).click();
await wait(400);
await page.getByRole("radio", { name: "4 ดาว" }).click();
await page.getByRole("button", { name: "ส่งไว" }).click();
await page.locator("#pr-comment").fill("ส่งช้าชิบหาย");
await page.getByRole("button", { name: "ส่งรีวิว", exact: true }).click();
await wait(500);
check(await page.getByRole("dialog").isVisible(), "รีวิวที่มีคำหยาบส่งไม่ออก");
await page.locator("#pr-comment").fill("คุกกี้อร่อยมาก ส่งตรงเวลา จะสั่งอีก");
await shot("review-sheet");
await page.getByRole("button", { name: "ส่งรีวิว", exact: true }).click();
await wait(700);
check(await visible("คุกกี้อร่อยมาก ส่งตรงเวลา จะสั่งอีก"), "รีวิวขึ้นบนหน้าโปรไฟล์");
await shot("reviews-tab", true);

// 5) ติดตามร้านใหม่ (มิว)
await page.goto(`${base}/users/${uid("u-mew")}`, { waitUntil: "networkidle" });
await wait(700);
const mewBefore = await followers();
await page.getByRole("button", { name: /^ติดตาม/ }).click();
await wait(500);
check((await followers()) === mewBefore + 1, "กดติดตามร้านมือใหม่แล้วผู้ติดตาม +1");

// 5b) หมวดย่อยในร้าน: ชิปตามที่ร้านขายจริง กดแล้วเหลือเฉพาะหมวดนั้น
const panel = page.getByRole("tabpanel");
check(
  (await panel.getByRole("radio", { name: /สติกเกอร์ลายห่าน/ }).count()) > 0 && (await panel.getByRole("radio", { name: /ของถักไหมพรม/ }).count()) > 0,
  "หน้าร้านมีหมวดย่อยตามที่ร้านขาย",
);
await shot("storefront-sections", true);
await panel.getByRole("radio", { name: /ของถักไหมพรม/ }).click();
await wait(300);
check(
  (await panel.getByText("พวงกุญแจไหมพรมรูปส้ม").count()) > 0 && (await panel.getByText("สติกเกอร์ห่านมดหิ้ว").count()) === 0,
  "เลือกหมวดย่อยแล้วแสดงเฉพาะสินค้าหมวดนั้น",
);

// 6) จัดหน้าร้านของฉัน: ธีม รูปแบนเนอร์ ข้อความ แนะนำตัว สินค้าแนะนำ
await page.goto(`${base}/profile/storefront`, { waitUntil: "networkidle" });
await wait(800);
// ธีมและรูปแบนเนอร์อยู่ในแผง "เปลี่ยนพื้นหลังแบนเนอร์"
await page.getByRole("button", { name: "เปลี่ยนพื้นหลังแบนเนอร์" }).click();
await wait(400);
await page.getByRole("radio", { name: /ธีมองุ่น/ }).click();
await page.getByRole("button", { name: "เสร็จแล้ว" }).click();
await wait(300);
await page.locator("#sf-headline").fill("ของน่ารักจากฟ้า");
await page.locator("#sf-bio").fill("ติดแล็บบ่อย แต่ตอบแชทไว นัดรับใต้ตึกเรียนรวม");
await page.getByRole("checkbox", { name: /กล่องเก็บของพับได้/ }).click();
await page.locator("#sec-l-6").fill("ของใช้ในหอ");
await shot("storefront-edit", true);
await page.getByRole("radio", { name: "ห่านแว่น" }).click();
check((await page.getByRole("radio", { name: "ห่านแว่น" }).getAttribute("aria-checked")) === "true", "เลือกหน้าห่านเป็นรูปโปรไฟล์ได้");
await page.locator("#sf-avatar-upload").setInputFiles(png);
await wait(500);
// เลือกรูปแล้วเปิดหน้าจัดรูปให้พอดีวงกลม → กด "ใช้รูปนี้" (D-112)
await page.getByRole("button", { name: "ใช้รูปนี้" }).click();
await wait(400);
check((await page.locator("img[src^='data:image/jpeg']").count()) > 0, "อัปโหลดรูปโปรไฟล์ของตัวเองแล้วเห็นตัวอย่างทันที");
await page.getByRole("button", { name: "เปลี่ยนพื้นหลังแบนเนอร์" }).click();
await wait(400);
await page.locator("#sf-upload").setInputFiles(png);
await wait(600);
check((await page.locator("img[src^='data:image/jpeg']").count()) > 0, "อัปโหลดรูปแบนเนอร์แล้วเห็นตัวอย่างทันที");
if (await page.getByRole("button", { name: "เสร็จแล้ว" }).isVisible().catch(() => false)) await page.getByRole("button", { name: "เสร็จแล้ว" }).click();
await wait(300);
await page.getByRole("button", { name: "บันทึกโปรไฟล์" }).click();
await page.waitForURL(new RegExp(`/users/${uid("u-me")}$`), { timeout: 8000 });
await wait(800);
await shot("my-storefront", true);
check(await visible("ของน่ารักจากฟ้า") && await visible("สินค้าแนะนำ"), "หน้าร้านของฉันแสดงข้อความและสินค้าแนะนำที่จัดไว้");

await page.goto(`${base}/profile/storefront`, { waitUntil: "networkidle" });
await wait(600);
check((await page.locator("#sec-l-6").inputValue()) === "ของใช้ในหอ", "ตั้งหมวดย่อยให้สินค้าแล้วบันทึกไว้");
await page.goto(`${base}/users/${uid("u-me")}`, { waitUntil: "networkidle" });
await wait(600);

// 6b) รูปโปรไฟล์ที่อัปโหลดแสดงบนหน้าร้านของฉันที่คนอื่นเห็น (แถวร้านบนหน้าตลาดถูกรวมเข้ารายการสินค้าตั้งแต่ D-114)
await page.goto(`${base}/users/${uid("u-me")}`, { waitUntil: "networkidle" });
await wait(800);
check((await page.locator("img[src^='data:image/jpeg'], img[src*='/storage/v1/object/public/avatars/']").count()) > 0, "รูปโปรไฟล์ที่ตั้งเองแสดงบนหน้าร้านของฉัน"); // ฐานจริงเก็บเป็น URL ของ Storage
await shot("home-sellers-with-photo");
await page.goto(`${base}/users/${uid("u-me")}`, { waitUntil: "networkidle" });
await wait(600);

// 7) ฐานลูกค้า (อยู่ในหน้าตั้งค่า · D-066)
await page.goto(`${base}/settings`, { waitUntil: "networkidle" });
await wait(600);
await page.getByRole("link", { name: /ฐานลูกค้า/ }).first().click();
await page.waitForURL(/\/profile\/followers/, { timeout: 8000 });
await wait(600);
check(await visible("ต้น") && await visible("นัท"), "ฐานลูกค้าแสดงรายชื่อผู้ติดตาม");
await page.getByRole("tab", { name: /ร้านที่ฉันติดตาม/ }).click();
await wait(300);
check(await visible("มิว") && await visible("พลอย"), "ดูร้านที่ฉันติดตามได้");
await shot("followers", true);

const failed = checks.filter((c) => !c.ok);
console.log(`\nผ่าน ${checks.length - failed.length}/${checks.length} ข้อ`);
console.log(errors.length ? `พบ error ในคอนโซล ${errors.length} รายการ:\n${errors.slice(0, 8).join("\n")}` : "ไม่พบ error ในคอนโซล");
await browser.close();
process.exit(failed.length || errors.length ? 1 : 0);
