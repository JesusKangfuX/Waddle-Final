import type { DisputeReason, Task, TaskStatus, WithdrawReason } from "@/lib/data/types";

/**
 * โอนอัตโนมัติ (D-101 · แทนรหัส 4 หลักที่เลิกไปใน D-020)
 * หลังคนรับงานแจ้งส่งของ / ฟรีแลนซ์ส่งงาน ถ้าคนฝาก/ผู้จ้างไม่ยืนยัน ไม่ขอแก้ และไม่แจ้งปัญหาภายในเวลานี้ → ระบบโอนเงินให้เอง
 */
export const AUTO_RELEASE_HOURS = { campus: 12, freelance: 72 } as const;
export const autoReleaseHours = (kind: Task["kind"]) => (kind === "freelance" ? AUTO_RELEASE_HOURS.freelance : AUTO_RELEASE_HOURS.campus);
/** เหลือเวลาก่อนโอนอัตโนมัติ เช่น "อีก 11 ชม." / "อีก 3 วัน" */
export function autoReleaseLeft(iso: string, now: number = Date.now()): string {
  const ms = new Date(iso).getTime() - now;
  if (ms <= 0) return "เร็ว ๆ นี้";
  const h = Math.ceil(ms / 3_600_000);
  return h >= 48 ? `อีก ${Math.ceil(h / 24)} วัน` : `อีก ${h} ชม.`;
}

/**
 * ข้อความสถานะกลาง — ใช้ทุกบริการ
 * ลำดับ: มีคนรับงานก่อน → คนฝากจ่าย (ระบบถือเงินไว้) → ทำงาน → คนฝากกด "ได้รับของแล้ว" → โอนเงินให้คนรับงานทันที
 */
export const TASK_STATUS_META: Record<TaskStatus, { label: string; description: string; tone: "orange" | "sky" | "grass" | "sun" | "red" | "neutral" }> = {
  open: { label: "รอคนรับงาน", description: "โพสต์แล้ว รอคนกดรับงาน · ยังไม่ต้องจ่ายเงิน", tone: "sky" },
  awaiting_payment: { label: "รอจ่ายเงิน", description: "มีคนรับงานแล้ว จ่ายเงินเพื่อให้เริ่มงาน", tone: "sun" },
  paid: { label: "จ่ายแล้ว", description: "ระบบถือเงินไว้ให้ก่อน คนรับงานเริ่มงานได้เลย", tone: "orange" },
  in_progress: { label: "กำลังทำ", description: "คนรับงานกำลังจัดการให้", tone: "orange" },
  delivered: { label: "ส่งของแล้ว", description: "คนรับงานแจ้งว่าส่งแล้ว ได้ของครบแล้วกด “ได้รับของแล้ว”", tone: "grass" },
  released: { label: "เสร็จแล้ว", description: "ได้รับของแล้ว ระบบโอนเงินให้คนรับงานแล้ว", tone: "grass" },
  disputed: { label: "แจ้งปัญหาแล้ว", description: "แอดมินกำลังดูเรื่องนี้ ระบบยังถือเงินไว้", tone: "red" },
  cancelled: { label: "ยกเลิกแล้ว", description: "งานนี้ถูกยกเลิก", tone: "neutral" },
  expired: { label: "หมดเวลา", description: "ไม่มีคนรับงานภายในเวลาที่กำหนด งานปิดอัตโนมัติ", tone: "neutral" },
};

/** ข้อความสถานะของงานจ้างฟรีแลนซ์ (ไม่มีขั้นรอคนรับ · ส่งงานแทนส่งของ · อนุมัติแทนได้รับของ) */
export const FREELANCE_STATUS_META: Partial<Record<TaskStatus, { label: string; description: string }>> = {
  awaiting_payment: { label: "รอจ่ายเงิน", description: "ตกลงจ้างแล้ว จ่ายเงินแล้วฟรีแลนซ์จะเริ่มงาน" },
  paid: { label: "จ่ายแล้ว", description: "ระบบถือเงินไว้ให้ก่อน รอฟรีแลนซ์เริ่มงาน" },
  in_progress: { label: "กำลังทำ", description: "ฟรีแลนซ์กำลังทำ ส่งงานแล้วจะมีแจ้งเตือน" },
  delivered: { label: "รอตรวจ", description: "ดูงานแล้วกด “อนุมัติงาน” หรือ “ขอแก้”" },
  released: { label: "เสร็จแล้ว", description: "อนุมัติงานแล้ว ระบบโอนเงินให้ฟรีแลนซ์แล้ว" },
};

/** คำอธิบายขั้นงานฝั่งคนรับงาน (งานในมอ) */
export const ANT_STATUS_DESC: Partial<Record<TaskStatus, string>> = {
  open: "งานอยู่บนบอร์ด รอคนรับงานกดรับในราคาที่คุณตั้งไว้",
  awaiting_payment: "รอคนฝากชำระเงินให้ระบบถือไว้ แล้วจึงเริ่มงาน · ยังไม่ต้องออกไปซื้อของ",
  paid: "คนฝากจ่ายแล้ว (ระบบถือเงินไว้) · กดเริ่มงานได้เลย",
  in_progress: "กำลังทำ · ส่งของแล้วกดแจ้งในหน้านี้",
  delivered: "แจ้งส่งแล้ว รอคนฝากกด “ได้รับของแล้ว”",
  released: "คนฝากได้รับของแล้ว เงินเข้ากระเป๋าคุณแล้ว",
};

