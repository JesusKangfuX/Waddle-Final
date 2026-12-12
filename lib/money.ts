/** ช่องเงินบาท: รับเฉพาะจำนวนเต็ม — "12.5" → "12" (ไม่ใช่ 125) · "1,500" → "1500" · ตัดตัวอักษรอื่นทิ้ง */
export function sanitizeBaht(v: string, maxDigits = 6) {
  // "," = ตัวคั่นหลักพัน ("1,500" → 1500) · "." = ทศนิยม ตัดทิ้ง ("12.5" → 12)
  return v.replace(/,/g, "").split(".")[0].replace(/[^\d]/g, "").slice(0, maxDigits);
}

/** งวดฟรีแลนซ์ที่อนุมัติ/โอนให้ฟรีแลนซ์ไปแล้ว (บาท) */
export function releasedMilestones(t: { freelance?: { milestones?: { amount: number; status: string }[] } }): number {
  return (t.freelance?.milestones ?? []).filter((m) => m.status === "released").reduce((s, m) => s + m.amount, 0);
}

/** เงินที่ระบบยังถือไว้ของงาน (งานแบ่งงวด = ยอดที่ยังไม่โอน) · ใช้ตอนแอดมินแบ่งเงินในข้อพิพาท */
export function heldAmount(t: { total: number; freelance?: { milestones?: { amount: number; status: string }[] } }): number {
  return Math.max(t.total - releasedMilestones(t), 0);
}
