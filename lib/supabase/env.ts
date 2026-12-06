/**
 * ค่าตั้ง Supabase ที่ใช้ได้ทั้ง browser และ server (ดู docs/BACKEND.md ข้อ 2)
 *
 * ต้องอ้าง process.env.NEXT_PUBLIC_* ตรง ๆ แบบนี้ Next จึงฝังค่าลง bundle ของ browser ตอน build
 * ไม่มีค่า = แอปทำงานแบบ mock เหมือนเดิม (proxy/route ต้องไม่พัง)
 * service role key อ่านเฉพาะใน lib/supabase/admin.ts (server-only) เท่านั้น
 */

const url = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").trim();
/** รองรับทั้งชื่อใหม่ (publishable key) และชื่อเดิม (anon key) */
const anonKey = (process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "").trim();

export const SUPABASE_URL = url;
export const SUPABASE_ANON_KEY = anonKey;

function validUrl(value: string) {
  try {
    const u = new URL(value);
    return u.protocol === "https:" || u.protocol === "http:";
  } catch {
    return false;
  }
}

/** มี URL + anon key ที่ใช้ได้ = เปิดใช้ Supabase */
export function isSupabaseConfigured(): boolean {
  return Boolean(anonKey) && validUrl(url);
}

/** คืนค่าตั้ง หรือ throw พร้อมบอกว่าขาดอะไร (ใช้ก่อนสร้าง client) */
export function requireSupabaseEnv(): { url: string; anonKey: string } {
  if (!url) throw new Error("ยังไม่ได้ตั้ง NEXT_PUBLIC_SUPABASE_URL");
  if (!validUrl(url)) throw new Error("NEXT_PUBLIC_SUPABASE_URL ต้องเป็น URL เช่น https://xxxx.supabase.co");
  if (!anonKey) throw new Error("ยังไม่ได้ตั้ง NEXT_PUBLIC_SUPABASE_ANON_KEY (หรือ NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY)");
  return { url, anonKey };
}

export type DataSourceMode = "mock" | "supabase";

/**
 * แหล่งข้อมูลที่หน้าจอใช้: NEXT_PUBLIC_DATA_SOURCE=supabase และตั้งค่า Supabase ครบ → "supabase"
 * นอกนั้น "mock" (ค่าเริ่มต้น)
 */
export function dataSourceMode(): DataSourceMode {
  const wanted = (process.env.NEXT_PUBLIC_DATA_SOURCE ?? "").trim().toLowerCase();
  return wanted === "supabase" && isSupabaseConfigured() ? "supabase" : "mock";
}
