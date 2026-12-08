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
    binding: { none: 0, staple: 0, glue: 25, ring: 35 },
  },
  /** ตลาด: ให้คนรับงานไปรับของจากผู้ขายแล้วมาส่ง */
  marketDeliveryFee: 15,
} as const;

export type PrintBinding = keyof typeof PRICING.print.binding;

/** ค่าปริ้นโดยประมาณ: นับหน้าที่พิมพ์ออกมาจริง (หลังจัดหลายสไลด์ต่อหน้า) × ราคาต่อหน้า × จำนวนชุด + ค่าเข้าเล่ม */
export function printCost(p: { pages: number; perSheet: number; copies: number; color: boolean; binding: PrintBinding }) {
  const printedPages = Math.max(0, Math.ceil(p.pages / Math.max(1, p.perSheet)));
  const perPage = p.color ? PRICING.print.color : PRICING.print.bw;
  const bindingEach = PRICING.print.binding[p.binding];
  const perCopy = printedPages * perPage + bindingEach;
  return { printedPages, perPage, bindingEach, perCopy, total: perCopy * p.copies };
}
