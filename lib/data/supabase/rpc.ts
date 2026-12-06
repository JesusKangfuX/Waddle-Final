/**
 * เรียกฟังก์ชันเขียนข้อมูลผ่าน gateway ฝั่งเซิร์ฟเวอร์ (POST /api/rpc/<ชื่อ>) — docs/BACKEND.md ข้อ 3, 7
 * browser ไม่เขียนตารางตรง · gateway ใส่ p_actor + คัดกรองโพสต์ให้
 * error → throw Error(ข้อความไทยจากเซิร์ฟเวอร์) ให้ useMutation แสดง toast
 */
import { emitChange } from "@/lib/data/supabase/bus";

const FALLBACK_ERROR = "เกิดข้อผิดพลาด ลองอีกครั้ง";

/** opts.silent = ไม่แจ้งหน้าจอให้ดึงข้อมูลใหม่ (ใช้กับงานเบื้องหลังที่เรียกถี่ เช่น ปิดงานหมดเวลา) */
export async function rpc<T = unknown>(fn: string, args: Record<string, unknown> = {}, opts: { silent?: boolean } = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api/rpc/${encodeURIComponent(fn)}`, {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(args),
    });
  } catch {
    throw new Error("เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ ตรวจอินเทอร์เน็ตแล้วลองอีกครั้ง");
  }
  let body: { data?: unknown; error?: string } = {};
  try {
    body = (await res.json()) as typeof body;
  } catch {
    /* ไม่มี body */
  }
  if (!res.ok) {
    if (res.status === 401) throw new Error(body.error ?? "กรุณาเข้าสู่ระบบก่อน");
    throw new Error(body.error ?? FALLBACK_ERROR);
  }
  if (!opts.silent) emitChange();
  return body.data as T;
}
