/**
 * ส่วนงาน / มด / กระเป๋าเงิน / ประกาศขอยืม + ข้อเสนอ / แอดมิน ของ DataSource (โหมด supabase)
 * อ่าน: ตาราง/วิวตรง ๆ (RLS กรองให้) · เขียน: rpc() เท่านั้น
 * ลำดับ/ตัวกรองเหมือน mock (lib/data/mock/index.ts)
 */
import type { DataSource } from "@/lib/data/source";
import type { AdminChatLine, AdminStats, Task } from "@/lib/data/types";
import { emitChange } from "@/lib/data/supabase/bus";
import { rpc } from "@/lib/data/supabase/rpc";
import { mapModerationLog, mapOffer, mapReport, mapRequest, mapReview, mapTask, mapWallet, type Row } from "@/lib/data/supabase/mappers";
import { currentUserId, myBlockedIds, requireUserId, sb } from "@/lib/data/supabase/session";
import { publicImage, signedUrl, uploadDataUrl } from "@/lib/data/supabase/uploads";

/* ---------------- ปิดงานหมดเวลา (pg_cron ทำทุกนาทีอยู่แล้ว ตรงนี้แค่เร่ง) ---------------- */
const SWEEP_EVERY_MS = 20_000;
let lastSweep = 0;

/** เรียก sweep_expired ไม่เกินทุก 20 วิ — ไม่รอผล ไม่แสดง error */
async function maybeSweep(): Promise<boolean> {
  const now = Date.now();
  if (now - lastSweep < SWEEP_EVERY_MS) return false;
  lastSweep = now;
  if (!(await currentUserId())) return false;
  try {
    const changed = Boolean(await rpc<boolean>("sweep_expired", {}, { silent: true }));
    // มีงานเปลี่ยนสถานะ → ให้หน้าจอดึงใหม่
    if (changed) emitChange();
    return changed;
  } catch {
    return false;
  }
}

function sweepInBackground() {
  void maybeSweep();
}

async function taskById(id: string): Promise<Task | null> {
  if (!id) return null;
  const { data, error } = await sb().from("task_view").select("*").eq("id", id).maybeSingle();
  if (error || !data) return null;
  const t = mapTask(data as Row);
  // รูปใบเสร็จอยู่ใน bucket handoff (ส่วนตัว) → ขอ URL ชั่วคราว
  if (t.receipt?.photo) t.receipt = { ...t.receipt, photo: (await signedUrl("handoff", t.receipt.photo)) ?? t.receipt.photo };
  // รูปตอนส่งของ (B-38) และรูปหลักฐานข้อพิพาท (B-52) ก็อยู่ใน bucket ส่วนตัว
  if (t.handoffPhoto) t.handoffPhoto = (await signedUrl("handoff", t.handoffPhoto)) ?? t.handoffPhoto;
  if (t.dispute?.photos?.length) {
    const photos = await Promise.all(t.dispute.photos.map((p) => signedUrl("evidence", p)));
    t.dispute = { ...t.dispute, photos: photos.filter((p): p is string => Boolean(p)) };
  }
  // รีวิวร้านของงานนี้ (B-112) → หน้ารีวิวรู้ว่าร้านไหนรีวิวแล้ว
  if (t.storeId && t.status === "released") {
    const { data: sr } = await sb().from("store_reviews").select("*").eq("task_id", t.id);
    if (sr?.length) t.storeReviews = (sr as Row[]).map((r) => mapReview({ ...r, to_id: r.store_id }));
  }
  return t;
}

let tickOff = false;
async function offerCount(requestId: string): Promise<number> {
  const { count } = await sb().from("offers").select("id", { count: "exact", head: true }).eq("request_id", requestId);
  return count ?? 0;
}

async function mustTask(id: string): Promise<Task> {
  const t = await taskById(id);
  if (!t) throw new Error("ไม่พบงานนี้");
  return t;
}

const byNewest = <T extends { createdAt: string }>(a: T, b: T) => b.createdAt.localeCompare(a.createdAt);

