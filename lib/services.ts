import {
  Gift,
  Package,
  Search,
  ShoppingBag,
  UtensilsCrossed,
  Users,
  WashingMachine,
  Armchair,
  Sparkles,
  type LucideIcon,
} from "lucide-react";
import type { ServiceKind, Task, Tone } from "@/lib/data/types";
import { REQUEST_CATEGORIES } from "@/lib/requests";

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
  { key: "lost-found", label: "Lost & Found", short: "ของหาย", href: "/lost-found", icon: Search, tone: "sun" },
  { key: "market", label: "ตลาดนักศึกษา", short: "ตลาด", href: "/market", icon: ShoppingBag, tone: "orange" },
  { key: "activities", label: "หาเพื่อนทำกิจกรรม", short: "หาเพื่อน", href: "/activities", icon: Users, tone: "grass" },
];

export const KIND_LABEL: Record<ServiceKind, string> = {
  food: "ฝากซื้ออาหาร",
  parcel: "ส่งพัสดุ",
  gift: "ฝากของให้เพื่อน",
  laundry: "ซักผ้า",
  library: "จองที่นั่งห้องสมุด",
  market: "ส่งของจากตลาด",
  custom: "ฝากอื่น ๆ",
};

/** งาน "ฝากอื่น ๆ" (ผู้ฝากตั้งค่าจ้างเอง) — ไม่อยู่ในรายการบริการ จึงต้องมีไอคอนของตัวเอง ไม่งั้นตกไปใช้ไอคอนอาหาร */
const CUSTOM_SERVICE: ServiceEntry = { key: "custom", label: "ฝากอื่น ๆ", short: "อื่น ๆ", href: "/request/new", icon: Sparkles, tone: "ink" };

export function serviceFor(kind: ServiceKind): ServiceEntry {
  if (kind === "custom") return CUSTOM_SERVICE;
  return SERVICES.find((s) => s.key === kind) ?? CUSTOM_SERVICE;
}

/**
 * ไอคอน/ชื่อประเภทของงานแต่ละงาน — งาน "ฝากอื่น ๆ" ดูหมวดจริงจากรายการแรก (เช่น "ช่วยยกของ")
 * เพื่อให้บอร์ดงานแสดงไอคอนตรงกับงาน (ยกของ = ดัมเบล, ปริ้น = เครื่องปริ้น ฯลฯ)
 */
export function serviceForTask(task: Pick<Task, "kind" | "items">): ServiceEntry {
  if (task.kind !== "custom") return serviceFor(task.kind);
  const detail = task.items[0]?.detail ?? "";
  const cat = REQUEST_CATEGORIES.find((c) => c.key !== "other" && detail.startsWith(c.label));
  return cat ? { ...CUSTOM_SERVICE, label: cat.label, short: cat.label, icon: cat.icon, tone: cat.tone } : CUSTOM_SERVICE;
}

/** ชื่อประเภทงานที่แสดงให้คนอ่าน (งานฝากอื่น ๆ แสดงหมวดจริง) */
export const taskKindLabel = (task: Pick<Task, "kind" | "items">) => serviceForTask(task).label;

/** จุดรับ → จุดส่ง แบบสั้น · ถ้าเป็นที่เดียวกัน (งานนัดเจอจุดเดียว) แสดงชื่อเดียว ไม่ซ้ำ "หน้าหอสมุด → หน้าหอสมุด" */
export function routeLabel(task: Pick<Task, "pickup" | "dropoff">): string {
  const from = task.pickup.label.split(" · ")[0];
  const to = task.dropoff.label;
  const same = (task.pickup.pointId && task.pickup.pointId === task.dropoff.pointId) || from === to;
  return same ? `นัดที่ ${to}` : `${from} → ${to}`;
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

/** สีไอคอนบนพื้นพาสเทล (ผ่าน contrast บนพื้น *-100 ทุกสี) */
export const TONE_ICON: Record<Tone, string> = {
  orange: "text-orange-700",
  sky: "text-sky-700",
  grass: "text-grass-700",
  sun: "text-sun-700",
  red: "text-red-700",
  ink: "text-ink",
};
