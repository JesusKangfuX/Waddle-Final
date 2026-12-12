import { dataSourceMode } from "@/lib/supabase/env";

/**
 * ปุ่มจำลอง (DEMO) ทำแทนได้เฉพาะ "บอท" = บัญชีตัวอย่างใน seed (D-130 · B-03/B-04/B-05/B-07)
 * ฐานจริงเช็กซ้ำใน SQL (_demo_only) — ตรงนี้แค่ซ่อนปุ่มที่กดแล้วจะ error
 * โหมด mock ทุกบัญชีเป็นข้อมูลตัวอย่างในเครื่อง → ถือเป็นบอททั้งหมด
 */
const DEMO_USER_ID = /^00000000-0000-4000-8000-[0-9a-f]{12}$/;

/** ทุก id ที่ส่งมา (ไม่นับว่าง) เป็นบัญชีตัวอย่าง */
export function demoBots(...ids: (string | null | undefined)[]): boolean {
  if (dataSourceMode() !== "supabase") return true;
  return ids.every((id) => !id || DEMO_USER_ID.test(id));
}
