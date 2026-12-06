export const GOOSE_STATES = [
  "idle",
  "wave",
  "loading",
  "waiting",
  "thinking",
  "ordering",
  "searching",
  "delivering",
  "laundry",
  "library",
  "market",
  "activity",
  "payment",
  "success",
  "empty",
  "error",
  "serious",
] as const;

export type GooseState = (typeof GOOSE_STATES)[number];

export const GOOSE_LABELS: Record<GooseState, string> = {
  idle: "ห่านน้อยยืนยิ้ม",
  wave: "ห่านน้อยโบกปีกทักทาย",
  loading: "ห่านน้อยเดินโยกซ้ายขวา",
  waiting: "ห่านน้อยเดินรอ มองซ้ายมองขวา",
  thinking: "ห่านน้อยเอียงคอคิด",
  ordering: "ห่านน้อยลนลาน",
  searching: "ห่านน้อยตกใจมองหา",
  delivering: "ห่านน้อยกระโดดถือกล่องส่งของ",
  laundry: "ห่านน้อยอารมณ์ดี มีฟองสบู่ลอย",
  library: "ห่านน้อยเอียงคอคิด",
  market: "ห่านน้อยโบกปีกเรียกลูกค้า",
  activity: "ห่านน้อยกระโดดดีใจ",
  payment: "ห่านน้อยทำหน้ากวน ๆ",
  success: "ห่านน้อยกระโดดดีใจ",
  empty: "ห่านน้อยนอนหลับ",
  error: "ห่านน้อยมึนหัว",
  serious: "ห่านน้อยยืนตั้งใจฟัง",
};

/** ชุดของห่าน (จากแผ่นออกแบบ) */
export const GOOSE_OUTFITS = ["none", "scarf", "rain", "student", "explorer", "aviator"] as const;
export type GooseOutfit = (typeof GOOSE_OUTFITS)[number];

/** รูปลักษณ์ของห่าน — ใช้กับห่านประจำตัวที่กลายร่างตามระดับ */
export type GooseLook = {
  outfit?: GooseOutfit;
  /** ลูกห่านเพิ่งฟัก (มีเปลือกไข่ + ขนฟู) */
  baby?: boolean;
  /** มดน้อยคู่หูเกาะบนหัว */
  buddy?: boolean;
  /** ประกายรอบตัว (ระดับสูงสุด) */
  sparkle?: boolean;
};
