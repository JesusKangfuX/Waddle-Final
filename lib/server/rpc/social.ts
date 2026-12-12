/**
 * ฟังก์ชันของ migration 660 (หน้าร้าน ติดตาม รีวิวโปรไฟล์ กิจกรรม ของหาย ห่าน และตัวช่วยเดโม)
 * รวมเข้า RPC ใน lib/server/rpc-registry.ts — ชื่อพารามิเตอร์ตรงกับ SQL (p_…)
 * demo: true = เปิดเฉพาะเมื่อ ALLOW_DEMO_RPC=true
 */
import type { RpcArgs, RpcSpec } from "@/lib/server/rpc-registry";
import { str, strList } from "@/lib/server/rpc-text";

/** RpcSpec + ธง demo (เผื่อ RpcSpec ยังไม่มีฟิลด์นี้) */
type SocialSpec = RpcSpec & { demo?: true };

const obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
/** ชื่อหมวดย่อยในร้าน: p_sections = { idสินค้า: ชื่อหมวด } */
const sectionNames = (a: RpcArgs) => {
  const s = a.p_sections;
  return s && typeof s === "object" && !Array.isArray(s) ? Object.values(s as RpcArgs).map(str) : [];
};

export const SOCIAL_RPC: Record<string, SocialSpec> = {
  /* ---------- หน้าโปรไฟล์ร้าน ---------- */
  update_storefront: {
    where: "หน้าร้าน",
    what: "บันทึกหน้าร้าน",
    texts: (a) => [str(a.p_headline), str(a.p_bio), ...sectionNames(a)],
  },
  set_follow: { where: "ติดตาม" },
  set_my_avatar: { where: "รูปโปรไฟล์" },
  submit_profile_review: {
    where: "รีวิวโปรไฟล์",
    what: "ส่งรีวิว",
    texts: (a) => [str(a.p_comment), ...strList(a.p_tags)],
  },

  /* ---------- กิจกรรม ---------- */
  create_activity: {
    where: "กิจกรรม",
    texts: (a) => {
      const e = obj(a.p_extra);
      return [str(a.p_title), str(a.p_description), str(a.p_place), str(e.prize), str(e.subject), str(e.bring)];
    },
  },
  join_activity: { where: "เข้าร่วมกิจกรรม" },
  leave_activity: { where: "ออกจากกิจกรรม" },
  cancel_activity: { where: "ยกเลิกกิจกรรม" },
  update_activity: {
    where: "แก้ไขกิจกรรม",
    texts: (a) => {
      const e = obj(a.p_extra);
      return [str(a.p_title), str(a.p_description), str(a.p_place), str(e.prize), str(e.subject), str(e.bring)];
    },
  },

  /* ---------- ของหาย / เจอของ ---------- */
  create_lost_found: {
    where: "Lost & Found",
    texts: (a) => [str(a.p_title), str(a.p_description), str(a.p_place)],
  },
  resolve_lost_found: { where: "Lost & Found" },
  delete_lost_found: { where: "Lost & Found" },
  update_lost_found: {
    where: "แก้ไขประกาศของหาย",
    texts: (a) => [str(a.p_title), str(a.p_description), str(a.p_place)],
  },

  /* ---------- ห่านประจำตัว ---------- */
  bump_goose: { where: "ห่านประจำตัว (เดโม)", demo: true },
  clear_evolution: { where: "ห่านประจำตัว" },

  /* ---------- ตัวช่วยเดโม ---------- */
  demo_simulate_next: { where: "จำลองอีกฝ่าย (เดโม)", demo: true },
  demo_runner_withdraw: { where: "จำลองมดถอนตัว (เดโม)", demo: true },
  demo_expire: { where: "จำลองหมดเวลา (เดโม)", demo: true },
  demo_tick_request: { where: "จำลองข้อเสนอ (เดโม)", demo: true },
  demo_simulate_requester_accept: { where: "จำลองคนฝากยอมรับ (เดโม)", demo: true },
  demo_simulate_shop_order: { where: "จำลองออเดอร์ (เดโม)", demo: true },
  demo_seller_post_new: { where: "จำลองร้านลงของใหม่ (เดโม)", demo: true },
};
