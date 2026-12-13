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
import { str } from "@/lib/server/rpc-text";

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
  /**
   * ต้องส่งรหัส p_reset_key ตรงกับ env DEMO_RESET_KEY (ฝั่งเซิร์ฟเวอร์) · ไม่ตั้ง env = ปิดทุกคน
   * เหตุผล: ทุกคนเข้าบัญชีตัวอย่างได้ด้วย Autofill → ล็อกตามบัญชีไม่ช่วย ผู้ชมกดล้างข้อมูลกลางเดโมได้
   */
  resetKey?: true;
  /** ทำต่อหลังฟังก์ชันสำเร็จ (เช่น ลบไฟล์) · ล้มได้โดยไม่ทำให้คำขอล้ม */
  after?: (data: unknown) => Promise<void>;
  /** ทำต่อเมื่อฐานปฏิเสธ (เช่น ลบรูปบัตรที่เพิ่งอัป ไม่ให้ค้างใน storage · B-133) · userId = ผู้เรียก */
  onError?: (args: RpcArgs, userId: string) => Promise<void>;
};

/** ลบรูปเอกสารที่ตรวจแล้วออกจาก bucket id-docs (FR-30) · import ตอนใช้ เพื่อให้ไฟล์นี้ไม่ผูกกับ server-only */
const removeVerifiedDocs = async (data: unknown) => {
  const cleanup = await import("@/lib/server/storage-cleanup");
  await cleanup.removeVerifiedDocs(data);
};

