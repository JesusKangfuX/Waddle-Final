import {
  ArrowRightLeft,
  Armchair,
  BookCopy,
  Coffee,
  PenLine,
  Pill,
  FileText,
  Dumbbell,
  Gift,
  Package,
  Printer,
  ShoppingBag,
  ShoppingBasket,
  Sparkles,
  Ticket,
  UtensilsCrossed,
  WashingMachine,
  type LucideIcon,
} from "lucide-react";
import type { SkillCategory, Tone } from "@/lib/data/types";
import { SKILL_EMOJI } from "@/lib/skills";

/**
 * งานด่วนในมอทั้งหมด (ที่เดียว ใช้ทั้งหน้าแรก หน้า /campus หน้าเริ่มงาน และการค้นหา)
 * คนฝากตั้งค่าจ้างเอง → ใครว่างก็กดรับ → คนฝากจ่ายให้ระบบถือไว้ → ได้ของแล้วโอนให้คนรับงาน
 */
export type CampusService = { key: string; label: string; short: string; hint: string; icon: LucideIcon; tone: Tone; href: string; /** ภาพวัตถุ 3D แบบเมนูฟรีแลนซ์ (ArtIcon) */ emoji: string };

export const CAMPUS_SERVICES: CampusService[] = [
  { key: "food", label: "สั่งอาหาร", short: "สั่งอาหาร", hint: "สั่งร้านในมอ ส่งถึงจุดนัดรับ", icon: UtensilsCrossed, tone: "orange", href: "/food", emoji: "🍜" },
  { key: "parcel", label: "รับ-ส่งพัสดุ", short: "รับ-ส่งพัสดุ", hint: "รับจากป้อม ส่งถึงหอ/ตึกเรียน", icon: Package, tone: "sky", href: "/parcel", emoji: "📦" },
  { key: "buy", label: "ฝากซื้อของ", short: "ซื้อของ", hint: "ของใช้ เครื่องเขียน ขนม", icon: ShoppingBasket, tone: "orange", href: "/request/new?category=buy", emoji: "🛒" },
  { key: "print", label: "ฝากปริ้นงาน", short: "ปริ้นงาน", hint: "ปริ้น ถ่ายเอกสาร เย็บเล่ม", icon: Printer, tone: "sky", href: "/request/new?category=print", emoji: "🖨️" },
  { key: "docs", label: "ฝากส่งเอกสาร", short: "ส่งเอกสาร", hint: "ยื่นใบคำร้อง เอกสารที่คณะ/ธุรการ", icon: FileText, tone: "sky", href: "/request/new?category=deliver&title=%E0%B8%AA%E0%B9%88%E0%B8%87%E0%B9%80%E0%B8%AD%E0%B8%81%E0%B8%AA%E0%B8%B2%E0%B8%A3", emoji: "📋" },
  { key: "books", label: "ฝากซื้อของอื่นๆ", short: "ซื้อของอื่นๆ", hint: "หนังสือ ชีท ของใช้ ของนอกมอ", icon: ShoppingBag, tone: "orange", href: "/request/new?category=buy", emoji: "🛍️" },
  { key: "laundry", label: "ฝากซักผ้า", short: "ซักผ้า", hint: "บริการรับซักผ้าต่าง ๆ", icon: WashingMachine, tone: "sky", href: "/laundry", emoji: "🧺" },
  { key: "deliver", label: "ฝากส่งของ", short: "ส่งของ", hint: "ส่งของจากจุดหนึ่งไปอีกจุด", icon: ArrowRightLeft, tone: "grass", href: "/request/new?category=deliver", emoji: "🚚" },
  { key: "carry", label: "ช่วยยกของ", short: "ช่วยยกของ", hint: "ยกของหนัก ย้ายหอ", icon: Dumbbell, tone: "grass", href: "/request/new?category=carry", emoji: "🧳" },
  { key: "queue", label: "ต่อคิวแทน", short: "ต่อคิวแทน", hint: "ต่อคิวแล้วทักเมื่อใกล้ถึง", icon: Ticket, tone: "sun", href: "/request/new?category=queue", emoji: "🎫" },
  { key: "gift", label: "ฝากของให้เพื่อน", short: "ฝากของให้เพื่อน", hint: "ส่งของขวัญ เซอร์ไพรส์", icon: Gift, tone: "red", href: "/gift", emoji: "🎁" },
  { key: "library", label: "จองที่นั่งห้องสมุด", short: "ห้องสมุด", hint: "คนรับงานไปนั่งรอให้ก่อน", icon: Armchair, tone: "grass", href: "/library", emoji: "📚" },
  { key: "borrow", label: "ขอยืมของ", short: "ขอยืมของ", hint: "เครื่องคิดเลข ร่ม สายชาร์จ", icon: BookCopy, tone: "red", href: "/request/new?category=borrow", emoji: "☂️" },
  { key: "other", label: "งานอื่น ๆ ในมอ", short: "งานอื่น ๆ", hint: "งานอื่นที่ถูกกฎ ตรวจอัตโนมัติ", icon: Sparkles, tone: "ink", href: "/request/new?category=other", emoji: "✨" },
  {
    key: "snack",
    label: "ฝากซื้อขนม-เครื่องดื่ม",
    short: "ซื้อขนม-น้ำ",
    hint: "ชานม กาแฟ ขนม จากร้านหน้ามอ",
    icon: Coffee,
    tone: "orange",
    href: "/request/new?category=buy&title=%E0%B8%82%E0%B8%99%E0%B8%A1%20/%20%E0%B9%80%E0%B8%84%E0%B8%A3%E0%B8%B7%E0%B9%88%E0%B8%AD%E0%B8%87%E0%B8%94%E0%B8%B7%E0%B9%88%E0%B8%A1",
    emoji: "🧋",
  },
  {
    key: "medicine",
    label: "ฝากซื้อยา-ของใช้",
    short: "ซื้อยา-ของใช้",
    hint: "ยา วิตามิน ของใช้ส่วนตัว",
    icon: Pill,
    tone: "red",
    href: "/request/new?category=buy&title=%E0%B8%A2%E0%B8%B2%20/%20%E0%B8%82%E0%B8%AD%E0%B8%87%E0%B9%83%E0%B8%8A%E0%B9%89%E0%B8%AA%E0%B9%88%E0%B8%A7%E0%B8%99%E0%B8%95%E0%B8%B1%E0%B8%A7",
    emoji: "💊",
  },
  {
    key: "stationery",
    label: "ฝากซื้อเครื่องเขียน",
    short: "ซื้อเครื่องเขียน",
    hint: "ปากกา สมุด อุปกรณ์เรียน",
    icon: PenLine,
    tone: "sky",
    href: "/request/new?category=buy&title=%E0%B9%80%E0%B8%84%E0%B8%A3%E0%B8%B7%E0%B9%88%E0%B8%AD%E0%B8%87%E0%B9%80%E0%B8%82%E0%B8%B5%E0%B8%A2%E0%B8%99%20/%20%E0%B8%AD%E0%B8%B8%E0%B8%9B%E0%B8%81%E0%B8%A3%E0%B8%93%E0%B9%8C%E0%B9%80%E0%B8%A3%E0%B8%B5%E0%B8%A2%E0%B8%99",
    emoji: "✏️",
  },
];

