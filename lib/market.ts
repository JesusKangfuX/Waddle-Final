import { Backpack, BookOpen, Cookie, CupSoda, Dumbbell, Laptop, Package, PencilRuler, Scissors, Shirt, UtensilsCrossed, type LucideIcon } from "lucide-react";
import type { Cart, CartFulfil, ListingCategory, Store, StoreCategory } from "@/lib/data/types";

/** ผู้ขายที่เข้าแอปไม่เกินกี่วันนับเป็น "มือใหม่" (ขึ้น New Product) */
export const NEW_SELLER_DAYS = 60;
/** ร้านที่เปิดไม่เกินกี่วันนับเป็นร้านใหม่ */
export const NEW_SHOP_DAYS = 30;

export type MarketCategoryMeta = {
  key: ListingCategory;
  /** ไอคอนหมวดแบบอีโมจิ */
  emoji: string;
  label: string;
  icon: LucideIcon;
  /** พื้นพาสเทลของไอคอนหมวด (คลาส Tailwind) */
  bg: string;
};

/** หมวดตลาดทั้งหมด (ลำดับ = ลำดับแสดงผล) */
export const MARKET_CATEGORIES: MarketCategoryMeta[] = [
  { key: "food", emoji: "🍛", label: "ของกิน", icon: UtensilsCrossed, bg: "bg-orange-100" },
  { key: "snack", emoji: "🍪", label: "ขนม", icon: Cookie, bg: "bg-sun-100" },
  { key: "drink", emoji: "🧋", label: "เครื่องดื่ม", icon: CupSoda, bg: "bg-sky-100" },
  { key: "stationery", emoji: "✏️", label: "เครื่องเขียน", icon: PencilRuler, bg: "bg-grape-100" },
  { key: "book", emoji: "📚", label: "หนังสือ", icon: BookOpen, bg: "bg-sky-100" },
  { key: "fashion", emoji: "👕", label: "เสื้อผ้า", icon: Shirt, bg: "bg-pink-100" },
  { key: "dorm", emoji: "🧺", label: "ของใช้", icon: Backpack, bg: "bg-mint-100" },
  { key: "craft", emoji: "🧶", label: "แฮนด์เมด", icon: Scissors, bg: "bg-red-100" },
  { key: "sport", emoji: "🏸", label: "กีฬา", icon: Dumbbell, bg: "bg-grass-100" },
  { key: "electronics", emoji: "💻", label: "อิเล็กทรอนิกส์", icon: Laptop, bg: "bg-grape-100" },
  { key: "other", emoji: "🎁", label: "อื่น ๆ", icon: Package, bg: "bg-cream-deep" },
];

/** หมวดที่ขึ้นแถบหน้าแรก — หมวดอื่นอยู่ใน "Other" (ดูทั้งหมด) */
export const HOME_CATEGORY_KEYS: ListingCategory[] = ["food", "snack", "drink", "stationery", "dorm", "craft"];

export function marketCategoryOf(key: ListingCategory): MarketCategoryMeta {
  return MARKET_CATEGORIES.find((c) => c.key === key) ?? MARKET_CATEGORIES[MARKET_CATEGORIES.length - 1];
}

/** หมวดของสินค้าในร้านนักศึกษา (จากภาพอาหาร) */
export function categoryForArt(art: StoreCategory): ListingCategory {
  if (art === "drink") return "drink";
  if (art === "snack" || art === "dessert") return "snack";
  return "food";
}

/** ของที่ห้ามขาย (กฎหมาย + กฎมหาวิทยาลัย) — ระบบคัดกรองอัตโนมัติจับคำเหล่านี้อยู่แล้ว */
export const MARKET_RULE = "ห้ามขายของผิดกฎหมาย และผิดกฎมหาลัย เช่น บุหรี่/พอต แอลกอฮอล์ ยา อาวุธ ข้อสอบ/รับทำการบ้าน";