/** คำอธิบายขั้นงานฝั่งฟรีแลนซ์ */
export const ANT_FREELANCE_STATUS_DESC: Partial<Record<TaskStatus, string>> = {
  awaiting_payment: "รอผู้จ้างชำระเงินให้ระบบถือไว้ แล้วจึงเริ่มงาน",
  paid: "ผู้จ้างจ่ายแล้ว (ระบบถือเงินไว้) · กดเริ่มงานได้เลย",
  in_progress: "กำลังทำงาน · ส่งงานในแอปพร้อมลิงก์ไฟล์",
  delivered: "ส่งงานแล้ว รอผู้จ้างอนุมัติหรือขอแก้",
  released: "ผู้จ้างอนุมัติแล้ว เงินเข้ากระเป๋าคุณแล้ว",
};

/** ป้าย/คำอธิบายสถานะตามชนิดงาน */
export function statusMetaFor(task: { kind: string; status: TaskStatus }) {
  const base = TASK_STATUS_META[task.status];
  const f = task.kind === "freelance" ? FREELANCE_STATUS_META[task.status] : undefined;
  return f ? { ...base, ...f } : base;
}

/** ลำดับสถานะหลัก (ไม่รวม ข้อพิพาท/ยกเลิก/หมดเวลา) */
export const TASK_FLOW: TaskStatus[] = ["open", "awaiting_payment", "paid", "in_progress", "delivered", "released"];

/** ชื่อขั้นในตัวติดตามงาน (สั้นกว่าป้ายสถานะ) */
export const FLOW_STEP_LABEL: Partial<Record<TaskStatus, string>> = {
  open: "รอคนรับงาน",
  awaiting_payment: "มีคนรับแล้ว รอจ่ายเงิน",
  paid: "จ่ายเงินแล้ว",
  in_progress: "กำลังทำ",
  delivered: "ส่งของแล้ว",
  released: "ได้รับของแล้ว",
};

export const ACTIVE_STATUSES: TaskStatus[] = ["open", "awaiting_payment", "paid", "in_progress", "delivered", "disputed"];

export function isActive(status: TaskStatus) {
  return ACTIVE_STATUSES.includes(status);
}

/** ปิดไปแล้ว (ไม่มีอะไรให้ทำต่อ) */
export function isClosed(status: TaskStatus) {
  return ["released", "cancelled", "expired"].includes(status);
}

/** เปิดเผยเบอร์/เลขห้องเมื่อทั้งสองฝ่ายยืนยันแล้ว (คนรับงาน + คนฝากจ่ายเงิน) */
export function contactRevealed(status: TaskStatus) {
  return ["paid", "in_progress", "delivered", "disputed"].includes(status);
}

/** คนฝากกด "ได้รับของแล้ว" ได้ตั้งแต่คนรับงานเริ่มงาน */
export function canConfirmReceived(status: TaskStatus) {
  // คนฝากกดได้รับของได้หลังคนรับงานกด "ส่งของแล้ว" (delivered) เท่านั้น
  return status === "delivered";
}

/** คนรับงานถอนตัวได้ก่อนส่งของ — งานกลับขึ้นบอร์ด */
export function canWithdraw(status: TaskStatus) {
  return ["awaiting_payment", "paid", "in_progress"].includes(status);
}

export function flowIndex(status: TaskStatus) {
  return TASK_FLOW.indexOf(status);
}

/** เวลารอคนรับงาน (นาที) ตามบริการ — TODO(คน): ทีมโครงงานกำหนดค่าจริง */
export const WAIT_MINUTES = {
  food: 20,
  parcel: 30,
  gift: 30,
  laundry: 60,
  library: 60,
  market: 30,
  custom: 30,
  /** จ้างฟรีแลนซ์ไม่มีบอร์ดรอคนรับ (รับผ่านแพ็กเกจ/ใบเสนอราคา) */
  freelance: 60 * 24,
} as const;

export const DISPUTE_REASONS: { key: DisputeReason; label: string; hint: string }[] = [
  { key: "not_received", label: "ไม่ได้รับของ", hint: "คนรับงานแจ้งว่าส่งแล้วแต่ของไม่ถึงมือ" },
  { key: "wrong_item", label: "ของไม่ตรง/ไม่ครบ", hint: "รายการหรือจำนวนไม่ตรงกับที่ฝาก" },
  { key: "damaged", label: "ของเสียหาย", hint: "หก แตก หรือเสียระหว่างทาง" },
  { key: "behavior", label: "พฤติกรรมไม่เหมาะสม", hint: "ไม่สุภาพ ขอข้อมูลส่วนตัว ฯลฯ" },
  { key: "other", label: "อื่น ๆ", hint: "อธิบายในช่องด้านล่าง" },
];

export const WITHDRAW_REASONS: { key: WithdrawReason; label: string; hint: string }[] = [
  { key: "emergency", label: "มีเหตุฉุกเฉิน", hint: "ป่วย อุบัติเหตุ หรือเรื่องด่วนที่ทำต่อไม่ได้" },
  { key: "unsafe", label: "รู้สึกไม่ปลอดภัย", hint: "ระบบจะแจ้งทีมให้ตรวจสอบด้วย" },
  { key: "busy", label: "ติดธุระ ไปต่อไม่ทัน", hint: "คนอื่นจะรับงานต่อได้ทันที" },
  { key: "requester_asked", label: "คนฝากขอให้ยกเลิก", hint: "ตกลงกันในแชทแล้ว" },
  { key: "other", label: "อื่น ๆ", hint: "อธิบายสั้น ๆ" },
];

/** รีวิวคนรับงานได้: งานจบปกติ หรือแอดมินตัดสินข้อพิพาทให้คืนเงินคนฝาก (คนทำงานผิดต้องโดนรีวิวได้ · B-116) */
export function reviewable(t: { status: TaskStatus; dispute?: { resolution?: string } }) {
  return t.status === "released" || (t.status === "cancelled" && t.dispute?.resolution === "refund_user");
}
