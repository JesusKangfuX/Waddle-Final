// ตัวช่วยของสคริปต์ทดสอบ/เดโมที่คุยกับ Supabase จริง (รันบนเครื่องเราเท่านั้น ไม่ถูก bundle เข้าแอป)
// อ่านค่าจาก .env.local แล้วทับด้วย env ของ process · SUPABASE_SERVICE_ROLE_KEY ไม่ถูกพิมพ์ออกจอ
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

export function loadEnvLocal() {
  try {
    return Object.fromEntries(
      readFileSync(".env.local", "utf8")
        .split(/\r?\n/)
        .map((l) => /^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/.exec(l))
        .filter(Boolean)
        .map((m) => [m[1], m[2].replace(/^["']|["']$/g, "")]),
    );
  } catch {
    return {};
  }
}

export const env = { ...loadEnvLocal(), ...process.env };

/** โหมดข้อมูลของแอปที่กำลังรัน: FLOW_DATA_SOURCE (ตั้งตอนรันสคริปต์) > NEXT_PUBLIC_DATA_SOURCE ใน .env.local > mock */
export const dataSource = env.FLOW_DATA_SOURCE ?? env.NEXT_PUBLIC_DATA_SOURCE ?? "mock";

let adminClient;
/** client ด้วย service role (ข้าม RLS) — null ถ้ายังไม่ได้ใส่ URL/คีย์ใน .env.local */
export function admin() {
  if (adminClient !== undefined) return adminClient;
  adminClient =
    env.NEXT_PUBLIC_SUPABASE_URL && env.SUPABASE_SERVICE_ROLE_KEY
      ? createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } })
      : null;
  return adminClient;
}

/** ล้างข้อมูลแอปบนฐานจริงแล้วโหลดข้อมูลตัวอย่างใหม่ (public.demo_reset ใน migration 8970) */
export async function resetDemoData() {
  const a = admin();
  if (!a) throw new Error("ต้องใส่ NEXT_PUBLIC_SUPABASE_URL และ SUPABASE_SERVICE_ROLE_KEY ใน .env.local ก่อน");
  const { error } = await a.rpc("demo_reset");
  if (!error) return;
  if (/demo_reset/.test(error.message) && /(find|exist)/i.test(error.message)) {
    throw new Error(
      "ฐานข้อมูลยังไม่มีฟังก์ชัน demo_reset — เปิด Supabase → SQL Editor วางไฟล์ supabase/migrations/20261207008970_demo_reset.sql ทั้งไฟล์ แล้วกด Run หนึ่งครั้ง",
    );
  }
  throw new Error(`รีเซ็ตข้อมูลเดโมไม่สำเร็จ: ${error.message}`);
}

/** [ทดสอบ] ให้บัญชีคนนอกผ่านการยืนยันบัตรประชาชนบนฐานจริง (แทนการแก้ localStorage ของโหมด mock) */
export async function approveIdCard(userId) {
  const a = admin();
  if (!a) throw new Error("ต้องใส่ NEXT_PUBLIC_SUPABASE_URL และ SUPABASE_SERVICE_ROLE_KEY ใน .env.local ก่อน");
  const acc = await a.from("accounts").update({ id_card: "approved" }).eq("user_id", userId);
  if (acc.error) throw new Error(`ยืนยันบัตรไม่สำเร็จ: ${acc.error.message}`);
  const prof = await a.from("profiles").update({ verified: true }).eq("id", userId);
  if (prof.error) throw new Error(`ยืนยันบัตรไม่สำเร็จ: ${prof.error.message}`);
}
