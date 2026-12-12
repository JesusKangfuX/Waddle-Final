/**
 * บุคคลทั่วไป: สมัครด้วยอีเมล + รหัสผ่าน — POST { email, password, name }  (D-122)
 *
 * สร้างผู้ใช้ด้วย service role (email_confirm: true) แล้วให้ browser เข้าสู่ระบบเองด้วย signInWithPassword
 * เหตุผล: เดโมยังไม่มี SMTP ส่งอีเมลยืนยันถึงคนนอกทีม · ความปลอดภัยไปตรวจที่ขั้นยืนยันบัตร/พาสปอร์ตแทน
 * (คนที่ยังไม่ยืนยันเอกสาร = ดูได้อย่างเดียว ทักแชท/จ้าง/ฝากงานไม่ได้)
 *
 * อีเมล มจธ. สมัครทางนี้ไม่ได้ (ต้องพิสูจน์ว่าเป็นเจ้าของอีเมลด้วยรหัส 6 หลัก) — ไม่งั้นใครก็อ้างเป็นนักศึกษาได้
 */
import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient, isAdminConfigured } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { KMUTT_EMAIL } from "@/lib/identity";
import { PASSWORD_RULE, passwordProblem } from "@/lib/auth-rules";
import { moderateServer } from "@/lib/server/moderation";
import { blockMessage, reservedNameProblem } from "@/lib/moderation";
import { clientIp, rateLimit } from "@/lib/server/rate-limit";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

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
  if (!isSupabaseConfigured() || !isAdminConfigured()) return reply(503, { error: "ระบบหลังบ้านยังไม่ได้ตั้งค่า (Supabase)" });
  if (!sameOrigin(request)) return reply(403, { error: "คำขอนี้ไม่ได้มาจากแอป Waddle" });
  // กันสมัครรัว/ไล่เช็กอีเมล (B-26 · B-23): 5 ครั้ง/ชม./IP
  if (!rateLimit(`signup:${clientIp(request)}`, 5, 60 * 60_000)) return reply(429, { error: "สมัครถี่เกินไป รอสักครู่แล้วลองใหม่" });

  let body: { email?: unknown; password?: unknown; name?: unknown };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return reply(400, { error: "ข้อมูลที่ส่งมาไม่ถูกต้อง" });
  }
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";
  const name = typeof body.name === "string" ? body.name.trim().replace(/\s+/g, " ") : "";

  if (!EMAIL.test(email) || email.length > 254) return reply(400, { error: "อีเมลไม่ถูกต้อง", field: "email" });
  if (KMUTT_EMAIL.test(email)) return reply(400, { error: "อีเมล มจธ. ให้เลือก “นักศึกษา / บุคลากร มจธ.” แล้วเข้าด้วยรหัส 6 หลัก", field: "email" });
  if (!name || name.length > 40) return reply(400, { error: "ใส่ชื่อที่ใช้แสดง (ไม่เกิน 40 ตัวอักษร)", field: "name" });
  const problem = passwordProblem(password);
  if (problem) return reply(400, { error: problem, field: "password", rule: PASSWORD_RULE });
  // ชื่อที่แสดงขึ้นในแชท/รีวิว/การ์ดงาน → คัดกรองเหมือนตอนเปลี่ยนชื่อทีหลัง (set_my_name · B-94)
  const verdict = await moderateServer([name], { where: "ชื่อที่แสดง", what: "ใช้ชื่อนี้" });
  if (verdict.level === "block") return reply(422, { error: blockMessage(verdict, "ใช้ชื่อนี้"), field: "name" });

  const reserved = reservedNameProblem(name);
  if (reserved) return reply(422, { error: reserved, field: "name" });

  const admin = createAdminClient();
  const { error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { name },
  });
  if (error) {
    const msg = error.message.toLowerCase();
    if (msg.includes("already") || msg.includes("registered") || msg.includes("exists")) {
      return reply(409, { error: "อีเมลนี้มีบัญชีอยู่แล้ว ไปที่ “เข้าสู่ระบบ” แทน", field: "email" });
    }
    if (msg.includes("password")) return reply(400, { error: "รหัสผ่านนี้ใช้ไม่ได้ ลองตั้งให้ยาวและเดายากขึ้น", field: "password" });
    console.error(`[api/auth/signup] createUser: ${error.message}`);
    return reply(500, { error: "สมัครไม่สำเร็จ ลองอีกครั้ง" });
  }
  return reply(200, { ok: true });
}
