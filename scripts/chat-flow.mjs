// ทดสอบแชท (ปักหมุด ชื่อเล่น หัวโปรไฟล์ โทร อัดเสียง รวบข้อความแบบ IG) + แยกงาน "ใครก็รับได้" กับ "ขอยืมของ (เสนอราคา)"
// ใช้: node scripts/chat-flow.mjs   env: BASE_URL (ค่าเริ่มต้น http://localhost:3001), OUT (artifacts/flow-chat)
import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { freshStart, isNoise, passModeGate, slow, settleWait } from "./flow-start.mjs";

const base = process.env.BASE_URL ?? "http://localhost:3001";
const out = process.env.OUT ?? "artifacts/flow-chat";
mkdirSync(out, { recursive: true });

// ไมค์ปลอมของ Chrome ให้ทดสอบอัดเสียงได้โดยไม่ต้องกดอนุญาต
const browser = await chromium.launch({ channel: "chrome", args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"] });
const page = await browser.newPage({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 1,
  locale: "th-TH",
  isMobile: true,
  hasTouch: true,
  permissions: ["microphone"],
});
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

await freshStart(page, base);
await wait(700);

// 1) รายการแชท: ปักหมุดอยู่บนสุด + ชื่อเล่นลูกค้าประจำ
await page.goto(`${base}/chat`, { waitUntil: "networkidle" });
await wait(800);
await shot("chat-list", true);
// ปักหมุดไม่ใช่หมวด — ลอยขึ้นบนสุดของรายการ (D-068)
// ลำดับปัจจุบัน: คนเดโม 4 คนขึ้นก่อน → แชทที่ปักหมุด → ที่เหลือ
const rows = page.getByRole("list", { name: "แชททั้งหมด" }).locator("li");
const pinFlags = await rows.evaluateAll((els) => els.map((el) => Boolean(el.querySelector('[aria-label="ปักหมุดไว้"]'))));
const lastPinned = pinFlags.lastIndexOf(true);
check(lastPinned >= 0 && pinFlags.slice(0, lastPinned).filter((x) => !x).length <= 4, "แชทที่ปักหมุดอยู่บนสุดของรายการ (ถัดจากคนเดโม)");
// แชทแยกหมวดเป็นตัวกรองด้านบน: ทั้งหมด · งานจ้าง/ฝากงาน · ข้อเสนอ · สอบถาม ...
const chatCats = page.getByRole("radiogroup", { name: "หมวดแชท" });
check(
  (await chatCats.getByRole("radio", { name: /ทั้งหมด/ }).getAttribute("aria-checked")) === "true" &&
    (await chatCats.getByRole("radio", { name: /ฝากงาน\/ฝากหิ้ว/ }).count()) === 1 &&
    (await chatCats.getByRole("radio", { name: /^ฟรีแลนซ์/ }).count()) === 1,
  "แชทแยกหมวด: ทั้งหมด · ฝากงาน/ฝากหิ้ว · ฟรีแลนซ์",
);
const allCount = await page.getByRole("list", { name: "แชททั้งหมด" }).locator("li").count();
await chatCats.getByRole("radio", { name: /ฝากงาน\/ฝากหิ้ว/ }).click();
await wait(300);
const hireList = page.getByRole("list", { name: "ฝากงาน/ฝากหิ้ว" });
const hireCount = await hireList.locator("li").count();
check(hireCount > 0 && hireCount < allCount, "เลือกหมวด → แสดงเฉพาะแชทในหมวดนั้น");
await chatCats.getByRole("radio", { name: /ทั้งหมด/ }).click();
await wait(300);
// แยกแชทตามโหมด (D-058): แชทงานที่ฉันรับ (ฝั่งผู้ให้บริการ) ไม่อยู่ในโหมดจ้าง/ฝากงาน
// B-138: ไม่ผูกกับชื่อในข้อมูลตัวอย่าง (mock/ฐานจริงชื่อไม่เหมือนกัน) → เทียบชุดห้องแชทของสองโหมดแทน
const threadHrefs = async () => (await page.locator('main a[href^="/chat/th"]').evaluateAll((as) => as.map((a) => a.getAttribute("href")))).filter(Boolean);
const hireThreads = await threadHrefs();
check(await visible("ในโหมดอื่น"), "โหมดจ้าง/ฝากงาน: บอกว่ามีข้อความใหม่ในโหมดอื่น");
// หน้าแชทแค่บอก ไม่มีปุ่มเปลี่ยนโหมด (D-102) — เปลี่ยนที่ ตั้งค่า ที่เดียว
check((await page.getByRole("link", { name: "เปลี่ยนโหมด" }).count()) === 0, "หน้าแชทไม่มีปุ่มเปลี่ยนโหมด");
await page.goto(`${base}/settings`, { waitUntil: "networkidle" });
await wait(500);
await page.getByRole("radio", { name: /รับงาน/ }).click();
await wait(400);
// D-126: สลับโหมดทันที ไม่มีหน้าต่างยืนยันแล้ว
await page.waitForURL(/\/ant$/, { timeout: 8000 });
await page.goto(`${base}/chat`, { waitUntil: "networkidle" });
await wait(700);
const antThreads = await threadHrefs();
check(
  antThreads.some((h) => !hireThreads.includes(h)) && (await page.getByRole("radio", { name: /ฝากงาน\/ฝากหิ้ว/ }).count()) === 0,
  "เปลี่ยนเป็นโหมดรับงานที่ ตั้งค่า: เห็นแชทงานที่รับ (ไม่อยู่ในโหมดจ้าง/ฝากงาน)",
);
await page.goto(`${base}/settings`, { waitUntil: "networkidle" });
await wait(500);
await page.getByRole("radio", { name: /จ้าง\/ฝากงาน/ }).click();
await wait(400);
await page.waitForURL(`${base}/`, { timeout: 8000 });
await page.goto(`${base}/chat`, { waitUntil: "networkidle" });
await wait(700);

// 2) กดค้าง/คลิกขวาที่แถวแชท → ปักหมุด (ไม่มีปุ่ม ⋯ บนแถวแล้ว · D-062) — ใช้แถวแรกที่ยังไม่ปักหมุด
const allRows = page.getByRole("list", { name: "แชททั้งหมด" }).locator("li");
const target = allRows.filter({ hasNot: page.getByLabel("ปักหมุดไว้") }).first();
const optBtn = target.getByRole("button", { name: /^ตัวเลือกแชทกับ / });
const optName = (await optBtn.getAttribute("aria-label")) ?? "";
const topic = optName.replace(/^ตัวเลือกแชทกับ .*? เรื่อง /, "");
check(
  await optBtn.evaluate((e) => {
    const st = getComputedStyle(e);
    return st.position === "absolute" && (st.clipPath !== "none" || st.clip.startsWith("rect(0"));
  }),
  "แถวแชทไม่มีปุ่ม ⋯ ให้เห็น (ซ่อนไว้สำหรับคีย์บอร์ด)",
);
const pinnedBefore = await allRows.filter({ has: page.getByLabel("ปักหมุดไว้") }).count();
await target.getByRole("link").dispatchEvent("contextmenu");
await wait(400);
await shot("chat-options");
await page.getByRole("button", { name: /ปักหมุดแชทนี้/ }).click();
await wait(600);
const byTopic = (t) => page.getByRole("button", { name: new RegExp(`^ตัวเลือกแชทกับ .* เรื่อง ${t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`) });
const pinnedRows = allRows.filter({ has: page.getByLabel("ปักหมุดไว้") });
check((await pinnedRows.count()) === pinnedBefore + 1 && (await pinnedRows.filter({ has: byTopic(topic) }).count()) === 1, `คลิกขวา → ปักหมุด แล้ว "${topic}" ขึ้นไปอยู่กลุ่มบนสุด`);

// 3) ตัวเลือก (ผ่านคีย์บอร์ด) → ตั้งชื่อเล่น (คำหยาบถูกบล็อก, ชื่อปกติบันทึกได้)
await byTopic(topic).first().focus();
await page.keyboard.press("Enter");
await wait(400);
await page.getByRole("button", { name: /ตั้งชื่อเล่น/ }).click();
await page.locator("#chat-nickname").fill("ไอ้ควาย");
await page.getByRole("button", { name: "บันทึก" }).click();
await wait(600);
check(!(await page.getByRole("button", { name: /ตัวเลือกแชทกับ ไอ้ควาย/ }).count()), "ชื่อเล่นที่เป็นคำหยาบถูกบล็อก");
await page.locator("#chat-nickname").fill("เพื่อนร่วมงานประจำ");
await shot("chat-nickname");
await page.getByRole("button", { name: "บันทึก" }).click();
await wait(700);
check((await page.getByRole("button", { name: /ตัวเลือกแชทกับ เพื่อนร่วมงานประจำ/ }).count()) > 0, "ตั้งชื่อเล่นแล้วรายการแชทแสดงชื่อเล่น");
await shot("chat-list-after", true);

// 4) ห้องแชท: หัวโปรไฟล์ + รวบข้อความต่อเนื่อง (ชื่ออีกฝ่ายอ่านจากหัวแชท)
await page.goto(`${base}/chat/th-1`, { waitUntil: "networkidle" });
await wait(900);
await shot("thread-grouped", true);
const other = ((await page.getByRole("link", { name: /^ดูโปรไฟล์ / }).first().getAttribute("aria-label")) ?? "").replace(/^ดูโปรไฟล์ /, "");
const log = page.getByRole("log");
const esc = other.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const nameLabels = await log.locator("p", { hasText: new RegExp(`^${esc}$`) }).count();
const otherBubbles = await log.getByText(/ไข่ดาวไม่สุก|ถึงร้านแล้ว|เปลี่ยนเป็นไข่เจียว|ต่อคิวอยู่/).count();
check(other !== "" && otherBubbles === 4 && nameLabels === 2, `ข้อความต่อเนื่องรวบกลุ่ม: ${other} ส่ง ${otherBubbles} ข้อความ แสดงชื่อ ${nameLabels} ครั้ง (ครั้งละกลุ่ม)`);
check(other !== "", "หัวแชทมีรูปโปรไฟล์และชื่อ กดดูโปรไฟล์ได้");

// 5) โทร: งานที่ชำระแล้วโทรได้ (DEMO)
await page.getByRole("button", { name: /^โทรหา / }).first().click();
await wait(400);
await shot("call-sheet");
check(await visible("08x-xxx-"), "งานที่จ่ายแล้วแสดงเบอร์ (ตัวอย่าง) และปุ่มโทร");
await page.getByRole("button", { name: /โทรออก \(DEMO\)/ }).click();
await wait(400);

// 6) อัดเสียง → ส่ง → มีบับเบิลเสียง
await page.getByRole("button", { name: "อัดข้อความเสียง" }).click();
await page.waitForTimeout(2300); // ความยาวเสียงต้องคงที่ 2-3 วิ (ไม่ใช้ slow)
await shot("recording");
check(await visible("กำลังอัดเสียง"), "กดไมค์แล้วขึ้นแถบกำลังอัดเสียง");
await page.getByRole("button", { name: "ส่งข้อความเสียง" }).click();
await wait(1200);
const voiceBtn = page.getByRole("button", { name: /เล่นข้อความเสียง 0:0[2-3]/ });
await voiceBtn.first().waitFor({ timeout: 10000 }).catch(() => undefined);
check((await voiceBtn.count()) > 0, "ส่งข้อความเสียงแล้วมีบับเบิลเสียงพร้อมความยาว");
await voiceBtn.first().click();
await wait(500);
check((await page.getByRole("button", { name: /หยุดข้อความเสียง/ }).count()) > 0, "กดเล่นข้อความเสียงได้จริง");
await shot("voice-sent", true);

// 7) ห้องตลาด (ไม่ผูกงาน) โทรไม่ได้
await page.goto(`${base}/chat/th-2`, { waitUntil: "networkidle" });
await wait(700);
await page.getByRole("button", { name: /^โทรหา / }).first().click();
await wait(400);
await shot("call-blocked");
check(await visible("ยังโทรในห้องนี้ไม่ได้"), "ห้องตลาด/ประกาศโทรไม่ได้ (คุยในแชทแทน)");

// 8) ฝากงานทั่วไป (ช่วยยกของ): คนฝากตั้งค่าหิ้วเอง ใครว่างก็กดรับ (ระบบเสนอราคาถอดแล้ว · D-131) → ขึ้นบอร์ดรอคนรับ
await page.goto(`${base}/request/new`, { waitUntil: "networkidle" });
await wait(700);
await shot("request-categories", true);
await page.getByRole("button", { name: /ช่วยยกของ/ }).click();
await wait(500);
const title = page.locator("#rq-title");
if (await title.count()) await title.fill("ช่วยยกตู้เย็นเล็กขึ้นหอชั้น 2");
await page.locator("label[for=rq-ack]").click().catch(() => undefined);
await shot("request-anyone-form", true);
await page.getByRole("button", { name: /โพสต์งาน/ }).click();
await page.waitForURL(/\/tasks\/t-/, { timeout: 15000 });
await wait(900);
await shot("anyone-job-open", true);
check(await visible("รอคนรับงาน"), "งานช่วยยกของโพสต์แล้ว ขึ้นบอร์ดรอคนรับงาน");

// 9) ขอยืมของจากหน้าฝาก → ฟอร์มขอยืม (เสนอราคา)
await page.goto(`${base}/request/new`, { waitUntil: "networkidle" });
await wait(700);
await page.getByRole("button", { name: /ขอยืมของ/ }).click();
await wait(500);
check(await visible("อยากยืมอะไร"), "เลือกขอยืมของจากหน้าฝากแล้วเปิดฟอร์มประกาศขอยืม");

// 10) ฝั่งคนรับงาน: บอร์ดงานในมอมีแท็บขอยืมให้เสนอค่ายืม
await page.goto(`${base}/ant/board`, { waitUntil: "networkidle" });
await passModeGate(page);
await wait(800);
await page.getByRole("tab", { name: /ขอยืมของ/ }).click();
await wait(500);
await shot("ant-borrow-board", true);
check((await page.getByRole("button", { name: "เสนอค่ายืม" }).count()) >= 2, "บอร์ดขอยืมมีประกาศให้เสนอค่ายืม");

const failed = checks.filter((c) => !c.ok);
console.log(`\nผ่าน ${checks.length - failed.length}/${checks.length} ข้อ`);
console.log(errors.length ? `พบ error ในคอนโซล ${errors.length} รายการ:\n${errors.slice(0, 8).join("\n")}` : "ไม่พบ error ในคอนโซล");
await browser.close();
process.exit(failed.length || errors.length ? 1 : 0);
