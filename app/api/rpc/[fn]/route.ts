/**
 * ประตูเขียนข้อมูลทางเดียวของแอป: POST /api/rpc/<ชื่อฟังก์ชัน>  body = { p_…: ค่า }
 * (docs/BACKEND.md ข้อ 3)
 *
 * 1. ชื่อต้องอยู่ใน lib/server/rpc-registry.ts (ไม่อยู่ = 404)
 * 2. ต้องล็อกอิน (ตรวจกับ Supabase Auth ด้วย getUser) ไม่มี = 401
 * 3. มีข้อความที่คนอื่นเห็น → moderateServer() ไม่ผ่าน = 422 + บันทึก moderation_log
 * 4. เรียกฟังก์ชัน Postgres ด้วย service role พร้อม p_actor = id ผู้ใช้ (ฟังก์ชันพวกนี้ grant ให้ service_role เท่านั้น)
 * 5. raise exception (P0001) → 400 ข้อความไทยจาก SQL · 42501 → 403 · อื่น ๆ → 500
 * 6. ฟังก์ชันที่ติด demo: true → 404 เว้นแต่ตั้ง ALLOW_DEMO_RPC=true · spec.after รันหลังสำเร็จ (ล้มได้ ไม่กระทบผลลัพธ์)
 */
import { NextResponse, type NextRequest } from "next/server";
import { sameSecret } from "@/lib/server/secret";
import type { PostgrestError } from "@supabase/supabase-js";
import { blockMessage } from "@/lib/moderation";
import { moderateServer } from "@/lib/server/moderation";
import { rpcSpec, type RpcArgs } from "@/lib/server/rpc-registry";
import { createAdminClient, isAdminConfigured } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

const MAX_BODY_BYTES = 64 * 1024;
/** ชื่อพารามิเตอร์ที่ส่งมาได้: p_ ตามด้วยตัวเล็ก/ตัวเลข/ขีดล่าง */
const ARG_NAME = /^p_[a-z0-9_]{1,40}$/;

function reply(status: number, body: Record<string, unknown>) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

/** กันเว็บอื่นยิงมาแทนผู้ใช้: ถ้ามี Origin ต้องเป็นโดเมนเดียวกับที่รับ request */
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

async function readArgs(request: NextRequest): Promise<{ ok: true; args: RpcArgs } | { ok: false; status: number; error: string }> {
  const type = request.headers.get("content-type") ?? "";
  if (!type.toLowerCase().startsWith("application/json")) return { ok: false, status: 415, error: "ต้องส่งข้อมูลเป็น JSON" };
  const declared = Number(request.headers.get("content-length") ?? "0");
  if (declared > MAX_BODY_BYTES) return { ok: false, status: 413, error: "ข้อมูลที่ส่งมายาวเกินไป" };
  const raw = await request.text();
  if (new TextEncoder().encode(raw).byteLength > MAX_BODY_BYTES) return { ok: false, status: 413, error: "ข้อมูลที่ส่งมายาวเกินไป" };
  if (!raw.trim()) return { ok: true, args: {} };
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, status: 400, error: "ข้อมูลที่ส่งมาไม่ใช่ JSON ที่ถูกต้อง" };
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return { ok: false, status: 400, error: "ข้อมูลที่ส่งมาต้องเป็น object" };
  const args = parsed as RpcArgs;
  if (Object.hasOwn(args, "p_actor")) return { ok: false, status: 400, error: "ห้ามส่ง p_actor มาเอง" };
  const bad = Object.keys(args).find((k) => !ARG_NAME.test(k));
  if (bad) return { ok: false, status: 400, error: `ชื่อพารามิเตอร์ไม่ถูกต้อง: ${bad.slice(0, 40)}` };
  return { ok: true, args };
}

function mapDbError(fn: string, error: PostgrestError) {
  if (error.code === "P0001") return reply(400, { error: error.message });
  if (error.code === "42501") return reply(403, { error: error.message || "ไม่มีสิทธิ์ทำรายการนี้" });
  console.error(`[api/rpc/${fn}] ${error.code ?? "?"}: ${error.message}${error.details ? ` · ${error.details}` : ""}${error.hint ? ` · ${error.hint}` : ""}`);
  return reply(500, { error: "ระบบขัดข้อง ลองใหม่อีกครั้ง" });
}

