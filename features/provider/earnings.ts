import type { Task, WalletEntry } from "@/lib/data";
import { baht } from "@/lib/format";

/**
 * แยกเงินในกระเป๋าฝั่งผู้ให้บริการ: รายได้จริง (ค่าจ้าง/ค่าหิ้ว + ยอดขาย) กับเงินคืนค่าของที่สำรองจ่าย (ไม่ใช่รายได้)
 * รายการเก่าที่ยังไม่มี reimburse: เดาจากงาน (งานหิ้วที่ยอดที่ระบบถือไว้ = ค่าของ + ค่าหิ้ว)
 */
export function reimburseOf(e: WalletEntry, task?: Task) {
  if (e.reimburse !== undefined) return e.reimburse;
  if (e.sale || !task || task.kind === "freelance" || task.kind === "market" || task.fee <= 0 || !task.itemsTotal) return 0;
  return e.amount >= task.total ? task.itemsTotal : 0;
}

/** ออเดอร์ร้านนักศึกษาแบบรับเอง (ค่าหิ้ว 0) — ใช้เดาเมื่อไม่รู้เจ้าของร้าน */
const looksLikeShopOrder = (task?: Task) => Boolean(task && task.kind === "food" && task.fee === 0 && !task.openPrice && task.storeId);

export type WalletSummary = {
  /** รายได้ที่โอนเข้าแล้ว = ค่าจ้าง/ค่าหิ้ว + ยอดขาย (ไม่รวมเงินคืนค่าของ) */
  income: number;
  /** ส่วนที่เป็นค่าจ้าง/ค่าหิ้ว */
  work: number;
  /** ค่าหิ้ว/ค่าส่งจากงานรับหิ้ว (ไม่รวมเงินคืนค่าของ) */
  errand: number;
  /** ค่าจ้างจากงานฟรีแลนซ์ */
  freelance: number;
  /** ส่วนที่เป็นยอดขายของร้าน/สินค้าของฉัน */
  sales: number;
  /** เงินคืนค่าของที่สำรองจ่ายไป (โอนคืนแล้ว · ไม่ใช่รายได้) */
  reimbursed: number;
  /** เงินที่ระบบถือไว้ที่รอลูกค้าอนุมัติ/กดได้รับของ (รวมค่าของที่จะได้คืน) */
  held: number;
  /** ส่วนของ held ที่เป็นออเดอร์ร้าน */
  salesHeld: number;
};

export function walletSummary(entries: WalletEntry[] | undefined, jobs: Task[] | undefined): WalletSummary {
  const s: WalletSummary = { income: 0, work: 0, errand: 0, freelance: 0, sales: 0, reimbursed: 0, held: 0, salesHeld: 0 };
  for (const e of entries ?? []) {
    const task = jobs?.find((t) => t.id === e.taskId);
    const r = reimburseOf(e, task);
    if (e.kind === "release") {
      s.income += e.amount - r;
      s.reimbursed += r;
      if (e.sale || looksLikeShopOrder(task)) s.sales += e.amount - r;
      else if (task?.kind === "freelance") s.freelance += e.amount - r;
      else s.errand += e.amount - r;
    } else if (e.kind === "hold") {
      s.held += e.amount;
      if (e.sale || looksLikeShopOrder(task)) s.salesHeld += e.amount;
    }
  }
  s.work = s.income - s.sales;
  return s;
}

/** เงินที่คืนไปให้ใคร (รายการ refund) */
export function refundTo(e: WalletEntry, task?: Task) {
  if (task?.kind === "freelance") return "คืนผู้จ้าง";
  if (e.sale || looksLikeShopOrder(task)) return "คืนลูกค้า";
  return task ? "คืนคนฝาก" : "คืนคนฝาก/ลูกค้า";
}

/** บรรทัดแยกยอดของรายการถือเงิน/โอนแล้ว เช่น "ค่าหิ้ว ฿15 + ค่าของคืน ฿90" */
export function entryParts(e: WalletEntry, task?: Task) {
  if (e.kind === "refund") return "";
  if (e.sale || looksLikeShopOrder(task)) return `ยอดขาย ${baht(e.amount)}`;
  if (task?.kind === "freelance") return `ค่าจ้าง ${baht(e.amount)}`;
  const r = reimburseOf(e, task);
  if (r > 0) return `ค่าหิ้ว ${baht(e.amount - r)} + ค่าของคืน ${baht(r)}`;
  if (task?.kind === "market") return `ค่าหิ้ว ${baht(e.amount)} · ค่าของระบบโอนให้ผู้ขายเอง`;
  return task ? `ค่าหิ้ว ${baht(e.amount)}` : "";
}

/** ชื่อรายการไม่ต้องซ้ำสถานะ (ระบบต่อท้ายชื่องานด้วย "· เงินที่ระบบถือไว้" / "· โอนเข้ากระเป๋าแล้ว") */
export function entryTitle(e: WalletEntry) {
  return e.label.replace(/ · (เงินที่ระบบถือไว้|โอนเข้ากระเป๋าแล้ว)$/, "");
}

/** รายการในกระเป๋าที่เป็นงานรับหิ้ว/ฟรีแลนซ์ (ไม่ใช่ยอดขายของร้าน/สินค้า — อยู่ในโหมดร้านค้า) */
export function isWorkEntry(e: WalletEntry, task?: Task) {
  return !e.sale && !looksLikeShopOrder(task);
}
