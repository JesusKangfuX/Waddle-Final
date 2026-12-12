/**
 * แปลงแถวจากฐานข้อมูล (snake_case, วิวใน migration 400) → type ของหน้าจอ (lib/data/types.ts)
 * ช่องที่เป็น null จะไม่ใส่ลงวัตถุ ให้หน้าตาเหมือนข้อมูล mock
 */
import type {
  Account,
  AppNotification,
  Dispute,
  DocStatus,
  ModerationLogEntry,
  ModerationVerdict,
  Offer,
  Report,
  Review,
  RunnerChange,
  ServiceRequest,
  Task,
  TaskItem,
  TaskTimelineEntry,
  UserSummary,
  WalletEntry,
} from "@/lib/data/types";

/** แถวจาก supabase-js / json ของ Postgres */
export type Row = Record<string, unknown>;

/** เวลาเป็น ISO แบบเดียวกับ mock (…Z) · null → undefined */
export function iso(v: unknown): string | undefined {
  if (v === null || v === undefined || v === "") return undefined;
  const d = new Date(String(v));
  return Number.isNaN(d.getTime()) ? String(v) : d.toISOString();
}

/** เวลาที่ต้องมีเสมอ */
export function isoReq(v: unknown): string {
  return iso(v) ?? new Date(0).toISOString();
}

export function str(v: unknown): string | undefined {
  return v === null || v === undefined ? undefined : String(v);
}

export function num(v: unknown): number {
  const x = Number(v ?? 0);
  return Number.isFinite(x) ? x : 0;
}

export function optNum(v: unknown): number | undefined {
  return v === null || v === undefined ? undefined : num(v);
}

/** ตัดคีย์ที่เป็น undefined ทิ้ง (ไม่ลึก) */
export function compact<T extends object>(obj: T): T {
  for (const k of Object.keys(obj) as (keyof T)[]) if (obj[k] === undefined) delete obj[k];
  return obj;
}

function obj<T>(v: unknown): T | undefined {
  if (v === null || v === undefined) return undefined;
  if (typeof v === "string") {
    try {
      return JSON.parse(v) as T;
    } catch {
      return undefined;
    }
  }
  return v as T;
}

function arr<T>(v: unknown): T[] {
  return obj<T[]>(v) ?? [];
}

const PG_TIMESTAMP = /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}:\d{2}(\.\d+)?([+-]\d{2}(:?\d{2})?|Z)$/;

/** jsonb ของงาน (laundry/library/…) — เวลาแบบ Postgres (+00:00) แปลงเป็น ISO …Z เหมือน mock */
function meta<T>(v: unknown): T | undefined {
  const o = obj<Record<string, unknown>>(v);
  if (!o || typeof o !== "object") return undefined;
  const out: Record<string, unknown> = {};
  for (const [k, x] of Object.entries(o)) out[k] = typeof x === "string" && PG_TIMESTAMP.test(x) ? iso(x) : x;
  return out as T;
}

/* ---------------- ผู้ใช้ ---------------- */

/** profiles / user_summary_view → UserSummary (phone มีค่าเฉพาะคู่ผู้ฝาก↔มดของงานที่จ่ายแล้ว — migration 8980) */
export function mapUser(row: Row): UserSummary {
  return compact({
    id: String(row.id),
    name: String(row.name ?? ""),
    faculty: String(row.faculty ?? ""),
    year: optNum(row.year),
    tone: (row.tone ?? "orange") as UserSummary["tone"],
    rating: num(row.rating),
    reviewCount: num(row.review_count),
    antJobsDone: num(row.ant_jobs_done),
    verified: Boolean(row.verified),
    joinedAt: isoReq(row.joined_at),
    bio: str(row.bio) || undefined,
    avatar: str(row.avatar) || undefined,
    phone: str(row.phone) || undefined,
    username: str(row.username) || undefined,
    suspended: row.suspended_at ? true : undefined,
  });
}

/** accounts → Account (ไม่มี pendingOtp: รหัสส่งทางอีเมล/SMS จริง) */
export function mapAccount(row: Row | null | undefined): Account {
  if (!row) {
    return { type: "external", emailVerified: false, studentCard: "none", idCard: "none", linked: { google: false, facebook: false } };
  }
  return compact({
    type: (row.type === "kmutt" ? "kmutt" : "external") as Account["type"],
    email: str(row.email) || undefined,
    emailVerified: Boolean(row.email_verified),
    studentId: str(row.student_id) || undefined,
    studentCard: (row.student_card ?? "none") as DocStatus,
    idCard: (row.id_card ?? "none") as DocStatus,
    linked: compact({
      google: Boolean(row.linked_google),
      facebook: Boolean(row.linked_facebook),
      // เบอร์ที่ใช้เข้าสู่ระบบ/ยืนยัน (ใช้กับบัญชีคนนอก) — คน มจธ. เบอร์เป็นแค่เบอร์ติดต่อ
      phone: row.type === "kmutt" ? undefined : str(row.phone) || undefined,
    }),
  });
}