export async function POST(request: NextRequest, ctx: { params: Promise<{ fn: string }> }) {
  const { fn } = await ctx.params;

  if (!isSupabaseConfigured() || !isAdminConfigured()) return reply(503, { error: "ระบบหลังบ้านยังไม่ได้ตั้งค่า (Supabase)" });

  const spec = rpcSpec(fn);
  if (!spec) return reply(404, { error: "ไม่พบคำสั่งนี้" });
  // ปุ่ม DEMO ใช้ได้เฉพาะเมื่อเปิดไว้ (เช่น วันนำเสนอ) — ปิดอยู่ = ทำเหมือนไม่มีคำสั่งนี้
  if (spec.demo && process.env.ALLOW_DEMO_RPC !== "true") return reply(404, { error: "ไม่พบคำสั่งนี้" });
  if (!sameOrigin(request)) return reply(403, { error: "คำขอนี้ไม่ได้มาจากแอป Waddle" });

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return reply(401, { error: "กรุณาเข้าสู่ระบบก่อน" });

  const body = await readArgs(request);
  if (!body.ok) return reply(body.status, { error: body.error });
  const { args } = body;

  if (spec.resetKey) {
    // ตัดช่องว่าง/ขึ้นบรรทัดหน้า-หลังทั้งสองฝั่ง — ช่อง Value ใน Vercel พิมพ์ได้หลายบรรทัด กด Enter แล้วติด "\n" มาโดยไม่เห็น
    const expected = process.env.DEMO_RESET_KEY?.trim();
    const given = typeof args.p_reset_key === "string" ? args.p_reset_key.trim() : "";
    delete args.p_reset_key; // ฟังก์ชันในฐานไม่มีพารามิเตอร์นี้
    if (!expected) return reply(403, { error: "ปิดปุ่มรีเซ็ตบนเว็บนี้อยู่ — ทีมรีเซ็ตได้จาก Supabase (select demo_reset();)" });
    if (!sameSecret(given, expected)) return reply(403, { error: "รหัสรีเซ็ตไม่ถูกต้อง" });
  }

  const admin = createAdminClient();

  if (spec.texts || spec.budget) {
    const texts = spec.texts?.(args) ?? [];
    const verdict = await moderateServer(texts, {
      where: spec.where,
      allowContact: spec.allowContact,
      what: spec.what,
      budget: spec.budget?.(args),
    });
    if (verdict.level === "block") {
      const excerpt = texts
        .filter((t): t is string => typeof t === "string" && t.trim().length > 0)
        .join(" · ")
        .slice(0, 140);
      const { error: logError } = await admin.from("moderation_log").insert({
        user_id: user.id,
        where_label: spec.where,
        excerpt,
        reasons: verdict.reasons,
        categories: verdict.categories,
        source: verdict.source,
      });
      if (logError) console.error(`[api/rpc/${fn}] moderation_log insert failed: ${logError.message}`);
      return reply(422, { error: blockMessage(verdict, spec.what), verdict });
    }
  }

  try {
    const { data, error } = await admin.rpc(fn, { p_actor: user.id, ...args });
    if (error) {
      if (spec.onError) await spec.onError(args, user.id).catch((e) => console.error(`[api/rpc/${fn}] onError hook failed: ${e instanceof Error ? e.message : String(e)}`));
      return mapDbError(fn, error);
    }
    if (spec.after) {
      try {
        await spec.after(data);
      } catch (e) {
        console.error(`[api/rpc/${fn}] after hook failed: ${e instanceof Error ? e.message : String(e)}`);
      }
    }
    return reply(200, { data: data ?? null });
  } catch (e) {
    console.error(`[api/rpc/${fn}] ${e instanceof Error ? e.message : String(e)}`);
    return reply(500, { error: "ระบบขัดข้อง ลองใหม่อีกครั้ง" });
  }
}
