/**
 * รายชื่อฟังก์ชัน Postgres ที่เรียกผ่าน POST /api/rpc/<ชื่อ> ได้ (docs/BACKEND.md ข้อ 3)
 * ไม่อยู่ในรายการนี้ = 404 · ฟังก์ชันจริงอยู่ใน supabase/migrations/ (รับ p_actor เป็นพารามิเตอร์แรกเสมอ)
 *
 * - texts: ข้อความที่คนอื่นจะเห็น → ส่งเข้า moderateServer() ก่อนเรียกฟังก์ชัน (D-023)
 *   รายงาน/ข้อพิพาท/เหตุผลถอนตัว ไม่คัดกรอง เพราะต้องยกคำพูดของผู้กระทำได้
 * - allowContact: แชทพิมพ์เบอร์ได้ (หน้าแชทเตือนแทน) · โพสต์สาธารณะห้าม
 * - what: คำนำหน้าข้อความแจ้งเมื่อไม่ผ่าน เช่น "ส่งรีวิวไม่ได้: …" (ค่าเริ่มต้น "โพสต์")
 * - budget: งบที่ต้องไม่เกิน PRICE_CAP (lib/moderation.ts)
 *
 * ฟังก์ชันร้าน/ตลาดอยู่ใน lib/server/rpc/market.ts · หน้าร้าน/กิจกรรม/เดโมอยู่ใน lib/server/rpc/social.ts
 * ชื่อพารามิเตอร์ใน texts ต้องตรงกับชื่อใน SQL (p_…)
 */
import { MARKET_RPC } from "@/lib/server/rpc/market";
import { SOCIAL_RPC } from "@/lib/server/rpc/social";

export type RpcArgs = Record<string, unknown>;

export type RpcSpec = {
  /** ป้ายที่ใช้ใน moderation_log และข้อความผิดพลาด */
  where: string;
  texts?: (args: RpcArgs) => (string | undefined)[];
  allowContact?: boolean;
  what?: string;
  budget?: (args: RpcArgs) => number | undefined;
  /** ฟังก์ชัน DEMO: gateway ตอบ 404 เว้นแต่ตั้ง ALLOW_DEMO_RPC=true */
  demo?: true;
  /** ทำต่อหลังฟังก์ชันสำเร็จ (เช่น ลบไฟล์) · ล้มได้โดยไม่ทำให้คำขอล้ม */
  after?: (data: unknown) => Promise<void>;
};

/** ลบรูปเอกสารที่ตรวจแล้วออกจาก bucket id-docs (FR-30) · import ตอนใช้ เพื่อให้ไฟล์นี้ไม่ผูกกับ server-only */
const removeVerifiedDocs = async (data: unknown) => {
  const cleanup = await import("@/lib/server/storage-cleanup");
  await cleanup.removeVerifiedDocs(data);
};

const str = (v: unknown): string | undefined => (typeof v === "string" ? v : undefined);
const num = (v: unknown): number | undefined => (typeof v === "number" && Number.isFinite(v) ? v : typeof v === "string" && v.trim() !== "" && Number.isFinite(Number(v)) ? Number(v) : undefined);
const obj = (v: unknown): RpcArgs => (v && typeof v === "object" && !Array.isArray(v) ? (v as RpcArgs) : {});
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);

/** ชื่อ/รายละเอียดของรายการใน p_items: [{ name, qty, price, detail }] */
const itemTexts = (v: unknown) => list(v).flatMap((it) => [str(obj(it).name), str(obj(it).detail)]);

