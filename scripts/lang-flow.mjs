// ทดสอบสลับภาษา ไทย ⇄ English ที่หน้า ตั้งค่า (D-110)
// - ค่าเริ่มต้นเป็นอังกฤษ (D-111) · กด English → ทั้งแอปเป็นอังกฤษ (ไม่เหลือข้อความไทยบนหน้าหลัก ๆ) · จำค่าไว้หลังโหลดใหม่
// - ข้อความที่เกิดตอนใช้งาน (toast, ผลค้นหาด้วยคำอังกฤษ) เป็นอังกฤษ · กลับเป็นไทยได้ · ไม่มี error / hydration error
// ใช้: node scripts/lang-flow.mjs   env: BASE_URL (ค่าเริ่มต้น http://localhost:3001), OUT (artifacts/flow-lang), CHANNEL (chrome)
import { chromium } from "@playwright/test";
import { supabaseStart, settleWait } from "./flow-start.mjs";
import { mkdirSync } from "node:fs";

const base = process.env.BASE_URL ?? "http://localhost:3001";
const out = process.env.OUT ?? "artifacts/flow-lang";
mkdirSync(out, { recursive: true });

const browser = await chromium.launch({ channel: process.env.CHANNEL ?? "chrome" });
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, locale: "th-TH", isMobile: true, hasTouch: true });
const errors = [];
const checks = [];
page.on("pageerror", (e) => errors.push(String(e)));
page.on("console", (m) => m.type() === "error" && !/Download the React DevTools/.test(m.text()) && errors.push(m.text()));
let n = 0;
const shot = async (name) => {
  n += 1;
  await page.screenshot({ path: `${out}/${String(n).padStart(2, "0")}-${name}.png`, fullPage: true });
};
const wait = settleWait(page);
const check = (ok, label) => {
  checks.push({ ok, label });
  console.log(`${ok ? "✓" : "✗"} ${label}`);
};
const go = async (path) => {
  await page.goto(`${base}${path}`, { waitUntil: "networkidle" });
  await wait(1200);
};
/** ข้อความไทยที่มองเห็นได้บนหน้า (ไม่นับชื่อภาษา "ไทย" ที่ตั้งใจไม่แปล) */
const thaiOnPage = () =>
  page.evaluate(() => {
    const TH = /[฀-฾เ-๿]/;
    const found = [];
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let t = w.nextNode(); t; t = w.nextNode()) {
      const p = t.parentElement;
      if (!p || !TH.test(t.nodeValue ?? "") || p.closest("[translate='no'],script,style,textarea")) continue;
      const r = p.getBoundingClientRect();
      if (!r.width && !r.height) continue;
      found.push((t.nodeValue ?? "").trim());
    }
    document.querySelectorAll("[placeholder],[aria-label]").forEach((el) => {
      for (const a of ["placeholder", "aria-label"]) {
        const v = el.getAttribute(a);
        if (v && TH.test(v) && !el.closest("[translate='no']")) found.push(`${a}=${v}`);
      }
    });
    return found;
  });
const lang = () => page.evaluate(() => document.documentElement.lang);

await supabaseStart(page, base);
await go("/settings");
await page.evaluate(() => localStorage.clear());
await page.reload({ waitUntil: "networkidle" });
await wait(1200);

// 1) ค่าเริ่มต้น = อังกฤษ (D-111) · กด ไทย → เป็นไทย
check((await lang()) === "en" && (await page.getByRole("radio", { name: "English" }).getAttribute("aria-checked")) === "true", "ค่าเริ่มต้นเป็นภาษาอังกฤษ (D-111)");
await shot("settings-en-default");
await page.getByRole("radio", { name: "ไทย" }).click();
await page.waitForLoadState("networkidle");
await wait(1200);
check((await lang()) === "th" && (await page.getByRole("heading", { name: "ตั้งค่า" }).count()) > 0, "กด ไทย → เป็นภาษาไทย");
await shot("settings-th");

