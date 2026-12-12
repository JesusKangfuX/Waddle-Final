import type { CouponKind, QuestId } from "@/lib/data/types";

/** ระบบเหรียญ Waddle (DEMO): เก็บเหรียญจากภารกิจ/ดูโฆษณา → แลกคูปองส่วนลดหรือส่งฟรี */
export const CHECKIN_REWARDS = [10, 10, 20, 20, 30, 30, 60] as const;
export const AD_REWARD = 15;
export const AD_DAILY_MAX = 5;
/** โฆษณาตัวอย่าง (DEMO) ใช้เวลาดูสั้น ๆ ให้ลองระบบได้ */
export const AD_SECONDS = 5;
export const COUPON_DAYS = 14;

export type QuestDef = { id: QuestId; title: string; hint: string; reward: number; goal: number; href: string };
export const QUESTS: QuestDef[] = [
  { id: "order", title: "ฝากงานหรือสั่งอาหาร 1 รายการ", hint: "วันนี้ฝากหิ้ว ปริ้นงาน หรือสั่งอาหารผ่านแอป", reward: 15, goal: 1, href: "/request/new" },
  { id: "review", title: "เขียนรีวิว 1 รายการ", hint: "ให้ดาวคนรับงานหรือร้านที่เพิ่งใช้บริการ", reward: 10, goal: 1, href: "/tasks" },
  { id: "listing", title: "ลงขายของในตลาด 1 ชิ้น", hint: "ลงของมือสองหรือขนมของคุณ", reward: 10, goal: 1, href: "/market" },
];

export type RewardOffer = { id: string; kind: CouponKind; amount: number; label: string; hint: string; cost: number };
export const REWARD_SHOP: RewardOffer[] = [
  { id: "d5", kind: "discount", amount: 5, label: "ส่วนลด ฿5", hint: "ลดยอดชำระเป็นบาทได้ทุกบริการ", cost: 600 },
  { id: "d10", kind: "discount", amount: 10, label: "ส่วนลด ฿10", hint: "ลดยอดชำระเป็นบาทได้ทุกบริการ", cost: 1200 },
  { id: "f10", kind: "freeship", amount: 10, label: "ส่งฟรี ฿10", hint: "ลดค่าหิ้วสูงสุด ฿10", cost: 1200 },
  { id: "f15", kind: "freeship", amount: 15, label: "ส่งฟรี ฿15", hint: "ลดค่าหิ้วสูงสุด ฿15", cost: 1500 },
  { id: "f25", kind: "freeship", amount: 25, label: "ส่งฟรี ฿25", hint: "ลดค่าหิ้วสูงสุด ฿25", cost: 2500 },
  { id: "f40", kind: "freeship", amount: 40, label: "ส่งฟรี ฿40", hint: "ลดค่าหิ้วสูงสุด ฿40", cost: 3800 },
];

/** ส่วนลดที่คูปองใบนี้ลดได้จริงกับงานนี้ (0 = ใช้ไม่ได้) */
export function couponValue(c: { kind: CouponKind; amount: number }, t: { kind: string; fee: number; total: number; openPrice?: boolean; requestCategory?: string }) {
  // งานจากคำขอยืม: ก้อนเงินคือค่ายืม ไม่ใช่ค่าหิ้ว → คูปองส่งฟรีใช้ไม่ได้ (B-81)
  if (c.kind === "freeship") return t.kind === "freelance" || t.kind === "market" || t.openPrice || t.requestCategory === "borrow" ? 0 : Math.min(c.amount, t.fee);
  return Math.min(c.amount, t.total);
}