/* ================================================================== */
/* งาน + มด + กระเป๋าเงิน                                               */
/* ================================================================== */
export const tasksPart: Pick<
  DataSource,
  | "listMyTasks"
  | "getTask"
  | "createTask"
  | "payTask"
  | "cancelTask"
  | "releaseTask"
  | "replaceRunner"
  | "repostTask"
  | "sweepExpired"
  | "demoExpire"
  | "demoRunnerWithdraw"
  | "openDispute"
  | "submitReview"
  | "submitStoreReview"
  | "listStoreReviews"
  | "simulateNext"
  | "listOpenJobs"
  | "listMyJobs"
  | "acceptJob"
  | "startJob"
  | "deliverJob"
  | "withdrawJob"
  | "listWallet"
  | "submitReceipt"
  | "runnerCancelJob"
  | "markOrderReady"
  | "extendFreelanceDeadline"
> = {
  async listMyTasks() {
    sweepInBackground();
    const uid = await currentUserId();
    if (!uid) return [];
    const [{ data }, blocked] = await Promise.all([sb().from("task_view").select("*").eq("requester_id", uid).order("created_at", { ascending: false }), myBlockedIds(uid)]);
    return (data ?? [])
      .map((r) => mapTask(r as Row))
      .filter((t) => !blocked.has(t.antId ?? ""))
      .sort(byNewest);
  },

  async getTask(id) {
    sweepInBackground();
    return taskById(id);
  },

  async createTask(input) {
    // รูปพัสดุ (frontend2) เป็น data URL → อัปโหลดขึ้น banners/<ฉัน>/ แล้วเก็บเป็น URL (ข้อมูลที่ส่งเข้า RPC มีเพดานขนาด)
    const parcel = input.parcel?.photo?.startsWith("data:") ? { ...input.parcel, photo: await publicImage(await requireUserId(), input.parcel.photo) } : input.parcel;
    const id = await rpc<string>("create_task", {
      p_kind: input.kind,
      p_title: input.title,
      p_pickup: input.pickup,
      p_dropoff: input.dropoff,
      p_items: input.items,
      p_fee: input.fee,
      p_note: input.note ?? null,
      p_wait_minutes: input.waitMinutes ?? null,
      p_listing_id: input.listingId ?? null,
      p_laundry: input.laundry ?? null,
      p_library: input.library ?? null,
      p_parcel: parcel ?? null,
      p_gift: input.gift ?? null,
      p_suggested_fee: input.suggestedFee ?? null,
      p_request_category: input.requestCategory ?? null,
      p_print: input.print ?? null,
    });
    return mustTask(id);
  },

  async payTask(id, method, couponId) {
    // ไม่ระบุ = จำลอง (DEMO) · credit = ตัดจากกระเป๋า Waddle (ฐานตรวจยอดและคืนเงินให้เองถ้างานถูกยกเลิก)
    // couponId = คูปองที่แลกด้วยเหรียญ (frontend2) ฐานคิดส่วนลดเอง · Waddle ออกส่วนต่าง คนรับงานได้เต็ม
    await rpc("pay_task", { p_task: id, p_method: method ?? "demo", ...(couponId ? { p_coupon: couponId } : {}) });
  },
  async cancelTask(id) {
    await rpc("cancel_task", { p_task: id });
  },
  async releaseTask(id) {
    await rpc("release_task", { p_task: id });
  },
  async replaceRunner(id) {
    await rpc("replace_runner", { p_task: id });
  },
  async repostTask(id) {
    await rpc("repost_task", { p_task: id });
  },

  /** ExpiryTicker เรียกทุก 3 วิ — ยิงเซิร์ฟเวอร์ไม่เกินทุก 20 วิ และไม่ throw */
  async sweepExpired() {
    return maybeSweep();
  },
  async demoExpire(target) {
    await rpc("demo_expire", { p_type: target.type, p_id: target.id });
  },
  async demoRunnerWithdraw(id) {
    await rpc("demo_runner_withdraw", { p_task: id });
  },
  async openDispute(id, reason, detail, photos) {
    // รูปหลักฐาน → bucket evidence/<taskId>/ (ส่วนตัว: คนในงาน + แอดมิน) แล้วส่งพาธให้ฐานผูกกับข้อพิพาท (B-52)
    const paths = await Promise.all((photos ?? []).slice(0, 4).map((p) => uploadDataUrl("evidence", `${id}/`, p)));
    await rpc("open_dispute", { p_task: id, p_reason: reason, p_detail: detail, p_photos: paths });
  },
  // รีวิวร้านแยกจากรีวิวคนรับงาน (B-112: ตาราง store_reviews)
  async submitStoreReview(id, rating, comment, storeId) {
    await rpc("submit_store_review", { p_task: id, p_store: storeId ?? null, p_rating: rating, p_comment: comment });
  },
  async listStoreReviews(storeId) {
    const { data } = await sb().from("store_reviews").select("*").eq("store_id", storeId).order("at", { ascending: false }).limit(50);
    return ((data ?? []) as Row[]).map((r) => mapReview({ ...r, to_id: r.store_id }));
  },

  async submitReview(id, rating, comment) {
    await rpc("submit_review", { p_task: id, p_rating: rating, p_comment: comment });
  },
  async simulateNext(id) {
    await rpc("demo_simulate_next", { p_task: id });
  },

  async listOpenJobs() {
    sweepInBackground();
    const uid = await currentUserId();
    let q = sb().from("task_view").select("*").eq("status", "open").order("created_at", { ascending: false });
    if (uid) q = q.neq("requester_id", uid);
    const [{ data }, blocked] = await Promise.all([q, myBlockedIds(uid)]);
    return (data ?? [])
      .map((r) => mapTask(r as Row))
      .filter((t) => !t.antId && !blocked.has(t.requesterId))
      .sort(byNewest);
  },

  async listMyJobs() {
    sweepInBackground();
    const uid = await currentUserId();
    if (!uid) return [];
    const { data } = await sb().from("task_view").select("*").eq("ant_id", uid).order("created_at", { ascending: false });
    return (data ?? []).map((r) => mapTask(r as Row)).sort(byNewest);
  },

  async acceptJob(id) {
    await rpc("accept_job", { p_task: id });
  },
  async startJob(id) {
    await rpc("start_job", { p_task: id });
  },
  /** รูปส่งของ (data URL) อัปขึ้น bucket handoff/<taskId>/ ก่อน แล้วส่ง path ให้ deliver_job
   *  ค่าอื่นที่ไม่ใช่รูปจริง (เช่น ชื่อไฟล์แบบ mock) ไม่ส่งไป — DB ตรวจว่าไฟล์ต้องมีอยู่จริงในโฟลเดอร์ของงาน */
  async deliverJob(id, photo, handoff = "hand") {
    let path: string | null = null;
    if (photo && photo.startsWith("data:")) path = await uploadDataUrl("handoff", `${id}/`, photo);
    else if (photo && photo.startsWith(`${id}/`)) path = photo;
    await rpc("deliver_job", { p_task: id, p_photo: path, p_handoff: handoff });
  },
  async withdrawJob(id, reason, note) {
    await rpc("withdraw_job", { p_task: id, p_reason: reason, p_note: note ?? null });
  },
  /** ใบเสร็จค่าของ: อัปโหลดรูปขึ้น bucket handoff/<งาน>/ แล้วให้ฐานคิดส่วนต่างคืนคนฝาก */
  async submitReceipt(id, photo, amount) {
    if (!photo?.startsWith("data:image/")) throw new Error("แนบรูปใบเสร็จก่อน");
    const path = await uploadDataUrl("handoff", `${id}/`, photo);
    await rpc("submit_receipt", { p_task: id, p_photo: path, p_amount: Math.round(amount) });
  },
  async runnerCancelJob(id, note) {
    await rpc("runner_cancel_job", { p_task: id, p_note: note?.trim() || null });
  },
  async markOrderReady(id) {
    await rpc("mark_order_ready", { p_task: id });
  },
  async extendFreelanceDeadline(id, days, reason) {
    await rpc("extend_freelance_deadline", { p_task: id, p_days: Math.round(days), p_reason: reason });
  },

  async listWallet() {
    const uid = await currentUserId();
    if (!uid) return [];
    const { data } = await sb().from("wallet_entries").select("*").eq("user_id", uid).order("at", { ascending: false });
    return (data ?? []).map((r) => mapWallet(r as Row));
  },
};

