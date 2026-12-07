// ทดสอบล็อกอินด้วยรหัส 6 หลักทางอีเมลกับ Supabase จริง (ชีตข้อ 21) — ใช้หลังตั้ง SMTP + เทมเพลตอีเมลแล้ว
// ใช้: OTP_EMAIL=you@mail.kmutt.ac.th node scripts/otp-check.mjs   (หรือ run-e2e.ps1 -Suite otp)
// ขั้นตอน: ขอรหัส → ผู้ใช้เปิดอีเมลแล้วพิมพ์รหัส → ยืนยันรหัส → เช็กว่าได้บัญชีประเภท kmutt
// ถ้าอีเมลนี้ยังไม่เคยมีบัญชี สคริปต์จะสร้างไว้ทดสอบแล้วลบทิ้งตอนจบ (ใช้ service role) · บัญชีเดิมไม่ถูกแตะ
import { appendFileSync, writeFileSync } from "node:fs";
import { createInterface } from "node:readline/promises";
import { createClient } from "@supabase/supabase-js";
import { admin, env } from "./supabase-demo.mjs";

const resultFile = env.OTP_RESULT_FILE;
if (resultFile) writeFileSync(resultFile, `﻿Waddle otp check · ${new Date().toLocaleString("th-TH")}\n\n`);
const log = (line) => {
  console.log(line);
  if (resultFile) appendFileSync(resultFile, `${line}\n`);
};
let failed = false;
const fail = (line) => {
  failed = true;
  log(`✗ ${line}`);
};

/** แปลข้อความ error ของ Supabase Auth เป็นสาเหตุที่น่าจะเป็น */
function explain(message) {
  const m = message.toLowerCase();
  if (m.includes("not authorized")) return "ยังไม่ได้เปิด Custom SMTP — อีเมลในตัวของ Supabase ส่งได้เฉพาะสมาชิกทีมในองค์กร Supabase";
  if (m.includes("rate limit") || m.includes("429")) return "ส่งถี่เกินไป — รอ 1 นาที (หรือเพิ่ม Rate Limits → emails per hour)";
  if (m.includes("sending") || m.includes("smtp") || m.includes("unexpected")) return "Supabase ส่งอีเมลไม่ออก — ตรวจค่า SMTP (host/port/username/app password) แล้วกด Save อีกครั้ง";
  if (m.includes("expired") || m.includes("invalid")) return "รหัสไม่ถูกหรือหมดอายุ — ขอรหัสใหม่แล้วใช้รหัสล่าสุดในอีเมล";
  if (m.includes("signups not allowed") || m.includes("disabled")) return "ปิดการสมัครด้วยอีเมลอยู่ — เปิด Authentication → Sign In / Providers → Email";
  return "";
}

const email = (env.OTP_EMAIL ?? "").trim().toLowerCase();
const url = env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

async function main() {
  if (!/@(mail\.)?kmutt\.ac\.th$/.test(email)) return fail(`ใส่อีเมลที่ลงท้ายด้วย kmutt.ac.th (ได้: "${email || "ว่าง"}")`);
  if (!url || !anonKey) return fail("ต้องมี NEXT_PUBLIC_SUPABASE_URL และ NEXT_PUBLIC_SUPABASE_ANON_KEY ใน .env.local");
  const service = admin();
  if (!service) return fail("ต้องมี SUPABASE_SERVICE_ROLE_KEY ใน .env.local (ใช้เช็กประเภทบัญชีและลบบัญชีทดสอบ)");

  // มีบัญชีที่ยืนยันอีเมลแล้วอยู่ก่อนไหม (ถ้าไม่มี หรือค้างจากการทดสอบรอบก่อนที่ยังไม่ยืนยัน จะลบทิ้งตอนจบ)
  const { data: list, error: listError } = await service.auth.admin.listUsers({ page: 1, perPage: 1000 });
  if (listError) return fail(`อ่านรายชื่อผู้ใช้ไม่ได้: ${listError.message}`);
  const existed = list.users.some((u) => u.email?.toLowerCase() === email && u.email_confirmed_at);

  const sb = createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
  log(`ขอรหัสไปที่ ${email} …`);
  const sent = await sb.auth.signInWithOtp({ email, options: { shouldCreateUser: true } });
  if (sent.error) {
    const why = explain(sent.error.message);
    return fail(`ส่งรหัสไม่สำเร็จ: ${sent.error.message}${why ? `\n  → ${why}` : ""}`);
  }
  log("✓ Supabase ส่งอีเมลออกไปแล้ว (ถ้าไม่เห็นใน 1-2 นาที ดู Junk Email / แท็บ Other ใน Outlook ของ มจธ. และดูว่ามีในกล่อง Sent ของ Gmail ผู้ส่งไหม)");

  const rl = createInterface({ input: process.stdin, output: process.stdout });
  const answer = (await rl.question("\nพิมพ์รหัส 6 หลักจากอีเมล แล้วกด Enter (ถ้าอีเมลมีแต่ลิงก์ ไม่มีรหัส ให้พิมพ์ link):\n> ")).trim();
  rl.close();
  if (/^link$/i.test(answer)) return fail("อีเมลมีแต่ลิงก์ → ยังไม่ได้วางเทมเพลต Magic Link / Confirm signup จาก supabase/templates/");
  if (!/^\d{6}$/.test(answer)) return fail(`รหัสต้องเป็นตัวเลข 6 หลัก (ได้ "${answer}") — ถ้ารหัสยาวกว่านี้ ตั้ง Email OTP Length = 6`);

  const verified = await sb.auth.verifyOtp({ email, token: answer, type: "email" });
  if (verified.error || !verified.data.user) {
    const msg = verified.error?.message ?? "ไม่ได้ผู้ใช้กลับมา";
    const why = explain(msg);
    return fail(`ยืนยันรหัสไม่สำเร็จ: ${msg}${why ? `\n  → ${why}` : ""}`);
  }
  const user = verified.data.user;
  log("✓ ยืนยันรหัสผ่าน ล็อกอินได้");

  const { data: account } = await service.from("accounts").select("type").eq("user_id", user.id).maybeSingle();
  if (account?.type === "kmutt") log("✓ ได้บัญชีประเภท kmutt (คน มจธ. ฝากงานได้ทันที)");
  else fail(`บัญชีที่ได้ไม่ใช่ประเภท kmutt (ได้: ${account?.type ?? "ไม่มีแถวใน accounts"}) — ส่งผลนี้ให้ Claude ดู`);

  await sb.auth.signOut().catch(() => undefined);
  if (!existed) {
    const del = await service.auth.admin.deleteUser(user.id);
    log(del.error ? `⚠ ลบบัญชีทดสอบไม่สำเร็จ: ${del.error.message}` : "ลบบัญชีทดสอบที่สร้างระหว่างเช็กแล้ว (อีเมลนี้สมัครใหม่ในแอปได้ตามปกติ)");
  } else {
    log("อีเมลนี้มีบัญชีอยู่แล้ว ไม่ได้ลบ");
  }
}

await main().catch((e) => fail(e instanceof Error ? e.message : String(e)));
log(failed ? "\n✗ ล็อกอินด้วยอีเมลยังไม่พร้อม" : "\n✓ ล็อกอินด้วยรหัสทางอีเมลใช้ได้");
process.exitCode = failed ? 1 : 0;
