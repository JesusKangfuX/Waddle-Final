import type { MenuItem, Payout, Task } from "@/lib/data";

/**
 * ตัวช่วยคำนวณภาพรวมร้าน (ใช้ร่วมกันทั้ง Host และผู้ช่วย): รายรับ ขายดี ลูกค้า ออเดอร์ค้าง
 * ทุกอย่างคิดจากรายการออเดอร์ของร้าน (listShopOrders) เพื่อให้ผู้ช่วยเห็นตัวเลขเดียวกับ Host
 */

export const DAY_MS = 86_400_000;

/** ลูกค้ากดรับของแล้ว = เงินเข้าร้านแล้ว */
export const isDone = (o: Task) => o.status === "released";
/** ลูกค้ายังไม่จ่าย */
export const isUnpaid = (o: Task) => o.status === "awaiting_payment";
/** จ่ายแล้ว ร้านต้องเตรียมของ/นัดรับ */
export const isToPrepare = (o: Task) => o.status === "paid" || (o.status === "in_progress" && !o.readyAt);
/** ร้านแจ้ง “พร้อมให้รับ” แล้ว รอลูกค้ามารับ/ส่งมอบ */
export const isReady = (o: Task) => o.status === "in_progress" && Boolean(o.readyAt);
/** ร้านส่งมอบแล้ว รอลูกค้ากด “ได้รับของแล้ว” */
export const isWaitingReceipt = (o: Task) => o.status === "delivered";
/** ลูกค้ายังไม่ได้รับของ (จ่ายแล้วแต่ยังไม่จบ) */
export const isNotReceived = (o: Task) => isToPrepare(o) || isReady(o) || isWaitingReceipt(o);
export const isOpenOrder = (o: Task) => isUnpaid(o) || isNotReceived(o);

export type Period = 7 | 30 | 0;

const startOfDay = (ms: number) => {
  const d = new Date(ms);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
};

/** ออเดอร์ที่อยู่ในช่วง (days = 0 → ทั้งหมด) */
export function inPeriod(orders: Task[], days: Period, offset = 0, now = Date.now()) {
  if (!days) return orders;
  const end = startOfDay(now) + DAY_MS - offset * days * DAY_MS;
  const start = end - days * DAY_MS;
  return orders.filter((o) => {
    const t = new Date(o.createdAt).getTime();
    return t >= start && t < end;
  });
}

export type ProductStat = { key: string; name: string; qty: number; revenue: number; orders: number; customers: number };

/** ยอดขายต่อสินค้า (นับเฉพาะออเดอร์ที่เงินเข้าแล้ว) เรียงตามรายรับ */
export function productStats(orders: Task[]): ProductStat[] {
  const map = new Map<string, ProductStat & { who: Set<string> }>();
  for (const o of orders.filter(isDone)) {
    for (const l of o.items) {
      const s = map.get(l.name) ?? { key: l.name, name: l.name, qty: 0, revenue: 0, orders: 0, customers: 0, who: new Set<string>() };
      s.qty += l.qty;
      s.revenue += l.qty * l.price;
      s.orders += 1;
      s.who.add(o.requesterId);
      map.set(l.name, s);
    }
  }
  return [...map.values()].map((s) => ({ key: s.key, name: s.name, qty: s.qty, revenue: s.revenue, orders: s.orders, customers: s.who.size })).sort((a, b) => b.revenue - a.revenue);
}

export type CustomerStat = { id: string; orders: number; revenue: number; open: number; last: string };

export function customerStats(orders: Task[]): CustomerStat[] {
  const map = new Map<string, CustomerStat>();
  for (const o of orders) {
    if (o.status === "cancelled") continue;
    const s = map.get(o.requesterId) ?? { id: o.requesterId, orders: 0, revenue: 0, open: 0, last: o.createdAt };
    s.orders += 1;
    if (isDone(o)) s.revenue += o.total;
    if (isNotReceived(o)) s.open += 1;
    if (o.createdAt > s.last) s.last = o.createdAt;
    map.set(o.requesterId, s);
  }
  return [...map.values()].sort((a, b) => b.revenue - a.revenue || b.orders - a.orders);
}

export type DayBucket = { key: string; label: string; revenue: number; orders: number };

