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

/** ปุ่มบนหน้า /login ของแต่ละบัญชีตัวอย่าง (ฝั่ง supabase: kmutt = ฟ้า, external = ผู้ใช้ตัวอย่าง x9) */
const LOGIN_BUTTON = { kmutt: "เข้าด้วยอีเมล @kmutt.ac.th", external: "Facebook" };

/** ล็อกอินผ่านหน้า /login (ติ๊กยอมรับกฎ → กดปุ่ม) แล้วรอกลับหน้าแรก */
export async function loginAs(page, base, persona = "kmutt") {
  await page.goto(`${base}/login`, { waitUntil: "networkidle" });
  await page.locator("#login-ack").click();
  await page.getByRole("button", { name: LOGIN_BUTTON[persona] }).click();
  await page.waitForURL(`${base}/`, { timeout: 20000 });
  await page.waitForLoadState("networkidle");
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
    return;
  }
  await resetDemoData();
  await page.context().clearCookies();
  await page.goto(`${base}/login`, { waitUntil: "networkidle" });
  await page.evaluate(() => localStorage.clear());
  if (persona) await loginAs(page, base, persona);
  if (path !== "/" || !persona) await page.goto(`${base}${path}`, { waitUntil: "networkidle" });
}
