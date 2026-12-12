import type { AppNotification, Role } from "@/lib/data/types";

/**
 * แจ้งเตือนเป็นของโหมดไหน (B-42) — ดูจากลิงก์ที่แจ้งเตือนพาไป
 * ฝั่งจ้าง/ฝากงาน: งานที่ฝาก ประกาศขอยืม ตะกร้า · ฝั่งให้บริการ: หน้าโหมดรับงาน/ร้านค้า · ที่เหลือ (ระบบ แชท ตลาด ฯลฯ) = ทุกโหมด
 */
export function notificationSide(href: string | undefined): "customer" | "provider" | "any" {
  const h = href ?? "";
  if (/^\/(tasks|request|checkout|cart)(\/|$|\?)/.test(h)) return "customer";
  if (/^\/(ant|shop)(\/|$|\?)/.test(h) && !h.startsWith("/ant/services")) return "provider";
  return "any";
}

/** โหมดจ้าง/ฝากงานไม่เห็นแจ้งเตือนของคนรับงาน และกลับกัน */
export function notificationsForMode<T extends Pick<AppNotification, "href">>(notes: T[] | undefined, role: Role | undefined): T[] | undefined {
  if (!notes || !role) return notes;
  const hide = role === "user" ? "provider" : "customer";
  return notes.filter((n) => notificationSide(n.href) !== hide);
}