/* ---------------- งาน ---------------- */

type ItemJson = { name: string; qty: number; price: number; detail?: string | null };
type EventJson = { status: Task["status"]; at: string };
type RunnerJson = { antId: string; at: string; by: RunnerChange["by"]; reason: RunnerChange["reason"]; note?: string | null };
type ReviewJson = { id: string; taskId: string; fromId: string; toId: string; rating: number; comment: string; at: string };
type DisputeJson = {
  reason: Dispute["reason"];
  detail: string;
  openedAt: string;
  openedBy: string;
  resolution?: Dispute["resolution"] | null;
  resolvedAt?: string | null;
  refundAmount?: number | null;
  note?: string | null;
  photos?: string[] | null;
};

export function mapReview(r: ReviewJson | Row): Review {
  const x = r as Row;
  return {
    id: String(x.id),
    taskId: String(x.taskId ?? x.task_id),
    fromId: String(x.fromId ?? x.from_id),
    toId: String(x.toId ?? x.to_id),
    rating: num(x.rating),
    comment: String(x.comment ?? ""),
    at: isoReq(x.at),
  };
}

type BidJson = { id: string; antId: string; fee: number; message?: string | null; at: string; status: NonNullable<Task["bids"]>[number]["status"] };

/** task_view → Task */
export function mapTask(row: Row): Task {
  const items: TaskItem[] = arr<ItemJson>(row.items).map((i) =>
    compact({ name: i.name, qty: num(i.qty), price: num(i.price), detail: i.detail ?? undefined }),
  );
  const timeline: TaskTimelineEntry[] = arr<EventJson>(row.timeline).map((e) => ({ status: e.status, at: isoReq(e.at) }));
  const runners = obj<RunnerJson[]>(row.runner_history);
  const review = obj<ReviewJson>(row.review);
  const dispute = obj<DisputeJson>(row.dispute);
  return compact({
    id: String(row.id),
    kind: row.kind as Task["kind"],
    title: String(row.title ?? ""),
    status: row.status as Task["status"],
    createdAt: isoReq(row.created_at),
    requesterId: String(row.requester_id),
    antId: str(row.ant_id),
    storeId: str(row.store_id),
    listingId: str(row.listing_id),
    roundId: str(row.round_id),
    pickup: compact({ label: String(row.pickup_label ?? ""), pointId: str(row.pickup_point_id) }),
    dropoff: compact({
      label: String(row.dropoff_label ?? ""),
      pointId: str(row.dropoff_point_id),
      privateDetail: str(row.dropoff_detail),
    }),
    items,
    itemsTotal: num(row.items_total),
    fee: num(row.fee),
    total: num(row.total),
    coupon: num(row.coupon_amount) > 0 ? { label: String(row.coupon_label ?? "คูปอง"), amount: num(row.coupon_amount) } : undefined,
    readyAt: iso(row.ready_at),
    receipt: (() => {
      const r = obj<{ photo?: string; amount?: number; budget?: number; refund?: number; at?: string }>(row.receipt);
      return r && r.photo ? { photo: String(r.photo), amount: num(r.amount), budget: num(r.budget), refund: num(r.refund), at: isoReq(r.at) } : undefined;
    })(),
    handoffPhoto: str(row.handoff_photo),
    expiresAt: iso(row.expires_at),
    closedReason: str(row.closed_reason),
    runnerHistory: runners?.length
      ? runners.map((c) => compact({ antId: String(c.antId), at: isoReq(c.at), by: c.by, reason: c.reason, note: c.note ?? undefined }))
      : undefined,
    contactPhone: String(row.contact_phone ?? ""),
    note: str(row.note),
    etaMin: optNum(row.eta_min),
    timeline,
    threadId: str(row.thread_id),
    requestId: str(row.request_id),
    offerId: str(row.offer_id),
    laundry: meta<Task["laundry"]>(row.laundry),
    library: meta<Task["library"]>(row.library),
    parcel: meta<Task["parcel"]>(row.parcel),
    gift: meta<Task["gift"]>(row.gift),
    // v2: ราคาให้เสนอ · ข้อเสนอค่าหิ้ว · แก้ไข · ส่งมอบ/โอนอัตโนมัติ (D-057 D-071 D-101)
    openPrice: row.open_price ? true : undefined,
    wasOpenPrice: row.was_open_price ? (true as const) : undefined,
    suggestedFee: optNum(row.suggested_fee),
    requestCategory: str(row.request_category) as Task["requestCategory"],
    print: meta<Task["print"]>(row.print),
    editedAt: iso(row.edited_at),
    handoff: (str(row.handoff) as Task["handoff"]) || undefined,
    autoReleaseAt: iso(row.auto_release_at),
    autoReleased: row.auto_released ? (true as const) : undefined,
    bids: (() => {
      const b = obj<BidJson[]>(row.bids);
      return b?.length
        ? b.map((x) => compact({ id: String(x.id), antId: String(x.antId), fee: num(x.fee), message: x.message ?? undefined, at: isoReq(x.at), status: x.status }))
        : undefined;
    })(),
    // ฟรีแลนซ์ (migration 20261210001200): FreelanceMeta เก็บเป็น jsonb ตามรูปเดิม
    freelance: meta<Task["freelance"]>(row.freelance),
    review: review ? mapReview(review) : undefined,
    dispute: dispute
      ? compact({
          reason: dispute.reason,
          detail: dispute.detail ?? "",
          openedAt: isoReq(dispute.openedAt),
          openedBy: String(dispute.openedBy),
          resolution: dispute.resolution ?? undefined,
          resolvedAt: iso(dispute.resolvedAt),
          ...(typeof dispute.refundAmount === "number" ? { refundAmount: dispute.refundAmount } : {}),
          ...(dispute.note ? { note: dispute.note } : {}),
          ...(dispute.photos?.length ? { photos: dispute.photos } : {}),
        })
      : undefined,
  });
}

