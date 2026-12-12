// ทดสอบแก้บัคร้ายแรง (D-130) ในโหมด mock: ดับเบิลคลิกไม่ทำรายการซ้ำ (B-74) · คืนเงินเข้ากระเป๋าจริง (B-55) · จองห้องสมุดส่งวันที่เวลาไทย (B-111)
// ใช้: BASE_URL=http://localhost:3001 NODE_PATH="$PWD/node_modules" node scripts/critical-fixes-flow.mjs
import { chromium } from "@playwright/test";
import { supabaseStart, settleWait } from "./flow-start.mjs";
import { mkdirSync } from "node:fs";

const base = process.env.BASE_URL ?? "http://localhost:3001";
const out = process.env.OUT ?? "artifacts/flow-critical-fixes";
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, locale: "th-TH", timezoneId: "Asia/Bangkok", isMobile: true, hasTouch: true });
await page.addInitScript(() => { try { const k = "modhiw-prefs-v1"; const p = JSON.parse(localStorage.getItem(k) || "{}"); if (p.lang !== "en" && p.lang !== "th") { p.lang = "th"; localStorage.setItem(k, JSON.stringify(p)); } } catch {} });
const errors = [];
const checks = [];
page.on("pageerror", (e) => errors.push(String(e)));
page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
const wait = settleWait(page);
const check = (ok, label) => { checks.push({ ok, label }); console.log(`${ok ? "✓" : "✗"} ${label}`); };
let n = 0;
const shot = async (name) => { n += 1; await page.screenshot({ path: `${out}/${String(n).padStart(2, "0")}-${name}.png` }); };
const db = () => page.evaluate(() => JSON.parse(localStorage.getItem("modhiw-demo") || "{}"));

await supabaseStart(page, base);
await page.goto(`${base}/`, { waitUntil: "networkidle" });
await page.evaluate(() => localStorage.clear());
await page.reload({ waitUntil: "networkidle" });
await wait(800);

/* ---------- B-74: ดับเบิลคลิกปุ่มเติมเงิน = เติมครั้งเดียว ---------- */
await page.getByRole("button", { name: "เติมเงิน" }).first().click();
await wait(400);
const before = await db();
before.credit ??= Number(((await page.getByRole("dialog").innerText()).match(/ยอดคงเหลือ ฿([\d,]+)/)?.[1] ?? "NaN").replace(/,/g, ""));
const topBtn = page.getByRole("dialog").getByRole("button", { name: /^เติมเงิน ฿/ });
const amount = Number((await topBtn.innerText()).replace(/[^\d]/g, ""));
await topBtn.dblclick();
await wait(1200);
const after = await db();
const tops = (d) => (d.creditLog ?? []).filter((l) => String(l.label).startsWith("เติมเงินผ่าน")).length;
check(after.credit - before.credit === amount, `ดับเบิลคลิกเติมเงิน ฿${amount} = ยอดเพิ่ม ฿${amount} (ได้ ฿${after.credit - before.credit})`);
check(tops(after) - tops(before) === 1, "ประวัติเติมเงินเพิ่มบรรทัดเดียว");
await shot("topup-once");
await page.keyboard.press("Escape");

/* ---------- B-55: จ่ายจากกระเป๋าแล้วคนรับงานถอนตัว → เงินกลับเข้ากระเป๋า ---------- */
const c0 = (await db()).credit;
await page.goto(`${base}/checkout?task=t-1008`, { waitUntil: "networkidle" });
await wait(600);
await page.getByRole("button", { name: /^ชำระเงิน \(DEMO\)/ }).click();
await wait(1200);
const c1 = (await db()).credit;
check(c0 - c1 === 90, `จ่าย t-1008 จากกระเป๋า ฿90 (${c0} → ${c1})`);
await page.goto(`${base}/tasks/t-1008`, { waitUntil: "networkidle" });
await wait(600);
await page.getByRole("button", { name: "จำลอง: คนรับงานมีเหตุฉุกเฉิน ถอนตัว" }).click();
await wait(1200);
const d2 = await db();
check(d2.credit === c0, `คืนเงินแล้วยอดกระเป๋ากลับเป็น ฿${c0} (ได้ ฿${d2.credit})`);
check((d2.creditLog ?? []).some((l) => l.amount === 90 && String(l.label).includes("คืนเงิน")), "ประวัติกระเป๋ามีรายการคืนเงิน ฿90");
check((d2.notifications ?? []).some((x) => String(x.body ?? x.text ?? "").includes("คืนเข้ากระเป๋า Waddle")), "แจ้งเตือนบอกว่าคืนเข้ากระเป๋า");
await shot("refund-wallet");

/* ---------- B-111: จองห้องสมุด ส่งวันที่เป็นเวลาไทย ---------- */
await page.goto(`${base}/library`, { waitUntil: "networkidle" });
await wait(600);
await page.getByRole("checkbox").last().check();
await page.getByRole("button", { name: /^โพสต์งาน/ }).click();
await wait(1500);
const d3 = await db();
const lib = (d3.tasks ?? []).filter((t) => t.kind === "library" && t.library).sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))[0];
const tomorrow = new Date(Date.now() + 7 * 3600_000 + 24 * 3600_000).toISOString().slice(0, 10);
check(Boolean(lib) && String(lib.library.date) === `${tomorrow}T00:00:00+07:00`, `วันที่จองเป็นเวลาไทย (${lib?.library?.date})`);
await shot("library");

console.log(errors.length ? `console errors:\n${errors.join("\n")}` : "ไม่มี error ในคอนโซล");
const failed = checks.filter((c) => !c.ok).length;
console.log(`${checks.length - failed}/${checks.length} ผ่าน`);
await browser.close();
process.exit(failed || errors.length ? 1 : 0);
