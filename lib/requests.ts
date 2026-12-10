import { BookCopy, Dumbbell, Handshake, Package, Printer, ShoppingBasket, Sparkles, Ticket, type LucideIcon } from "lucide-react";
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

/**
 * ข้อความ/ช่องเฉพาะของฟอร์มแต่ละหมวด — ให้คนฝากรู้ว่าต้องบอกอะไร ต้องจ่ายประมาณเท่าไร และหลังโพสต์จะเกิดอะไรขึ้น
 * place = ช่อง "ที่ไหน" เพิ่มจากจุดนัดรับ (from = ที่คนรับงานต้องไปก่อน · to = ปลายทาง)
 */
export type RequestFormConfig = {
  titleLabel: string;
  titlePlaceholder: string;
  detailHint: string;
  pointLabel: string;
  place?: { role: "from" | "to"; label: string; placeholder: string; hint?: string; required?: string };
  /** ราคาที่ใช้กันบ่อย (ตัวอย่าง) */
  feeHint: string;
  feeChips: number[];
  /** ขั้นตอนตรงกลางหลังมีคนรับงาน (เฉพาะหมวด) */
  step: string;
};

export const REQUEST_FORM: Record<RequestCategory, RequestFormConfig> = {
  buy: {
    titleLabel: "อยากให้ซื้ออะไร",
    titlePlaceholder: "เช่น ปากกาไฮไลต์ 3 สี + แฟ้ม A4 2 เล่ม",
    detailHint: "ยี่ห้อ รุ่น สี ขนาด จำนวน — ยิ่งละเอียด คนรับงานยิ่งซื้อถูก",
    pointLabel: "ส่งที่",
    place: { role: "from", label: "ซื้อที่ร้าน", placeholder: "เช่น 7-Eleven หน้ามอ, ร้านสหกรณ์", hint: "เว้นว่าง = ร้านไหนก็ได้ที่ใกล้ที่สุด" },
    feeHint: "ร้านในมหาลัย ~฿15–20 · ร้านหน้ามอ/ต้องเดินไกล ~฿30–40",
    feeChips: [15, 20, 30, 40],
    step: "คนรับงานสำรองจ่ายค่าของ แล้วส่งรูปใบเสร็จในแชท",
  },
  deliver: {
    titleLabel: "ส่งอะไร",
    titlePlaceholder: "เช่น ส่งร่มคืนเพื่อน",
    detailHint: "ขนาด/น้ำหนักประมาณ ใครเป็นคนส่งมอบของ และต้องระวังอะไร",
    pointLabel: "ส่งที่",
    place: { role: "from", label: "ไปรับของที่", placeholder: "เช่น ห้องแล็บ ชั้น 10 ตึกวิศวะ / ล็อบบี้หอ", required: "บอกว่าคนรับงานต้องไปรับของที่ไหน" },
    feeHint: "ในมหาลัย ~฿15–30 ตามระยะทาง · ของชิ้นเดียวราคาตายตัว ใช้ “รับ-ส่งพัสดุ” ได้",
    feeChips: [15, 20, 25, 30],
    step: "คนรับงานไปรับของ แล้วส่งรูปตอนส่งถึงในแชท",
  },
  carry: {
    titleLabel: "ให้ช่วยยกอะไร",
    titlePlaceholder: "เช่น ช่วยยกกล่องหนังสือ 2 กล่อง",
    detailHint: "กี่ชิ้น ขนาดเท่าไร มีของแตกง่ายไหม",
    pointLabel: "เริ่มยกที่",
    place: { role: "to", label: "ยกไปที่", placeholder: "เช่น ลานจอดรถหลังหอสมุด / แท็กซี่หน้าประตู", hint: "เว้นว่าง = ยกในที่เดียวกัน" },
    feeHint: "เริ่ม ~฿15 · เพิ่มตามน้ำหนัก เวลา และจำนวนชั้นบันได",
    feeChips: [15, 35, 60],
    step: "นัดเวลาในแชท คนรับงานมาช่วยยกตามนัด",
  },
  queue: {
    titleLabel: "ต่อคิวอะไร",
    titlePlaceholder: "เช่น ต่อคิวร้านข้าวมันไก่ตอนเที่ยง",
    detailHint: "ต้องกดบัตรคิว/ใช้เอกสารอะไรไหม ถึงคิวแล้วให้ทำอะไรต่อ",
    pointLabel: "นัดเจอ/ส่งของที่",
    place: { role: "from", label: "คิวอยู่ที่", placeholder: "เช่น กองทะเบียน ชั้น 1 / ร้านข้าวมันไก่ โรงอาหาร", required: "บอกว่าคิวอยู่ที่ไหน" },
    feeHint: "เริ่ม ~฿15 · คิดตามเวลารอ ~฿0.7 ต่อนาที",
    feeChips: [15, 25, 40],
    step: "คนรับงานส่งรูปตอนเข้าคิว และทักเมื่อใกล้ถึงคิว",
  },
  print: {
    titleLabel: "ปริ้นอะไร",
    titlePlaceholder: "เช่น สไลด์ Calculus บทที่ 3",
    detailHint: "หน้าที่ไม่ต้องปริ้น กระดาษพิเศษ หรือสิ่งที่ร้านควรรู้",
    pointLabel: "ส่งที่",
    place: { role: "from", label: "ปริ้นที่ร้าน", placeholder: "เช่น ร้านถ่ายเอกสารใต้หอสมุด", hint: "เว้นว่าง = ร้านไหนก็ได้ที่ใกล้ที่สุด" },
    feeHint: "ค่าเดินไปปริ้นและเอามาส่ง ~฿15–25 (ค่าปริ้นคิดแยกด้านล่าง)",
    feeChips: [15, 20, 25],
    step: "ส่งไฟล์/ยืนยันไฟล์ในแชท คนรับงานปริ้นแล้วส่งรูปงานก่อนเอามาให้",
  },
  borrow: {
    titleLabel: "อยากยืมอะไร",
    titlePlaceholder: "เช่น ขอยืมเครื่องคิดเลข fx-991",
    detailHint: "รุ่น/ขนาด ใช้ทำอะไร คืนเมื่อไร",
    pointLabel: "นัดรับ-คืนที่",
    feeHint: "คนที่มีของจะเสนอราคามาเอง คุณเลือกได้",
    feeChips: [20, 30, 50],
    step: "เลือกข้อเสนอที่ใช่ ชำระแล้วนัดรับของ ใช้เสร็จคืนตามนัด",
  },
  other: {
    titleLabel: "อยากให้ช่วยอะไร",
    titlePlaceholder: "เช่น ช่วยจัดโต๊ะงานชมรม / ช่วยถือป้ายรับน้อง",
    detailHint: "บอกให้ชัดว่าต้องทำอะไร ใช้อุปกรณ์อะไร และแบบไหนถือว่างานเสร็จ",
    pointLabel: "นัดเจอที่",
    feeHint: "เริ่ม ~฿15 · เทียบเวลาที่ใช้ ~฿50–80 ต่อชั่วโมง",
    feeChips: [15, 30, 50],
    step: "คุยรายละเอียดและนัดเวลาในแชท",
  },
};

