/**
 * ยืนยันจากลิงก์ในอีเมล: /auth/confirm?token_hash=…&type=email&next=/
 * (ใช้เมื่อ template อีเมลมีลิงก์ เช่น เปลี่ยนอีเมล · OTP หลักของแอปเป็นรหัส 6 หลักที่พิมพ์ในแอป)
 * ผิดพลาด/ลิงก์หมดอายุ → /login?error=invalid_link
 */
import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { safeNext } from "@/lib/server/safe-next";

const OTP_TYPES: readonly EmailOtpType[] = ["signup", "invite", "magiclink", "recovery", "email_change", "email"];

function go(request: NextRequest, path: string) {
  const res = NextResponse.redirect(new URL(path, request.nextUrl.origin));
  res.headers.set("Cache-Control", "private, no-cache, no-store, must-revalidate, max-age=0");
  return res;
}

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const tokenHash = params.get("token_hash");
  const rawType = params.get("type");
  const next = safeNext(params.get("next"));
  const type = OTP_TYPES.find((t) => t === rawType);

  if (!isSupabaseConfigured()) return go(request, "/login?error=not_configured");
  if (!tokenHash || !type) return go(request, "/login?error=invalid_link");

  const supabase = await createClient();
  const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
  if (error) {
    console.warn(`[auth/confirm] verifyOtp failed: ${error.message}`);
    return go(request, "/login?error=invalid_link");
  }
  return go(request, next);
}
