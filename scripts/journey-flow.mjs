// ลองใช้งานแบบผู้ใช้จริง 2 เส้นทาง (ถ่ายภาพทุกขั้น)
// 1) ผู้เยี่ยมชม → ดูฟรีแลนซ์ → ขอราคาไม่ได้ต้องเข้าสู่ระบบ → บุคคลทั่วไป → ยืนยันบัตรประชาชน → ขอใบเสนอราคา → อนุมัติ
// 2) นักศึกษาใหม่ → โพสต์หาฟรีแลนซ์ → เลือกข้อเสนอ → อยากรับงาน → ยืนยันบัตรนักศึกษา → เปิดบริการ → ส่งข้อเสนอให้ลูกค้า → ส่งงาน → ได้เงิน
//    + ลูกค้าทักถามบริการ → ส่งใบเสนอราคา → ลูกค้ายอมรับ
// ใช้: node scripts/journey-flow.mjs   env: BASE_URL (ค่าเริ่มต้น http://localhost:3001), OUT (artifacts/flow-journey), CHANNEL (chrome)
import { chromium } from "@playwright/test";
import { settleWait } from "./flow-start.mjs";
import { mkdirSync } from "node:fs";

const base = process.env.BASE_URL ?? "http://localhost:3001";
const out = process.env.OUT ?? "artifacts/flow-journey";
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
const shot = async (name, full = true) => {
  n += 1;
  await page.screenshot({ path: `${out}/${String(n).padStart(2, "0")}-${name}.png`, fullPage: full });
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
const link = async (re) => {
  await page.getByRole("link", { name: re }).first().click();
  await wait(700);
};
const png = { name: "photo.png", mimeType: "image/png", buffer: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAIAAAABCAYAAAD0In+KAAAAEUlEQVR42mP8z8DwnwEIGAEAHg0C/1Yd9z0AAAAASUVORK5CYII=", "base64") };
const dismissEvolution = async () => {
  await wait(1200);
  const dlg = page.locator('[aria-labelledby="evo-title"]');
  if (!(await dlg.count())) return;
  await page.waitForFunction(() => !document.querySelector('[aria-labelledby="evo-title"] button')?.disabled, null, { timeout: 15000 });
  await dlg.getByRole("button").first().click();
  await wait(600);
};
const logout = async () => {
  await go("/settings");
  await btn(/ออกจากระบบ/);
  await page.getByRole("alertdialog").or(page.getByRole("dialog")).getByRole("button", { name: "ออกจากระบบ" }).click();
  await page.waitForURL(/\/welcome/, { timeout: 8000 });
  await wait(600);
};

/* ===================== 1) ผู้เยี่ยมชม → บุคคลทั่วไป ===================== */
await go("/");
await page.evaluate(() => localStorage.clear());
await page.reload({ waitUntil: "networkidle" });
await wait(1000);
await logout();
await shot("welcome");
check(await visible("ดูฟรีแลนซ์ก่อน"), "หน้าต้อนรับมีทางดูฟรีแลนซ์ก่อนโดยไม่ต้องเข้าสู่ระบบ");
await link(/ดูฟรีแลนซ์ก่อน/);
await shot("guest-home");
check((await page.getByRole("link", { name: /เข้าสู่ระบบ/ }).count()) >= 1 && (await page.getByRole("link", { name: "โปรไฟล์ของฉัน" }).count()) === 0, "ผู้เยี่ยมชม: หน้าแรกมีปุ่มเข้าสู่ระบบแทนรูปโปรไฟล์");
// หมายเหตุ: Next 16 เก็บหน้าที่เพิ่งเปิดไว้แบบซ่อน (Activity) — เช็กด้วย id ของส่วนบนหน้าแรกแทนข้อความ
check((await page.locator("#home-campus").count()) === 0 && (await page.locator("#home-freelance").count()) === 1, "ผู้เยี่ยมชม: เห็นฟรีแลนซ์เป็นหลัก (ไม่มีงานในมอ)");
await page.goto(`${base}/freelance`, { waitUntil: "networkidle" });
await page.waitForTimeout(800);
await page.getByRole("tab", { name: "ถ่ายภาพและวิดีโอ" }).click();
await wait(300);
await page.getByRole("tabpanel").getByRole("link", { name: /ถ่ายรูปสินค้า/ }).click();
await page.waitForURL(/\/freelance\/category\/photo\?sub=product/, { timeout: 8000 });
await wait(600);
await link(/ถ่ายรูปสินค้าพื้นขาว/);
await shot("guest-gig");
await btn(/ขอใบเสนอราคา/);
check(await visible("เข้าสู่ระบบก่อนนะ"), "ผู้เยี่ยมชม: กดขอใบเสนอราคา → ชวนเข้าสู่ระบบ");
await page.keyboard.press("Escape");
await go("/tasks");
check(await visible("หน้านี้ต้องเข้าสู่ระบบ"), "ผู้เยี่ยมชม: หน้างานของฉันต้องเข้าสู่ระบบ");
await go("/login");
await page.getByRole("radio", { name: /บุคคลทั่วไป/ }).click();
await wait(300);
await shot("login-outsider");
check(await visible("บัตรประชาชน 13 หลัก") && (await visible("รับงานไม่ได้")), "หน้าเข้าสู่ระบบบอกว่าบุคคลทั่วไปต้องยืนยันด้วยอะไร");
await page.locator("#login-ack-ext").click();
await btn(/Google/);
await page.waitForURL(/\/onboarding/, { timeout: 8000 });
await wait(700);
await shot("onboarding-outsider");
check(await visible("บัตรประชาชน + เซลฟี่") && (await visible("ยังไม่ทำ")), "ตั้งค่าบัญชี: บอกว่ายังต้องยืนยันบัตรประชาชน");
await link(/ยืนยันบัตรประชาชน/);
await page.locator("#idno").fill("1234567890121");
await page.locator("#id-card").setInputFiles(png);
await page.locator("#selfie").setInputFiles(png);
await page.locator("#pdpa").click();
// คนนอกต้องยืนยันเบอร์โทร (OTP) ด้วย
await page.locator("#verify-phone").fill("0812345678");
await btn(/^ขอรหัส$/);
await btn(/กรอกให้/);
await btn(/ยืนยันรหัส/);
await btn(/ยืนยันตัวตน/); // ระบบตรวจอัตโนมัติ ผ่านทันที (D-091)
await shot("verify-outsider");
check(await visible("ทักแชทและจ้างฟรีแลนซ์ได้แล้ว"), "บุคคลทั่วไปยืนยันบัตรแล้ว → จ้างได้");
await go("/freelance/g-web-shop");
await shot("outsider-gig", false);
await btn(/ขอใบเสนอราคา/);
await page.locator("#qr-detail").fill("อยากได้เว็บร้านกาแฟโทนอบอุ่น มีเมนูและแผนที่ครับ");
await page.locator("#qr-budget").fill("3000");
await btn(/ส่งคำขอใบเสนอราคา/);
await page.waitForURL(/\/chat\//, { timeout: 8000 });
await wait(800);
check((await visible("คุณขอใบเสนอราคา")) && (await visible("ยังไม่เก็บเงิน")), "ฟรีแลนซ์: ขอใบเสนอราคาพร้อมรายละเอียด → ห้องแชท (ยังไม่เก็บเงิน · D-094)");
await page.locator("#chat-input").fill("อยากได้เว็บร้านกาแฟโทนอบอุ่น มีเมนูและแผนที่ครับ");
await page.getByRole("button", { name: "ส่ง", exact: true }).click();
await wait(500);
await btn(/DEMO: ฟรีแลนซ์ส่งใบเสนอราคา/);
await btn(/ยอมรับ ไปชำระเงิน/);
await btn(/ยืนยัน ไปชำระเงิน/);
await page.waitForURL(/\/checkout/, { timeout: 8000 });
await wait(700);
await btn(/ชำระเงิน \(DEMO\)/);
await wait(800);
check(/\/tasks\//.test(page.url()), "บุคคลทั่วไป: จ้าง → ชำระ → ติดตามงาน");
await btn(/จำลอง: ฟรีแลนซ์เริ่มงาน/);
await btn(/จำลอง: ฟรีแลนซ์ส่งงาน/);
await shot("outsider-review-work");
// ใบเสนอราคา ฿3,000 ขึ้นไปแบ่งโอน 2 งวด: อนุมัติงวดแรก → ฟรีแลนซ์ทำงวดสุดท้าย → อนุมัติ → รีวิว
check(await visible("แบ่งโอน 2 งวด"), "ใบเสนอราคา ฿3,000 ขึ้นไปแบ่งโอนเป็น 2 งวด");
await btn(/อนุมัติงวดที่ 1/);
await btn(/อนุมัติ โอนเงิน/);
await wait(500);
check(await visible("โอนแล้ว") && (await visible("กำลังทำ")), "อนุมัติงวดแรก → โอนเฉพาะงวดนี้ แล้วฟรีแลนซ์ทำงวดต่อไป");
await btn(/จำลอง: ฟรีแลนซ์ส่งงาน/);
await btn(/^อนุมัติงาน$/);
await btn(/อนุมัติ โอนเงิน/);
await dismissEvolution();
check(/\/review/.test(page.url()), "บุคคลทั่วไป: อนุมัติงวดสุดท้าย → รีวิว");

/* ===================== 2) นักศึกษาใหม่ ===================== */
await logout();
await go("/login");
await page.locator("#login-email").fill("somchai.k@mail.kmutt.ac.th");
await page.locator("#login-ack").click();
await btn(/ส่งรหัสเข้าอีเมล/);
await btn(/กรอกให้/);
await page.getByRole("button", { name: "เข้าสู่ระบบ", exact: true }).click();
await page.waitForURL(/\/onboarding/, { timeout: 8000 });
await wait(700);
await shot("onboarding-student");
check(await visible("Somchai") && (await visible("บัตรนักศึกษา")) && (await visible("ยังไม่ทำ")), "นักศึกษาใหม่: ตั้งค่าบัญชีบอกว่าต้องยืนยันบัตรนักศึกษาถ้าจะรับงาน");
await btn(/ไว้ทีหลัง/);
await page.waitForURL(`${base}/`, { timeout: 8000 });
await wait(800);
await shot("student-home");
check((await page.locator("#home-campus").count()) === 1 && (await page.locator("#home-freelance").count()) === 1, "นักศึกษา: หน้าแรกมีฟรีแลนซ์เป็นหลัก + ฝากงานในมอเป็นรอง");
check((await page.locator("#home-meetup").count()) === 0, "หน้าแรกไม่มีหัวข้อ นัดเจอได้ แล้ว");
check((await page.locator("#home-popular-gigs").count()) === 0, "หน้าแรกไม่มีแถวฟรีแลนซ์ยอดนิยม (เรียงลำดับอยู่ในหน้าหมวดแล้ว)");
// ทางสำรอง: เข้าหมวดแล้วหาไม่เจอคนที่ใช่ → โพสต์งาน
await go("/freelance/category/web");
check(await visible("ไม่เจอคนที่ใช่"), "ท้ายรายการฟรีแลนซ์มีทางสำรอง: ไม่เจอคนที่ใช่? โพสต์งาน");
await link(/ไม่เจอคนที่ใช่/);
await page.locator("#jp-title").fill("ทำเว็บชมรมถ่ายภาพ");
await page.getByRole("radiogroup", { name: "เว็บกี่หน้า" }).getByRole("radio", { name: "2–5 หน้า" }).click();
await page.getByRole("radiogroup", { name: "ต้องมีระบบอะไร" }).getByRole("radio", { name: "ฟอร์มติดต่อ/จอง" }).click();
await page.locator("#jp-detail").fill("อยากได้เว็บหน้าเดียวรวมผลงานสมาชิกชมรม 20 รูป และฟอร์มสมัครสมาชิก");
await page.locator("#jp-ref").fill("ชอบเว็บแบบเลื่อนหน้าเดียว มีรูปใหญ่ ๆ · มีโลโก้ชมรมแล้ว");
check((await page.getByRole("radio", { name: /ให้ฟรีแลนซ์ประเมิน/ }).getAttribute("aria-checked")) === "true", "โพสต์งาน: งบไม่บังคับ ค่าเริ่มต้นคือให้ฟรีแลนซ์ประเมิน");
await page.locator("#jp-ack").click();
await btn(/^โพสต์งาน$/);
await page.waitForURL(/\/freelance\/jobs\//, { timeout: 8000 });
await wait(800);
await shot("student-proposals");
check((await page.getByRole("button", { name: /เลือกข้อเสนอนี้/ }).count()) >= 2, "โพสต์งานแล้วมีข้อเสนอจากฟรีแลนซ์ให้เปรียบเทียบ");
check(await visible("ได้อะไรบ้าง") && (await visible("ขอแก้ได้ไม่จำกัด")), "ข้อเสนอบอกว่าได้อะไรบ้าง ส่งกี่วัน ขอแก้ได้ไม่จำกัด");
await btn(/เลือกข้อเสนอนี้/);
await btn(/ยืนยัน ไปชำระเงิน/);
await page.waitForURL(/\/checkout/, { timeout: 8000 });
await wait(700);
await btn(/ชำระเงิน \(DEMO\)/);
await wait(800);
check(/\/tasks\//.test(page.url()), "เลือกข้อเสนอ → ชำระ → ติดตามงาน");

// อยากรับงานบ้าง (เปลี่ยนโหมดได้ที่ ตั้งค่า ที่เดียว · D-059)
await go("/settings");
await page.getByRole("radio", { name: /รับงาน/ }).click();
await wait(500);
check(await visible("ยืนยันบัตรนักศึกษาก่อน (อีก 1 ขั้น)"), "ยังไม่ยืนยันบัตรนักศึกษา → สลับไปรับงานไม่ได้ พร้อมบอกวิธี");
await go("/verify");
await page.locator("#sid").fill("66070512345");
await page.locator("#student-card").setInputFiles(png);
await btn(/ยืนยันตัวตน/); // ระบบตรวจอัตโนมัติ ผ่านทันที (D-091)
await go("/settings");
await page.getByRole("radio", { name: /รับงาน/ }).click();
await wait(400);
check(await visible("คุณแน่ใจไหมที่จะเปลี่ยนโหมด?"), "ยืนยันบัตรแล้ว → เปลี่ยนเป็นโหมดรับงานที่ ตั้งค่า ต้องกดยืนยันก่อน");
await page.getByRole("dialog").getByRole("button", { name: "เปลี่ยนโหมด" }).click();
await page.waitForURL(`${base}/ant`, { timeout: 8000 });
await wait(900);
await shot("provider-home");
check((await visible("วันนี้รับงานอะไรดี")) && (await visible("ต้องทำตอนนี้")) && (await visible("งานที่อาจเหมาะกับคุณ")), "โหมดรับงาน: หน้าหลักบอกสิ่งที่ต้องทำ + งานที่เหมาะกับคุณ");
check((await page.getByRole("navigation", { name: "ทางลัด", exact: true }).count()) === 1, "โหมดรับงาน: มีทางลัด 4 ไอคอน (D-095)");
check((await page.getByRole("heading", { name: "สถานะรับงาน" }).count()) === 0 && (await visible("ปิดรับงานในมออยู่")), "สถานะรับงานย้ายไปตั้งค่า · หน้าแรกบอกแค่ว่าปิดรับงานในมออยู่ (D-095)");

// เปิดบริการใหม่ (นัดเจอ)
await go("/ant/services/new");
await page.getByRole("radio", { name: "ถ่ายภาพและวิดีโอ" }).click();
await page.locator("#gig-title").fill("ถ่ายรูปงานรับปริญญาในมอ");
await page.locator("#gig-summary").fill("นัดถ่ายในมอ ส่งไฟล์แต่งสีแล้วภายใน 3 วัน");
await page.getByRole("radio", { name: /^นัดเจอ$/ }).click();
await page.locator("#gig-area").fill("ในมอ บางมด");
await page.locator("#gig-min").fill("800");
await page.locator("#gig-includes").fill("ถ่ายในมอ 1–2 ชั่วโมง\nแต่งสีทุกรูป");
await shot("gig-editor");
await btn(/เปิดบริการนี้/);
await page.waitForURL(/\/freelance\/g-/, { timeout: 8000 });
await wait(800);
await shot("gig-created");
check(await visible("ถ่ายรูปงานรับปริญญาในมอ") && (await visible("รับนัดเจอ")), "เปิดบริการแล้ว ลูกค้าเห็นหน้าบริการ (นัดเจอ + พื้นที่)");

// หมวด "อื่น ๆ": ฟรีแลนซ์ตั้งชื่อประเภทงานเอง + คำค้น → ลูกค้าหาเจอทั้งจากหมวดและคำค้น (D-049)
await go("/ant/services/new");
await page.getByRole("radio", { name: "งานอื่น ๆ" }).click();
await page.locator("#gig-type").fill("พากย์เสียง");
await page.locator("#gig-title").fill("พากย์เสียงคลิปรีวิว / สปอตโฆษณา");
await page.locator("#gig-summary").fill("เสียงชัด อัดในห้องเก็บเสียง ส่งไฟล์ภายใน 2 วัน");
await page.locator("#gig-tags").fill("พากย์ไทย, voice over, สปอตวิทยุ");
await page.locator("#gig-min").fill("300");
await page.locator("#gig-includes").fill("เสียงพากย์ 1 นาที");
await btn(/เปิดบริการนี้/);
await page.waitForURL(/\/freelance\/g-/, { timeout: 8000 });
await wait(800);
await shot("gig-other-created");
check((await page.getByText("พากย์เสียง", { exact: true }).count()) > 0 && (await visible("#voice over")), "หมวดอื่น ๆ: เปิดบริการด้วยประเภทงานที่ตั้งเอง + คำค้น");
await go("/freelance/category/other");
check(
  (await page.getByRole("radiogroup", { name: "ประเภทงานในหมวดอื่น ๆ" }).getByRole("radio", { name: /พากย์เสียง/ }).count()) === 1,
  "หน้าหมวดอื่น ๆ: มีชิปประเภทงานที่ฟรีแลนซ์ตั้งเอง",
);
await go("/freelance?q=voice%20over");
check(await visible("พากย์เสียงคลิปรีวิว"), "ค้นหาด้วยคำค้นของบริการเจอ");
// เมนูแบบ Fastwork (D-053): แท็บยอดนิยม/หมวด → การ์ดหมวดย่อย → หน้าหมวดที่กรองหมวดย่อยไว้ · ไม่มีปุ่มทุกหมวด/อื่น ๆ
await go("/freelance");
check(
  (await page.getByRole("tab", { name: "งานยอดนิยม" }).getAttribute("aria-selected")) === "true" && (await page.getByRole("tab", { name: /ทุกหมวด|อื่น ๆ/ }).count()) === 0,
  "เมนูฟรีแลนซ์: เริ่มที่แท็บงานยอดนิยม ไม่มีปุ่มทุกหมวด/อื่น ๆ",
);
const popularHrefs = await page.getByRole("tabpanel").locator("a[href*='/freelance/category/']").evaluateAll((els) => els.map((e) => e.getAttribute("href") ?? ""));
const popularCats = new Set(popularHrefs.map((h) => h.split("/category/")[1].split("?")[0]));
check(popularHrefs.length >= 6 && popularCats.size >= 5, `ยอดนิยม: การ์ดหมวดย่อยหลากหลายหมวด (${popularCats.size} หมวด)`);
await go("/freelance/category/other");
check(await visible("แต่งหน้า/ทำผม"), "ประเภทที่ฟรีแลนซ์ตั้งเองยังหาเจอในหน้าหมวด (อื่น ๆ อยู่ท้ายแถบหมวด ไม่ใช่ปุ่มในเมนู)");
await go("/freelance");
await page.getByRole("tab", { name: "กราฟิกและภาพวาด" }).click();
await wait(300);
await page.getByRole("tabpanel").getByRole("link", { name: /โลโก้ & นามบัตร/ }).click();
await page.waitForURL(/\/freelance\/category\/design\?sub=logo/, { timeout: 8000 });
await wait(700);
const logoCards = await page.locator("main ul.grid-cols-2 a[href^='/freelance/g-']:visible").count();
check(
  logoCards === 1 && (await page.getByRole("radiogroup", { name: /ประเภทงานในกราฟิกและภาพวาด/ }).getByRole("radio", { name: /โลโก้ & นามบัตร/ }).getAttribute("aria-checked")) === "true",
  "กดการ์ดหมวดย่อย → หน้าหมวดที่เลือกหมวดย่อยไว้ (เห็นเฉพาะบริการโลโก้)",
);
await go("/freelance");
await page.getByRole("tab", { name: "เว็บไซต์และแอป" }).click();
await page.getByRole("link", { name: "ดูทั้งหมด ในเว็บไซต์และแอป" }).click();
await page.waitForURL(/\/freelance\/category\/web/, { timeout: 8000 });
await wait(700);
check((await page.locator("#gig-list-title:visible").textContent())?.includes("เว็บไซต์และแอป") === true, "กดหมวดในหน้าจ้างฟรีแลนซ์ → หน้ารวมบริการของหมวดนั้น");
check((await page.getByLabel(/เรียงตาม/).count()) > 0, "หน้าหมวดมีเมนูเรียงลำดับ");
// แบบ Fastwork: ตาราง 2 คอลัมน์ · ประเภทย่อย · แผงตัวกรอง (ปุ่มบอกจำนวน) · ป้ายตัวกรองที่ใช้อยู่กดเอาออกได้
check((await page.locator("main ul.grid-cols-2 a[href^='/freelance/g-']:visible").count()) >= 2, "หน้าหมวด: บริการเป็นการ์ดตาราง 2 คอลัมน์");
check((await page.getByRole("radiogroup", { name: /ประเภทงานในเว็บไซต์และแอป/ }).getByRole("radio").count()) >= 3, "หน้าหมวด: มีชิปหมวดย่อยของหมวด");
await page.getByRole("button", { name: /^ตัวกรอง/ }).click();
await wait(500);
await page.getByRole("radiogroup", { name: "ราคาเริ่มต้น" }).getByRole("radio", { name: "฿501–1,000" }).click();
await wait(200);
const applyLabel = (await page.getByRole("button", { name: /^ดู \d+ บริการ$/ }).textContent()) ?? "";
await page.getByRole("button", { name: /^ดู \d+ บริการ$/ }).click();
await page.waitForURL(/price=lt1000/, { timeout: 8000 });
await wait(600);
const prices = await page.locator("main ul.grid-cols-2 a[href^='/freelance/g-']:visible b.text-base").allTextContents();
const inRange = prices.length > 0 && prices.every((t) => {
  const n = Number(t.replace(/[^\d]/g, ""));
  return n >= 501 && n <= 1000;
});
check(inRange && applyLabel.includes(String(prices.length)), `ตัวกรองราคา: ปุ่มบอกจำนวนตรงกับผล (${applyLabel}) และทุกบริการเริ่มต้น ฿501–1,000 (${prices.join(", ")})`);
await page.getByRole("button", { name: /เอาตัวกรอง .* ออก/ }).first().click();
await wait(700);
check(!page.url().includes("price=") && (await page.locator("main ul.grid-cols-2 a[href^='/freelance/g-']:visible").count()) > prices.length, "กด ✕ ที่ป้ายตัวกรอง → เอาตัวกรองออก เห็นบริการครบ");
await go("/freelance");
check((await page.locator("#gig-list-title:visible").count()) === 0 && (await visible("ผลงานจากฟรีแลนซ์")), "หน้าจ้างฟรีแลนซ์ไม่มีรายการเรียงซ้ำ (แทนด้วยผลงาน/รีวิว)");
check((await page.getByRole("link", { name: /ดูเพิ่มเติม/ }).count()) === 0, "เมนูฟรีแลนซ์มีปุ่ม ดูทั้งหมด ปุ่มเดียว (ไม่มี ดูเพิ่มเติม ซ้ำ)");
await page.getByRole("link", { name: "ดูทั้งหมด ทุกหมวด" }).first().click();
await page.waitForURL(/\/freelance\/category\/all/, { timeout: 8000 });
await wait(600);
check((await page.locator("#gig-list-title:visible").textContent())?.includes("บริการทุกหมวด") === true, "แท็บยอดนิยม → ดูเพิ่มเติม = หน้ารวมทุกหมวด");
await go("/freelance/post");
await page.getByRole("radio", { name: "งานอื่น ๆ" }).click();
check(await page.locator("#jp-type").isVisible(), "โพสต์หาฟรีแลนซ์: เลือกหมวดอื่น ๆ แล้วบอกประเภทงานเองได้");

// ส่งข้อเสนอให้โพสต์ของลูกค้า: เมนูจ้างฟรีแลนซ์ → บอร์ดงาน (แบบ Jobboard) → แตะโพสต์ → ส่งราคาเสนอ
await go("/freelance");
await page.getByRole("link", { name: /บอร์ดงาน/ }).first().click();
await page.waitForURL(/\/freelance\/jobs$/, { timeout: 8000 });
await wait(600);
// ส่งข้อเสนอ = งานของผู้ให้บริการ → ต้องอยู่โหมดรับงาน (D-055) · ตอนนี้อยู่โหมดรับงานแล้ว (เปลี่ยนที่ ตั้งค่า ด้านบน)
check((await visible("โพสต์เปิดรับข้อเสนอ")) && (await page.getByRole("tab", { name: "โพสต์ของฉัน" }).count()) === 1 && (await page.getByRole("tab", { name: /งานในมอ|งานรอคนรับ/ }).count()) === 0, "เมนูฟรีแลนซ์ → บอร์ดงานฟรีแลนซ์: เห็นโพสต์ของผู้จ้าง + แท็บโพสต์ของฉัน ไม่มีงานในมอปน (D-097)");
await link(/ออกแบบเมนูร้านกาแฟ/);
check(await page.locator("#pp-price").isVisible(), "ผู้ให้บริการแตะโพสต์ในบอร์ดงาน → ส่งราคาเสนอได้ในโพสต์");
await page.locator("#pp-price").fill("1700");
await page.locator("#pp-days").fill("4");
await page.locator("#pp-scope").fill("เมนู A3 2 หน้า (ไทย/อังกฤษ)\nโปสเตอร์ IG 1 ชิ้น\nไฟล์ PDF + PNG");
await page.locator("#pp-msg").fill("ทำเมนูร้านกาแฟมาแล้ว 3 ร้าน ส่งแบบร่างให้ดูใน 2 วัน");
await btn(/^ส่งข้อเสนอ$/);
check(await visible("รอลูกค้าตัดสินใจ"), "ส่งข้อเสนอแล้ว รอลูกค้าตัดสินใจ");
await btn(/จำลอง: ลูกค้าเลือกข้อเสนอของฉัน/);
await page.waitForURL(/\/ant\/jobs\//, { timeout: 8000 });
await wait(800);
check(await visible("ค่าจ้างที่ได้"), "ลูกค้าเลือกแล้ว → งานเข้ามาในงานที่รับ");
await btn(/^เริ่มงาน$/);
await page.locator("#deliver-note").fill("ส่งไฟล์เมนู 2 หน้า + โปสเตอร์ IG");
await page.locator("#deliver-link").fill("https://drive.google.com/demo-menu");
await btn(/ส่งงานให้ผู้จ้างตรวจ/);
check(await visible("ส่งงานแล้ว รอผู้จ้างตรวจ"), "ฟรีแลนซ์ส่งงานแล้ว");
await btn(/จำลอง: ผู้จ้างกดอนุมัติงาน/);
await dismissEvolution();
check(await visible("ได้รับเงินแล้ว"), "ลูกค้าอนุมัติ → ได้เงิน");

// ลูกค้าทักถามบริการ → ส่งใบเสนอราคา → ลูกค้ายอมรับ
await go("/ant");
await btn(/จำลอง: ลูกค้าทักมาถามบริการของฉัน/);
await page.waitForURL(/\/chat\//, { timeout: 8000 });
await wait(800);
check(await visible("ลูกค้าถามบริการของคุณ"), "ลูกค้าทักถาม → ห้องแชทบอกให้ส่งใบเสนอราคา");
await btn(/^ส่งใบเสนอราคา$/);
await page.locator("#q-scope").fill("ถ่าย 1 ชั่วโมง แต่งสี 20 รูป ส่งไฟล์ใน 3 วัน");
await page.locator("#q-price").fill("900");
await page.getByRole("dialog").getByRole("button", { name: "ส่งใบเสนอราคา" }).click();
await wait(800);
check(await visible("ใบเสนอราคาของคุณ"), "ส่งใบเสนอราคาในแชทแล้ว");
await btn(/DEMO: ลูกค้ายอมรับและจ่ายเงิน/);
await page.waitForURL(/\/ant\/jobs\//, { timeout: 8000 });
await wait(700);
check(await visible("เริ่มงาน"), "ลูกค้ายอมรับใบเสนอราคา → งานพร้อมเริ่ม");
await go("/ant/wallet");
await shot("wallet");
check(await visible("ได้รับแล้ว"), "กระเป๋าเงินแสดงรายได้");

// ย้อนกลับจากหน้าหมวด = กลับหน้าที่มาเลย (สลับหมวด/หมวดย่อย/ตัวกรองไม่สะสมประวัติ · ผู้ใช้สั่ง)
let backHome = false;
try {
  // ตอนนี้อยู่โหมดรับงาน → สลับกลับเป็นจ้าง/ฝากงานที่หน้า ตั้งค่า ก่อน (หน้าแรกของโหมดรับงานคือ /ant)
  await go("/settings");
  if ((await page.getByRole("radio", { name: /จ้าง\/ฝากงาน/ }).getAttribute("aria-checked")) !== "true") {
    await page.getByRole("radio", { name: /จ้าง\/ฝากงาน/ }).click();
    await wait(400);
    await page.getByRole("dialog").getByRole("button", { name: "เปลี่ยนโหมด" }).click();
    await page.waitForURL(`${base}/`, { timeout: 8000 });
  }
  await go("/freelance");
  await page.getByRole("link", { name: "ดูทั้งหมด ทุกหมวด" }).first().click();
  await page.waitForURL(/\/freelance\/category\/all/, { timeout: 8000 });
  await wait(600);
  const hop = page.getByRole("navigation", { name: "หมวดอื่น" });
  await hop.getByRole("link", { name: /สอนพิเศษ/ }).click();
  await page.waitForURL(/\/category\/tutor/, { timeout: 8000 });
  await wait(500);
  await page.getByRole("radiogroup", { name: /ประเภทงานในสอนพิเศษ/ }).getByRole("radio", { name: /สอนเขียนโปรแกรม/ }).click();
  await page.waitForURL(/sub=code/, { timeout: 8000 });
  await wait(500);
  await hop.getByRole("link", { name: /กราฟิก/ }).click();
  await page.waitForURL(/\/category\/design/, { timeout: 8000 });
  await wait(500);
  await page.getByRole("button", { name: "ย้อนกลับ" }).first().click();
  await page.waitForURL(`${base}/freelance`, { timeout: 8000 });
  backHome = true;
} catch {
  backHome = false;
}
check(backHome, "ดูทั้งหมด → สลับหมวด/หมวดย่อยหลายครั้ง → กดย้อนกลับครั้งเดียวกลับหน้าแรก");

const failed = checks.filter((c) => !c.ok);
console.log(`\n${checks.length - failed.length}/${checks.length} ผ่าน · page errors: ${errors.length}`);
if (errors.length) console.log(errors.slice(0, 5).join("\n"));
await browser.close();
process.exit(failed.length || errors.length ? 1 : 0);
