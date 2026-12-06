import {
  BookCopy,
  Dumbbell,
  Handshake,
  Package,
  Printer,
  ShoppingBasket,
  Sparkles,
  Ticket,
  type LucideIcon,
} from "lucide-react";
import type { RequestCategory, RequestStatus, RequestUrgency, Tone } from "@/lib/data/types";

/** หมวดคำขอ "ฝากอื่น ๆ" — ฟอร์มให้เลือกหมวดก่อน (ชั้นป้องกันข้อ 1: ออกแบบฟอร์มให้ขอของผิดกฎหมายไม่ได้ตั้งแต่แรก) */
export const REQUEST_CATEGORIES: {
  key: RequestCategory;
  label: string;
  icon: LucideIcon;
  tone: Tone;
  hint: string;
  example: string;
}[] = [
  { key: "buy", label: "ฝากซื้อของ", icon: ShoppingBasket, tone: "orange", hint: "ของใช้ เครื่องเขียน ขนม", example: "ซื้อปากกาไฮไลต์ 3 สี ที่ร้านสหกรณ์" },
  { key: "deliver", label: "ฝากส่งของ", icon: Package, tone: "sky", hint: "ส่งของจากจุดหนึ่งไปอีกจุด", example: "ส่งร่มคืนเพื่อนที่หน้าหอสมุด" },
  { key: "carry", label: "ช่วยยกของ", icon: Dumbbell, tone: "grass", hint: "ยกของหนัก ย้ายของ", example: "ช่วยยกกล่องหนังสือ 2 กล่อง" },
  { key: "queue", label: "ต่อคิวแทน", icon: Ticket, tone: "sun", hint: "ต่อคิวรอ แล้วทักเมื่อใกล้ถึง", example: "ต่อคิวร้านข้าวมันไก่ตอนเที่ยง" },
  { key: "print", label: "ฝากปริ้นงาน", icon: Printer, tone: "sky", hint: "ปริ้น ถ่ายเอกสาร เย็บเล่ม", example: "ปริ้นสไลด์ 20 หน้า เย็บมุม" },
  { key: "borrow", label: "ขอยืมของ", icon: BookCopy, tone: "red", hint: "ยืมแล้วคืนที่จุดนัดรับ", example: "ขอยืมเครื่องคิดเลข fx-991" },
  { key: "other", label: "อื่น ๆ", icon: Sparkles, tone: "ink", hint: "งานอื่นที่ถูกกฎ ตรวจอัตโนมัติ", example: "ช่วยถ่ายรูปงานรับปริญญา" },
];

export const categoryOf = (key: RequestCategory) => REQUEST_CATEGORIES.find((c) => c.key === key) ?? REQUEST_CATEGORIES[6];

export const URGENCY_OPTIONS: { key: RequestUrgency; label: string; short: string }[] = [
  { key: "30m", label: "ภายใน 30 นาที", short: "ด่วน" },
  { key: "today", label: "ภายในวันนี้", short: "วันนี้" },
  { key: "week", label: "ภายในสัปดาห์นี้", short: "สัปดาห์นี้" },
];

export const urgencyOf = (key: RequestUrgency) => URGENCY_OPTIONS.find((u) => u.key === key) ?? URGENCY_OPTIONS[1];

export const REQUEST_STATUS_META: Record<RequestStatus, { label: string; tone: "orange" | "sky" | "grass" | "sun" | "red" | "neutral" }> = {
  open: { label: "รอข้อเสนอ", tone: "sky" },
  matched: { label: "เลือกมดแล้ว", tone: "grass" },
  expired: { label: "หมดเวลา", tone: "neutral" },
  removed: { label: "ลบแล้ว", tone: "neutral" },
};

export { Handshake as OfferIcon };

/** เวลาที่เหลือก่อนหมดอายุ (ข้อความสั้น) */
export function timeLeft(iso: string, now = Date.now()) {
  const ms = new Date(iso).getTime() - now;
  if (ms <= 0) return "หมดเวลาแล้ว";
  const min = Math.ceil(ms / 60_000);
  if (min < 60) return `เหลือ ${min} นาที`;
  const h = Math.floor(min / 60);
  if (h < 24) return `เหลือ ${h} ชม.`;
  return `เหลือ ${Math.floor(h / 24)} วัน`;
}
