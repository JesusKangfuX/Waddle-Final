// จุดเริ่มของ flow ทดสอบ (scripts/*-flow.mjs) ให้รันได้ทั้งโหมด mock และ supabase
//   mock      ล้าง localStorage = ข้อมูลเดโมตั้งต้น (เหมือนเดิม)
//   supabase  รีเซ็ตข้อมูลเดโมบนฐานจริง (demo_reset) + ล้าง cookie/localStorage แล้วล็อกอินผ่านหน้า /login
//             ต้องรัน dev server ด้วย NEXT_PUBLIC_DATA_SOURCE=supabase และ ALLOW_DEMO_RPC=true
// เลือกโหมดด้วย FLOW_DATA_SOURCE=supabase หรือ NEXT_PUBLIC_DATA_SOURCE ใน .env.local
import { mkdirSync } from "node:fs";
import { basename } from "node:path";
import { dataSource, resetDemoData } from "./supabase-demo.mjs";

export { dataSource };
export const isSupabase = dataSource === "supabase";

/** เวลารอแบบตายตัวใน flow: โหมด supabase ทุกการเขียนวิ่งผ่านเซิร์ฟเวอร์ไปฐานที่สิงคโปร์ จึงรอนานขึ้น 2.5 เท่า */
export const slow = (ms) => (isSupabase ? Math.round(ms * 2.5) : ms);

/**
 * ข้อความ error ในคอนโซลที่ไม่นับเป็นความผิดพลาด (โหมด supabase เท่านั้น) — Chrome พิมพ์ "Failed to load resource …" เอง
 * แม้หน้าแอปจัดการแล้ว:
 *   422 = โพสต์ถูกคัดกรอง (หน้าแอปแสดงเหตุผลให้ผู้ใช้แล้ว)
 *   403 จาก /auth/v1/verify = flow ตั้งใจกรอกรหัสยืนยันผิด (หน้าแอปบอกว่ารหัสไม่ถูกต้อง)
 * url = m.location().url ของข้อความคอนโซล (ไฟล์/คำขอที่ล้ม)
 */
export const isNoise = (text, url = "") =>
  isSupabase && (/status of 422/.test(text) || (/status of 403/.test(text) && /\/auth\/v1\/verify/.test(url)));

