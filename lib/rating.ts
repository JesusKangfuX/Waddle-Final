/**
 * ดาวเฉลี่ยจากรีวิวจริง ทศนิยม 1 ตำแหน่ง · ไม่มีรีวิว = 0 (หน้าจอแสดง "ใหม่")
 * ใช้ที่เดียวทั้งการ์ดและหน้ารายละเอียด เลขจึงตรงกันทุกหน้า (P-01/P-02)
 */
export function avgRating(reviews: readonly { rating: number }[]): number {
  if (!reviews.length) return 0;
  return Math.round((reviews.reduce((s, r) => s + r.rating, 0) / reviews.length) * 10) / 10;
}

/** ตัวเลขดาวสำหรับแสดง · 0 = ยังไม่มีรีวิว (ดาวจริงต่ำสุด 1) → "ใหม่" แทน "0.0" */
export function ratingLabel(value: number): string {
  return value > 0 ? value.toFixed(1) : "ใหม่";
}
