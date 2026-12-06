/**
 * Supabase client สิทธิ์ service role — ข้าม RLS ทั้งหมด ใช้เฉพาะฝั่ง server เท่านั้น
 * (เรียกฟังก์ชันเขียนข้อมูลใน /api/rpc และบันทึก moderation_log)
 * import "server-only" กันไม่ให้ไฟล์นี้หลุดไปอยู่ใน bundle ของ browser
 */
import "server-only";
import { createClient as createSupabaseClient, type SupabaseClient } from "@supabase/supabase-js";
import { SUPABASE_URL, isSupabaseConfigured } from "@/lib/supabase/env";

/** รองรับทั้ง service role key (เดิม) และ secret key (sb_secret_…) */
function serviceKey() {
  return (process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY || "").trim();
}

export function isAdminConfigured(): boolean {
  return isSupabaseConfigured() && Boolean(serviceKey());
}

let adminClient: SupabaseClient | null = null;

/** client ใช้ร่วมได้ทั้ง process (ไม่มี session ของผู้ใช้อยู่ในนั้น) */
export function createAdminClient(): SupabaseClient {
  if (adminClient) return adminClient;
  const key = serviceKey();
  if (!isSupabaseConfigured() || !key) throw new Error("ยังไม่ได้ตั้ง NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY");
  adminClient = createSupabaseClient(SUPABASE_URL, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  return adminClient;
}