/** เวลาที่งานใช้ (ยกของ ต่อคิว งานอื่น) — ใช้ประเมินค่าจ้าง */
export const DURATION_OPTIONS = [
  { minutes: 15, label: "15 นาที" },
  { minutes: 30, label: "30 นาที" },
  { minutes: 60, label: "1 ชม." },
  { minutes: 120, label: "2 ชม." },
] as const;

/** ข้อความระยะเวลา เช่น 45 นาที · 5 ชม. · 1 ชม. 30 นาที */
export function durationText(min: number): string {
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (h === 0) return `${m} นาที`;
  return m === 0 ? `${h} ชม.` : `${h} ชม. ${m} นาที`;
}

/** ค่าจ้างแนะนำจากเวลา/น้ำหนัก/บันได (ตัวอย่าง — ไม่ใช่ราคาบังคับ) */
export function suggestFee(category: RequestCategory, ctx: { minutes: number; weight?: "light" | "mid" | "heavy"; floors?: number; buyAtFront?: boolean }): number | undefined {
  const m = ctx.minutes;
  if (category === "carry") {
    const base = m <= 15 ? 15 : m <= 30 ? 35 : m <= 60 ? 60 : 60 + Math.ceil((m - 60) / 60) * 35;
    const weight = ctx.weight === "heavy" ? 25 : ctx.weight === "mid" ? 10 : 0;
    return base + weight + (ctx.floors ?? 0) * 5;
  }
  if (category === "queue") return (m <= 15 ? 15 : m <= 30 ? 25 : m <= 60 ? 40 : 40 + Math.ceil((m - 60) / 30) * 10) + (ctx.buyAtFront ? 5 : 0);
  if (category === "other") return m <= 15 ? 15 : m <= 30 ? 30 : m <= 60 ? 50 : 50 + Math.ceil((m - 60) / 60) * 40;
  return undefined;
}

export const URGENCY_OPTIONS: { key: RequestUrgency; label: string; short: string }[] = [
  { key: "30m", label: "ภายใน 30 นาที", short: "ด่วน" },
  { key: "today", label: "ภายในวันนี้", short: "วันนี้" },
  { key: "week", label: "ภายในสัปดาห์นี้", short: "สัปดาห์นี้" },
];

export const urgencyOf = (key: RequestUrgency) => URGENCY_OPTIONS.find((u) => u.key === key) ?? URGENCY_OPTIONS[1];

export const REQUEST_STATUS_META: Record<RequestStatus, { label: string; tone: "orange" | "sky" | "grass" | "sun" | "red" | "neutral" }> = {
  open: { label: "รอข้อเสนอ", tone: "sky" },
  matched: { label: "เลือกผู้ให้ยืมแล้ว", tone: "grass" },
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
