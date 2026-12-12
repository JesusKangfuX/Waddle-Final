// ทดสอบแก้บัคระดับสำคัญ (D-131) ในโหมด mock เฉพาะส่วนที่แก้
// ใช้: BASE_URL=http://localhost:3001 NODE_PATH="$PWD/node_modules" node scripts/important-fixes-flow.mjs
import { chromium } from "@playwright/test";
import { supabaseStart, settleWait } from "./flow-start.mjs";
import { mkdirSync } from "node:fs";

const base = process.env.BASE_URL ?? "http://localhost:3001";
const out = process.env.OUT ?? "artifacts/flow-important-fixes";
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: "chrome" });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: "th-TH", timezoneId: "Asia/Bangkok", isMobile: true, hasTouch: true });
const page = await ctx.newPage();
await page.addInitScript(() => {
  try {
    const k = "modhiw-prefs-v1";
    const p = JSON.parse(localStorage.getItem(k) || "{}");
    if (p.lang !== "en" && p.lang !== "th") {
      p.lang = "th";
      localStorage.setItem(k, JSON.stringify(p));
    }
  } catch {}
});
const errors = [];
const checks = [];
page.on("pageerror", (e) => errors.push(String(e)));
page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
const wait = settleWait(page);
const check = (ok, label) => {
  checks.push({ ok, label });
  console.log(`${ok ? "✓" : "✗"} ${label}`);
};
let n = 0;
const shot = async (name) => {
  n += 1;
  await page.screenshot({ path: `${out}/${String(n).padStart(2, "0")}-${name}.png` });
};
const db = () => page.evaluate(() => JSON.parse(localStorage.getItem("modhiw-demo") || "{}"));
const setDb = (fn) => page.evaluate((src) => {
  const d = JSON.parse(localStorage.getItem("modhiw-demo") || "{}");
  new Function("d", src)(d);
  localStorage.setItem("modhiw-demo", JSON.stringify(d));
}, fn);

await supabaseStart(page, base);
await page.goto(`${base}/`, { waitUntil: "networkidle" });
await page.evaluate(() => localStorage.clear());
await page.reload({ waitUntil: "networkidle" });
await wait(800);

/* ---------- B-53: ปุ่มเลือกภาษาที่หน้าแรก/เข้าสู่ระบบ ---------- */
await page.goto(`${base}/welcome`, { waitUntil: "networkidle" });
await wait(400);
check((await page.getByRole("radio", { name: "English" }).count()) === 1, "หน้า welcome มีปุ่มเลือกภาษา");
await page.goto(`${base}/login`, { waitUntil: "networkidle" });
await wait(400);
check((await page.getByRole("radio", { name: "ไทย" }).count()) === 1, "หน้าเข้าสู่ระบบมีปุ่มเลือกภาษา");

/* ---------- B-42: เปิดหน้าโหมดรับงานตอนอยู่โหมดจ้าง ---------- */
await page.goto(`${base}/ant/jobs/t-3002`, { waitUntil: "networkidle" });
await wait(600);
check((await page.getByRole("heading", { name: "หน้านี้อยู่ในโหมดรับงาน" }).count()) >= 1, "โหมดจ้างเปิด /ant/jobs ไม่ได้ (บอกให้สลับโหมด)");
await shot("mode-mismatch");
await page.getByRole("button", { name: "สลับเป็นโหมดรับงาน" }).click();
await wait(1200);
check((await page.getByRole("heading", { name: "หน้านี้อยู่ในโหมดรับงาน" }).count()) === 0, "กดสลับโหมดแล้วเปิดหน้างานได้");
await page.goto(`${base}/settings`, { waitUntil: "networkidle" });
await wait(400);
await page.getByRole("radio", { name: /จ้าง\/ฝากงาน/ }).click();
await wait(800);
await page.goto(`${base}/notifications`, { waitUntil: "networkidle" });
await wait(500);
const hrefs = await page.locator("a[href]").evaluateAll((as) => as.map((a) => a.getAttribute("href")));
check(!hrefs.some((h) => /^\/ant(\/|$)/.test(h ?? "") && !(h ?? "").startsWith("/ant/services")), "แจ้งเตือนโหมดจ้างไม่มีของคนรับงาน");

/* ---------- B-68: ใส่เบอร์โทรเอง ---------- */
await page.goto(`${base}/settings`, { waitUntil: "networkidle" });
await wait(500);
await page.locator("#set-phone").fill("081-234-5678");
await page.locator("#set-phone").locator("xpath=ancestor::form").getByRole("button", { name: "บันทึก" }).click();
await wait(800);
check((await db()).me?.phone === "0812345678", "บันทึกเบอร์โทรแล้ว");
await shot("phone");

/* ---------- B-77: สร้างกิจกรรมย้อนหลังไม่ได้ ---------- */
await page.goto(`${base}/activities/new`, { waitUntil: "networkidle" });
await wait(500);
const min = await page.locator("#ac-date").getAttribute("min");
const today = new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);
check(min === today, `ช่องวันที่กิจกรรมเลือกย้อนหลังไม่ได้ (min=${min})`);

