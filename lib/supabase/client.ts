/**
 * Supabase client ฝั่ง browser — ใช้อ่านข้อมูล (RLS คุม) และ Realtime
 * การเขียนทุกอย่างผ่าน POST /api/rpc/<ชื่อ> (docs/BACKEND.md ข้อ 3) ไม่เขียนตารางตรงจากที่นี่
 * session เก็บใน cookie (proxy.ts รีเฟรชให้) จึงอ่าน session เดียวกันได้ทั้ง browser และ server
 */
import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { requireSupabaseEnv } from "@/lib/supabase/env";

let browserClient: SupabaseClient | null = null;

/** client เดียวต่อแท็บ (เรียกซ้ำได้) — throw ถ้ายังไม่ได้ตั้งค่า Supabase */
export function createClient(): SupabaseClient {
  if (browserClient) return browserClient;
  const { url, anonKey } = requireSupabaseEnv();
  browserClient = createBrowserClient(url, anonKey);
  return browserClient;
}
