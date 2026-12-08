/**
 * คำยืมที่เบราว์เซอร์มักตัดกลางคำ (ฟรีแลน|ซ์ · โปร|เจกต์ · แพ็กเก|จ) → ใส่ word joiner (U+2060) ระหว่างตัวอักษรของคำ
 * ใช้กับข้อความที่แสดงผลเท่านั้น (ไม่ใช้กับข้อมูลที่ค้นหา/บันทึก) · D-100
 */
const WJ = "⁠";
const WORDS = ["ฟรีแลนซ์", "โปรเจกต์", "แพ็กเกจ", "สติกเกอร์", "โปรไฟล์", "อินโฟกราฟิก", "นครศรีฯ", "พอร์ตโฟลิโอ"];
const segmenter = typeof Intl !== "undefined" && "Segmenter" in Intl ? new Intl.Segmenter("th", { granularity: "grapheme" }) : null;
// ต่อกันทีละกลุ่มตัวอักษร (ไม่แทรกระหว่างพยัญชนะกับสระ/วรรณยุกต์ที่ซ้อนอยู่)
const glue = (w: string) => (segmenter ? Array.from(segmenter.segment(w), (x) => x.segment) : Array.from(w)).join(WJ);
const GLUED = WORDS.map((w) => [w, glue(w)] as const);

export function keepThai(text: string): string {
  let out = text;
  for (const [w, g] of GLUED) if (out.includes(w)) out = out.split(w).join(g);
  return out;
}
