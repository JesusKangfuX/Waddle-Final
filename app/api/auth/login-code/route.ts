/**
 * DEMO: รหัสล็อกอิน 6 หลักของบัญชีตัวอย่าง (ข้อมูลเดโมใน seed) — POST { email }
 * ใช้กับหน้า "เข้าสู่ระบบด้วยอีเมล มจธ." ที่ frontend แสดงรหัสบนจอ ("DEMO: ยังไม่ส่งอีเมลจริง รหัสคือ …")
 *
 * ตอบรหัสเฉพาะเมื่อ
 *   1) ALLOW_DEMO_RPC=true (ไม่งั้น 404 เหมือนไม่มี route นี้)
 *   2) อีเมลเป็นบัญชีตัวอย่าง: fah.example@… หรือ <ชื่อ>.demo@mail.kmutt.ac.th ที่มีอยู่ในฐานแล้ว
 *      และเป็นบัญชีที่ seed ไว้จริง (uuid 00000000-0000-4000-8000-…) — อีเมลรูปแบบเดียวกันที่คนสมัครเองไม่นับ (B-16)
 * อีเมลอื่น → 404 แล้ว client ส่งรหัสทางอีเมลจริงด้วย supabase.auth.signInWithOtp แทน
 *
 * วิธี: admin.generateLink(magiclink) → properties.email_otp (รหัสเดียวกับที่ GoTrue จะส่งทางอีเมล แต่ไม่ส่ง)
 * browser ยืนยันเองด้วย supabase.auth.verifyOtp({ email, token, type: "email" }) — route นี้ไม่คืน session
 */
import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient, isAdminConfigured } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { clientIp, rateLimit } from "@/lib/server/rate-limit";

const DEMO_EMAIL = /^(fah\.example|[a-z]+\.demo)@mail\.kmutt\.ac\.th$/;
/** uuid ของบัญชีตัวอย่างใน seed (ตรงกับ _is_demo_user ในฐาน) */
const DEMO_USER_ID = /^00000000-0000-4000-8000-[0-9a-f]{12}$/;

function reply(status: number, body: Record<string, unknown>) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

function sameOrigin(request: NextRequest) {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  try {
    return Boolean(host) && new URL(origin).host === host;
  } catch {
    return false;
  }
}

export async function POST(request: NextRequest) {
  if (process.env.ALLOW_DEMO_RPC !== "true") return reply(404, { error: "ไม่พบคำสั่งนี้" });
  if (!isSupabaseConfigured() || !isAdminConfigured()) return reply(404, { error: "ไม่พบคำสั่งนี้" });
  if (!sameOrigin(request)) return reply(403, { error: "คำขอนี้ไม่ได้มาจากแอป Waddle" });
  // ทุกครั้งที่ออกรหัสใหม่ รหัสเก่าของบัญชีเดโมใช้ไม่ได้ → จำกัดต่อ IP (B-26)
  if (!rateLimit(`login-code:${clientIp(request)}`, 10, 60_000)) return reply(429, { error: "ขอรหัสถี่เกินไป รอสักครู่แล้วลองใหม่" });

  let email: string;
  try {
    email = String(((await request.json()) as { email?: unknown }).email ?? "")
      .trim()
      .toLowerCase();
  } catch {
    return reply(400, { error: "ข้อมูลที่ส่งมาไม่ถูกต้อง" });
  }
  // ไม่ใช่บัญชีตัวอย่าง = ให้ client ส่งอีเมลจริง (ไม่บอกว่ามีบัญชีหรือไม่)
  if (!DEMO_EMAIL.test(email)) return reply(404, { error: "ไม่ใช่บัญชีตัวอย่าง" });

  // และจำกัดต่ออีเมล: ออกรหัสใหม่ได้ไม่เกิน 3 ครั้ง/นาที ไม่ให้คนอื่นกดทับรหัสที่คนนำเสนอกำลังใช้
  if (!rateLimit(`login-code-email:${email}`, 3, 60_000)) return reply(429, { error: "ขอรหัสถี่เกินไป รอสักครู่แล้วลองใหม่" });

  const admin = createAdminClient();
  const { data: account } = await admin.from("accounts").select("user_id").eq("email", email).maybeSingle();
  if (!account || !DEMO_USER_ID.test(String(account.user_id))) return reply(404, { error: "ไม่ใช่บัญชีตัวอย่าง" });
  // บัญชีแอดมินตัวอย่างไม่โชว์รหัสบนจอ — เข้าได้ทาง /dev/demo-login พร้อมรหัสของทีมเท่านั้น (B-17)
  const { data: profile } = await admin.from("profiles").select("is_admin").eq("id", account.user_id).maybeSingle();
  if (!profile || profile.is_admin) return reply(404, { error: "ไม่ใช่บัญชีตัวอย่าง" });

  const link = await admin.auth.admin.generateLink({ type: "magiclink", email });
  const code = link.data?.properties?.email_otp;
  if (link.error || !code) {
    console.error(`[api/auth/login-code] generateLink: ${link.error?.message ?? "no email_otp"}`);
    return reply(500, { error: "ออกรหัสไม่สำเร็จ ลองอีกครั้ง" });
  }
  return reply(200, { code });
}
