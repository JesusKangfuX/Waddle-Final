import type { Store } from "@/lib/data/types";

/**
 * เวลาเปิด-ปิดร้าน: ร้านในโรงอาหาร/แบรนด์ (ไม่มีเจ้าของในแอป) เปิด-ปิดตามเวลาจริงใน openHours ("08:00–17:00 น.")
 * ร้านของนักศึกษา (มี ownerId) เจ้าของเปิด/ปิดเองด้วยสวิตช์ (isOpen) และถ้าเวลาที่ตั้งไว้อ่านออก ก็ต้องอยู่ในช่วงเวลานั้นด้วย
 * ใช้ทั้ง mock และ Supabase (lib/data) ตอนส่งร้านให้หน้าจอ — หน้าจอเดิมอ่าน store.isOpen อยู่แล้ว
 */
const HOURS_RE = /(\d{1,2})[:.](\d{2})\s*[–-]\s*(\d{1,2})[:.](\d{2})/;

// "สั่งล่วงหน้าได้ถึง 20:00 น." = บอกแค่เวลาปิดรับ (เปิดรับตั้งแต่เที่ยงคืน)
const CLOSE_ONLY_RE = /ถึง\s*(\d{1,2})[:.](\d{2})/;

export function parseHours(openHours: string | undefined): { open: number; close: number; openLabel: string; closeOnly?: boolean } | null {
  const m = HOURS_RE.exec(openHours ?? "");
  if (!m) {
    const c = CLOSE_ONLY_RE.exec(openHours ?? "");
    if (!c) return null;
    return { open: 0, close: Number(c[1]) * 60 + Number(c[2]), openLabel: "00:00", closeOnly: true };
  }
  const open = Number(m[1]) * 60 + Number(m[2]);
  const close = Number(m[3]) * 60 + Number(m[4]);
  return { open, close, openLabel: `${m[1].padStart(2, "0")}:${m[2]}` };
}

/** นาทีนับจากเที่ยงคืนตามเวลาไทย (UTC+7 ไม่มีเวลาออมแสง) — เดิมใช้นาฬิกาเครื่องผู้ใช้ เครื่องที่ตั้งโซนอื่นเห็นร้านเปิด/ปิดผิด (D-126) */
function bangkokMinutes(now: Date): number {
  const bkk = new Date(now.getTime() + 7 * 60 * 60 * 1000);
  return bkk.getUTCHours() * 60 + bkk.getUTCMinutes();
}

/** อยู่ในช่วงเวลาเปิดไหม (รองรับร้านที่ปิดหลังเที่ยงคืน เช่น 16:00–02:00 · 00:00–00:00 = เปิด 24 ชม.) */
export function withinHours(openHours: string | undefined, now = new Date()): boolean {
  const h = parseHours(openHours);
  if (!h) return true;
  if (h.open === h.close) return true;
  const t = bangkokMinutes(now);
  return h.open < h.close ? t >= h.open && t < h.close : t >= h.open || t < h.close;
}

/** ร้านพร้อมรับออเดอร์ตอนนี้ไหม */
export function storeOpenNow(store: Pick<Store, "isOpen" | "openHours" | "ownerId">, now = new Date()): boolean {
  if (!store.isOpen) return false;
  return withinHours(store.openHours, now);
}

/** คืนร้านที่ isOpen ตรงกับเวลาตอนนี้ (ไม่แก้ object เดิม) */
export function withLiveHours<T extends Store>(store: T, now = new Date()): T {
  const open = storeOpenNow(store, now);
  return open === store.isOpen ? store : { ...store, isOpen: open };
}

/** ข้อความเวลาเปิดครั้งถัดไป เช่น "เปิด 08:00" หรือ "เปิดพรุ่งนี้ 08:00" */
export function nextOpenLabel(openHours: string | undefined, now = new Date()): string | null {
  const h = parseHours(openHours);
  if (!h) return null;
  const t = bangkokMinutes(now);
  if (h.closeOnly) return "ปิดรับวันนี้แล้ว · เปิดรับอีกครั้งพรุ่งนี้";
  return t < h.open ? `เปิดวันนี้ ${h.openLabel}` : `เปิดพรุ่งนี้ ${h.openLabel}`;
}
