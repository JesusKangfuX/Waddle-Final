/**
 * ค่าหิ้ว/ราคาประมาณการฝั่งหน้าบ้าน — ตัวอย่างทั้งหมด (อิงราคาร้านรอบมหาลัยโดยประมาณ)
 * ค่าหิ้วทุกตัวในไฟล์นี้เป็น "ราคาแนะนำ" ที่เติมให้ก่อนเท่านั้น คนฝากแก้เองได้ ฿5–PRICE_CAP (D-048)
 * ส่วนค่าเครื่องซัก/ค่าปริ้น = ค่าบริการร้าน คิดตามจริง
 * TODO(คน): อัตราจริงต้องกำหนดโดยทีมโครงงาน และเฟส 6 ต้องคำนวณฝั่งเซิร์ฟเวอร์ + ledger
 */
export const PRICING = {
  /** ค่าหิ้วพัสดุตามขนาด */
  parcel: { S: 15, M: 20, L: 30 },
  /** ส่งถึงหน้าห้องแทนจุดนัดรับ (ขึ้นตึก/รอลิฟต์) */
  parcelToDoor: 10,
  /** ฝากของให้เพื่อน: หิ้วของที่คนฝากมีอยู่แล้ว / ซื้อให้แล้วหิ้วไป */
  gift: { have: 15, buy: 20 },
  laundry: {
    /** ร้านสะดวกซักหยอดเหรียญ: ค่าเครื่องซักต่อรอบ ตามขนาดเครื่อง (กก.) */
    wash: { 9: 40, 14: 60, 18: 80 },
    /** ค่าเครื่องอบต่อรอบ (~40 นาที) */
    dry: { 9: 40, 14: 50, 18: 60 },
    /** ผงซัก + น้ำยาปรับผ้านุ่มของร้าน ต่อเครื่อง */
    detergent: 10,
    /** พับผ้าใส่ถุงให้ ต่อเครื่อง (ค่าแรงคนรับงาน → บวกเข้าค่าหิ้วแนะนำ ไม่ใช่ค่าของ) */
    fold: 20,
    /** ค่าหิ้วไป–กลับร้าน + รอเครื่อง */
    fee: 20,
  },
  /** จองที่นั่งห้องสมุด: ค่าหิ้วตามเวลาที่ให้นั่งเฝ้าที่รอ */
  libraryHold: [
    { minutes: 30, fee: 15 },
    { minutes: 60, fee: 25 },
    { minutes: 120, fee: 40 },
  ],
  /** ร้านถ่ายเอกสาร: ต่อหน้าที่พิมพ์ออกมา (A4) และค่าเข้าเล่มต่อชุด */
  print: {
    bw: 1,
    color: 3,
    binding: { none: 0, staple: 0, glue: 10, ring: 15 },
    /** เอกสารตามขนาดกระดาษ: ต่อหน้าที่พิมพ์ออกมา (ราคาร้านปริ้นรอบมหาลัย) */
    paper: { a4: { bw: 1, color: 3 }, a3: { bw: 3, color: 12 } },
  },
  /** ตลาด: ให้คนรับงานไปรับของจากผู้ขายแล้วมาส่ง */
  marketDeliveryFee: 15,
} as const;

export type PrintBinding = keyof typeof PRICING.print.binding;
export type PrintPaper = keyof typeof PRICING.print.paper;

/**
 * งานพิมพ์แบบชิ้น (ไม่คิดต่อหน้า): ราคาต่อ 1 ชิ้นโดยประมาณจากร้านพิมพ์/ร้านป้ายทั่วไป — ร้านจริงอาจต่างได้เล็กน้อย
 * คนรับงานสำรองจ่ายตามใบเสร็จจริง (เหมือนฝากซื้อของ)
 */
