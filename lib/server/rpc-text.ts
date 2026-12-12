/**
 * ข้อความที่จะส่งตรวจ (moderateServer): ค่าที่ไม่ใช่ string (array/object/ตัวเลข) แปลงเป็นข้อความด้วย
 * เพราะ Postgres แปลงค่าพวกนี้เป็น text แล้วเก็บได้ — ถ้าข้ามไปจะเลี่ยงตัวกรองได้ด้วยการส่ง ["คำหยาบ"] แทน "คำหยาบ" (B-18)
 */
export const str = (v: unknown): string | undefined => {
  if (v === null || v === undefined) return undefined;
  if (typeof v === "string") return v;
  if (Array.isArray(v)) return v.map((x) => str(x) ?? "").join(" ");
  if (typeof v === "object") return Object.values(v as Record<string, unknown>).map((x) => str(x) ?? "").join(" ");
  return String(v);
};

/** รายการข้อความ: ทุกค่าใน array ถูกส่งตรวจ (ไม่ทิ้งค่าที่ไม่ใช่ string) */
export const strList = (v: unknown): string[] => (Array.isArray(v) ? v.map((x) => str(x) ?? "") : v === null || v === undefined ? [] : [str(v) ?? ""]);
