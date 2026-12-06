import {
  Backpack,
  BookOpen,
  Cookie,
  CupSoda,
  Dumbbell,
  Laptop,
  Package,
  PencilRuler,
  Scissors,
  Shirt,
  Sticker,
  UtensilsCrossed,
  type LucideIcon,
} from "lucide-react";
import type { ListingCategory, StoreCategory } from "@/lib/data/types";

/** ผู้ขายที่เข้าแอปไม่เกินกี่วันนับเป็น "มือใหม่" (ขึ้นแถว "ของใหม่จากร้านมือใหม่") */
export const NEW_SELLER_DAYS = 60;
/** ร้านที่เปิดไม่เกินกี่วันนับเป็นร้านใหม่ */
export const NEW_SHOP_DAYS = 30;

export type MarketCategoryMeta = {
  key: ListingCategory;
  label: string;
  icon: LucideIcon;
  /** พื้นพาสเทลของไอคอนหมวด (คลาส Tailwind) */
  bg: string;
};

/** หมวดตลาดทั้งหมด (ลำดับ = ลำดับแสดงผล) */
export const MARKET_CATEGORIES: MarketCategoryMeta[] = [
  { key: "food", label: "ของกิน", icon: UtensilsCrossed, bg: "bg-orange-100" },
  { key: "snack", label: "ขนม", icon: Cookie, bg: "bg-sun-100" },
  { key: "drink", label: "เครื่องดื่ม", icon: CupSoda, bg: "bg-sky-100" },
  { key: "dorm", label: "ของใช้", icon: Backpack, bg: "bg-mint-100" },
  { key: "sticker", label: "สติกเกอร์", icon: Sticker, bg: "bg-pink-100" },
  { key: "stationery", label: "เครื่องเขียน", icon: PencilRuler, bg: "bg-grape-100" },
  { key: "craft", label: "แฮนด์เมด", icon: Scissors, bg: "bg-red-100" },
  { key: "book", label: "หนังสือ", icon: BookOpen, bg: "bg-sky-100" },
  { key: "electronics", label: "อิเล็กทรอนิกส์", icon: Laptop, bg: "bg-grape-100" },
  { key: "fashion", label: "เสื้อผ้า", icon: Shirt, bg: "bg-pink-100" },
  { key: "sport", label: "กีฬา", icon: Dumbbell, bg: "bg-grass-100" },
  { key: "other", label: "อื่น ๆ", icon: Package, bg: "bg-cream-deep" },
];

/** หมวดที่ขึ้นแถบหน้าแรก — หมวดอื่นอยู่ใน "หมวดอื่น ๆ" (ดูทั้งหมด) */
export const HOME_CATEGORY_KEYS: ListingCategory[] = ["food", "snack", "drink", "dorm", "sticker", "stationery", "craft"];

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
    body: "ของกิน ขนม น้ำ ของใช้ สติกเกอร์ งานทำมือ และอีกเพียบ",
    cta: { label: "เริ่มขายเลย", href: "/market/new" },
    theme: "orange",
    art: ["drink", "snack", "sticker"],
  },
  {
    id: "newbie",
    kicker: "มือใหม่หัดขาย",
    title: "ร้านใหม่\nเราช่วยดัน!",
    body: "ลงขายครั้งแรก ขึ้นแถว “ของใหม่” ให้คนทั้งมอ เห็นทันที",
    cta: { label: "เปิดร้านในแอป", href: "/shop/manage" },
    theme: "pink",
    art: ["sticker", "craft", "stationery"],
  },
  {
    id: "errand",
    kicker: "ไม่ว่างไปรับเอง?",
    title: "ฝากมด\nหิ้วให้!",
    body: "ซื้อของในตลาด แล้วให้มดในมอ ไปรับส่งถึงจุดนัดรับ",
    cta: { label: "ฝากงานเลย", href: "/request/new" },
    theme: "sky",
    art: ["other", "food", "dorm"],
  },
];