/* ================================================================== */
/* ประกาศขอยืม + ข้อเสนอราคา                                           */
/* ================================================================== */
export const requestsPart: Pick<
  DataSource,
  | "listMyRequests"
  | "listRequestBoard"
  | "getRequest"
  | "listOffers"
  | "getOffer"
  | "createRequest"
  | "cancelRequest"
  | "extendRequest"
  | "sendOffer"
  | "acceptOffer"
  | "declineOffer"
  | "tickRequest"
  | "simulateRequesterAccept"
> = {
  async listMyRequests() {
    sweepInBackground();
    const uid = await currentUserId();
    if (!uid) return [];
    const { data } = await sb().from("service_requests").select("*").eq("requester_id", uid).order("created_at", { ascending: false });
    return (data ?? []).map((r) => mapRequest(r as Row));
  },

  async listRequestBoard() {
    sweepInBackground();
    const uid = await currentUserId();
    let q = sb().from("service_requests").select("*").eq("status", "open").eq("category", "borrow").gt("expires_at", new Date().toISOString()).order("created_at", { ascending: false });
    if (uid) q = q.neq("requester_id", uid);
    const [{ data }, blocked] = await Promise.all([q, myBlockedIds(uid)]);
    return (data ?? []).map((r) => mapRequest(r as Row)).filter((r) => !blocked.has(r.requesterId));
  },

  async getRequest(id) {
    const { data } = await sb().from("service_requests").select("*").eq("id", id).maybeSingle();
    return data ? mapRequest(data as Row) : null;
  },

  async listOffers(requestId) {
    const { data } = await sb().from("offers").select("*").eq("request_id", requestId).order("created_at", { ascending: true });
    return (data ?? []).map((r) => mapOffer(r as Row));
  },

  async getOffer(id) {
    const { data } = await sb().from("offers").select("*").eq("id", id).maybeSingle();
    return data ? mapOffer(data as Row) : null;
  },

  async createRequest(input) {
    const id = await rpc<string>("create_request", {
      p_category: input.category,
      p_title: input.title,
      p_detail: input.detail,
      p_place: input.place,
      p_urgency: input.urgency,
      p_budget: input.budget ?? null,
    });
    const r = await requestsPart.getRequest(id);
    if (!r) throw new Error("ไม่พบคำขอนี้");
    return r;
  },

  async cancelRequest(id) {
    await rpc("cancel_request", { p_request: id });
  },
  async extendRequest(id) {
    await rpc("extend_request", { p_request: id });
  },

  async sendOffer(requestId, input) {
    return rpc<string>("send_offer", {
      p_request: requestId,
      p_price: Math.round(input.price),
      p_eta_min: Math.round(input.etaMin),
      p_message: input.message,
    });
  },

  async acceptOffer(offerId) {
    const taskId = await rpc<string>("accept_offer", { p_offer: offerId });
    return mustTask(taskId);
  },

  async declineOffer(offerId) {
    await rpc("decline_offer", { p_offer: offerId });
  },

  /** DEMO: หน้าประกาศเรียกถี่ ๆ เพื่อจำลองข้อเสนอจากมด — ปิด DEMO อยู่ = ไม่ทำอะไร ไม่ throw */
  // เดิมไม่ silent → ทุก useQuery บนจอโหลดใหม่ทุก 2 วิ (B-27) · ตอนนี้แจ้งหน้าจอเฉพาะตอนมีข้อเสนอใหม่จริง
  // ปิด DEMO (เซิร์ฟเวอร์ตอบ error) → หยุดยิงจนโหลดหน้าใหม่
  async tickRequest(id) {
    if (tickOff) return;
    try {
      const before = await offerCount(id);
      await rpc("demo_tick_request", { p_request: id }, { silent: true });
      if ((await offerCount(id)) !== before) emitChange();
    } catch {
      tickOff = true;
    }
  },

  async simulateRequesterAccept(offerId) {
    return rpc<string>("demo_simulate_requester_accept", { p_offer: offerId });
  },
};

