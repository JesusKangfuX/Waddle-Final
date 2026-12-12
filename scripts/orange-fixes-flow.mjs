// ทดสอบแก้สีส้มรอบ 2 (D-128) ในโหมด mock: โฆษณาปิดได้/กันรับซ้ำ · หน้าแอดมินไม่มีโน้ตนักพัฒนา สถานะภาษาไทย รายงานเป็นชื่อ · หน้าตั้งค่า/หน้ารับงานไม่โชว์ค่าว่างระหว่างโหลด
// ใช้: BASE_URL=http://localhost:3001 NODE_PATH="$PWD/node_modules" node scripts/orange-fixes-flow.mjs
import { chromium } from "@playwright/test";
import { supabaseStart, settleWait } from "./flow-start.mjs";
import { mkdirSync } from "node:fs";

const base = process.env.BASE_URL ?? "http://localhost:3001";
const out = process.env.OUT ?? "artifacts/flow-orange-fixes";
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
const adsCount = async () => Number((await page.locator("main").innerText()).match(/ดูโฆษณา \((\d)\/5\)/)?.[1] ?? -1);

await supabaseStart(page, base);
await page.goto(`${base}/`, { waitUntil: "networkidle" });
await page.evaluate(() => localStorage.clear());
await page.reload({ waitUntil: "networkidle" });
await wait(800);

// โฆษณา: ปิดได้ก่อนดูจบ (ไม่ได้เหรียญ) · ดูจบรับได้ครั้งเดียว
await page.goto(`${base}/rewards`, { waitUntil: "networkidle" });
await wait(800);
const before = await adsCount();
await page.getByRole("button", { name: "ดูเลย" }).click();
await wait(300);
const dlg = page.getByRole("dialog");
check(await dlg.getByRole("button", { name: "ปิด" }).isEnabled(), "โฆษณามีปุ่มปิดที่กดได้ทันที");
await dlg.getByRole("button", { name: "ปิด" }).click();
await wait(400);
check((await page.getByRole("dialog").count()) === 0 && (await adsCount()) === before, "ปิดก่อนดูจบ = ไม่ได้เหรียญ");
await page.getByRole("button", { name: "ดูเลย" }).click();
await wait(5600);
const claim = page.getByRole("dialog").getByRole("button", { name: /^รับ \d+ เหรียญ/ });
await claim.dblclick();
await wait(800);
check((await adsCount()) === before + 1, "ดับเบิลคลิกรับเหรียญ = นับครั้งเดียว");
check((await page.getByRole("dialog").count()) === 0, "รับแล้วหน้าต่างปิด");

// แอดมิน
await page.goto(`${base}/admin/users`, { waitUntil: "networkidle" });
await wait(600);
const usersText = await page.locator("main").innerText();
check(!/เฟส 6|Azure/.test(usersText), "หน้าผู้ใช้ไม่มีโน้ตนักพัฒนา");
check(!/0\.0\s*ดาว/.test(usersText), "คนที่ยังไม่มีรีวิวไม่ขึ้น 0.0 ดาว");
await page.goto(`${base}/admin/listings`, { waitUntil: "networkidle" });
await wait(600);
const lText = await page.locator("main").innerText();
check(!/available|reserved|sold\b|open\b|resolved|เฟส 6/.test(lText), "หน้าประกาศใช้สถานะภาษาไทย ไม่มีโน้ตนักพัฒนา");
await page.goto(`${base}/admin/requests`, { waitUntil: "networkidle" });
await wait(600);
check(!(await page.locator("main").innerText()).includes("lib/moderation.ts"), "หน้าคัดกรองไม่มีชื่อไฟล์โค้ด");
await page.goto(`${base}/admin/reports`, { waitUntil: "networkidle" });
await wait(600);
const rText = await page.locator("main").innerText();
check(!/(user|listing|task):[\w-]{6,}/.test(rText), "รายงานไม่โชว์ id ดิบ");
await shot("reports");

// หน้าตั้งค่า + หน้าโหมดรับงาน โหลดเสร็จแล้วครบ
await page.goto(`${base}/settings`, { waitUntil: "networkidle" });
await wait(600);
check(await page.getByText("โหมดใช้งาน").isVisible(), "หน้าตั้งค่ามีปุ่มโหมดหลังโหลด");
check((await page.locator('[aria-label="กำลังโหลดบัญชี"]').count()) === 0, "โครงหน้าระหว่างโหลดหายไปแล้ว");

const bad = checks.filter((c) => !c.ok);
console.log(`\n${checks.length - bad.length}/${checks.length} ผ่าน · error ในคอนโซล ${errors.length}`);
if (errors.length) console.log(errors.slice(0, 5).join("\n"));
await browser.close();
process.exit(bad.length || errors.length ? 1 : 0);