/* ---------------- ประกาศขอยืม / ข้อเสนอ ---------------- */

const OK_VERDICT: ModerationVerdict = { level: "ok", reasons: [], matched: [], categories: [] };

export function mapRequest(row: Row): ServiceRequest {
  const v = obj<ModerationVerdict>(row.moderation) ?? OK_VERDICT;
  return compact({
    id: String(row.id),
    requesterId: String(row.requester_id),
    category: row.category as ServiceRequest["category"],
    title: String(row.title ?? ""),
    detail: String(row.detail ?? ""),
    place: compact({ label: String(row.place_label ?? ""), pointId: str(row.place_point_id) }),
    urgency: row.urgency as ServiceRequest["urgency"],
    createdAt: isoReq(row.created_at),
    expiresAt: isoReq(row.expires_at),
    budget: optNum(row.budget),
    status: row.status as ServiceRequest["status"],
    moderation: compact({
      level: v.level === "block" ? "block" : "ok",
      reasons: v.reasons ?? [],
      matched: v.matched ?? [],
      categories: v.categories ?? [],
      support: v.support || undefined,
    }) as ModerationVerdict,
    acceptedOfferId: str(row.accepted_offer_id),
    taskId: str(row.task_id),
    openedAt: iso(row.opened_at),
    editedAt: iso(row.edited_at),
  });
}

export function mapOffer(row: Row): Offer {
  return {
    id: String(row.id),
    requestId: String(row.request_id),
    antId: String(row.ant_id),
    price: num(row.price),
    etaMin: num(row.eta_min),
    message: String(row.message ?? ""),
    status: row.status as Offer["status"],
    createdAt: isoReq(row.created_at),
    threadId: String(row.thread_id),
  };
}

/* ---------------- อื่น ๆ ---------------- */

export function mapNotification(row: Row): AppNotification {
  return {
    id: String(row.id),
    kind: row.kind as AppNotification["kind"],
    title: String(row.title ?? ""),
    body: String(row.body ?? ""),
    at: isoReq(row.at),
    read: Boolean(row.read),
    href: String(row.href ?? "/"),
  };
}

export function mapReport(row: Row): Report {
  return {
    id: String(row.id),
    reporterId: String(row.reporter_id),
    target: { type: row.target_type as Report["target"]["type"], id: String(row.target_id) },
    reason: row.reason as Report["reason"],
    detail: String(row.detail ?? ""),
    at: isoReq(row.at),
    status: row.status as Report["status"],
  };
}

export function mapWallet(row: Row): WalletEntry {
  return {
    id: String(row.id),
    taskId: String(row.task_id),
    label: String(row.label ?? ""),
    amount: num(row.amount),
    kind: row.kind as WalletEntry["kind"],
    at: isoReq(row.at),
  };
}

export function mapModerationLog(row: Row): ModerationLogEntry {
  return {
    id: String(row.id),
    at: isoReq(row.at),
    userId: String(row.user_id ?? ""),
    where: String(row.where_label ?? ""),
    excerpt: String(row.excerpt ?? ""),
    reasons: arr<string>(row.reasons),
    categories: arr<ModerationLogEntry["categories"][number]>(row.categories),
  };
}