/* ---------- B-45: ร้านนักศึกษาปิดตามเวลา ---------- */
await setDb(`const s = d.stores.find((x) => x.id === "st-ploy-cookie"); const h = (new Date(Date.now() + 7*3600000).getUTCHours() + 3) % 24; s.openHours = String(h).padStart(2,"0") + ":00–" + String((h+1)%24).padStart(2,"0") + ":00 น."; s.isOpen = true;`);
await page.goto(`${base}/food/st-ploy-cookie`, { waitUntil: "networkidle" });
await wait(600);
const closedText = await page.getByText(/ปิดอยู่|ปิดแล้ว|เปิดวันนี้|เปิดพรุ่งนี้/).count();
check(closedText > 0, "ร้านนักศึกษานอกเวลาขึ้นว่าปิด");
await shot("shop-closed");
await setDb(`const s = d.stores.find((x) => x.id === "st-ploy-cookie"); s.openHours = "00:00–00:00 น.";`);

/* ---------- B-52: แนบรูปตอนแจ้งปัญหา → แอดมินเห็น ---------- */
await page.goto(`${base}/tasks/t-1005/dispute`, { waitUntil: "networkidle" });
await wait(600);
await page.getByRole("radio").first().check().catch(async () => page.getByRole("radio").first().click());
await page.locator("textarea").first().fill("ของที่ได้รับเสียหาย กล่องบุบทั้งด้าน");
const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");
await page.locator("#dispute-photo").setInputFiles({ name: "x.png", mimeType: "image/png", buffer: png });
await wait(800);
await page.getByRole("button", { name: /ส่ง/ }).last().click();
await wait(1200);
const t5 = (await db()).tasks.find((t) => t.id === "t-1005");
check(t5?.dispute?.photos?.length === 1, "ข้อพิพาทเก็บรูปหลักฐาน");
await page.goto(`${base}/admin/disputes/t-1005`, { waitUntil: "networkidle" });
await wait(600);
check((await page.getByRole("img", { name: "รูปหลักฐาน 1" }).count()) === 1, "หน้าแอดมินเห็นรูปหลักฐาน");
await shot("admin-evidence");

/* ---------- B-41 B-48: แอดมินแบ่งเงินงานตลาด หักค่าของก่อน ---------- */
await page.goto(`${base}/admin/disputes/t-1006`, { waitUntil: "networkidle" });
await wait(600);
await page.getByRole("button", { name: "แบ่งเงิน", exact: true }).click();
await wait(300);
await page.locator("#split-refund").fill("100");
await page.getByRole("dialog").getByRole("button", { name: "แบ่งเงิน" }).click();
await wait(1200);
const t6 = (await db()).tasks.find((t) => t.id === "t-1006");
check(/ผู้ขาย ฿250/.test(t6?.closedReason ?? "") && /คนรับงาน ฿15/.test(t6?.closedReason ?? ""), `แบ่งเงินตลาด: ผู้ขาย ฿250 · คนรับงานได้ค่าหิ้ว (${t6?.closedReason})`);
const msgs = (await db()).messages.filter((m) => m.threadId && m.threadId === t6?.threadId);
check(!msgs.some((m) => String(m.text).startsWith("คนฝากกด")), "ไม่มีข้อความ \"คนฝากกดได้รับของ\" ตอนแอดมินตัดสิน");
await shot("admin-split");

/* ---------- B-107: แอดมินนำประกาศออก ---------- */
await page.goto(`${base}/admin/listings`, { waitUntil: "networkidle" });
await wait(600);
const before = (await db()).listings.length;
await page.getByRole("button", { name: "นำออก" }).first().click();
await page.getByRole("dialog").getByRole("button", { name: "นำออก" }).click();
await wait(800);
check((await db()).listings.length === before - 1, "แอดมินนำประกาศออกได้");

/* ---------- B-02: หน้าตลาดภาษาอังกฤษไม่ล้นจอ ---------- */
await page.evaluate(() => {
  const k = "modhiw-prefs-v1";
  const p = JSON.parse(localStorage.getItem(k) || "{}");
  p.lang = "en";
  localStorage.setItem(k, JSON.stringify(p));
});
await page.goto(`${base}/market`, { waitUntil: "networkidle" });
await wait(1500);
const width = await page.evaluate(() => document.documentElement.scrollWidth);
check(width <= 391, `หน้าตลาดภาษาอังกฤษกว้างเท่าจอ (${width}px)`);
await shot("market-en");
await page.goto(`${base}/activities/new`, { waitUntil: "networkidle" });
await wait(1200);
const w2 = await page.evaluate(() => document.documentElement.scrollWidth);
check(w2 <= 391, `ฟอร์มสร้างกิจกรรมไม่ล้นจอ (${w2}px)`);

console.log(errors.length ? `console errors:\n${errors.join("\n")}` : "ไม่มี error ในคอนโซล");
const failed = checks.filter((c) => !c.ok).length;
console.log(`${checks.length - failed}/${checks.length} ผ่าน`);
await browser.close();
process.exit(failed ? 1 : 0);
