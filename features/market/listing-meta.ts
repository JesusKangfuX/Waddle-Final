import type { ListingCategory, ListingCondition } from "@/lib/data/types";
import { MARKET_CATEGORIES } from "@/lib/market";

/** หมวดสินค้าในตลาด (แหล่งเดียวกับหน้าแรก: lib/market.ts) */
export const LISTING_CATEGORIES = MARKET_CATEGORIES.map(({ key, label, icon, emoji, bg }) => ({ key, label, icon, emoji, bg }));

export const CONDITION_LABEL: Record<ListingCondition, string> = {
  new: "ใหม่",
  like_new: "เหมือนใหม่",
  good: "สภาพดี",
  fair: "พอใช้",
};

export function categoryOf(key: ListingCategory) {
  return LISTING_CATEGORIES.find((c) => c.key === key) ?? LISTING_CATEGORIES[LISTING_CATEGORIES.length - 1];
}
