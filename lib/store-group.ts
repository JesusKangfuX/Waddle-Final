import type { Store } from "@/lib/data/types";

/**
 * กลุ่มร้านที่ "สั่งรวมตะกร้าเดียวกัน" ได้ — ศูนย์อาหารเดียวกัน (หอหญิง S6 · หอชาย S5 · KFC S14 · ตึกแถว N19 CB2–CB1)
 * ร้านนอกกลุ่ม (เช่น KAMU KAMU · Starbucks) = ไรเดอร์คนละคน ต้องแยกออเดอร์ (D-114)
 */
export function storeGroup(s: Pick<Store, "id" | "canteen" | "location">): string {
  if (s.canteen === "campus") return `campus:${s.location}`;
  return s.canteen ?? `store:${s.id}`;
}

/** ชื่อโซนที่ใช้บอกลูกค้า */
export const GROUP_LABEL: Record<string, string> = { girls: "โรงอาหารหอหญิง (S6)", boys: "โรงอาหารหอชาย (S5)", kfc: "ศูนย์อาหาร KFC (S14)" };
