// เสนอค่าหิ้วงานในมอ (D-054) — ผู้ให้บริการเสนอราคาได้ทั้งฟรีแลนซ์ (โพสต์งาน) และงานในมอ
// 1) คนรับงาน: บอร์ดงาน › งานในมอ → เสนอราคา + ข้อความ → รออีกฝ่าย → (จำลอง) คนฝากเลือก → งานเป็นของฉันในราคาที่เสนอ
// 2) คนฝาก: โพสต์ของฉันเห็นงานในมอที่รอคนรับ → มีคนเสนอค่าหิ้ว → เลือกข้อเสนอ → ชำระเงินในราคาที่เสนอ
// ใช้: node scripts/bid-flow.mjs   env: BASE_URL (ค่าเริ่มต้น http://localhost:3001), OUT (artifacts/flow-bid), CHANNEL (chrome)
import { chromium } from "@playwright/test";
import { supabaseStart } from "./flow-start.mjs";
import { mkdirSync } from "node:fs";

const base = process.env.BASE_URL ?? "http://localhost:3001";
const out = process.env.OUT ?? "artifacts/flow-bid";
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
const shot = async (name) => {
  n += 1;
  await page.screenshot({ path: `${out}/${String(n).padStart(2, "0")}-${name}.png`, fullPage: true });
};
const wait = (ms) => page.waitForTimeout(ms);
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
const dialog = () => page.getByRole("alertdialog").or(page.getByRole("dialog"));

await supabaseStart(page, base);
await go("/");
await page.evaluate(() => localStorage.clear());
await page.reload({ waitUntil: "networkidle" });
await wait(900);

/* ---------- 0) โหมดฝากงานดูได้อย่างเดียว (D-055) ---------- */
await go("/freelance/jobs/jp-2");
check(
  (await page.locator("#pp-price").count()) === 0 && !(await visible("สลับเป็นโหมดรับงาน")) && !(await visible("ได้ในโหมดรับงาน")),
  "โหมดฝากงาน: หน้าโพสต์ฟรีแลนซ์ดูได้อย่างเดียว ไม่มีกล่อง/ปุ่มชวนสลับโหมด (D-059)",
);
await go("/campus");
await page.getByRole("link", { name: /บอร์ดงานในมอ/ }).first().click();
await page.waitForURL(/\/freelance\/jobs\?tab=campus/, { timeout: 8000 });
await wait(800);
check((await page.getByRole("tab", { name: "งานรอคนรับ" }).getAttribute("aria-selected")) === "true" && (await page.getByRole("tab", { name: "โพสต์ทั้งหมด" }).count()) === 0, "กล่องงานในมอบนหน้าแรก → บอร์ดงาน แท็บงานในมอ");
const card = page.locator("article").filter({ hasText: "พัสดุจากป้อม รปภ." });
check(
  !(await visible("สลับเป็นโหมดรับงาน")) && (await card.getByRole("button").count()) === 0 && (await card.locator("a").count()) === 0,
  "โหมดฝากงาน: การ์ดงานในมอดูได้อย่างเดียว ไม่มีปุ่มรับงาน/เสนอราคา และไม่มีกล่องชวนสลับโหมด",
);
await shot("customer-view-only");

/* ---------- 1) สลับโหมดรับงานที่ ตั้งค่า (ถามยืนยันก่อน · D-059) → เสนอค่าหิ้ว ---------- */
await go("/settings");
await page.getByRole("radio", { name: /รับงาน/ }).click();
await wait(400);
check(await visible("คุณแน่ใจไหมที่จะเปลี่ยนโหมด?"), "กดเปลี่ยนโหมดที่ ตั้งค่า → ถามยืนยันก่อน");
await dialog().getByRole("button", { name: "ยังไม่เปลี่ยน" }).click();
await wait(500);
check(
  /\/settings$/.test(page.url()) && (await page.getByRole("radio", { name: /จ้าง\/ฝากงาน/ }).getAttribute("aria-checked")) === "true",
  "กด ยังไม่เปลี่ยน → อยู่โหมดเดิม หน้าเดิม",
);
await page.getByRole("radio", { name: /รับงาน/ }).click();
await wait(400);
await dialog().getByRole("button", { name: "เปลี่ยนโหมด" }).click();
await page.waitForURL(/\/ant$/, { timeout: 8000 });
await wait(600);
await go("/freelance/jobs?tab=campus");
check(
  (await card.count()) === 1 &&
    (await card.getByRole("button", { name: /เสนอค่าหิ้ว:/ }).count()) === 1 &&
    (await card.getByRole("button", { name: /รับงานทันที/ }).count()) === 0 &&
    ((await card.textContent()) ?? "").includes("เสนอราคา") &&
    !(await visible("โหมดจ้าง/ฝากงาน · ดูได้อย่างเดียว")),
  "สลับโหมดรับงานแล้ว → งานที่คนฝากไม่ได้ตั้งราคา กดได้แค่เสนอราคา (ไม่มีรับทันที)",
);
// สลับโหมดแล้วกดย้อนกลับ → หน้าแรกของโหมดรับงาน (ไม่เด้งกลับหน้าผู้จ้าง · D-056)
let backToRunner = false;
try {
  await page.getByRole("button", { name: "ย้อนกลับ" }).first().click();
  await page.waitForURL(/\/ant$/, { timeout: 8000 });
  await wait(800);
  backToRunner = await visible("วันนี้รับงานอะไรดี");
} catch {
  backToRunner = false;
}
check(backToRunner, "สลับเป็นโหมดรับงานแล้วกดย้อนกลับ → หน้าแรกโหมดรับงาน");
// หน้าแรกโหมดรับงาน: งานที่อาจเหมาะกับคุณ → แตะแล้วไปโพสต์นั้นในบอร์ด
const reco = page.locator("section[aria-labelledby='for-you'] a[href='/freelance/jobs/jp-2']");
check((await reco.count()) === 1 && ((await reco.textContent()) ?? "").includes("ตรงกับบริการ"), "งานที่อาจเหมาะกับคุณ: โพสต์ที่หมวดตรงกับบริการของฉัน พร้อมเหตุผล");
await reco.click();
await page.waitForURL(/\/freelance\/jobs\/jp-2/, { timeout: 8000 });
await wait(700);
check(await page.locator("#pp-price").isVisible(), "แตะงานที่แนะนำ → โพสต์นั้น ส่งราคาเสนอได้เลย (โหมดรับงาน)");
await go("/ant");
const shortcuts = page.getByRole("navigation", { name: "ทางลัด" });
check(
  (await shortcuts.locator("a[href='/freelance/jobs']").count()) === 1 && (await shortcuts.locator("a[href='/freelance/jobs?tab=campus']").count()) === 1,
  "หน้าแรกโหมดรับงาน: ทางลัดไปบอร์ดงานฟรีแลนซ์และงานในมอ (D-095)",
);
await go("/freelance/jobs?tab=campus");
await card.getByRole("button", { name: /เสนอค่าหิ้ว:/ }).click();
await wait(600);
await shot("bid-sheet");
check((await page.locator("#bid-fee").inputValue()) === "20", "แผงเสนอราคาเริ่มที่ราคาทั่วไป ฿20");
await page.getByRole("group", { name: "ราคาที่เสนอบ่อย" }).getByRole("button", { name: "฿30", exact: true }).click();
await page.locator("#bid-msg").fill("ของหนักหน่อย ขอเพิ่มนิดนึงครับ ไปได้ใน 10 นาที");
await page.getByRole("button", { name: /^ส่งข้อเสนอ · ฿30$/ }).click();
await wait(900);
check((await card.getByRole("button", { name: /แก้ข้อเสนอค่าหิ้ว/ }).textContent())?.includes("฿30") === true, "ส่งข้อเสนอแล้ว: การ์ดบอกราคาที่เสนอ ฿30");