const WEEKDAY = ["อา.", "จ.", "อ.", "พ.", "พฤ.", "ศ.", "ส."];

/** รายรับรายวันย้อนหลัง n วัน (นับวันที่ลูกค้าสั่ง · เฉพาะออเดอร์ที่เงินเข้าแล้ว) */
export function dailyRevenue(orders: Task[], days: number, now = Date.now()): DayBucket[] {
  const today = startOfDay(now);
  const buckets: DayBucket[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const ms = today - i * DAY_MS;
    const d = new Date(ms);
    buckets.push({ key: String(ms), label: days <= 7 ? WEEKDAY[d.getDay()] : String(d.getDate()), revenue: 0, orders: 0 });
  }
  for (const o of orders) {
    if (o.status === "cancelled") continue;
    const idx = Math.floor((startOfDay(new Date(o.createdAt).getTime()) - (today - (days - 1) * DAY_MS)) / DAY_MS);
    if (idx < 0 || idx >= days) continue;
    buckets[idx].orders += 1;
    if (isDone(o)) buckets[idx].revenue += o.total;
  }
  return buckets;
}

export type Summary = {
  revenue: number;
  orders: number;
  avg: number;
  customers: number;
  /** เงินที่ลูกค้าจ่ายแล้วแต่ยังไม่โอนเข้าร้าน (รอกดรับของ) */
  held: number;
  unpaid: number;
  refunded: number;
  cancelled: number;
};

export function summarize(orders: Task[]): Summary {
  const done = orders.filter(isDone);
  const revenue = done.reduce((n, o) => n + o.total, 0);
  const cancelled = orders.filter((o) => o.status === "cancelled");
  return {
    revenue,
    orders: orders.filter((o) => o.status !== "cancelled").length,
    avg: done.length ? Math.round(revenue / done.length) : 0,
    customers: new Set(orders.filter((o) => o.status !== "cancelled").map((o) => o.requesterId)).size,
    held: orders.filter(isNotReceived).reduce((n, o) => n + o.total, 0),
    unpaid: orders.filter(isUnpaid).reduce((n, o) => n + o.total, 0),
    refunded: cancelled.filter((o) => o.timeline.some((s) => s.status === "paid")).reduce((n, o) => n + o.total, 0),
    cancelled: cancelled.length,
  };
}

export type LedgerRow = { id: string; at: string; label: string; detail: string; amount: number; dir: "in" | "out" };

/** สมุดเงินเข้า–ออก: ยอดขายที่โอนเข้า · คืนเงินลูกค้า · ถอนเข้าบัญชี Host */
export function ledger(orders: Task[], payouts: Payout[], nameOf: (id: string) => string): LedgerRow[] {
  const rows: LedgerRow[] = [];
  for (const o of orders) {
    const at = [...o.timeline].reverse().find((s) => s.status === o.status)?.at ?? o.createdAt;
    const what = o.items.map((i) => `${i.name} ×${i.qty}`).join(", ");
    if (isDone(o)) rows.push({ id: o.id, at, label: `ขายให้ ${nameOf(o.requesterId)}`, detail: what, amount: o.total, dir: "in" });
    else if (o.status === "cancelled" && o.timeline.some((s) => s.status === "paid")) rows.push({ id: o.id, at, label: `คืนเงิน ${nameOf(o.requesterId)}`, detail: what, amount: o.total, dir: "out" });
  }
  for (const p of payouts)
    rows.push({ id: p.id, at: p.at, label: p.bank === "WADDLE_WALLET" ? "โอนเข้ากระเป๋า Waddle" : "ถอนเข้าบัญชีเจ้าของร้าน", detail: p.bank === "WADDLE_WALLET" ? "" : p.bank, amount: p.amount, dir: "out" });
  return rows.sort((a, b) => b.at.localeCompare(a.at));
}

export type StockLevel = "out" | "low" | "ok" | "unlimited";
export const LOW_STOCK = 5;

export function stockLevel(p: MenuItem): StockLevel {
  if (p.stock === undefined) return "unlimited";
  if (p.stock <= 0) return "out";
  return p.stock <= LOW_STOCK ? "low" : "ok";
}

/** ใกล้หมดแต่ขายดี = ควรเติมก่อน */
export const percent = (n: number, total: number) => (total > 0 ? Math.round((n / total) * 100) : 0);
