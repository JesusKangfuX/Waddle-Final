/**
 * DEMO: เข้าใช้เป็นบัญชีตัวอย่างโดยไม่ต้องรอ OTP (ใช้วันนำเสนอ) — POST { persona: "kmutt" | "ant" | "admin" | "external" }
 * เปิดเฉพาะเมื่อ ALLOW_DEMO_RPC=true ไม่งั้นตอบ 404 เหมือนไม่มี route นี้
 *
 * kmutt    → "ฟ้า" ในข้อมูลตัวอย่าง (คน มจธ. ยืนยันแล้ว ฝากงาน/รับงาน/เปิดร้านได้)
 * ant      → "ต้น" (มดในข้อมูลตัวอย่าง) — เปิดอีกเบราว์เซอร์เป็นฝั่งรับงานตอนพรีเซนต์
 * admin    → "แอดมิน" ในข้อมูลตัวอย่าง (ตรวจบัตร ตัดสินข้อพิพาท) — ต้องส่ง key = DEMO_RESET_KEY ด้วย
 *            เพราะแอดมินเห็นข้อมูลส่วนตัวของผู้ใช้ทุกคน (B-17) · ไม่ตั้ง env = ปิดปุ่มแอดมิน
 * external → "ผู้ใช้ตัวอย่าง x9" (คนนอกที่ยังไม่ยืนยัน = ดูได้อย่างเดียว)
 *
 * วิธี: admin.generateLink(magiclink) → เอา hashed_token มา verifyOtp เอง (ไม่ส่งอีเมล)
 * แล้วคืน access/refresh token ให้ browser ตั้ง session ด้วย supabase.auth.setSession()
 */
import { NextResponse, type NextRequest } from "next/server";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { createAdminClient, isAdminConfigured } from "@/lib/supabase/admin";
import { SUPABASE_ANON_KEY, SUPABASE_URL, isSupabaseConfigured } from "@/lib/supabase/env";
import { sameSecret } from "@/lib/server/secret";

/** อีเมลของบัญชีตัวอย่าง (ตรงกับ supabase/seed.sql) */
const DEMO_ACCOUNTS = {
  kmutt: "fah.example@mail.kmutt.ac.th", // 00000000-0000-4000-8000-000000000001
  ant: "ton.demo@mail.kmutt.ac.th", // 00000000-0000-4000-8000-000000000002
  admin: "admin.demo@mail.kmutt.ac.th", // 00000000-0000-4000-8000-000000000010
  external: "x9.demo@example.com", // 00000000-0000-4000-8000-000000000019
} as const;
type Persona = keyof typeof DEMO_ACCOUNTS;
const isPersona = (v: unknown): v is Persona => typeof v === "string" && Object.hasOwn(DEMO_ACCOUNTS, v);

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
  if (!isSupabaseConfigured() || !isAdminConfigured()) return reply(503, { error: "ระบบหลังบ้านยังไม่ได้ตั้งค่า (Supabase)" });
  if (!sameOrigin(request)) return reply(403, { error: "คำขอนี้ไม่ได้มาจากแอป Waddle" });

  let persona: unknown;
  let key = "";
  try {
    const body = (await request.json()) as { persona?: unknown; key?: unknown };
    persona = body.persona;
    key = typeof body.key === "string" ? body.key.trim() : "";
  } catch {
    return reply(400, { error: "ข้อมูลที่ส่งมาไม่ถูกต้อง" });
  }
  if (!isPersona(persona)) return reply(400, { error: "เลือกบัญชีตัวอย่างไม่ถูกต้อง" });
  if (persona === "admin") {
    // ตัดช่องว่าง/ขึ้นบรรทัดหน้า-หลัง (ค่าใน Vercel อาจติด "\n" จากการกด Enter ในช่อง Value)
    const expected = process.env.DEMO_RESET_KEY?.trim();
    if (!expected) return reply(403, { error: "ปิดการเข้าบัญชีแอดมินตัวอย่างบนเว็บนี้อยู่" });
    if (!sameSecret(key, expected)) return reply(403, { error: "รหัสของทีมไม่ถูกต้อง" });
  }
  const email = DEMO_ACCOUNTS[persona];

  // เน็ตจากเครื่องไป Supabase สะดุดได้ (fetch failed) → ลองใหม่สูงสุด 3 ครั้ง
  const admin = createAdminClient();
  const anon = createSupabaseClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  let lastError = "";
  for (let attempt = 1; attempt <= 3; attempt++) {
    if (attempt > 1) await new Promise((r) => setTimeout(r, 400 * attempt));
    const link = await admin.auth.admin.generateLink({ type: "magiclink", email });
    const tokenHash = link.data?.properties?.hashed_token;
    // บัญชีที่ยังไม่ยืนยันอีเมล (เช่น คนนอก x9) GoTrue จะออกลิงก์ชนิด "signup" แทน "magiclink" — ต้อง verify ด้วยชนิดเดียวกัน
    const linkType = link.data?.properties?.verification_type;
    const otpType = linkType === "signup" || linkType === "magiclink" ? linkType : "magiclink";
    if (link.error || !tokenHash) {
      lastError = `generateLink: ${link.error?.message ?? "no hashed_token"}`;
      console.error(`[api/auth/demo] ${lastError} (ครั้งที่ ${attempt})`);
      continue;
    }
    // client ชั่วคราว ไม่เก็บ session/cookie — เอาแค่ token ไปให้ browser
    const verified = await anon.auth.verifyOtp({ type: otpType, token_hash: tokenHash });
    const session = verified.data?.session;
    if (verified.error || !session) {
      lastError = `verifyOtp: ${verified.error?.message ?? "no session"}`;
      console.error(`[api/auth/demo] ${lastError} (ครั้งที่ ${attempt})`);
      continue;
    }
    return reply(200, { access_token: session.access_token, refresh_token: session.refresh_token });
  }
  return reply(500, { error: lastError.startsWith("generateLink") ? "เข้าบัญชีตัวอย่างไม่สำเร็จ (ตรวจว่าโหลด seed.sql แล้ว)" : "เข้าบัญชีตัวอย่างไม่สำเร็จ ลองอีกครั้ง" });
}
