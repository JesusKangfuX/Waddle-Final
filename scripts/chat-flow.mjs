// ทดสอบแชท (ปักหมุด ชื่อเล่น หัวโปรไฟล์ โทร อัดเสียง รวบข้อความแบบ IG) + แยกงาน "ใครก็รับได้" กับ "ขอยืมของ (เสนอราคา)"
// ใช้: node scripts/chat-flow.mjs   env: BASE_URL (ค่าเริ่มต้น http://localhost:3001), OUT (artifacts/flow-chat)
import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { freshStart, isNoise, slow } from "./flow-start.mjs";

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
const errors = [];
const checks = [];
page.on("pageerror", (e) => errors.push(String(e)));
page.on("console", (m) => m.type() === "error" && !isNoise(m.text()) && errors.push(m.text()));
let n = 0;
const shot = async (name, full = false) => {
  n += 1;
  const f = `${out}/${String(n).padStart(2, "0")}-${name}.png`;
  await page.screenshot({ path: f, fullPage: full });
  console.log("📸", f);
};
const wait = (ms) => page.waitForTimeout(slow(ms));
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
const pinnedSection = page.getByRole("region", { name: "ปักหมุดไว้" });
check((await pinnedSection.getByText("ต้น", { exact: true }).count()) > 0, "แชทที่ปักหมุดแสดงในส่วน ปักหมุดไว้");
check(await visible("นัท ลูกค้าประจำชาเย็น"), "แสดงชื่อเล่นที่ตั้งไว้แทนชื่อจริง");

// 2) ⋯ → ปักหมุด
await page.getByRole("button", { name: /ตัวเลือกแชทกับ แบงก์ เรื่อง ฝากเค้ก/ }).click();
await wait(400);
await shot("chat-options");
await page.getByRole("button", { name: /ปักหมุดแชทนี้/ }).click();
await wait(600);
check((await pinnedSection.getByText("แบงก์", { exact: true }).count()) > 0, "กด ⋯ → ปักหมุด แล้วแชทขึ้นไปอยู่ส่วนปักหมุด");

// 3) ⋯ → ตั้งชื่อเล่น (คำหยาบถูกบล็อก, ชื่อปกติบันทึกได้)
await page.getByRole("button", { name: /ตัวเลือกแชทกับ แบงก์ เรื่อง ฝากเค้ก/ }).click();
await wait(400);
await page.getByRole("button", { name: /ตั้งชื่อเล่น/ }).click();
await page.locator("#chat-nickname").fill("ไอ้ควาย");
await page.getByRole("button", { name: "บันทึก" }).click();
await wait(600);
check(!(await page.getByRole("button", { name: /ตัวเลือกแชทกับ ไอ้ควาย/ }).count()), "ชื่อเล่นที่เป็นคำหยาบถูกบล็อก");
await page.locator("#chat-nickname").fill("พี่แบงก์ เค้กวันเกิด");
await shot("chat-nickname");
await page.getByRole("button", { name: "บันทึก" }).click();
await wait(700);
check((await page.getByRole("button", { name: /ตัวเลือกแชทกับ พี่แบงก์ เค้กวันเกิด/ }).count()) > 0, "ตั้งชื่อเล่นแล้วรายการแชทแสดงชื่อเล่น");
await shot("chat-list-after", true);

// 4) ห้องแชท: หัวโปรไฟล์ + รวบข้อความต่อเนื่อง
await page.goto(`${base}/chat/th-1`, { waitUntil: "networkidle" });
await wait(900);
await shot("thread-grouped", true);
const log = page.getByRole("log");
const nameLabels = await log.locator("p", { hasText: /^ต้น$/ }).count();
const tonBubbles = await log.getByText(/ไข่ดาวไม่สุก|ถึงร้านแล้ว|เปลี่ยนเป็นไข่เจียว|ต่อคิวอยู่/).count();
check(tonBubbles === 4 && nameLabels === 2, `ข้อความต่อเนื่องรวบกลุ่ม: ต้นส่ง ${tonBubbles} ข้อความ แสดงชื่อ ${nameLabels} ครั้ง (ครั้งละกลุ่ม)`);
check((await page.getByRole("link", { name: /ดูโปรไฟล์ ต้น/ }).count()) > 0, "หัวแชทมีรูปโปรไฟล์และชื่อ กดดูโปรไฟล์ได้");

// 5) โทร: งานที่ชำระแล้วโทรได้ (DEMO)
await page.getByRole("button", { name: /โทรหา ต้น/ }).click();
await wait(400);
await shot("call-sheet");
check(await visible("08x-xxx-1123"), "งานที่จ่ายแล้วแสดงเบอร์ (ตัวอย่าง) และปุ่มโทร");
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
await page.getByRole("button", { name: /โทรหา เมย์/ }).click();
await wait(400);
await shot("call-blocked");
check(await visible("ยังโทรในห้องนี้ไม่ได้"), "ห้องตลาด/ประกาศโทรไม่ได้ (คุยในแชทแทน)");

// 8) ฝากงานทั่วไป: ตั้งค่าจ้างเอง → ขึ้นบอร์ดให้ใครก็รับได้ (ไม่ต้องรอเสนอราคา)
await page.goto(`${base}/request/new`, { waitUntil: "networkidle" });
await wait(700);
await shot("request-categories", true);
check(await visible("ใครว่างก็กดรับได้") && await visible("ให้คนเสนอราคา"), "หน้าเลือกหมวดแยก งานใครก็รับได้ กับ ขอยืมของ (เสนอราคา)");
await page.getByRole("button", { name: /ช่วยยกของ/ }).click();
await page.locator("#rq-title").fill("ช่วยยกตู้เย็นเล็กขึ้นหอชั้น 2");
await page.locator("#rq-budget").fill("60");
await page.locator("label[for=rq-ack]").click();
await shot("request-anyone-form", true);
await page.getByRole("button", { name: /โพสต์งาน/ }).click();
await page.waitForURL(/\/tasks\/t-/, { timeout: 15000 });
await wait(900);
await shot("anyone-job-open", true);
check(await visible("รอคนรับงาน"), "งานทั่วไปโพสต์แล้วอยู่สถานะ รอคนรับงาน (ใครก็รับได้)");

// 9) ทางลัดขอยืมจากหน้าฝากงาน → ฟอร์มขอยืม (เสนอราคา)
await page.goto(`${base}/`, { waitUntil: "networkidle" });
await wait(700);
await page.getByRole("navigation", { name: "บริการ" }).getByRole("link", { name: "ขอยืมของ", exact: true }).click();
await page.waitForURL(/category=borrow/, { timeout: 8000 });
await wait(700);
check(await visible("อยากยืมอะไร"), "ปุ่ม ขอยืมของ บนหน้าแรกเปิดฟอร์มประกาศขอยืมทันที");

// 10) ฝั่งมด: แท็บแรกคืองานรอคนรับ, แท็บขอยืมให้เสนอค่ายืม
await page.goto(`${base}/ant`, { waitUntil: "networkidle" });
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