export type PrintProduct = "doc" | "photo" | "poster" | "standee" | "banner" | "sticker" | "flyer" | "card" | "laminate" | "other";
export const PRINT_PRODUCTS: { key: PrintProduct; label: string; emoji: string; hint: string; sizes: { key: string; label: string; price: number }[] }[] = [
  { key: "doc", label: "เอกสาร / ชีท", emoji: "📄", hint: "A4 · A3 ขาวดำ/สี เย็บเล่ม", sizes: [] },
  {
    key: "photo",
    label: "รูปถ่าย",
    emoji: "🖼️",
    hint: "กระดาษโฟโต้ เงา/ด้าน",
    sizes: [
      { key: "4x6", label: "4×6 นิ้ว", price: 4 },
      { key: "5x7", label: "5×7 นิ้ว", price: 10 },
      { key: "8x10", label: "8×10 นิ้ว", price: 25 },
      { key: "a4", label: "A4 โฟโต้", price: 30 },
    ],
  },
  {
    key: "poster",
    label: "โปสเตอร์",
    emoji: "🪧",
    hint: "อิงค์เจ็ท กระดาษโฟโต้/ผ้าแคนวาส",
    sizes: [
      { key: "a3", label: "A3 (30×42 ซม.)", price: 40 },
      { key: "a2", label: "A2 (42×59 ซม.)", price: 90 },
      { key: "a1", label: "A1 (59×84 ซม.)", price: 160 },
      { key: "a0", label: "A0 (84×119 ซม.)", price: 290 },
    ],
  },
  {
    key: "standee",
    label: "Standee / โรลอัพ",
    emoji: "🧍",
    hint: "พิมพ์ + ขาตั้งพับได้",
    sizes: [
      { key: "60x160", label: "60×160 ซม.", price: 450 },
      { key: "80x200", label: "80×200 ซม.", price: 590 },
      { key: "foam", label: "โฟมบอร์ดตั้งพื้น 60×160", price: 380 },
    ],
  },
  {
    key: "banner",
    label: "ไวนิล / ป้าย",
    emoji: "🎌",
    hint: "พิมพ์ไวนิล เจาะตาไก่",
    sizes: [
      { key: "60x160", label: "60×160 ซม.", price: 150 },
      { key: "1x2", label: "1×2 ม.", price: 250 },
      { key: "1x3", label: "1×3 ม.", price: 360 },
    ],
  },
  {
    key: "sticker",
    label: "สติกเกอร์",
    emoji: "🏷️",
    hint: "PVC กันน้ำ ไดคัท",
    sizes: [
      { key: "a4", label: "A4 ครึ่งแผ่น", price: 25 },
      { key: "a4f", label: "A4 เต็มแผ่น", price: 45 },
      { key: "a3", label: "A3", price: 90 },
    ],
  },
  {
    key: "flyer",
    label: "ใบปลิว / แผ่นพับ",
    emoji: "📰",
    hint: "พิมพ์สี 2 หน้า กระดาษอาร์ตมัน · ราคาต่อชุด",
    sizes: [
      { key: "a5-50", label: "A5 · 50 แผ่น", price: 150 },
      { key: "a5-100", label: "A5 · 100 แผ่น", price: 250 },
      { key: "a4-50", label: "A4 พับ 3 · 50 แผ่น", price: 280 },
      { key: "a4-100", label: "A4 พับ 3 · 100 แผ่น", price: 450 },
    ],
  },
  {
    key: "card",
    label: "นามบัตร / บัตร",
    emoji: "🪪",
    hint: "นามบัตรกระดาษ · บัตร/ป้ายชื่อ PVC",
    sizes: [
      { key: "bc100", label: "นามบัตร 100 ใบ", price: 150 },
      { key: "bc200", label: "นามบัตร 200 ใบ", price: 250 },
      { key: "pvc1", label: "บัตร PVC 1 ใบ", price: 40 },
      { key: "name10", label: "ป้ายชื่อ + สายคล้อง 10 ชุด", price: 300 },
    ],
  },
  {
    key: "laminate",
    label: "เคลือบ / ลามิเนต",
    emoji: "🛡️",
    hint: "เคลือบพลาสติกกันน้ำ · ราคาต่อแผ่น",
    sizes: [
      { key: "card", label: "ขนาดบัตร", price: 10 },
      { key: "a4", label: "A4", price: 25 },
      { key: "a3", label: "A3", price: 45 },
    ],
  },
  { key: "other", label: "อื่นๆ", emoji: "✨", hint: "งานพิมพ์แบบอื่น — บอกรายละเอียดแล้วตกลงราคากันเอง", sizes: [] },
];

/** ค่าปริ้นโดยประมาณ: นับหน้าที่พิมพ์ออกมาจริง (หลังจัดหลายสไลด์ต่อหน้า) × ราคาต่อหน้า × จำนวนชุด + ค่าเข้าเล่ม */
export function printCost(p: { pages: number; perSheet: number; copies: number; color: boolean; binding: PrintBinding; paper?: PrintPaper }) {
  const printedPages = Math.max(0, Math.ceil(p.pages / Math.max(1, p.perSheet)));
  const rate = PRICING.print.paper[p.paper ?? "a4"];
  const perPage = p.color ? rate.color : rate.bw;
  const bindingEach = PRICING.print.binding[p.binding];
  const perCopy = printedPages * perPage + bindingEach;
  return { printedPages, perPage, bindingEach, perCopy, total: perCopy * p.copies };
}
