/**
 * POST /api/moderate — ตรวจข้อความก่อนโพสต์ (ใช้แสดงผลล่วงหน้า/ทดสอบ)
 * body: { texts: string[], allowContact?: boolean, where?: string }
 * ตอบ 200 เสมอเมื่อ input ถูกต้อง: ServerModerationVerdict (level ok/block, reasons, categories, source, ms)
 * การเขียนจริงทุกครั้งยังคัดกรองซ้ำใน /api/rpc/<fn> — route นี้ไม่ใช่ด่านเดียว
 * ตั้ง Supabase แล้ว → ต้องล็อกอิน (กันคนนอกใช้โควตา LLM)
 */
import { moderateServer } from "@/lib/server/moderation";
import { isSupabaseConfigured, SUPABASE_URL } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import { clientIp, rateLimit } from "@/lib/server/rate-limit";

const MAX_TEXTS = 10;
const MAX_CHARS = 2000;
const MAX_WHERE = 60;

const bad = (error: string, status = 400) => Response.json({ error }, { status });

export async function POST(request: Request) {
  // กันใช้โควตา LLM รัว ๆ (B-26): 60 ครั้ง/นาที/IP
  if (!rateLimit(`moderate:${clientIp(request)}`, 60, 60_000)) return bad("ตรวจถี่เกินไป รอสักครู่แล้วลองใหม่", 429);

  if (SUPABASE_URL) {
    if (!isSupabaseConfigured()) return bad("ระบบยังตั้งค่าไม่ครบ", 503);
    try {
      const supabase = await createClient();
      const { data, error } = await supabase.auth.getUser();
      if (error || !data.user) return bad("กรุณาเข้าสู่ระบบก่อน", 401);
    } catch {
      return bad("กรุณาเข้าสู่ระบบก่อน", 401);
    }
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return bad("รูปแบบข้อมูลไม่ถูกต้อง (ต้องเป็น JSON)");
  }
  if (!body || typeof body !== "object") return bad("รูปแบบข้อมูลไม่ถูกต้อง");
  const { texts, allowContact, where } = body as { texts?: unknown; allowContact?: unknown; where?: unknown };

  if (!Array.isArray(texts) || texts.length === 0) return bad("ต้องส่ง texts เป็นรายการข้อความอย่างน้อย 1 ช่อง");
  if (texts.length > MAX_TEXTS) return bad(`ส่งข้อความได้ไม่เกิน ${MAX_TEXTS} ช่อง`);
  if (!texts.every((t): t is string => typeof t === "string")) return bad("ทุกช่องใน texts ต้องเป็นข้อความ");
  if (texts.some((t) => t.length > MAX_CHARS)) return bad(`ข้อความแต่ละช่องยาวได้ไม่เกิน ${MAX_CHARS} ตัวอักษร`);
  if (allowContact !== undefined && typeof allowContact !== "boolean") return bad("allowContact ต้องเป็น true/false");
  if (where !== undefined && (typeof where !== "string" || where.length > MAX_WHERE)) return bad("where ไม่ถูกต้อง");

  const verdict = await moderateServer(texts, { where: where ?? "api/moderate", allowContact: allowContact ?? false });
  return Response.json(verdict, { headers: { "Cache-Control": "no-store" } });
}
