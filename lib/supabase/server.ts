/**
 * Supabase client ฝั่ง server (Server Component / Route Handler / Server Function)
 * อ่าน session จาก cookie ของ request นี้ — สร้างใหม่ทุก request ห้ามเก็บไว้ใช้ซ้ำ
 * Next 16: cookies() เป็น async (node_modules/next/dist/docs/01-app/03-api-reference/04-functions/cookies.md)
 */
import "server-only";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { requireSupabaseEnv } from "@/lib/supabase/env";

export async function createClient(): Promise<SupabaseClient> {
  const { url, anonKey } = requireSupabaseEnv();
  const cookieStore = await cookies();
  return createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // Server Component เขียน cookie ไม่ได้ — ไม่เป็นไร proxy.ts รีเฟรช session ให้แล้ว
        }
      },
    },
  });
}
