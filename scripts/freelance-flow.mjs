// ทดสอบ flow ใหม่ (flow-v2): หน้าแรก 2 แบบ · ฉัน = หน้าบัญชี · จ้างฟรีแลนซ์ (ราคาเริ่มต้น/ขอใบเสนอราคา · D-094) · ส่งงาน/ขอแก้/อนุมัติ
// ใช้: node scripts/freelance-flow.mjs   env: BASE_URL (ค่าเริ่มต้น http://localhost:3001), OUT (artifacts/flow-freelance), CHANNEL (chrome)
import { chromium } from "@playwright/test";
import { isSupabase, settleWait, supabaseStart, uid } from "./flow-start.mjs";
import { approveIdCard } from "./supabase-demo.mjs";
import { mkdirSync } from "node:fs";

const base = process.env.BASE_URL ?? "http://localhost:3001";
const out = process.env.OUT ?? "artifacts/flow-freelance";
mkdirSync(out, { recursive: true });

const browser = await chromium.launch({ channel: process.env.CHANNEL ?? "chrome" });
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, locale: "th-TH", isMobile: true, hasTouch: true });
// ทดสอบนี้เช็กข้อความภาษาไทย → ตรึงภาษาไทยไว้ (ค่าเริ่มต้นของแอปเป็นอังกฤษตั้งแต่ D-111)
await page.addInitScript(() => { try { const k = "modhiw-prefs-v1"; const p = JSON.parse(localStorage.getItem(k) || "{}"); if (p.lang !== "en" && p.lang !== "th") { p.lang = "th"; localStorage.setItem(k, JSON.stringify(p)); } } catch {} });
const errors = [];
const checks = [];
page.on("pageerror", (e) => errors.push(String(e)));
page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
let n = 0;
const shot = async (name, full = false) => {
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
/** ห่านกลายร่าง (ฉากฉลอง) อาจเด้งหลังโอนเงิน — กดปิดก่อนทำต่อ */
const dismissEvolution = async () => {
  await wait(1200);
  const dlg = page.locator('[aria-labelledby="evo-title"]');
  if (!(await dlg.count())) return;
  await page.waitForFunction(() => !document.querySelector('[aria-labelledby="evo-title"] button')?.disabled, null, { timeout: 15000 });
  await dlg.getByRole("button").first().click();
  await wait(600);
};
const clickText = async (re) => {
  await page.getByRole("button", { name: re }).first().click();
  await wait(600);
};

/* ---------- A. คน มจธ.: หน้าแรก / มุมขวาบน / ฉัน ---------- */
await supabaseStart(page, base);
await go("/");
await page.evaluate(() => localStorage.clear());
await page.reload({ waitUntil: "networkidle" });
await wait(1200);
await shot("kmutt-home", true);
check(await visible("ฝากงานในมอ"), "หน้าแรก คน มจธ. มีบริการ ฝากงานในมอ");
check((await page.locator("#home-freelance").count()) === 1 && (await page.locator("#home-popular-gigs").count()) === 0, "หน้าแรก คน มจธ. มี จ้างฟรีแลนซ์เป็นหลัก (ไม่มีแถวยอดนิยมซ้ำกับหน้าหมวด)");
check(!(await visible("ขายดีตอนนี้")) && (await page.getByRole("link", { name: /ตลาดนักศึกษา/ }).count()) > 0, "ตลาดเหลือทางเข้าเดียว (ไม่มีโปสเตอร์/ขายดีบนหน้าแรก)");
check((await page.getByRole("radiogroup", { name: "สลับโหมด" }).count()) === 0, "หน้าแรกไม่มีสวิตช์โหมด");
await page.getByRole("navigation").getByRole("link", { name: "ฉัน", exact: true }).click();
await page.waitForURL(`${base}/profile`);
await wait(800);
await shot("me", true);
check((await visible("บริการ (1)")) && (await visible("แก้ไขโปรไฟล์")) && !(await visible("ศูนย์ความปลอดภัย")), "รูปมุมขวาบน → หน้า ฉัน = โปรไฟล์แบบที่คนอื่นเห็น (มีแท็บบริการ) · ไม่มีเมนูบัญชี (D-066)");
check((await page.getByRole("radiogroup", { name: "สลับโหมด" }).count()) === 0, "หน้า ฉัน ไม่มีสวิตช์โหมด (เปลี่ยนได้ที่ ตั้งค่า ที่เดียว · D-059)");
await page.getByRole("button", { name: "ตั้งค่า" }).click();
await page.waitForURL(`${base}/settings`);
await wait(800);
check((await visible("งานของฉัน")) && (await visible("ศูนย์ความปลอดภัย")) && !(await visible("บริการฟรีแลนซ์ของฉัน")), "ตั้งค่า = เมนูบัญชีทั้งหมด · โหมดจ้าง/ฝากงานไม่มีเมนูผู้ให้บริการ (D-058, D-066)");

/* ---------- B. คน มจธ.: ทักถาม → ใบเสนอราคา → ยอมรับ → ชำระ ---------- */
await go("/freelance/g-photo");
await page.getByRole("tab", { name: "รายละเอียด" }).click();
await wait(300);
check(await visible("นัดเจอ") && (await visible("รับนัดเจอ")), "บริการถ่ายรูป = นัดเจอ แสดงพื้นที่รับงาน");
await page.getByRole("button", { name: /ทักแชทก่อน|ทักถามก่อน/ }).click();
await page.waitForURL(/\/chat\//);
await wait(900);
check(await visible("สอบถามบริการ"), "ทักถามก่อน → ห้องแชท (ยังไม่เก็บเงิน)");
await clickText(/DEMO: ฟรีแลนซ์ส่งใบเสนอราคา/);
await wait(500);
await shot("chat-quote", true);
check(await visible("ใบเสนอราคาจาก"), "มีใบเสนอราคาในแชท");
await clickText(/ยอมรับ ไปชำระเงิน/);
await clickText(/ยืนยัน ไปชำระเงิน/);
await page.waitForURL(/\/checkout/);
await wait(800);
await clickText(/ชำระเงิน \(DEMO\)/);
await wait(1200);
check(/\/tasks\//.test(page.url()) || (await visible("จ่ายแล้ว")), "ยอมรับใบเสนอราคา → ชำระ → ติดตามงาน");

/* ---------- C. ฟรีแลนซ์ (ฉัน): ส่งงาน → ผู้จ้างอนุมัติ ---------- */
await go("/ant/jobs/t-o2");
check(await visible("ค่าจ้างที่ได้") && (await visible("ส่งงาน")), "งานที่รับแบบฟรีแลนซ์ มีฟอร์มส่งงาน");
await page.locator("#deliver-note").fill("ส่งสไลด์ 12 หน้า โทนน้ำเงินตามที่ขอ");
await page.locator("#deliver-link").fill("https://drive.google.com/demo-slides");
await clickText(/ส่งงานให้ผู้จ้างตรวจ/);
await wait(600);
check(await visible("ส่งงานแล้ว รอผู้จ้างตรวจ"), "ส่งงานแล้ว → รอผู้จ้างตรวจ");
await clickText(/จำลอง: ผู้จ้างกดอนุมัติงาน/);
await dismissEvolution();
check(await visible("ได้รับเงินแล้ว"), "ผู้จ้างอนุมัติ → ได้รับเงิน");

/* ---------- D. บุคคลทั่วไป: เข้าระบบ → หน้าแรก → จ้างแพ็กเกจ → ขอแก้ → อนุมัติ ---------- */
await go("/login");
await page.getByRole("radio", { name: /บุคคลทั่วไป/ }).click();
await page.locator("#login-ack-ext").click();
await page.getByRole("button", { name: /Google/ }).click();
await page.waitForURL(/\/onboarding/);
await wait(600);
await page.getByRole("button", { name: /ไว้ทีหลัง/ }).click();
await page.waitForURL(`${base}/`);
await wait(1200);
await shot("outsider-home", true);
check(!(await visible("ฝากงานด่วนในมอ")) && (await page.locator("#home-freelance").count()) === 1 && (await visible("จ้างยังไง")), "หน้าแรกบุคคลทั่วไป = ฟรีแลนซ์ + วิธีจ้าง (ไม่มีงานในมอ)");
check((await page.getByRole("link", { name: "การเงิน" }).count()) > 0, "แถบเมนูของบุคคลทั่วไปมีแท็บการเงิน");
check(!(await visible("ได้รับของ/ตรวจงาน 2")), "บุคคลทั่วไปไม่เห็นงานในมอของบัญชี มจธ.");
await go("/freelance");
await wait(800);
// หน้าจ้างฟรีแลนซ์เป็นศูนย์รวมหมวด: การ์ดหมวดกดเข้าหน้าหมวดเลย
await page.locator('a[href="/freelance/category/web"]').first().click();
await page.waitForURL(/\/freelance\/category\/web/);
await wait(800);
await page.getByRole("link", { name: /ทำเว็บไซต์ร้านค้า/ }).click();
await page.waitForURL(/\/freelance\/g-web-shop/);
await wait(800);
await clickText(/ขอใบเสนอราคา/);
check(await visible("ยืนยันตัวตน"), "ยังไม่ยืนยันบัตร → กดขอใบเสนอราคา → ชวนยืนยันตัวตน");
await page.keyboard.press("Escape");
if (isSupabase) {
  // ฐานจริง: ให้บัญชีคนนอกตัวอย่าง (x9) ผ่านการยืนยันบัตรด้วย service role
  await approveIdCard(uid("u-x9"));
} else {
  await page.evaluate(() => {
    // แต่ละบัญชีเก็บข้อมูลแยกกัน (D-050): แก้ข้อมูลของบัญชีที่ใช้อยู่
    const acct = localStorage.getItem("modhiw-demo:account");
    const key = acct ? `modhiw-demo:${acct}` : "modhiw-demo";
    const raw = JSON.parse(localStorage.getItem(key));
    raw.me.account.idCard = "approved";
    localStorage.setItem(key, JSON.stringify(raw));
  });
}
await page.reload({ waitUntil: "networkidle" });
await wait(900);
await clickText(/ขอใบเสนอราคา/);
await page.locator("#qr-detail").fill("อยากได้เว็บร้านกาแฟโทนอบอุ่น มีเมนูและแผนที่ครับ");
await page.locator("#qr-budget").fill("3000");
await clickText(/ส่งคำขอใบเสนอราคา/);
await page.waitForURL(/\/chat\//, { timeout: 8000 });
await wait(800);
check((await visible("คุณขอใบเสนอราคา")) && (await visible("ยังไม่เก็บเงิน")), "ฟรีแลนซ์: ขอใบเสนอราคาพร้อมรายละเอียด → ห้องแชท (ยังไม่เก็บเงิน · D-094)");
await page.locator("#chat-input").fill("อยากได้เว็บร้านกาแฟโทนอบอุ่น มีเมนูและแผนที่ครับ");
await page.getByRole("button", { name: "ส่ง", exact: true }).click();
await wait(500);
await clickText(/DEMO: ฟรีแลนซ์ส่งใบเสนอราคา/);
await clickText(/ยอมรับ ไปชำระเงิน/);
await clickText(/ยืนยัน ไปชำระเงิน/);
await page.waitForURL(/\/checkout/);
await wait(800);
await clickText(/ชำระเงิน \(DEMO\)/);
await wait(1200);
const tracker = page.url();
check(/\/tasks\//.test(tracker), "คุยในแชท → ใบเสนอราคา → ชำระ → หน้าติดตามงาน");
if (!/\/tasks\//.test(tracker)) await go("/tasks");
await clickText(/จำลอง: ฟรีแลนซ์เริ่มงาน/);
await clickText(/จำลอง: ฟรีแลนซ์ส่งงาน/);
check(await visible("รอตรวจ"), "ฟรีแลนซ์ส่งงาน → รอตรวจ");
await clickText(/^ขอแก้$/);
await page.locator("#revise-note").fill("ขอสีส้มเข้มขึ้นอีกนิด");
await clickText(/ส่งคำขอแก้/);
check(await visible("กำลังทำ") && (await visible("ขอแก้ครั้งที่ 1")), "ขอแก้ → กลับไปกำลังทำ (ขอแก้ได้ไม่จำกัด)");
await clickText(/จำลอง: ฟรีแลนซ์ส่งงาน/);
// ใบเสนอราคาตั้งแต่ ฿3,000 แบ่งโอน 2 งวด
await clickText(/อนุมัติงวดที่ 1/);
await clickText(/อนุมัติ โอนเงิน/);
check(await visible("โอนแล้ว"), "อนุมัติงวดที่ 1 → โอนเฉพาะงวดแรก");
await clickText(/จำลอง: ฟรีแลนซ์ส่งงาน/);
await clickText(/^อนุมัติงาน$/);
await clickText(/อนุมัติ โอนเงิน/);
await dismissEvolution();
check(/\/review/.test(page.url()), "อนุมัติงาน → โอนเงิน → หน้ารีวิวฟรีแลนซ์");
await shot("after-approve", true);

const failed = checks.filter((c) => !c.ok);
console.log(`\n${checks.length - failed.length}/${checks.length} ผ่าน · page errors: ${errors.length}`);
if (errors.length) console.log(errors.slice(0, 5).join("\n"));
await browser.close();
process.exit(failed.length || errors.length ? 1 : 0);