/** หน้า /campus (ฝากงานด่วน) แสดงเฉพาะบริการรับ-ส่ง/ปริ้นที่ไม่ซ้ำกับเมนูอื่นบนหน้าแรก */
export const CAMPUS_PAGE_KEYS = ["parcel", "print", "deliver", "docs", "carry", "queue", "books", "borrow", "snack", "medicine", "stationery", "other"];

/** 5 ช่องที่ใช้บ่อยสุด (แถวบนหน้าแรก) */
export const CAMPUS_QUICK = CAMPUS_SERVICES.slice(0, 5);

/** บริการในมอตามคีย์ (ชื่อบนกระเบื้องทุกหน้าใช้ .short ชุดเดียวกัน · D-062) */
export const campusOf = (key: string) => CAMPUS_SERVICES.find((s) => s.key === key);

/** ภาพวัตถุของบริการในมอ (food parcel buy print laundry deliver carry queue gift library borrow other) */
export const campusEmoji = (key: string) => CAMPUS_SERVICES.find((s) => s.key === key)?.emoji ?? "✨";

/** ภาพวัตถุของงาน (งานในมอตามประเภทงาน / หมวดคำขอ · งานฟรีแลนซ์ตามหมวดของบริการ ถ้ารู้) */
export function taskEmoji(t: { kind: string; requestCategory?: string }, skill?: SkillCategory) {
  if (t.kind === "freelance" && skill) return SKILL_EMOJI[skill];
  const key = t.kind === "custom" ? (t.requestCategory ?? "other") : t.kind;
  return CAMPUS_SERVICES.find((s) => s.key === key)?.emoji ?? (t.kind === "market" ? "🛒" : t.kind === "freelance" ? "💼" : "✨");
}
