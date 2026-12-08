import { ArrowRightLeft, Armchair, BookCopy, BookOpen, FileText, Dumbbell, Gift, Package, Printer, ShoppingBasket, Sparkles, Ticket, UtensilsCrossed, WashingMachine, type LucideIcon } from "lucide-react";
import type { SkillCategory, Tone } from "@/lib/data/types";
import { SKILL_EMOJI } from "@/lib/skills";

/**
 * งานด่วนในมอทั้งหมด (ที่เดียว ใช้ทั้งหน้าแรก หน้า /campus หน้าเริ่มงาน และการค้นหา)
 * คนฝากตั้งค่าจ้างเอง → ใครว่างก็กดรับ → คนฝากจ่ายให้ระบบถือไว้ → ได้ของแล้วโอนให้คนรับงาน
 */
export type CampusService = { key: string; label: string; short: string; hint: string; icon: LucideIcon; tone: Tone; href: string; /** ภาพวัตถุ 3D แบบเมนูฟรีแลนซ์ (ArtIcon) */ emoji: string };

export const CAMPUS_SERVICES: CampusService[] = [
  { key: "food", label: "ฝากซื้ออาหาร", short: "ซื้ออาหาร", hint: "สั่งร้านในมอ ส่งถึงจุดนัดรับ", icon: UtensilsCrossed, tone: "orange", href: "/food", emoji: "🍜" },
  { key: "parcel", label: "รับ-ส่งพัสดุ", short: "รับ-ส่งพัสดุ", hint: "รับจากป้อม ส่งถึงหอ/ตึกเรียน", icon: Package, tone: "sky", href: "/parcel", emoji: "📦" },
  { key: "buy", label: "ฝากซื้อของ", short: "ซื้อของ", hint: "ของใช้ เครื่องเขียน ขนม", icon: ShoppingBasket, tone: "orange", href: "/request/new?category=buy", emoji: "🛒" },
  { key: "print", label: "ฝากปริ้นงาน", short: "ปริ้นงาน", hint: "ปริ้น ถ่ายเอกสาร เย็บเล่ม", icon: Printer, tone: "sky", href: "/request/new?category=print", emoji: "🖨️" },
  { key: "docs", label: "ฝากส่งเอกสาร", short: "ส่งเอกสาร", hint: "ยื่นใบคำร้อง เอกสารที่คณะ/ธุรการ", icon: FileText, tone: "sky", href: "/request/new?category=deliver", emoji: "📋" },
  { key: "books", label: "ฝากซื้อหนังสือ-ชีท", short: "ซื้อหนังสือ-ชีท", hint: "หนังสือเรียน ชีทสรุป ที่ร้านหนังสือ", icon: BookOpen, tone: "orange", href: "/request/new?category=buy", emoji: "📖" },
  { key: "laundry", label: "ฝากซักผ้า", short: "ซักผ้า", hint: "บริการรับซักผ้าต่าง ๆ", icon: WashingMachine, tone: "sky", href: "/laundry", emoji: "🧺" },
  { key: "deliver", label: "ฝากส่งของ", short: "ส่งของ", hint: "ส่งของจากจุดหนึ่งไปอีกจุด", icon: ArrowRightLeft, tone: "grass", href: "/request/new?category=deliver", emoji: "🚚" },
  { key: "carry", label: "ช่วยยกของ", short: "ช่วยยกของ", hint: "ยกของหนัก ย้ายหอ", icon: Dumbbell, tone: "grass", href: "/request/new?category=carry", emoji: "🧳" },
  { key: "queue", label: "ต่อคิวแทน", short: "ต่อคิวแทน", hint: "ต่อคิวแล้วทักเมื่อใกล้ถึง", icon: Ticket, tone: "sun", href: "/request/new?category=queue", emoji: "🎫" },
  { key: "gift", label: "ฝากของให้เพื่อน", short: "ฝากของให้เพื่อน", hint: "ส่งของขวัญ เซอร์ไพรส์", icon: Gift, tone: "red", href: "/gift", emoji: "🎁" },
  { key: "library", label: "จองที่นั่งห้องสมุด", short: "ห้องสมุด", hint: "คนรับงานไปนั่งรอให้ก่อน", icon: Armchair, tone: "grass", href: "/library", emoji: "📚" },
  { key: "borrow", label: "ขอยืมของ", short: "ขอยืมของ", hint: "เครื่องคิดเลข ร่ม สายชาร์จ", icon: BookCopy, tone: "red", href: "/request/new?category=borrow", emoji: "☂️" },
  { key: "other", label: "งานอื่น ๆ ในมอ", short: "งานอื่น ๆ", hint: "งานอื่นที่ถูกกฎ ตรวจอัตโนมัติ", icon: Sparkles, tone: "ink", href: "/request/new?category=other", emoji: "✨" },
];

/** หน้า /campus (ฝากงานด่วน) แสดงเฉพาะบริการรับ-ส่ง/ปริ้นที่ไม่ซ้ำกับเมนูอื่นบนหน้าแรก */
export const CAMPUS_PAGE_KEYS = ["parcel", "print", "deliver", "docs", "books", "other"];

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
