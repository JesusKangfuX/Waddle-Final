import { dataSourceMode } from "@/lib/supabase/env";

/** สถานะออนไลน์ (เดโม) — ค่าคงที่ต่อคน: ออนไลน์อยู่ หรือใช้งานล่าสุดกี่นาทีที่แล้ว */
const ONLINE = new Set(["u-ton", "u-ice", "u-kao", "u-mew", "u-may"]);

export function presenceOf(userId: string | undefined, lastActiveAt?: string): { online: boolean; label: string } {
  if (!userId) return { online: false, label: "" };
  // B-83: เว็บจริง (Supabase) ไม่มีข้อมูลออนไลน์จริง → ไม่สร้างตัวเลขปลอม บอกได้แค่ "ออนไลน์อยู่" เมื่อเพิ่งส่งข้อความ
  if (dataSourceMode() === "supabase") {
    const since = lastActiveAt ? Math.floor((Date.now() - new Date(lastActiveAt).getTime()) / 60000) : NaN;
    if (Number.isFinite(since) && since >= 0 && since < 3) return { online: true, label: "ออนไลน์อยู่" };
    if (Number.isFinite(since) && since >= 0 && since < 60) return { online: false, label: `ส่งข้อความล่าสุด ${since} นาทีที่แล้ว` };
    return { online: false, label: "" };
  }
  if (ONLINE.has(userId)) return { online: true, label: "ออนไลน์อยู่" };
  let h = 0;
  for (const c of userId) h = (h * 31 + c.charCodeAt(0)) % 997;
  let mins = 5 + (h % 50) * (h % 3 === 0 ? 4 : 1);
  // เพิ่งส่งข้อความมา → ต้องไม่บอกว่าใช้งานล่าสุดนานกว่านั้น (เดิมลูกค้าเพิ่งทักแต่ขึ้น "43 นาทีที่แล้ว")
  if (lastActiveAt) {
    const since = Math.floor((Date.now() - new Date(lastActiveAt).getTime()) / 60000);
    if (Number.isFinite(since) && since >= 0) {
      if (since < 3) return { online: true, label: "ออนไลน์อยู่" };
      mins = Math.min(mins, since);
    }
  }
  return { online: false, label: mins >= 60 ? `ใช้งานล่าสุด ${Math.floor(mins / 60)} ชม.ที่แล้ว` : `ใช้งานล่าสุด ${mins} นาทีที่แล้ว` };
}
