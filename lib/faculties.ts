/**
 * คณะ/หน่วยงานของ มจธ. ให้เลือกในหน้าแก้ไขโปรไฟล์ (D-129)
 * ระดับ ป.โท/ป.เอก เก็บเป็นวงเล็บต่อท้ายชื่อคณะ (เหมือนข้อมูลเดิม เช่น "คณะวิทยาศาสตร์ (ป.โท)") และไม่มีชั้นปี
 * ต้องตรงกับรายการใน set_my_faculty (supabase/migrations/20261212000500_profile_faculty.sql)
 */
export const KMUTT_FACULTIES = [
  "คณะวิศวกรรมศาสตร์",
  "คณะวิทยาศาสตร์",
  "คณะครุศาสตร์อุตสาหกรรมและเทคโนโลยี",
  "คณะเทคโนโลยีสารสนเทศ",
  "คณะสถาปัตยกรรมศาสตร์และการออกแบบ",
  "คณะศิลปศาสตร์",
  "คณะพลังงานสิ่งแวดล้อมและวัสดุ",
  "คณะทรัพยากรชีวภาพและเทคโนโลยี",
  "บัณฑิตวิทยาลัยการจัดการและนวัตกรรม",
  "บัณฑิตวิทยาลัยร่วมด้านพลังงานและสิ่งแวดล้อม",
  "สถาบันวิทยาการหุ่นยนต์ภาคสนาม",
  // บุคลากร/หน่วยงานที่ไม่ใช่คณะ (สำนักงาน ศูนย์ สถาบันอื่น) — เดิมต้องเลือกคณะที่ไม่ใช่ของตัวเอง (B-51)
  "บุคลากร / หน่วยงานอื่นใน มจธ.",
] as const;

/** ชั้นปี: ตัวเลข 1–6 · grad = ป.โท/ป.เอก (ไม่มีชั้นปี) · "" = ไม่ระบุ */
export type StudyLevel = "" | "1" | "2" | "3" | "4" | "5" | "6" | "ป.โท" | "ป.เอก";
export const STUDY_LEVELS: { value: StudyLevel; label: string }[] = [
  { value: "", label: "ไม่ระบุ" },
  ...(["1", "2", "3", "4", "5", "6"] as const).map((y) => ({ value: y, label: `ปี ${y}` })),
  { value: "ป.โท", label: "ป.โท" },
  { value: "ป.เอก", label: "ป.เอก" },
];

export const OUTSIDER_PREFIX = "บุคคลทั่วไป";

/** แยกค่าที่เก็บอยู่ → คณะ + ระดับ (ป.โท/ป.เอก อยู่ในวงเล็บท้ายชื่อคณะ) */
export function parseFaculty(faculty: string, year?: number): { faculty: string; level: StudyLevel } {
  const m = faculty.match(/^(.*?)\s*\((ป\.โท|ป\.เอก)\)\s*$/);
  if (m) return { faculty: m[1], level: m[2] as StudyLevel };
  return { faculty, level: year && year >= 1 && year <= 6 ? (String(year) as StudyLevel) : "" };
}

/** รวมกลับเป็นค่าที่เก็บ */
export function joinFaculty(faculty: string, level: StudyLevel): { faculty: string; year: number | null } {
  if (level === "ป.โท" || level === "ป.เอก") return { faculty: `${faculty} (${level})`, year: null };
  return { faculty, year: level ? Number(level) : null };
}

/** คำบอกสั้น ๆ ของบุคคลทั่วไป: "บุคคลทั่วไป · เจ้าของร้านกาแฟ" → "เจ้าของร้านกาแฟ" */
export function outsiderNote(faculty: string): string {
  return faculty.startsWith(OUTSIDER_PREFIX) ? faculty.slice(OUTSIDER_PREFIX.length).replace(/^\s*·\s*/, "") : faculty;
}
