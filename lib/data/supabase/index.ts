/**
 * DataSource ตัวจริง (Supabase) — ประกอบจากหลายส่วน แต่ละส่วน implement บางเมธอดของ DataSource
 * TypeScript ตรวจว่าครบทุกเมธอด (lib/data/source.ts)
 *
 * session.ts  ผู้ใช้ ล็อกอิน ยืนยันตัวตน ห่าน            (D1)
 * tasks.ts    งาน มด กระเป๋าเงิน ประกาศขอยืม แอดมิน     (D1)
 * chat.ts     แชท ข้อความเสียง แจ้งเตือน รายงาน subscribe (D2)
 * market.ts   จุดนัดรับ ร้าน เมนู ตะกร้า ตลาด ค้นหา        (D2)
 * social.ts   หน้าร้าน ติดตาม รีวิวโปรไฟล์ กิจกรรม ของหาย (D2)
 */
import type { DataSource } from "@/lib/data/source";
import { sessionPart } from "@/lib/data/supabase/session";
import { adminPart, requestsPart, tasksPart } from "@/lib/data/supabase/tasks";
import { chatPart, subscribe } from "@/lib/data/supabase/chat";
import { marketPart } from "@/lib/data/supabase/market";
import { socialPart } from "@/lib/data/supabase/social";

export const data: DataSource = {
  ...sessionPart,
  ...tasksPart,
  ...requestsPart,
  ...adminPart,
  ...chatPart,
  ...marketPart,
  ...socialPart,
  subscribe,
};