/** ฐานปฏิเสธเอกสาร → ลบรูปที่เพิ่งอัป (เฉพาะไฟล์ในโฟลเดอร์ของผู้เรียกเอง) */
const removeRejectedDocs = async (args: RpcArgs, userId: string) => {
  const paths = [args.p_doc_path, args.p_card_path, args.p_selfie_path]
    .filter((p): p is string => typeof p === "string" && p.length > 0 && !p.includes(".."))
    .map((p) => p.replace(/^id-docs\//, ""))
    .filter((p) => p.startsWith(`${userId}/`));
  if (!paths.length) return;
  const cleanup = await import("@/lib/server/storage-cleanup");
  await cleanup.removeStorageObjects("id-docs", paths);
};

const num = (v: unknown): number | undefined => (typeof v === "number" && Number.isFinite(v) ? v : typeof v === "string" && v.trim() !== "" && Number.isFinite(Number(v)) ? Number(v) : undefined);
const obj = (v: unknown): RpcArgs => (v && typeof v === "object" && !Array.isArray(v) ? (v as RpcArgs) : {});
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);

/** ชื่อ/รายละเอียดของรายการใน p_items: [{ name, qty, price, detail }] */
const itemTexts = (v: unknown) => list(v).flatMap((it) => [str(obj(it).name), str(obj(it).detail)]);

/** ข้อความของบริการฟรีแลนซ์ใน p_input (NewGigInput) ที่ลูกค้าจะเห็น */
const gigTexts = (v: unknown) => {
  const g = obj(v);
  return [
    str(g.title),
    str(g.customType),
    ...list(g.tags).map(str),
    str(g.summary),
    str(g.description),
    str(g.area),
    ...list(g.includes).map(str),
    ...list(g.portfolio).flatMap((p) => [str(obj(p).title), str(obj(p).caption), str(obj(p).client)]),
  ];
};

/** ข้อความของโพสต์หาฟรีแลนซ์ใน p_input (NewJobPostInput) */
const jobPostTexts = (v: unknown) => {
  const j = obj(v);
  return [str(j.title), str(j.customType), str(j.detail), str(j.place), str(j.references), ...list(j.answers).flatMap((x) => [str(obj(x).q), str(obj(x).a)])];
};

export const RPC: Record<string, RpcSpec> = {
  /* ---------- ฟรีแลนซ์: บริการของฉัน (migration 20261210001000) ---------- */
  create_gig: { where: "บริการฟรีแลนซ์", what: "บันทึกบริการ", texts: (a) => gigTexts(a.p_input) },
  update_gig: { where: "บริการฟรีแลนซ์", what: "บันทึกบริการ", texts: (a) => gigTexts(a.p_input) },
  set_gig_status: { where: "สถานะบริการ" },
  open_gig_thread: { where: "แชท", what: "ส่งข้อความ", texts: (a) => [str(a.p_opener)], allowContact: true },
  send_quote: {
    where: "ใบเสนอราคา",
    what: "ส่งใบเสนอราคา",
    texts: (a) => {
      const i = obj(a.p_input);
      return [str(i.title), str(i.scope), str(i.meetPlace), ...list(i.milestones).map((m) => str(obj(m).title))];
    },
  },
  accept_quote: { where: "ยอมรับใบเสนอราคา" },
  create_job_post: { where: "โพสต์หาฟรีแลนซ์", what: "โพสต์งาน", texts: (a) => jobPostTexts(a.p_input), allowContact: true },
  update_job_post: { where: "โพสต์หาฟรีแลนซ์", what: "บันทึกการแก้ไข", texts: (a) => jobPostTexts(a.p_input), allowContact: true },
  close_job_post: { where: "ปิดโพสต์หาฟรีแลนซ์" },
  delete_job_post: { where: "ลบโพสต์หาฟรีแลนซ์" },
  send_proposal: {
    where: "ข้อเสนองานฟรีแลนซ์",
    what: "ส่งข้อเสนอ",
    texts: (a) => {
      const i = obj(a.p_input);
      return [str(i.message), ...list(i.scope).map(str), ...list(i.milestones).map((m) => str(obj(m).title))];
    },
  },
  withdraw_proposal: { where: "ถอนข้อเสนอ" },
  accept_proposal: { where: "เลือกข้อเสนอ" },
  deliver_work: { where: "ส่งงานฟรีแลนซ์", what: "ส่งงาน", texts: (a) => [str(a.p_note), str(a.p_link)], allowContact: true },
  request_revision: { where: "ขอแก้งาน", what: "ขอแก้", texts: (a) => [str(a.p_note)] },
  decline_quote: { where: "ปฏิเสธใบเสนอราคา", what: "ปฏิเสธใบเสนอราคา", texts: (a) => [str(a.p_reason)] },
  request_quote: {
    where: "คำขอใบเสนอราคา",
    what: "ส่งคำขอ",
    texts: (a) => {
      const i = obj(a.p_input);
      return [str(i.detail), str(i.place), ...list(i.answers).flatMap((x) => [str(obj(x).q), str(obj(x).a)])];
    },
  },

  /* ---------- วงจรงาน (D-019 ถึง D-022) ---------- */
  create_task: {
    where: "ฝากงานบริการ",
    texts: (a) => {
      const gift = obj(a.p_gift);
      const parcel = obj(a.p_parcel);
      return [
        str(a.p_title),
        str(a.p_note),
        ...itemTexts(a.p_items),
        str(gift.recipientName ?? gift.recipient_name),
        str(gift.message),
        // B-21: ชื่อจุดรับ/ส่ง (เช่น "ซื้อที่ร้าน") และช่องข้อความในงานพัสดุ/ปริ้น/ห้องสมุด ที่คนอื่นเห็นในงาน
        str(obj(a.p_pickup).label),
        str(obj(a.p_dropoff).label),
        str(parcel.labelName),
        // R-18: เลขพัสดุ (Flash/Kerry/J&T ฯลฯ) มีตัวเลขยาวคล้ายเบอร์โทร → ตรวจเฉพาะตัวอักษร ไม่ตรวจตัวเลข
        (str(parcel.tracking) ?? "").replace(/\d/g, " "),
        str(parcel.carrier),
        str(parcel.receiverName),
        str(obj(a.p_print).size),
        str(obj(a.p_library).zone),
      ];
    },
  },
  accept_job: { where: "รับงาน" },
  pay_task: { where: "ชำระเงิน" },
  top_up: { where: "เติมเงินกระเป๋า" },
  // เหรียญ + คูปอง (frontend2 · migration 20261210002600)
  get_rewards: { where: "เหรียญ Waddle" },
  check_in: { where: "เช็กอินรายวัน" },
  watch_ad: { where: "ดูโฆษณา" },
  claim_quest: { where: "รับเหรียญภารกิจ" },
  redeem_coupon: { where: "แลกคูปอง" },
  list_my_coupons: { where: "คูปองของฉัน" },
  // frontend2: ใบเสร็จค่าของ · คนรับงานยกเลิกให้ · ร้านพร้อมให้รับ · ฟรีแลนซ์ขอเลื่อน
  submit_receipt: { where: "ส่งใบเสร็จ" },
  runner_cancel_job: { where: "ยกเลิกงานให้คนฝาก", what: "ยกเลิก", texts: (a) => [str(a.p_note)] },
  mark_order_ready: { where: "แจ้งพร้อมให้รับ" },
  extend_freelance_deadline: { where: "ขอเลื่อนกำหนดส่ง", what: "ขอเลื่อน", texts: (a) => [str(a.p_reason)], allowContact: true },
  withdraw_earnings: { where: "ถอนรายได้" },
  start_job: { where: "เริ่มงาน" },
  deliver_job: { where: "แจ้งส่งของ" },
  release_task: { where: "ได้รับของแล้ว" },
  cancel_task: { where: "ยกเลิกงาน" },
  replace_runner: { where: "เปลี่ยนคนรับงาน" },
  repost_task: { where: "โพสต์งานอีกครั้ง" },
  withdraw_job: { where: "ถอนตัวจากงาน", what: "บันทึกเหตุผล", texts: (a) => [str(a.p_note)] },
  sweep_expired: { where: "ปิดงานหมดเวลา" },
  open_dispute: { where: "เปิดข้อพิพาท" },
  submit_review: { where: "รีวิว", what: "ส่งรีวิว", texts: (a) => [str(a.p_comment)] },
  submit_store_review: { where: "รีวิวร้าน", what: "ส่งรีวิว", texts: (a) => [str(a.p_comment)] },

  /* ---------- ประกาศขอยืม + ข้อเสนอ (D-025) ---------- */
  create_request: {
    where: "โพสต์คำขอ",
    // B-135: ช่องสถานที่ขึ้นบอร์ดให้ทุกคนเห็น → กรองคำด้วย (เดิมกรองแค่หัวข้อกับรายละเอียด)
    texts: (a) => [str(a.p_title), str(a.p_detail), str((a.p_place as { label?: unknown } | null | undefined)?.label)],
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
  // p_title ไปขึ้นในรายการแชทของอีกฝ่าย → ตรวจด้วย (เรียก API ตรงใส่อะไรก็ได้ · B-21)
  open_thread: { where: "เปิดแชท", what: "เปิดแชท", texts: (a) => [str(a.p_title)] },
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
  admin_remove_content: { where: "นำเนื้อหาออก (แอดมิน)" },
  admin_set_suspended: { where: "ระงับบัญชี (แอดมิน)" },
  admin_list_suspended: { where: "บัญชีที่ถูกระงับ (แอดมิน)" },
  admin_task_messages: { where: "ประวัติแชทของงาน (แอดมิน)" },
  mark_all_notifications_read: { where: "อ่านแจ้งเตือนทั้งหมด" },

  /* ---------- ยืนยันตัวตน (migration 700 · FR-26, FR-27, FR-30) — ไม่คัดกรอง ไม่มีข้อความที่คนอื่นเห็น ---------- */
  submit_student_card: { where: "ส่งบัตรนักศึกษา", after: removeVerifiedDocs, onError: removeRejectedDocs },
  submit_id_card: { where: "ส่งเอกสารยืนยันตัวตน", after: removeVerifiedDocs, onError: removeRejectedDocs },
  review_verification: { where: "ตรวจเอกสาร (แอดมิน)", after: removeVerifiedDocs },
  demo_approve_verification: { where: "DEMO: อนุมัติเอกสาร", demo: true, after: removeVerifiedDocs },

  /* ---------- ตะกร้า สั่งอาหาร ร้านนักศึกษา ตลาด (migration 650) ---------- */
  ...MARKET_RPC,

  /* ---------- หน้าร้าน ติดตาม รีวิวโปรไฟล์ กิจกรรม ของหาย ห่าน เดโม (migration 660) ---------- */
  ...SOCIAL_RPC,

  /* ---------- frontend v2 (migration 20261209000300) ---------- */
  // งานในมอ: แก้/ลบงาน · ข้อเสนอค่าหิ้ว (D-054, D-057, D-071)
  update_task: { where: "แก้ไขงานฝาก", what: "บันทึกการแก้ไข", texts: (a) => [str(a.p_note)] },
  delete_task: { where: "ลบงาน" },
  bid_job: { where: "เสนอค่าหิ้ว", what: "ส่งข้อเสนอ", texts: (a) => [str(a.p_message)] },
  withdraw_bid: { where: "ถอนข้อเสนอค่าหิ้ว" },
  accept_bid: { where: "เลือกข้อเสนอค่าหิ้ว" },
  decline_bid: { where: "ปฏิเสธข้อเสนอค่าหิ้ว" },
  demo_task_bid: { where: "DEMO: มีคนเสนอค่าหิ้ว", demo: true },
  demo_accept_my_bid: { where: "DEMO: คนฝากเลือกข้อเสนอ", demo: true },
  demo_auto_release: { where: "DEMO: โอนอัตโนมัติ", demo: true },
  demo_customer_inquiry: { where: "DEMO: ลูกค้าทักถามบริการ", demo: true },
  demo_seller_quote: { where: "DEMO: ฟรีแลนซ์ส่งใบเสนอราคา", demo: true },
  demo_buyer_accept_quote: { where: "DEMO: ลูกค้ายอมรับใบเสนอราคา", demo: true },
  demo_client_accept_proposal: { where: "DEMO: ผู้จ้างเลือกข้อเสนอ", demo: true },
  // จุดนัดรับของฉัน (D-082)
  add_pickup_point: { where: "สถานที่นัดรับ", what: "เพิ่มสถานที่", texts: (a) => [str(a.p_name), str(a.p_hint)] },
  delete_pickup_point: { where: "ลบสถานที่นัดรับ" },
  // ตลาด · ประกาศขอยืม
  update_listing: { where: "ตลาด", what: "บันทึกการแก้ไข", texts: (a) => [str(a.p_title), str(a.p_description)] },
  set_listing_status: { where: "สถานะสินค้า" },
  delete_listing: { where: "ลบสินค้า" },
  update_request: {
    where: "แก้ไขคำขอ",
    what: "บันทึกการแก้ไข",
    texts: (a) => [str(a.p_title), str(a.p_detail)],
    budget: (a) => num(a.p_budget),
  },
  // ร้าน: โปรด · ผู้ช่วยร้าน · ทวงลูกค้า (D-115)
  toggle_favorite: { where: "รายการโปรด" },
  set_shop_staff: { where: "ผู้ช่วยร้าน" },
  leave_shop_staff: { where: "ผู้ช่วยร้าน" },
  respond_shop_invite: { where: "ผู้ช่วยร้าน" },
  remind_shop_customer: { where: "ทวงลูกค้า" },
  seed_shop_demo: { where: "DEMO: เติมข้อมูลตัวอย่างร้าน", demo: true },
  // บัญชี · กิจกรรม
  set_my_name: { where: "ชื่อที่แสดง", what: "บันทึกชื่อ", texts: (a) => [str(a.p_name)] },
  set_my_username: { where: "ชื่อผู้ใช้", what: "บันทึกชื่อผู้ใช้", texts: (a) => [str(a.p_username)] },
  set_my_phone: { where: "เบอร์โทร" },
  set_my_faculty: { where: "คณะ/คำบอกสั้น ๆ", what: "บันทึกคณะ", texts: (a) => [str(a.p_faculty)] },
  activity_chat: { where: "แชทกลุ่มกิจกรรม" },
  demo_reset_by: { where: "DEMO: รีเซ็ตข้อมูลเดโม", demo: true, resetKey: true },
};

/** หา spec แบบไม่หลงไปเจอ key ของ prototype (เช่น "constructor") */
export function rpcSpec(fn: string): RpcSpec | undefined {
  return Object.hasOwn(RPC, fn) ? RPC[fn] : undefined;
}
