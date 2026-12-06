import type { DisputeReason, TaskStatus, WithdrawReason } from "@/lib/data/types";

/**
 * ข้อความสถานะกลาง — ใช้ทุกบริการ
 * ลำดับ: มีคนรับงานก่อน → ผู้ฝากจ่าย (พักเงินกลาง) → ทำงาน → ผู้ฝากกด "ได้รับของแล้ว" → โอนเงินให้มดทันที
 */
export const TASK_STATUS_META: Record<
  TaskStatus,
  { label: string; description: string; tone: "orange" | "sky" | "grass" | "sun" | "red" | "neutral" }
> = {
  open: { label: "รอคนรับงาน", description: "โพสต์แล้ว รอมดกดรับงาน · ยังไม่ต้องจ่ายเงิน", tone: "sky" },
  awaiting_payment: { label: "มดรับงาน · รอจ่าย", description: "มีคนรับงานแล้ว ชำระเงินเพื่อให้เริ่มงาน", tone: "sun" },
  paid: { label: "จ่ายแล้ว", description: "เงินพักกลางไว้ มดเริ่มงานได้เลย", tone: "orange" },
  in_progress: { label: "กำลังทำ", description: "มดกำลังจัดการให้", tone: "orange" },
  delivered: { label: "ส่งของแล้ว", description: "มดแจ้งว่าส่งแล้ว ได้ของครบแล้วกด “ได้รับของแล้ว”", tone: "grass" },
  released: { label: "โอนเงินแล้ว", description: "ผู้ฝากได้รับของ ระบบโอนเงินให้มดแล้ว", tone: "grass" },
  disputed: { label: "ข้อพิพาท", description: "แอดมินกำลังตรวจสอบ เงินยังพักกลาง", tone: "red" },
  cancelled: { label: "ยกเลิก", description: "งานนี้ถูกยกเลิก", tone: "neutral" },
  expired: { label: "หมดเวลา", description: "ไม่มีคนรับงานภายในเวลาที่กำหนด งานปิดอัตโนมัติ", tone: "neutral" },
};

/** ลำดับสถานะหลัก (ไม่รวม ข้อพิพาท/ยกเลิก/หมดเวลา) */
export const TASK_FLOW: TaskStatus[] = ["open", "awaiting_payment", "paid", "in_progress", "delivered", "released"];

/** ชื่อขั้นในตัวติดตามงาน (สั้นกว่าป้ายสถานะ) */
export const FLOW_STEP_LABEL: Partial<Record<TaskStatus, string>> = {
  open: "รอคนรับงาน",
  awaiting_payment: "มดรับงาน · รอจ่าย",
  paid: "จ่ายแล้ว · พักเงินกลาง",
  in_progress: "กำลังทำ",
  delivered: "ส่งของแล้ว",
  released: "ได้รับของ · โอนเงินให้มด",
};

export const ACTIVE_STATUSES: TaskStatus[] = ["open", "awaiting_payment", "paid", "in_progress", "delivered", "disputed"];

export function isActive(status: TaskStatus) {
  return ACTIVE_STATUSES.includes(status);
}

/** งานที่รอให้ผู้ฝากทำอะไรสักอย่าง (ใช้ทั้งหน้าแรกและหน้างานของฉัน) */
export function todoOf(t: { id: string; status: TaskStatus }): { label: string; action: string; href: string } | null {
  if (t.status === "awaiting_payment") return { label: "มีคนรับงานแล้ว · ชำระเงินเพื่อเริ่มงาน", action: "ชำระเงิน", href: `/checkout?task=${t.id}` };
  if (t.status === "delivered") return { label: "มดส่งของแล้ว · กด “ได้รับของแล้ว”", action: "ยืนยันรับของ", href: `/tasks/${t.id}` };
  return null;
}

/** ปิดไปแล้ว (ไม่มีอะไรให้ทำต่อ) */
export function isClosed(status: TaskStatus) {
  return ["released", "cancelled", "expired"].includes(status);
}

/** เปิดเผยเบอร์/เลขห้องเมื่อทั้งสองฝ่ายยืนยันแล้ว (มดรับงาน + ผู้ฝากจ่ายเงิน) */
export function contactRevealed(status: TaskStatus) {
  return ["paid", "in_progress", "delivered", "disputed"].includes(status);
}

/** ผู้ฝากกด "ได้รับของแล้ว" ได้ตั้งแต่มดเริ่มงาน */
export function canConfirmReceived(status: TaskStatus) {
  return status === "in_progress" || status === "delivered";
}

/** มดถอนตัวได้ก่อนส่งของ — งานกลับขึ้นบอร์ด */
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
} as const;

export const DISPUTE_REASONS: { key: DisputeReason; label: string; hint: string }[] = [
  { key: "not_received", label: "ไม่ได้รับของ", hint: "มดแจ้งว่าส่งแล้วแต่ของไม่ถึงมือ" },
  { key: "wrong_item", label: "ของไม่ตรง/ไม่ครบ", hint: "รายการหรือจำนวนไม่ตรงกับที่ฝาก" },
  { key: "damaged", label: "ของเสียหาย", hint: "หก แตก หรือเสียระหว่างทาง" },
  { key: "behavior", label: "พฤติกรรมไม่เหมาะสม", hint: "ไม่สุภาพ ขอข้อมูลส่วนตัว ฯลฯ" },
  { key: "other", label: "อื่น ๆ", hint: "อธิบายในช่องด้านล่าง" },
];

export const WITHDRAW_REASONS: { key: WithdrawReason; label: string; hint: string }[] = [
  { key: "emergency", label: "มีเหตุฉุกเฉิน", hint: "ป่วย อุบัติเหตุ หรือเรื่องด่วนที่ทำต่อไม่ได้" },
  { key: "unsafe", label: "รู้สึกไม่ปลอดภัย", hint: "ระบบจะแจ้งทีมให้ตรวจสอบด้วย" },
  { key: "busy", label: "ติดธุระ ไปต่อไม่ทัน", hint: "คนอื่นจะรับงานต่อได้ทันที" },
  { key: "requester_asked", label: "ผู้ฝากขอให้ยกเลิก", hint: "ตกลงกันในแชทแล้ว" },
  { key: "other", label: "อื่น ๆ", hint: "อธิบายสั้น ๆ" },
];