await go("/ant/jobs?tab=waiting");
check((await visible("เสนอค่าหิ้ว · งานในมอ")) && (await visible("พัสดุจากป้อม รปภ.")), "งานที่รับ › รออีกฝ่าย: มีข้อเสนอค่าหิ้วที่ส่งไป");

await go("/ant/jobs/t-2002");
await shot("runner-waiting-bid");
check(await visible("คุณเสนอค่าหิ้ว ฿30 · รอคนฝากตอบ"), "หน้างาน: บอกว่าเสนอ ฿30 แล้ว รอคนฝากตอบ");
await btn(/จำลอง: คนฝากเลือกข้อเสนอนี้/);
await wait(400);
await shot("runner-bid-accepted");
check((await visible("รอคนฝากชำระเงินก่อน")) && (await visible("฿30")) && !(await visible("รอคนฝากตอบ")), "คนฝากเลือกข้อเสนอ → งานเป็นของฉันในค่าหิ้ว ฿30 รอคนฝากจ่าย");

/* ---------- 2) คนฝากเลือกข้อเสนอ ---------- */
await go("/freelance/jobs?tab=campus-mine");
await shot("my-posts");
check((await visible("งานในมอที่รอคนรับ")) && (await visible("ส่งชีทเลกเชอร์")) && !(await visible("โพสต์หาฟรีแลนซ์ (")), "บอร์ดงานในมอ › ที่ฉันฝาก: เฉพาะงานในมอของฉันที่รอคนรับ ไม่ปนโพสต์ฟรีแลนซ์ (D-097)");
await go("/tasks/t-1002");
check(await visible("ข้อเสนอค่าหิ้ว (0)"), "หน้างานของคนฝาก: มีส่วนข้อเสนอค่าหิ้ว");
await btn(/จำลอง: มีคนเสนอค่าหิ้วเข้ามา/);
await wait(300);
await shot("requester-bid");
check((await visible("ข้อเสนอค่าหิ้ว (1)")) && (await visible("฿15")) && (await visible("รอคนรับงานเสนอค่าหิ้ว")), "งานที่ไม่ได้ตั้งราคา: มีคนเสนอค่าหิ้ว ฿15 เข้ามา พร้อมข้อความ");
await go("/freelance/jobs?tab=campus-mine");
check(await visible("1 ข้อเสนอ"), "ที่ฉันฝาก: บอกจำนวนข้อเสนอที่รอเลือก");
await go("/tasks/t-1002");
await btn(/เลือกข้อเสนอนี้ · ฿15/);
await dialog().getByRole("button", { name: "เลือกข้อเสนอนี้" }).click();
await wait(1000);
await shot("requester-picked");
check((await page.getByRole("link", { name: /ชำระเงิน \(DEMO\) · ฿15/ }).count()) === 1, "เลือกข้อเสนอ → ชำระเงินในราคาที่เสนอ ฿15");

const failed = checks.filter((c) => !c.ok);
console.log(`\nผ่าน ${checks.length - failed.length}/${checks.length} ข้อ`);
console.log(errors.length ? `พบ error ในคอนโซล ${errors.length} รายการ:\n${errors.slice(0, 8).join("\n")}` : "ไม่พบ error ในคอนโซล");
await browser.close();
process.exit(failed.length || errors.length ? 1 : 0);
