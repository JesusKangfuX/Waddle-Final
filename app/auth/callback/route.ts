/**
 * รับผลล็อกอินจาก Google / Facebook (OAuth PKCE): แลก ?code= เป็น session แล้วพาไปหน้า ?next=
 * หน้า login เรียก signInWithOAuth({ options: { redirectTo: `${origin}/auth/callback?next=/` } })
 * ผิดพลาด → /login?error=<รหัส>
 */
import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";

/** รับเฉพาะ path ในเว็บเดียวกัน (กัน open redirect) */
function safeNext(next: string | null): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return "/";
  try {
    const u = new URL(next, "http://local.invalid");
    return u.origin === "http://local.invalid" ? `${u.pathname}${u.search}${u.hash}` : "/";
  } catch {
    return "/";
  }
}

function go(request: NextRequest, path: string) {
  const res = NextResponse.redirect(new URL(path, request.nextUrl.origin));
  res.headers.set("Cache-Control", "private, no-cache, no-store, must-revalidate, max-age=0");
  return res;
}

const fail = (request: NextRequest, code: string) => go(request, `/login?error=${encodeURIComponent(code)}`);

export async function GET(request: NextRequest) {
  // อ่าน request ก่อนและนอก try (Cache Components: การอ่าน request ทำให้ route นี้ทำงานตอน request)
  const params = request.nextUrl.searchParams;
  const code = params.get("code");
  const next = safeNext(params.get("next"));
  const providerError = params.get("error");

  if (!isSupabaseConfigured()) return fail(request, "not_configured");
  if (providerError) return fail(request, providerError === "access_denied" ? "oauth_denied" : "oauth_failed");
  if (!code) return fail(request, "missing_code");

  const supabase = await createClient();
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) {
    console.warn(`[auth/callback] exchange failed: ${error.message}`);
    return fail(request, "exchange_failed");
  }
  return go(request, next);
}
