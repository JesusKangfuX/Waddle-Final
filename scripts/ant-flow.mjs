// เดิน flow ฝั่งคนรับงาน: บอร์ดขอยืมของ → เสนอค่ายืม → แชท → คนฝากยอมรับ (DEMO) → คนฝากจ่าย → เริ่มงาน → แจ้งส่งของ → คนฝากกดได้รับ → เงินเข้า → ห่านนักหิ้วกลายร่าง
// ใช้: node scripts/ant-flow.mjs   env: BASE_URL (ค่าเริ่มต้น http://localhost:3001), OUT (artifacts/flow-ant)
import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { freshStart, isNoise, slow, settleWait } from "./flow-start.mjs";

const base = process.env.BASE_URL ?? "http://localhost:3001";
const out = process.env.OUT ?? "artifacts/flow-ant";
mkdirSync(out, { recursive: true });

const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, locale: "th-TH", isMobile: true, hasTouch: true });
// ทดสอบนี้เช็กข้อความภาษาไทย → ตรึงภาษาไทยไว้ (ค่าเริ่มต้นของแอปเป็นอังกฤษตั้งแต่ D-111)
await page.addInitScript(() => { try { const k = "modhiw-prefs-v1"; const p = JSON.parse(localStorage.getItem(k) || "{}"); if (p.lang !== "en" && p.lang !== "th") { p.lang = "th"; localStorage.setItem(k, JSON.stringify(p)); } } catch {} });
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
page.on("console", (m) => m.type() === "error" && !isNoise(m.text(), m.location().url) && errors.push(/Failed to load resource/.test(m.text()) ? `${m.text()} · ${m.location().url}` : m.text()));
let n = 0;
const shot = async (name, full = false) => {
  n += 1;
  const f = `${out}/${String(n).padStart(2, "0")}-${name}.png`;
  await page.screenshot({ path: f, fullPage: full });
  console.log("✓", f);
};
const wait = settleWait(page);

await freshStart(page, base, { path: "/ant/board" });
await wait(900);
await page.getByRole("tab", { name: /ขอยืมของ/ }).click();
await wait(400);
await shot("ant-board", true);
await page.getByRole("button", { name: "เสนอค่ายืม" }).first().click();
await wait(600);
await page.locator("#of-price").fill("45");
await page.locator("#of-msg").fill("ว่างอยู่ เดินผ่านพอดีครับ");
await shot("offer-sheet");
await page.getByRole("button", { name: "ส่งข้อเสนอ" }).click();
await page.waitForURL(/\/chat\//, { timeout: 10000 });
await wait(900);
await page.locator("#chat-input").fill("โทรมาที่ 081-234-5678 ได้เลยครับ");
await wait(300);
await shot("chat-offer-contact-warning");
await page.locator("#chat-input").fill("");
await page.getByRole("button", { name: /คนฝากกดยอมรับ/ }).click();
await page.waitForURL(/\/ant\/jobs\//, { timeout: 10000 });
await wait(900);
await shot("ant-job-awaiting-payment", true);
// คนฝากต้องจ่ายก่อน คนรับงานจึงเริ่มงานได้
await page.getByRole("button", { name: /จำลอง: คนฝากชำระเงิน/ }).click();
await wait(700);
await page.getByRole("button", { name: /^เริ่มงาน$/ }).click();
await wait(700);
await shot("ant-in-progress", true);
await page.getByRole("button", { name: "สินค้าถึงแล้ว", exact: true }).click();
await wait(400);
await shot("ant-confirm-deliver");
await page.getByRole("dialog").getByRole("button", { name: "สินค้าถึงแล้ว", exact: true }).click();
await wait(700);
await shot("ant-delivered", true);
// ไม่มีรหัส: คนฝากกด "ได้รับของแล้ว" → เงินเข้ากระเป๋าคนรับงานทันที
await page.getByRole("button", { name: /จำลอง: คนฝากกดได้รับของแล้ว/ }).click();
await wait(700);
await shot("ant-evolution-start");
await wait(2400);
await shot("ant-evolution-done");

console.log(errors.length ? `\nพบ error ${errors.length} รายการ:\n${errors.slice(0, 8).join("\n")}` : "\nไม่พบ error ในคอนโซล");
await browser.close();