export const RPC: Record<string, RpcSpec> = {
  /* ---------- วงจรงาน (D-019 ถึง D-022) ---------- */
  create_task: {
    where: "ฝากงานบริการ",
    texts: (a) => {
      const gift = obj(a.p_gift);
      return [
        str(a.p_title),
        str(a.p_note),
        ...itemTexts(a.p_items),
        str(gift.recipientName ?? gift.recipient_name),
        str(gift.message),
      ];
    },
  },
  accept_job: { where: "รับงาน" },
  pay_task: { where: "ชำระเงิน" },
  start_job: { where: "เริ่มงาน" },
  deliver_job: { where: "แจ้งส่งของ" },
  release_task: { where: "ได้รับของแล้ว" },
  cancel_task: { where: "ยกเลิกงาน" },
  replace_runner: { where: "เปลี่ยนคนรับงาน" },
  repost_task: { where: "โพสต์งานอีกครั้ง" },
  withdraw_job: { where: "ถอนตัวจากงาน" },
  sweep_expired: { where: "ปิดงานหมดเวลา" },
  open_dispute: { where: "เปิดข้อพิพาท" },
  submit_review: { where: "รีวิว", what: "ส่งรีวิว", texts: (a) => [str(a.p_comment)] },

  /* ---------- ประกาศขอยืม + ข้อเสนอ (D-025) ---------- */
  create_request: {
    where: "โพสต์คำขอ",
    texts: (a) => [str(a.p_title), str(a.p_detail)],
    budget: (a) => num(a.p_budget),
  },
  cancel_request: { where: "ลบคำขอ" },
  extend_request: { where: "ต่อเวลาคำขอ" },
  send_offer: { where: "ข้อเสนอราคา", what: "ส่งข้อเสนอ", texts: (a) => [str(a.p_message)] },
  accept_offer: { where: "ยอมรับข้อเสนอ" },
  decline_offer: { where: "ปฏิเสธข้อเสนอ" },

  /* ---------- แชท (D-026) ---------- */
  send_message: { where: "แชท", what: "ส่งข้อความ", texts: (a) => [str(a.p_text)], allowContact: true },
  // เสียงคัดกรองคำไม่ได้ ใช้การรายงานแทน (D-026)
  send_voice_message: { where: "ข้อความเสียง" },
  mark_thread_read: { where: "อ่านแชท" },
  // p_title = ชื่อสินค้า/ประกาศที่ผ่านการคัดกรองตอนลงประกาศแล้ว
  open_thread: { where: "เปิดแชท" },
  set_thread_pinned: { where: "ปักหมุดแชท" },
  set_nickname: { where: "ชื่อเล่น", what: "ตั้งชื่อเล่น", texts: (a) => [str(a.p_nickname)] },

  /* ---------- session / ผู้ใช้ ---------- */
  set_role: { where: "สลับโหมด" },
  set_ant_online: { where: "สถานะรับงาน" },
  block_user: { where: "บล็อกผู้ใช้" },
  unblock_user: { where: "เลิกบล็อกผู้ใช้" },

  /* ---------- รายงาน (ไม่คัดกรอง — ต้องยกคำพูดของผู้กระทำได้ D-023) · แจ้งเตือน ---------- */
  create_report: { where: "รายงาน" },
  set_report_status: { where: "สถานะรายงาน (แอดมิน)" },
  resolve_dispute: { where: "ตัดสินข้อพิพาท (แอดมิน)" },
  mark_all_notifications_read: { where: "อ่านแจ้งเตือนทั้งหมด" },

  /* ---------- ยืนยันตัวตน (migration 700 · FR-26, FR-27, FR-30) — ไม่คัดกรอง ไม่มีข้อความที่คนอื่นเห็น ---------- */
  submit_student_card: { where: "ส่งบัตรนักศึกษา" },
  submit_id_card: { where: "ส่งบัตรประชาชน" },
  review_verification: { where: "ตรวจเอกสาร (แอดมิน)", after: removeVerifiedDocs },
  demo_approve_verification: { where: "DEMO: อนุมัติเอกสาร", demo: true, after: removeVerifiedDocs },

  /* ---------- ตะกร้า สั่งอาหาร ร้านนักศึกษา ตลาด (migration 650) ---------- */
  ...MARKET_RPC,

  /* ---------- หน้าร้าน ติดตาม รีวิวโปรไฟล์ กิจกรรม ของหาย ห่าน เดโม (migration 660) ---------- */
  ...SOCIAL_RPC,
};

/** หา spec แบบไม่หลงไปเจอ key ของ prototype (เช่น "constructor") */
export function rpcSpec(fn: string): RpcSpec | undefined {
  return Object.hasOwn(RPC, fn) ? RPC[fn] : undefined;
}