// 2) กด English → ทั้งหน้าเป็นอังกฤษ
await page.getByRole("radio", { name: "English" }).click();
await page.waitForLoadState("networkidle");
await wait(1500);
check((await lang()) === "en", "กด English → <html lang=en>");
check((await page.evaluate(() => document.documentElement.getAttribute("data-i18n"))) === null, "หน้าไม่ถูกซ่อนค้าง (data-i18n ถูกลบหลังแปล)");
check((await page.getByRole("heading", { name: "Settings" }).count()) > 0, "หัวข้อหน้า = Settings");
check((await page.getByRole("radio", { name: "English" }).getAttribute("aria-checked")) === "true", "ปุ่ม English ถูกเลือก");
check((await page.title()).startsWith("Settings"), `แท็บเบราว์เซอร์เป็นอังกฤษ (${await page.title()})`);
let left = await thaiOnPage();
check(left.length === 0, `หน้า ตั้งค่า ไม่เหลือข้อความไทย${left.length ? `: ${left.slice(0, 5).join(" | ")}` : ""}`);
await shot("settings-en");

// 3) หน้าหลัก ๆ ไม่เหลือข้อความไทย (รวมข้อมูลเดโม)
for (const path of ["/", "/freelance", "/freelance/g-logo", "/tasks", "/tasks/t-1001", "/chat", "/chat/th-1", "/profile", "/market", "/food/st-padaeng", "/notifications"]) {
  await go(path);
  left = await thaiOnPage();
  check(left.length === 0, `${path} ไม่เหลือข้อความไทย${left.length ? ` (${left.length}): ${left.slice(0, 4).join(" | ")}` : ""}`);
}
await go("/");
await shot("home-en");
check((await page.getByRole("link", { name: "Home" }).count()) > 0, "เมนูล่างเป็นอังกฤษ (Home)");

// 4) จำค่าไว้หลังโหลดใหม่ + ระหว่างเปลี่ยนหน้าแบบไม่โหลดใหม่
await page.reload({ waitUntil: "networkidle" });
await wait(1200);
check((await lang()) === "en", "โหลดหน้าใหม่แล้วยังเป็นอังกฤษ");
await page.getByRole("link", { name: "Chat" }).first().click();
await page.waitForURL(/\/chat/, { timeout: 8000 });
await wait(1200);
left = await thaiOnPage();
check(left.length === 0, `เปลี่ยนหน้าในแอป (/chat) ยังเป็นอังกฤษ${left.length ? `: ${left.slice(0, 4).join(" | ")}` : ""}`);

// 5) ข้อความที่เกิดตอนใช้งาน: toast + ผลค้นหาด้วยคำอังกฤษ
await go("/settings");
await page.getByRole("button", { name: /Reset demo data/i }).click();
await page.getByRole("dialog").getByRole("button", { name: /Reset|Start over/i }).last().click();
// รอ toast ขึ้นจริง (บนฐานจริงรีเซ็ตใช้ ~2–3 วิ) · อ่านเฉพาะกล่อง toast — โครงโหลด (skeleton) ก็มี role=status
const toastBox = page.locator('div[role="status"][aria-live="polite"] > button').first();
await toastBox.waitFor({ state: "visible", timeout: 20000 }).catch(() => {});
const toastText = (await toastBox.innerText().catch(() => "")).trim();
check(toastText.length > 0 && !/[฀-฾เ-๿]/.test(toastText), `toast เป็นอังกฤษ ("${toastText}")`);
await go("/search?q=noodle");
const results = await page.getByRole("link").filter({ hasText: /noodle/i }).count();
check(results > 0, `ค้นหา "noodle" ด้วยคำอังกฤษเจอร้าน/เมนูก๋วยเตี๋ยว (${results} ลิงก์)`);
await shot("search-en");

// 6) กลับเป็นไทย
await go("/settings");
await page.getByRole("radio", { name: "ไทย" }).click();
await page.waitForLoadState("networkidle");
await wait(1200);
check((await lang()) === "th" && (await page.getByRole("heading", { name: "ตั้งค่า" }).count()) > 0, "กด ไทย → กลับเป็นภาษาไทย");
await shot("settings-back-th");

const failed = checks.filter((c) => !c.ok);
console.log(`\nผ่าน ${checks.length - failed.length}/${checks.length} ข้อ`);
console.log(errors.length ? `พบ error ในคอนโซล ${errors.length} รายการ:\n${errors.slice(0, 8).join("\n")}` : "ไม่พบ error ในคอนโซล");
await browser.close();
process.exit(failed.length || errors.length ? 1 : 0);
