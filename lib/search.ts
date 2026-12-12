import type { Gig } from "@/lib/data/types";
import { skillOf } from "@/lib/skills";
import { englishAlternatives, peekEnglish } from "@/lib/i18n/dom";

/**
 * ค้นหาแบบแยกคำ + คำพ้อง (D-051)
 * - ทุกคำในช่องค้นหาต้องเจอในข้อความ (หรือเจอคำพ้องของคำนั้น) ไม่ต้องตรงทั้งวลี
 * - ภาษาไทยไม่เว้นวรรค: แยกคำที่รู้จักออกจากกันก่อน เช่น "แต่งหน้ารับปริญญา" → "แต่งหน้า" + "รับปริญญา"
 * เช่น "ถ่ายรูป รับปริญญา" เจอ "ถ่ายรูปรับปริญญา / รูปบุคคล" · "logo" เจอ "โลโก้" · "พิมพ์" เจอ "ปริ้นงาน"
 */
const SYNONYMS: string[][] = [
  ["ถ่ายรูป", "ถ่ายภาพ", "ช่างภาพ", "ตากล้อง", "photo"],
  ["โลโก้", "logo"],
  ["ตัดต่อ", "คลิป", "วิดีโอ", "video"],
  ["tiktok", "ติ๊กต็อก", "reels"],
  ["เว็บ", "เว็บไซต์", "website", "web"],
  ["แอป", "แอพ", "app"],
  ["ปริ้น", "ปริ้นท์", "ปรินต์", "พิมพ์", "พิมพ์งาน", "print", "ถ่ายเอกสาร"],
  ["แต่งหน้า", "เมคอัพ", "เมกอัพ", "makeup"],
  ["ติว", "สอนพิเศษ", "tutor"],
  ["แปล", "translate"],
  ["ซ่อมคอม", "คอมพิวเตอร์", "โน้ตบุ๊ก", "notebook"],
  ["พัสดุ", "ส่งของ", "parcel"],
  ["ซักผ้า", "laundry"],
  ["ดนตรี", "กีตาร์", "music"],
  ["สไลด์", "powerpoint", "ppt", "พรีเซนต์"],
  ["excel", "เอ็กเซล", "ชีต", "sheet"],
];

/** คำที่ใช้ตัดคำภาษาไทยที่พิมพ์ติดกัน (คำพ้องทั้งหมด + คำที่พบบ่อย) */
const DICTIONARY = [...SYNONYMS.flat(), "รับปริญญา", "สินค้า", "งานเลี้ยง", "วันเกิด", "ร้านค้า", "โปสเตอร์", "เมนู", "เรซูเม่", "พอร์ต", "ทำผม", "ดอกไม้", "ของขวัญ", "ฝากซื้อ", "ซื้อ", "อาหาร", "ขนม", "หนังสือ"]
  .map((w) => w.toLowerCase())
  .sort((a, b) => b.length - a.length);

/**
 * คำที่คนสะกดผิดบ่อย → รูปเดียวกัน (ใช้ทั้งกับคำค้นและข้อความที่ค้น) · ใส่แบบยาวก่อนแบบสั้นในแต่ละกลุ่ม
 * เช่น ค้น "กระเพรา" เจอ "กะเพรา" · "เเ" (เ สองตัว) = "แ"
 */
const SPELLING: [RegExp, string][] = [
  [/กระเพรา|กะเพร้า|กระเพา|กะเพา/g, "กะเพรา"],
  [/ก๋วยเตี๊ยว|ก๋วยเตียว|กวยเตี๋ยว|กวยเตียว/g, "ก๋วยเตี๋ยว"],
  [/ไอศครีม|ไอสครีม/g, "ไอศกรีม"],
  [/ช็อคโกแลต|ช๊อคโกแลต|ช็อกโกแลด|ชอคโกแลต|ช็อคโกแล็ต|ช็อกโกแล็ต/g, "ช็อกโกแลต"],
  [/คุ๊กกี้|คุ้กกี้|คุกกี(?!้)/g, "คุกกี้"],
  [/แซนด์วิซ|แซนวิช|แซนวิซ/g, "แซนด์วิช"],
  [/สปาเก็ตตี้|สปาเกตตี้|สปาเก็ตตี/g, "สปาเกตตี"],
  [/เบอเกอร์|เบอร์เกอ(?!ร์)/g, "เบอร์เกอร์"],
  [/มัชฉะ|มัทชะ|มัจฉะ|มัจชะ/g, "มัทฉะ"],
  [/โกโก(?!้)/g, "โกโก้"],
  [/ผัดไท(?!ย)/g, "ผัดไทย"],
  [/หมูกะทะ/g, "หมูกระทะ"],
  [/ส้มตัม/g, "ส้มตำ"],
  [/ลาเต(?!้)/g, "ลาเต้"],
  [/โอวัลติน|โอวันติน/g, "โอวัลติน"],
];