export type Poster = {
  id: string;
  kicker: string;
  /** ขึ้นบรรทัดใหม่ด้วย \n */
  title: string;
  body: string;
  cta: { label: string; href: string };
  theme: "orange" | "pink" | "sky";
  /** ภาพสินค้าลอยบนโปสเตอร์ (ตัวแรกใหญ่สุด) — หน้าหนึ่งมีห่านตัวเดียว จึงไม่ใส่ห่านในโปสเตอร์ */
  art: [ListingCategory, ListingCategory, ListingCategory];
  /**
   * รูปโปสเตอร์จริง (ไม่บังคับ): วางไฟล์ไว้ที่ public/posters/ แล้วใส่ path เช่น "/posters/market.webp"
   * ถ้ามีรูป จะแสดงรูปเต็มกรอบแทนภาพวาด (ยังมีปุ่มและข้อความอ่านได้สำหรับโปรแกรมอ่านหน้าจอ)
   */
  image?: string;
};

/** โปสเตอร์ภาพนิ่งบนหน้าแรก (เลื่อนดูได้) */
export const POSTERS: Poster[] = [
  {
    id: "market",
    kicker: "ตลาดนักศึกษา มจธ.",
    title: "ขายอะไรก็ได้\nในรั้วมอ!",
    body: "ของกิน ขนม ของใช้ งานทำมือ",
    cta: { label: "เริ่มขายเลย", href: "/shop/new" },
    theme: "orange",
    art: ["drink", "snack", "craft"],
  },
  {
    id: "newbie",
    kicker: "มือใหม่หัดขาย",
    title: "ร้านใหม่\nเราช่วยดัน!",
    body: "เปิดร้านแล้วเพิ่มสินค้า ให้คนทั้งมอเห็นทันที",
    cta: { label: "เปิดร้านในแอป", href: "/shop/manage" },
    theme: "pink",
    art: ["craft", "stationery", "snack"],
  },
  {
    id: "errand",
    kicker: "ไม่ว่างไปรับเอง?",
    title: "ฝากคนรับงาน\nหิ้วให้!",
    body: "ซื้อของในตลาด แล้วให้เพื่อนในมอ ไปรับส่งถึงจุดนัดรับ",
    cta: { label: "ฝากงานเลย", href: "/request/new" },
    theme: "sky",
    art: ["other", "food", "dorm"],
  },
];

/* ---------------- ตะกร้า: สินค้าจากตลาด + วิธีรับของ (D-130) ---------------- */

/** รหัสร้านเสมือนของตะกร้าที่เป็นสินค้าจากตลาด (ประกาศของนักศึกษาคนหนึ่ง) */
export const SELLER_STORE_PREFIX = "seller:";
export const sellerStoreId = (sellerId: string) => `${SELLER_STORE_PREFIX}${sellerId}`;

/** ตะกร้านี้เป็นสินค้าจากตลาด (ไม่ใช่เมนูร้าน) */
export const isListingCart = (cart: Pick<Cart, "lines"> | null | undefined) => Boolean(cart?.lines.some((l) => l.listingId));

/**
 * วิธีรับของที่ใช้จริง: ร้านนักศึกษาตั้ง "รับเองอย่างเดียว/คนหิ้วอย่างเดียว" ไว้ก็บังคับตามนั้น · "both" และของจากตลาดให้ผู้ซื้อเลือก
 * ร้านในโรงอาหาร (ไม่มี ownerId) เป็นคนหิ้วเสมอ
 */
export function resolveFulfil(fulfil: CartFulfil | undefined, store: Pick<Store, "ownerId" | "delivery"> | null | undefined, listing = false): CartFulfil {
  if (listing) return fulfil ?? "pickup";
  if (!store?.ownerId) return "runner";
  if (store.delivery === "pickup") return "pickup";
  if (store.delivery === "both") return fulfil ?? "pickup";
  return "runner";
}