/** id ผู้ใช้ใน mock → uuid ในฐานจริง (ตรงกับหัวไฟล์ supabase/seed.sql) */
const USER_UUID = {
  "u-me": 1, "u-ton": 2, "u-may": 3, "u-bank": 4, "u-ploy": 5, "u-nut": 6, "u-mew": 7, "u-pun": 8, "u-june": 9, "u-admin": 10,
  "u-x1": 11, "u-x2": 12, "u-x3": 13, "u-x4": 14, "u-x7": 17, "u-x8": 18, "u-x9": 19,
};
export const uid = (mockId) => {
  if (!isSupabase) return mockId;
  const n = USER_UUID[mockId];
  if (!n) throw new Error(`ไม่รู้จัก id ผู้ใช้ ${mockId}`);
  return `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
};

/**
 * ตัวรอของ flow: โหมด mock = รอตามเวลาเดิม · โหมด supabase = รอตามเวลาเดิม แล้วรอจนคำขอไปเซิร์ฟเวอร์/ฐานจริงจบหมด
 * (การเขียนวิ่งผ่าน /api/rpc ไปฐานที่สิงคโปร์ แล้วหน้าจอดึงข้อมูลใหม่ — เวลาคงที่ของ mock ไม่พอ)
 */
export function settleWait(page) {
  if (!isSupabase) return (ms) => page.waitForTimeout(ms);
  const inflight = new Set();
  const tracked = (r) => /\/api\/rpc\/|\/api\/auth\/|\/rest\/v1\/|\/auth\/v1\/|\/storage\/v1\//.test(r.url());
  page.on("request", (r) => {
    if (tracked(r)) inflight.add(r);
  });
  const done = (r) => inflight.delete(r);
  page.on("requestfinished", done);
  page.on("requestfailed", done);
  // รอทั้ง "เวลาเดิมของ mock" และ "จนคำขอจบ" ซ้อนกัน (ไม่ต่อท้ายกัน) — toast อยู่บนจอแค่ ~2.6 วิ
  return async (ms) => {
    const start = Date.now();
    const until = start + Math.max(ms, 20000);
    let quietSince = 0;
    while (Date.now() < until) {
      if (inflight.size === 0) {
        if (!quietSince) quietSince = Date.now();
        if (Date.now() - start >= ms && Date.now() - quietSince >= 300) break;
      } else quietSince = 0;
      await page.waitForTimeout(50);
    }
  };
}

/**
 * flow ที่ล้มกลางทาง (exception ไม่มีใครจับ) → ถ่ายหน้าจอตอนนั้นไว้ที่ artifacts/fail-<ชื่อสคริปต์>.png
 * พร้อม URL แล้วจบด้วย exit 1 เหมือนเดิม (run-flows.mjs รวบภาพเหล่านี้ไว้ให้ดู)
 */
let crashHooked = false;
function shootOnCrash(page) {
  if (crashHooked) return;
  crashHooked = true;
  const name = basename(process.argv[1] ?? "flow").replace(/\.m?js$/, "");
  const onCrash = async (err) => {
    console.error(err instanceof Error ? (err.stack ?? err.message) : err);
    try {
      console.error(`URL ตอนล้ม: ${page.url()}`);
      mkdirSync("artifacts", { recursive: true });
      await page.screenshot({ path: `artifacts/fail-${name}.png`, fullPage: true, timeout: 10000 });
      console.error(`ภาพตอนล้ม: artifacts/fail-${name}.png`);
    } catch {
      /* หน้าปิดไปแล้ว */
    }
    process.exit(1);
  };
  process.on("uncaughtException", onCrash);
  process.on("unhandledRejection", onCrash);
}

/** ล็อกอินเป็นบัญชีตัวอย่างผ่านหน้า /dev/demo-login (โหมด supabase · ALLOW_DEMO_RPC=true) แล้วรอกลับหน้าแรก */
export async function loginAs(page, base, persona = "kmutt") {
  const home = persona === "ant" ? "/ant" : persona === "admin" ? "/admin" : "/";
  for (let attempt = 1; ; attempt++) {
    await page.goto(`${base}/dev/demo-login`, { waitUntil: "networkidle" });
    await page.locator(`[data-demo-persona="${persona}"]`).click();
    try {
      await page.waitForURL((u) => new URL(u).pathname === home, { timeout: 30000 });
      break;
    } catch (e) {
      // เน็ตสะดุดตอนขอ session (generateLink: fetch failed) → ลองใหม่ได้อีก 2 ครั้ง
      if (attempt >= 3) throw e;
      console.log(`… เข้าบัญชีตัวอย่างไม่สำเร็จ ลองใหม่ (${attempt}/3)`);
    }
  }
  await page.waitForLoadState("networkidle");
}

/**
 * flow ของ frontend (เขียนไว้สำหรับโหมด mock): เรียกก่อน localStorage.clear() ตัวแรกของสคริปต์
 *   mock      ไม่ทำอะไร (สคริปต์ล้าง localStorage เอง = ข้อมูลตั้งต้น · ฟ้าล็อกอินอยู่)
 *   supabase  รีเซ็ตข้อมูลเดโมบนฐานจริง → ล้าง cookie → ล็อกอินเป็นฟ้า (เหมือนผู้ใช้ตั้งต้นของ mock)
 *             localStorage ที่สคริปต์ล้างต่อจากนี้ = ส่วนฟรีแลนซ์/การเงินที่ยังอยู่บน mock ในเบราว์เซอร์
 */
export async function supabaseStart(page, base, persona = "kmutt") {
  shootOnCrash(page);
  if (!isSupabase) return;
  await resetDemoData();
  await page.context().clearCookies();
  await loginAs(page, base, persona);
}

/**
 * เริ่ม flow จากข้อมูลเดโมตั้งต้น
 * @param persona บัญชีที่ล็อกอินไว้ก่อนเริ่ม (ค่าเริ่มต้น kmutt = ฟ้า เหมือนผู้ใช้ตั้งต้นของ mock) · null = ยังไม่ล็อกอิน (โหมด supabase)
 * @param path หน้าที่เปิดหลังเตรียมเสร็จ
 */
export async function freshStart(page, base, { persona = "kmutt", path = "/" } = {}) {
  shootOnCrash(page);
  if (!isSupabase) {
    await page.goto(`${base}/`, { waitUntil: "networkidle" });
    await page.evaluate(() => localStorage.clear());
    if (path === "/") await page.reload({ waitUntil: "networkidle" });
    else await page.goto(`${base}${path}`, { waitUntil: "networkidle" });
    await passModeGate(page);
    return;
  }
  await resetDemoData();
  await page.context().clearCookies();
  await page.goto(`${base}/login`, { waitUntil: "networkidle" });
  await page.evaluate(() => localStorage.clear());
  if (persona) await loginAs(page, base, persona);
  if (path !== "/" || !persona) await page.goto(`${base}${path}`, { waitUntil: "networkidle" });
  await passModeGate(page);
}

/**
 * B-13: หน้าฝั่งรับงาน/ร้านค้าเปิดได้เฉพาะโหมดนั้น (หน้า "หน้านี้อยู่ในโหมด…" + ปุ่มสลับ)
 * flow เปิดหน้าเหล่านี้ตรง ๆ → กดสลับโหมดให้ก่อน (ใช้ซ้ำได้หลัง page.goto ใน flow)
 */
export async function passModeGate(page) {
  const sw = page.getByRole("button", { name: /^สลับเป็นโหมด/ });
  if (await sw.first().isVisible().catch(() => false)) {
    await sw.first().click();
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(400);
  }
}

/** B-13: หน้าแนะนำแอปตอนเข้าครั้งแรก (สไลด์ "สั่ง · ฝาก · จ้าง" + ปุ่ม "ข้าม") → กดข้ามถ้ามี */
export async function skipIntro(page) {
  const skip = page.getByRole("button", { name: "ข้าม", exact: true });
  if (await skip.first().isVisible().catch(() => false)) {
    await skip.first().click();
    await page.waitForTimeout(400);
  }
}
