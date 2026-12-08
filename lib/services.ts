import {
  Gift,
  HandHelping,
  Package,
  Search,
  ShoppingBag,
  BriefcaseBusiness,
  UtensilsCrossed,
  Users,
  WashingMachine,
  Armchair,
  type LucideIcon,
} from "lucide-react";
import type { RequestCategory, ServiceKind, Tone } from "@/lib/data/types";

export type ServiceEntry = {
  key: ServiceKind | "lost-found" | "activities";
  label: string;
  short: string;
  href: string;
  icon: LucideIcon;
  tone: Tone;
};

/** ไอคอนบริการบนหน้าแรก (ลำดับ = ลำดับแสดงผล) */
export const SERVICES: ServiceEntry[] = [
  { key: "food", label: "ฝากซื้ออาหาร", short: "อาหาร", href: "/food", icon: UtensilsCrossed, tone: "orange" },
  { key: "parcel", label: "ส่งพัสดุ", short: "พัสดุ", href: "/parcel", icon: Package, tone: "sky" },
  { key: "gift", label: "ฝากของให้เพื่อน", short: "ฝากของ", href: "/gift", icon: Gift, tone: "red" },
  { key: "laundry", label: "ซักผ้า", short: "ซักผ้า", href: "/laundry", icon: WashingMachine, tone: "sky" },
  { key: "library", label: "จองที่นั่งห้องสมุด", short: "ห้องสมุด", href: "/library", icon: Armchair, tone: "grass" },
  { key: "lost-found", label: "ของหาย / เจอของ", short: "ของหาย", href: "/lost-found", icon: Search, tone: "sun" },
  { key: "market", label: "ตลาดนักศึกษา", short: "ตลาด", href: "/market", icon: ShoppingBag, tone: "orange" },
  { key: "activities", label: "หาเพื่อนทำกิจกรรม", short: "หาเพื่อน", href: "/activities", icon: Users, tone: "grass" },
];

/** บริการสำเร็จรูปที่เป็นงานฝาก (แถวไอคอนบนหน้าแรกและแท็บฝากงาน) */
export const ERRAND_SERVICES = SERVICES.filter((s) => ["food", "parcel", "gift", "laundry", "library"].includes(s.key));

export const KIND_LABEL: Record<ServiceKind, string> = {
  food: "ฝากซื้ออาหาร",
  parcel: "ส่งพัสดุ",
  gift: "ฝากของให้เพื่อน",
  laundry: "ซักผ้า",
  library: "จองที่นั่งห้องสมุด",
  market: "ส่งของจากตลาด",
  custom: "ฝากอื่น ๆ",
  freelance: "จ้างฟรีแลนซ์",
};

/** งาน "ฝากอื่น ๆ" (ตั้งค่าจ้างเอง/ขอยืม) ไม่อยู่ในแถวไอคอนบริการ แต่ต้องมีไอคอนของตัวเอง */
const CUSTOM_SERVICE: ServiceEntry = { key: "custom", label: "ฝากอื่น ๆ", short: "ฝากอื่น ๆ", href: "/request/new", icon: HandHelping, tone: "sun" };

/** จ้างฟรีแลนซ์ (เลือกคนตามฝีมือ) */
const FREELANCE_SERVICE: ServiceEntry = { key: "freelance", label: "จ้างฟรีแลนซ์", short: "ฟรีแลนซ์", href: "/freelance", icon: BriefcaseBusiness, tone: "sky" };

export function serviceFor(kind: ServiceKind): ServiceEntry {
  if (kind === "custom") return CUSTOM_SERVICE;
  if (kind === "freelance") return FREELANCE_SERVICE;
  return SERVICES.find((s) => s.key === kind) ?? CUSTOM_SERVICE;
}

/** พื้นวงกลมตามโทน (ข้อความ/ไอคอนบนพื้นเหล่านี้เป็น ink เสมอ) */
export const TONE_BG: Record<Tone, string> = {
  orange: "bg-orange-500",
  sky: "bg-sky-300",
  grass: "bg-grass-500",
  sun: "bg-sun-400",
  red: "bg-cheek",
  ink: "bg-ink",
};

export const TONE_SOFT_BG: Record<Tone, string> = {
  orange: "bg-orange-100",
  sky: "bg-sky-100",
  grass: "bg-grass-100",
  sun: "bg-sun-100",
  red: "bg-red-100",
  ink: "bg-cream-deep",
};

/** ชื่อประเภทงานที่แสดง: งานฝากทั่วไปใช้หมวดที่คนฝากเลือก (ฝากซื้อของ ปริ้นงาน …) · พัสดุแยก "รับพัสดุ" กับ "ส่งพัสดุ" */
/** ค่าหิ้วที่แสดง: งานที่รอคนรับงานเสนอราคา = "รอข้อเสนอ" (D-057) */
export function feeText(t: { fee: number; openPrice?: boolean }) {
  return t.openPrice ? "รอข้อเสนอ" : `฿${t.fee.toLocaleString("en-US")}`;
}

/** ค่าหิ้วไว้เรียง/เทียบ: รอเสนอราคา = ราคาทั่วไป */
export const effectiveFee = (t: { fee: number; openPrice?: boolean; suggestedFee?: number }) => (t.openPrice ? (t.suggestedFee ?? 0) : t.fee);

export function taskKindLabel(t: { kind: ServiceKind; requestCategory?: RequestCategory; parcel?: { mode: "pickup" | "send" } }) {
  if (t.kind === "custom" && t.requestCategory) return REQUEST_LABEL[t.requestCategory] ?? KIND_LABEL.custom;
  if (t.kind === "parcel" && t.parcel?.mode === "pickup") return "รับพัสดุ";
  return KIND_LABEL[t.kind];
}

const REQUEST_LABEL: Record<RequestCategory, string> = {
  buy: "ฝากซื้อของ",
  deliver: "ฝากส่งของ",
  carry: "ช่วยยกของ",
  queue: "ต่อคิวแทน",
  print: "ปริ้นงาน",
  borrow: "ขอยืมของ",
  other: "งานอื่น ๆ",
};