const norm = (s: string) => {
  let t = s.toLowerCase().normalize("NFC").replace(/เเ/g, "แ");
  for (const [re, to] of SPELLING) t = t.replace(re, to);
  return t;
};

/** แยกคำที่รู้จักออกจากคำยาวที่พิมพ์ติดกัน */
function splitKnown(token: string): string[] {
  if (token.length < 4 || DICTIONARY.includes(token)) return [token];
  for (const w of DICTIONARY) {
    const i = token.indexOf(w);
    if (i < 0 || w === token) continue;
    const before = token.slice(0, i);
    const after = token.slice(i + w.length);
    return [...(before ? splitKnown(before) : []), w, ...(after ? splitKnown(after) : [])].filter((x) => x.length > 1 || /[a-z0-9]/.test(x));
  }
  return [token];
}

/** ช่องค้นหา → รายการคำ แต่ละคำมีทางเลือก (ตัวมันเอง + คำพ้อง) */
export function queryTerms(q: string): string[][] {
  return norm(q)
    .split(/\s+/)
    .filter(Boolean)
    .flatMap(splitKnown)
    .map((w) => {
      const group = SYNONYMS.find((g) => g.some((x) => norm(x) === w));
      const alts = group ? [w, ...group.map(norm)] : [w];
      // โหมดภาษาอังกฤษ: คำอังกฤษค้นเจอข้อมูลภาษาไทยด้วย ("noodle" → ก๋วยเตี๋ยว) · D-110
      const en = englishAlternatives(w);
      return en.length ? [...alts, ...en.map(norm)] : alts;
    });
}

/**
 * ข้อความนี้ตรงกับคำค้นไหม (ช่องว่าง = ตรงทุกอย่าง)
 * ส่งเป็นรายการช่อง (ชื่อ, รายละเอียด, …) ได้ → โหมดอังกฤษเทียบกับคำแปลของแต่ละช่องด้วย
 * เช่น ค้น "racket" เจอ "ไม้แบดมินตัน + ลูก 3 ลูก" ที่จอแสดงเป็น "Badminton racket + 3 shuttlecocks" (B-73)
 */
export function matchesQuery(text: string | readonly (string | null | undefined)[], q: string): boolean {
  const terms = queryTerms(q);
  if (!terms.length) return true;
  const parts = (typeof text === "string" ? [text] : text).filter((p): p is string => Boolean(p));
  const latin = /[a-z]/i.test(q);
  const hay = norm(
    parts
      .map((p) => {
        const en = latin ? peekEnglish(p) : null;
        return en ? `${p} ${en}` : p;
      })
      .join(" "),
  );
  return terms.every((alts) => alts.some((a) => hay.includes(a)));
}

/** ข้อความที่ใช้ค้นหาบริการฟรีแลนซ์ (ชื่อ สรุป รายละเอียด หมวด ประเภทที่ตั้งเอง คำค้น) */
export function gigSearchText(g: Pick<Gig, "title" | "summary" | "description" | "category" | "customType" | "tags">): string[] {
  return [g.title, g.summary, g.description, skillOf(g.category).label, g.customType ?? "", ...(g.tags ?? [])];
}

/**
 * บริการนี้อยู่ในหมวดย่อยไหม — ดูจากเนื้อหาบริการเท่านั้น ไม่รวมชื่อหมวด
 * (ไม่งั้น "ถ่ายภาพและวิดีโอ" ทำให้ทุกบริการในหมวดเข้าหมวดย่อย "ตัดต่อคลิป" ผ่านคำพ้อง วิดีโอ↔ตัดต่อ)
 */
export function inSubcategory(g: Pick<Gig, "title" | "summary" | "description" | "customType" | "tags">, q: string): boolean {
  return matchesQuery([g.title, g.summary, g.description, g.customType, ...(g.tags ?? [])], q);
}
