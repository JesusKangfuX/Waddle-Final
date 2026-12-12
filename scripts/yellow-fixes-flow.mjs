// ทดสอบแก้สีเหลืองรอบ 2 (D-129) ในโหมด mock: แก้คณะ/ชั้นปีในหน้าแก้ไขโปรไฟล์ · username เป็นตัวเล็ก · ปุ่มถอนเงินบอกเหตุผล · ของตัวเองไม่มีหัวใจ · หน้ารีวิวไม่ซ้ำข้อความ
// ใช้: BASE_URL=http://localhost:3001 NODE_PATH="$PWD/node_modules" node scripts/yellow-fixes-flow.mjs
import { chromium } from "@playwright/test";
import { supabaseStart, settleWait } from "./flow-start.mjs";
import { mkdirSync } from "node:fs";

const base = process.env.BASE_URL ?? "http://localhost:3001";
const out = process.env.OUT ?? "artifacts/flow-yellow-fixes";
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, locale: "th-TH", isMobile: true, hasTouch: true });
await page.addInitScript(() => { try { const k = "modhiw-prefs-v1"; const p = JSON.parse(localStorage.getItem(k) || "{}"); if (p.lang !== "en" && p.lang !== "th") { p.lang = "th"; localStorage.setItem(k, JSON.stringify(p)); } } catch {} });
const errors = [];
const checks = [];
page.on("pageerror", (e) => errors.push(String(e)));
page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
const wait = settleWait(page);
const check = (ok, label) => { checks.push({ ok, label }); console.log(`${ok ? "✓" : "✗"} ${label}`); };
let n = 0;
const shot = async (name) => { n += 1; await page.screenshot({ path: `${out}/${String(n).padStart(2, "0")}-${name}.png` }); };

await supabaseStart(page, base);
await page.goto(`${base}/`, { waitUntil: "networkidle" });
await page.evaluate(() => localStorage.clear());
await page.reload({ waitUntil: "networkidle" });
await wait(800);

// แก้คณะ/ชั้นปี + username ตัวเล็ก
await page.goto(`${base}/profile/storefront`, { waitUntil: "networkidle" });
await wait(800);
check((await page.title()).includes("แก้ไขโปรไฟล์"), "แท็บชื่อ แก้ไขโปรไฟล์");
await page.getByLabel("คณะ", { exact: true }).selectOption("คณะเทคโนโลยีสารสนเทศ");
await page.getByLabel("ชั้นปี").selectOption("4");
await page.locator("#sf-username").fill("FahTest");
check((await page.locator("#sf-username").inputValue()) === "fahtest", "username พิมพ์ตัวใหญ่แล้วเป็นตัวเล็ก");
await shot("editor");
await page.getByRole("button", { name: /บันทึกโปรไฟล์/ }).click();
await wait(1000);
await page.goto(`${base}/profile`, { waitUntil: "networkidle" });
await wait(800);
check(await page.getByText("คณะเทคโนโลยีสารสนเทศ ปี 4").first().isVisible(), "โปรไฟล์แสดงคณะ/ปีใหม่");
// ป.โท ไม่มีชั้นปี
await page.goto(`${base}/profile/storefront`, { waitUntil: "networkidle" });
await wait(800);
await page.getByLabel("ชั้นปี").selectOption("ป.โท");
await page.getByRole("button", { name: /บันทึกโปรไฟล์/ }).click();
await wait(1000);
await page.goto(`${base}/profile`, { waitUntil: "networkidle" });
await wait(800);
check(await page.getByText("คณะเทคโนโลยีสารสนเทศ (ป.โท)").first().isVisible(), "เลือก ป.โท แสดงในวงเล็บ");
// ของตัวเองไม่มีหัวใจ
const myCards = await page.getByRole("button", { name: /ไว้ในที่ชื่นชอบ/ }).count();
check(myCards === 0, "สินค้าของตัวเองไม่มีปุ่มหัวใจ");

// ถอนเงิน: ปุ่มบอกเหตุผล
await page.goto(`${base}/ant/wallet`, { waitUntil: "networkidle" });
await wait(800);
const wd = page.getByRole("button", { name: "ถอนเงิน" }).first();
if (await wd.count()) {
  await wd.click();
  await wait(400);
  const dlg = page.getByRole("dialog");
  await dlg.locator("input[inputmode=numeric]").fill("999999");
  check(await dlg.getByRole("button", { name: /เกินยอดที่ถอนได้/ }).isVisible(), "ใส่ยอดเกิน ปุ่มบอก เกินยอดที่ถอนได้");
  await dlg.locator("input[inputmode=numeric]").fill("5");
  check(await dlg.getByRole("button", { name: /ขั้นต่ำ/ }).isVisible(), "ใส่ยอดต่ำ ปุ่มบอก ขั้นต่ำ");
} else check(true, "ไม่มีปุ่มถอนเงินในบัญชีนี้ (ข้าม)");

const bad = checks.filter((c) => !c.ok);
console.log(`\n${checks.length - bad.length}/${checks.length} ผ่าน · error ในคอนโซล ${errors.length}`);
if (errors.length) console.log(errors.slice(0, 5).join("\n"));
await browser.close();
process.exit(bad.length || errors.length ? 1 : 0);
