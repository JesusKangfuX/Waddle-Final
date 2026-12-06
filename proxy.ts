/**
 * รีเฟรช session ของ Supabase ทุก request (Next 16 เปลี่ยนชื่อ middleware → proxy:
 * node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/proxy.md)
 *
 * - ยังไม่ได้ตั้งค่า Supabase → ปล่อยผ่านเฉย ๆ (ทีม frontend ยังใช้ข้อมูล mock ได้ตามเดิม)
 * - ไม่บังคับล็อกอิน/ไม่ redirect: แอปมีโหมด "ดูได้อย่างเดียว" อยู่แล้ว สิทธิ์จริงตรวจที่ /api/rpc และ RLS
 */
import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { SUPABASE_ANON_KEY, SUPABASE_URL, isSupabaseConfigured } from "@/lib/supabase/env";

export async function proxy(request: NextRequest) {
  if (!isSupabaseConfigured()) return NextResponse.next();

  let response = NextResponse.next({ request });
  const supabase = createServerClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        // response ที่ตั้ง cookie ของ session ห้ามให้ CDN แคช (คนอื่นจะได้ token ของเรา)
        Object.entries(headers).forEach(([key, value]) => response.headers.set(key, value));
      },
    },
  });

  // ห้ามแทรกโค้ดระหว่าง createServerClient กับ getClaims() — ไม่งั้นผู้ใช้อาจหลุดจากระบบแบบสุ่ม
  try {
    await supabase.auth.getClaims();
  } catch (e) {
    console.warn(`[proxy] refresh session failed: ${e instanceof Error ? e.message : String(e)}`);
  }
  return response;
}

export const config = {
  matcher: [
    // ทุก path ยกเว้นไฟล์ build/รูป/ฟอนต์/เสียง
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|avif|ico|mp3|wav|webm|ogg|woff2?|ttf|txt|xml|json)$).*)",
  ],
};
