/**
 * ค่าหิ้ว/ราคาประมาณการฝั่งหน้าบ้าน — ตัวอย่างทั้งหมด
 * TODO(คน): อัตราจริงต้องกำหนดโดยทีมโครงงาน และเฟส 6 ต้องคำนวณฝั่งเซิร์ฟเวอร์ + ledger
 */
export const PRICING = {
  parcel: { S: 15, M: 20, L: 30 },
  giftBase: 15,
  laundryPerBag: { wash_dry: 60, wash_dry_fold: 80 },
  laundryFee: 20,
  libraryFee: 15,
  marketDeliveryFee: 15,
} as const;