/* ================================================================== */
/* แอดมิน (แจ้งเตือน/รายงาน/ค้นหา อยู่ใน chat.ts และ market.ts ของ D2)  */
/* ================================================================== */
async function headCount(table: string, filter?: (q: ReturnType<typeof headQuery>) => ReturnType<typeof headQuery>): Promise<number> {
  const base = headQuery(table);
  const { count } = await (filter ? filter(base) : base);
  return count ?? 0;
}
function headQuery(table: string) {
  return sb().from(table).select("*", { count: "exact", head: true });
}

export const adminPart: Pick<
  DataSource,
  "listModerationLog" | "getAdminStats" | "listDisputes" | "listReports" | "resolveDispute" | "adminTaskMessages" | "setReportStatus" | "adminRemoveContent" | "adminSetSuspended" | "adminListSuspended"
> = {
  async adminRemoveContent(type, id, reason) {
    await rpc("admin_remove_content", { p_type: type, p_id: id, p_reason: reason?.trim() || null });
  },
  async adminSetSuspended(userId, suspended, reason) {
    await rpc("admin_set_suspended", { p_user: userId, p_suspended: suspended, p_reason: reason?.trim() || null });
  },
  async adminListSuspended() {
    // R-12: user_summary_view ไม่มี suspended_at → ถามฐานผ่านฟังก์ชันของแอดมิน
    const rows = (await rpc("admin_list_suspended", {})) as { user_id: string }[] | null;
    return (rows ?? []).map((r) => r.user_id);
  },
  async listModerationLog() {
    const { data } = await sb().from("moderation_log").select("*").order("at", { ascending: false }).limit(200);
    return (data ?? []).map((r) => mapModerationLog(r as Row));
  },

  async getAdminStats(): Promise<AdminStats> {
    const [activeTasks, openDisputes, openReports, users, listings, activities, blockedPosts] = await Promise.all([
      headCount("tasks", (q) => q.in("status", ["open", "awaiting_payment", "paid", "in_progress", "delivered"])),
      headCount("tasks", (q) => q.eq("status", "disputed")),
      headCount("reports", (q) => q.neq("status", "closed")),
      headCount("profiles"),
      headCount("listings", (q) => q.neq("status", "sold")),
      headCount("activities"),
      headCount("moderation_log"),
    ]);
    return { activeTasks, openDisputes, openReports, users, listings, activities, blockedPosts };
  },

  async listDisputes() {
    const { data } = await sb().from("task_view").select("*").not("dispute", "is", null);
    return (data ?? []).map((r) => mapTask(r as Row)).sort((a, b) => (b.dispute?.openedAt ?? "").localeCompare(a.dispute?.openedAt ?? ""));
  },

  async listReports() {
    const { data } = await sb().from("reports").select("*").order("at", { ascending: false });
    return (data ?? []).map((r) => mapReport(r as Row));
  },

  async resolveDispute(taskId, resolution, opts) {
    await rpc("resolve_dispute", {
      p_task: taskId,
      p_resolution: resolution,
      p_refund: resolution === "split" ? (opts?.refund ?? null) : null,
      p_note: opts?.note?.trim() ? opts.note.trim() : null,
    });
  },
  // อ่านอย่างเดียว → silent (ไม่แจ้ง "ข้อมูลเปลี่ยน" ไม่งั้น useQuery โหลดวน · D-124)
  async adminTaskMessages(taskId) {
    return (await rpc<AdminChatLine[]>("admin_task_messages", { p_task: taskId }, { silent: true })) ?? [];
  },
  async setReportStatus(id, status) {
    await rpc("set_report_status", { p_report: id, p_status: status });
  },
};
