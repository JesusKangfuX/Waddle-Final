/** ช่องเงินบาท: รับเฉพาะจำนวนเต็ม — "12.5" → "12" (ไม่ใช่ 125) · ตัดตัวอักษรอื่นทิ้ง */
export function sanitizeBaht(v: string, maxDigits = 6) {
  return v.split(/[.,]/)[0].replace(/[^\d]/g, "").slice(0, maxDigits);
}
