import type { GooseLook } from "@/components/goose/states";

/**
 * ห่านประจำตัว 2 สาย — ยิ่งใช้งาน/ให้บริการมาก ห่านยิ่งกลายร่าง
 * - "user"  ห่านนักฝาก: นับจากงานที่ฝากสำเร็จ
 * - "ant"   ห่านนักหิ้ว: นับจากงานที่รับหิ้วสำเร็จ
 */
export type GooseTrack = "user" | "ant";

export type GooseStage = {
  level: number;
  name: string;
  /** จำนวนงานขั้นต่ำ */
  min: number;
  look: GooseLook;
  blurb: string;
};

export const TRACK_META: Record<GooseTrack, { title: string; unit: string; verb: string }> = {
  user: { title: "ห่านนักฝาก", unit: "งานที่ฝากสำเร็จ", verb: "ฝากงาน" },
  ant: { title: "ห่านนักหิ้ว", unit: "งานที่หิ้วสำเร็จ", verb: "รับหิ้ว" },
};

export const STAGES: Record<GooseTrack, GooseStage[]> = {
  user: [
    { level: 1, name: "ลูกห่านเพิ่งฟัก", min: 0, look: { baby: true }, blurb: "เพิ่งออกจากไข่ ยังงง ๆ อยู่" },
    { level: 2, name: "ห่านน้อย", min: 3, look: {}, blurb: "เริ่มเดินเองได้ ฝากงานคล่องขึ้น" },
    { level: 3, name: "ห่านผ้าคลุมหัว", min: 10, look: { outfit: "scarf" }, blurb: "ขาประจำ มีผ้าคลุมหัวลายหัวใจ" },
    { level: 4, name: "ห่านกันฝน", min: 25, look: { outfit: "rain" }, blurb: "ฝนตกแดดออกก็ฝากได้ไม่หวั่น" },
    { level: 5, name: "ห่านนักเรียนดีเด่น", min: 50, look: { outfit: "student", sparkle: true }, blurb: "ระดับตำนานของผู้ฝาก วิ้งทั้งตัว" },
  ],
  ant: [
    { level: 1, name: "ลูกห่านเพิ่งฟัก", min: 0, look: { baby: true }, blurb: "หัดหิ้วงานแรก ๆ" },
    { level: 2, name: "ห่านน้อยหัดหิ้ว", min: 3, look: {}, blurb: "เริ่มรู้ทางลัดในมหาลัย" },
    { level: 3, name: "ห่านนักเดินทาง", min: 10, look: { outfit: "explorer" }, blurb: "สะพายเป้ ผ้าพันคอแดง เดินทั่ววิทยาเขต" },
    { level: 4, name: "ห่านนักผจญภัย", min: 25, look: { outfit: "aviator" }, blurb: "แว่นนักบิน ส่งไวเหมือนบินได้" },
    { level: 5, name: "ตำนานนักหิ้ว", min: 50, look: { outfit: "aviator", buddy: true, sparkle: true }, blurb: "ได้มดน้อยมาเป็นคู่หูเกาะหัว" },
  ],
};

export function stageFor(track: GooseTrack, count: number) {
  const list = STAGES[track];
  let index = 0;
  list.forEach((s, i) => {
    if (count >= s.min) index = i;
  });
  const stage = list[index];
  const next = list[index + 1];
  const progress = next ? (count - stage.min) / (next.min - stage.min) : 1;
  return { stage, next, index, progress: Math.max(0, Math.min(1, progress)), remaining: next ? next.min - count : 0 };
}
