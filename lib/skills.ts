import { Box, Camera, Code2, GraduationCap, Languages, LayoutGrid, Mic2, MonitorCog, Palette, Shapes, type LucideIcon } from "lucide-react";
import type { BudgetRange, Milestone, MilestonePlan, SkillCategory, Tone, WorkMode } from "@/lib/data/types";
import { baht } from "@/lib/format";
import { keepThai } from "@/lib/thai";

/**
 * หมวด "จ้างฟรีแลนซ์" — เลือกคนตามฝีมือ ดูผลงานก่อนจ้าง ตกลงราคาก่อนเริ่ม
 * แต่ละบริการทำออนไลน์ (ส่งไฟล์/ลิงก์) หรือนัดเจอ (เช่น ถ่ายรูป เล่นดนตรี ติวตัวต่อตัว) หรือได้ทั้งสองแบบ
 * คนรับงาน = นักศึกษา มจธ. ที่ยืนยันแล้วเท่านั้น · ผู้จ้าง = คนใน มจธ. หรือบุคคลทั่วไปที่ยืนยันตัวตนแล้ว
 */
export type SkillEntry = {
  key: SkillCategory;
  label: string;
  short: string;
  hint: string;
  icon: LucideIcon;
  tone: Tone;
};

export const SKILL_CATEGORIES: SkillEntry[] = [
  { key: "web", label: "เว็บไซต์และแอป", short: "เว็บ/แอป", hint: "เว็บร้านค้า เว็บพอร์ต แอปต้นแบบ", icon: Code2, tone: "sky" },
  { key: "design", label: "กราฟิกและภาพวาด", short: "กราฟิก", hint: "โลโก้ โปสเตอร์ ภาพประกอบ สติกเกอร์", icon: Palette, tone: "red" },
  { key: "photo", label: "ถ่ายภาพและวิดีโอ", short: "ถ่ายรูป/วิดีโอ", hint: "รูปสินค้า รับปริญญา ตัดต่อคลิปสั้น", icon: Camera, tone: "sun" },
  { key: "writing", label: "แปลและเขียน", short: "แปล/เขียน", hint: "แปลเอกสาร เขียนคอนเทนต์", icon: Languages, tone: "grass" },
  { key: "tutor", label: "สอนพิเศษ", short: "สอนพิเศษ", hint: "ติวคณิต ฟิสิกส์ อังกฤษ เขียนโปรแกรม", icon: GraduationCap, tone: "orange" },
  { key: "cad", label: "3D และ CAD", short: "3D/CAD", hint: "ขึ้นโมเดล ไฟล์พิมพ์ 3 มิติ แบบชิ้นงาน", icon: Box, tone: "ink" },
  { key: "it", label: "ไอทีและข้อมูล", short: "ไอที/Excel", hint: "ซ่อมคอม ลงโปรแกรม ชีตอัตโนมัติ", icon: MonitorCog, tone: "sky" },
  { key: "event", label: "ดนตรีและอีเวนต์", short: "ดนตรี/อีเวนต์", hint: "เล่นดนตรีงานเลี้ยง พิธีกร", icon: Mic2, tone: "red" },
  { key: "other", label: "งานอื่น ๆ", short: "อื่น ๆ", hint: "แต่งหน้า งานฝีมือ จัดดอกไม้ และบริการแบบอื่นที่ฟรีแลนซ์ตั้งประเภทเอง", icon: Shapes, tone: "grass" },
];

/** ช่อง "ทุกหมวด" ในตารางหมวด (หน้ารายการ = ล้างตัวกรอง · หน้าแรก = ไปหน้ารายการ) */
/**
 * หมวดย่อย (แบบ Fastwork · D-053) — การ์ดใต้แท็บหมวดในเมนูจ้างฟรีแลนซ์ และชิปประเภทในหน้าหมวด
 * q = คำค้นที่ใช้จับบริการเข้าหมวดย่อย (ค้นแบบคำพ้อง D-051) · หมวด "อื่น ๆ" ใช้ประเภทที่ฟรีแลนซ์ตั้งเองแทน
 * หมวดย่อยที่ยังไม่มีบริการจะไม่แสดง
 */
export type SubCategory = { key: string; label: string; hint: string; emoji: string; q: string };
export const SUBCATEGORIES: Partial<Record<SkillCategory, SubCategory[]>> = {
  web: [
    { key: "shop", label: "เว็บร้านค้า & ธุรกิจ", hint: "หน้าร้าน เมนู จองโต๊ะ", emoji: "🛍️", q: "ร้านค้า" },
    { key: "portfolio", label: "เว็บพอร์ต & เรซูเม่", hint: "ยื่นฝึกงาน สมัครงาน", emoji: "💼", q: "พอร์ตโฟลิโอ" },
    { key: "app", label: "แอปมือถือ & UI/UX", hint: "Figma ต้นแบบ Flutter", emoji: "📱", q: "แอป" },
  ],
  design: [
    { key: "logo", label: "โลโก้ & นามบัตร", hint: "แบรนด์ร้าน ชมรม", emoji: "✏️", q: "โลโก้" },
    { key: "illus", label: "ภาพประกอบ & สติกเกอร์", hint: "สติกเกอร์ LINE มาสคอต", emoji: "🎨", q: "ภาพประกอบ" },
    { key: "slide", label: "สไลด์ & อินโฟกราฟิก", hint: "พรีเซนต์ โพสต์ IG", emoji: "📊", q: "สไลด์" },
    { key: "poster", label: "โปสเตอร์ & เมนู", hint: "ป้ายร้าน โปรโมชัน", emoji: "🖼️", q: "โปสเตอร์" },
  ],
  photo: [
    { key: "grad", label: "ถ่ายรับปริญญา & บุคคล", hint: "วันซ้อม วันจริง โปรไฟล์", emoji: "🎓", q: "รับปริญญา" },
    { key: "product", label: "ถ่ายรูปสินค้า", hint: "พื้นขาว ขายออนไลน์", emoji: "📦", q: "รูปสินค้า" },
    { key: "video", label: "ตัดต่อคลิป & TikTok", hint: "Reels รีวิวสินค้า", emoji: "🎬", q: "ตัดต่อ" },
  ],
  writing: [
    { key: "translate", label: "แปลเอกสาร", hint: "ไทย ⇄ อังกฤษ", emoji: "🌐", q: "แปล" },
    { key: "proof", label: "พิสูจน์อักษร & เรียบเรียง", hint: "ตรวจคำ แก้สำนวน", emoji: "📝", q: "พิสูจน์อักษร" },
    { key: "content", label: "เขียนคอนเทนต์", hint: "แคปชัน บทความ", emoji: "✍️", q: "คอนเทนต์" },
  ],
  tutor: [
    { key: "math", label: "ติวคณิต & ฟิสิกส์", hint: "ม.ปลาย ก่อนสอบ", emoji: "📐", q: "คณิต" },
    { key: "code", label: "สอนเขียนโปรแกรม", hint: "Python เบื้องต้น", emoji: "🐍", q: "เขียนโปรแกรม" },
    { key: "english", label: "ติวภาษาอังกฤษ", hint: "สอบ TOEIC IELTS", emoji: "🗣️", q: "ติว อังกฤษ" },
  ],
  cad: [
    { key: "model", label: "ขึ้นโมเดล 3D & STL", hint: "พิมพ์ 3 มิติ เรนเดอร์", emoji: "🧊", q: "3D" },
    { key: "drawing", label: "เขียนแบบชิ้นงาน", hint: "AutoCAD แบบ 2 มิติ", emoji: "📏", q: "เขียนแบบ" },
  ],
  it: [
    { key: "sheet", label: "Excel & Google Sheet", hint: "สูตรอัตโนมัติ แดชบอร์ด", emoji: "📈", q: "excel" },
    { key: "pc", label: "ซ่อมคอม & ลงโปรแกรม", hint: "ล้างเครื่อง ลงวินโดวส์", emoji: "🛠️", q: "ซ่อมคอม" },
  ],
  event: [
    { key: "music", label: "ดนตรีสด", hint: "งานเลี้ยง คาเฟ่", emoji: "🎸", q: "ดนตรี" },
    { key: "mc", label: "พิธีกร & อีเวนต์", hint: "งานเลี้ยง งานชมรม", emoji: "🎤", q: "พิธีกร" },
  ],
};

export function subcategoryOf(cat: SkillCategory | "all", key: string | null | undefined): SubCategory | undefined {
  if (!key || cat === "all") return undefined;
  return SUBCATEGORIES[cat]?.find((s) => s.key === key);
}

/** ภาพวัตถุ 3D ของแต่ละหมวด (แท็บเมนูฟรีแลนซ์ · การ์ดแนะนำงาน) */
/** ภาพวัตถุของ "ทุกหมวด" */
export const ALL_SKILLS_EMOJI = "🗂️";

export const SKILL_EMOJI: Record<SkillCategory, string> = {
  web: "💻",
  design: "🎨",
  photo: "📷",
  writing: "📝",
  tutor: "🎓",
  cad: "🧊",
  it: "🛠️",
  event: "🎤",
  other: "✨",
};

export const ALL_SKILLS: Pick<SkillEntry, "label" | "short" | "icon" | "tone"> = { label: "ฟรีแลนซ์ทุกหมวด", short: "ทุกหมวด", icon: LayoutGrid, tone: "ink" };

/** ชื่อประเภทงานที่แสดง — หมวด "อื่น ๆ" ใช้ชื่อที่ฟรีแลนซ์/ผู้จ้างตั้งเอง (D-049) */
export function typeLabel(x: { category: SkillCategory; customType?: string }) {
  return x.category === "other" && x.customType ? x.customType : skillOf(x.category).label;
}

/** ชื่อประเภทงานที่ตั้งเอง 2–30 ตัวอักษร · คำค้นไม่เกิน 5 คำ คำละไม่เกิน 24 ตัวอักษร */
export const CUSTOM_TYPE_MAX = 30;
export const TAG_LIMIT = 5;
export const TAG_MAX = 24;

/** ข้อความคำค้น (คั่นด้วยจุลภาคหรือขึ้นบรรทัดใหม่) → รายการไม่ซ้ำ ไม่เกิน 5 คำ */
export function parseTags(text: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of text.split(/[,\n]/)) {
    const t = raw.trim().replace(/^#+/, "").replace(/\s+/g, " ").slice(0, TAG_MAX).trim();
    if (!t || seen.has(t.toLowerCase())) continue;
    seen.add(t.toLowerCase());
    out.push(t);
    if (out.length === TAG_LIMIT) break;
  }
  return out;
}

export function skillOf(key: SkillCategory): SkillEntry {
  return SKILL_CATEGORIES.find((s) => s.key === key) ?? SKILL_CATEGORIES[0];
}

export function isSkillCategory(v: string | null | undefined): v is SkillCategory {
  return SKILL_CATEGORIES.some((s) => s.key === v);
}

/** เหตุผลที่ผู้จ้างปฏิเสธใบเสนอราคา (D-094) — ฟรีแลนซ์เห็นแล้วส่งใบใหม่ได้ */
export const DECLINE_REASONS = ["แพงไป", "ขอบเขตงานไม่ตรง", "ระยะเวลาไม่ได้", "ยังไม่จ้างตอนนี้"] as const;

/** ช่วงราคางานที่รับจริงของบริการ (D-094) · null = ยังไม่มีประวัติในแอป */
export function priceHistory(g: { recentPrices?: number[] }) {
  const p = g.recentPrices ?? [];
  if (!p.length) return null;
  return { min: Math.min(...p), max: Math.max(...p), count: p.length };
}

/** วิธีทำงานของบริการ */
export const WORK_MODE: Record<WorkMode, { label: string; short: string; hint: string }> = {
  online: { label: "ทำออนไลน์", short: "ออนไลน์", hint: "ส่งงานเป็นไฟล์หรือลิงก์ ไม่ต้องเจอกัน" },
  onsite: { label: "นัดเจอ", short: "นัดเจอ", hint: "นัดวันเวลาและสถานที่ ทำงานต่อหน้า" },
  both: { label: "ออนไลน์หรือนัดเจอ", short: "ออนไลน์/นัดเจอ", hint: "เลือกได้ตอนจ้าง" },
};

/** กฎสั้น ๆ ที่ต้องเห็นก่อนจ้าง (กันงานทุจริตการศึกษา) */
export const FREELANCE_RULE = keepThai("รับเฉพาะงานจริงของลูกค้า — ห้ามจ้างทำการบ้าน รายงาน หรือโปรเจกต์ส่งอาจารย์");

/** ความปลอดภัยของงานนัดเจอ */
export const ONSITE_RULE = "นัดเจอในที่สาธารณะหรือจุดนัดรับ แจ้งเพื่อนก่อนไป และกด SOS ได้ตลอดในหน้างาน";

/** ช่วงงบประมาณของโพสต์งาน — ผู้จ้างไม่ต้องรู้ราคาแน่ชัด ฟรีแลนซ์เป็นคนประเมิน */
export const BUDGET_RANGES: { key: BudgetRange; label: string; short: string; min: number; max: number }[] = [
  { key: "unsure", label: "ไม่แน่ใจ ให้ฟรีแลนซ์ประเมิน", short: "ให้ฟรีแลนซ์ประเมิน", min: 0, max: 0 },
  { key: "lt1k", label: "ไม่เกิน ฿1,000", short: "≤ ฿1,000", min: 300, max: 1000 },
  { key: "1k3k", label: "฿1,000 – 3,000", short: "฿1,000–3,000", min: 1000, max: 3000 },
  { key: "3k10k", label: "฿3,000 – 10,000", short: "฿3,000–10,000", min: 3000, max: 10000 },
  { key: "gt10k", label: "มากกว่า ฿10,000", short: "> ฿10,000", min: 10000, max: 20000 },
];
export const budgetOf = (k: BudgetRange) => BUDGET_RANGES.find((b) => b.key === k) ?? BUDGET_RANGES[0];
/** ราคาของโพสต์งานแบบสั้น (D-093): ตั้งราคาเดียว = "ราคา ฿1,500" · ให้เสนอราคา = "งบ ฿1,000–3,000" หรือ "ให้ฟรีแลนซ์เสนอราคา" */
export const jobPriceShort = (p: { fixedPrice?: number; budgetRange: BudgetRange }) =>
  p.fixedPrice ? `ราคา ${baht(p.fixedPrice)}` : p.budgetRange === "unsure" ? "ให้ฟรีแลนซ์เสนอราคา" : `งบ ${budgetOf(p.budgetRange).short}`;

/** แบบแบ่งงวด (ฟรีแลนซ์เลือกตอนเสนอราคา) — ผู้จ้างจ่ายครั้งเดียว ระบบโอนทีละงวดเมื่ออนุมัติ */
export const MILESTONE_PRESETS: Record<1 | 2 | 3, { label: string; plan: MilestonePlan[] }> = {
  1: { label: "งวดเดียว", plan: [{ title: "งานเสร็จ", percent: 100 }] },
  2: {
    label: "2 งวด",
    plan: [
      { title: "แบบร่าง / ส่วนแรก", percent: 30 },
      { title: "งานเสร็จ", percent: 70 },
    ],
  },
  3: {
    label: "3 งวด",
    plan: [
      { title: "แบบร่าง", percent: 30 },
      { title: "งานหลัก", percent: 40 },
      { title: "ส่งมอบครบ", percent: 30 },
    ],
  },
};

/** งานตั้งแต่ราคานี้แบ่งจ่าย 2 งวดอัตโนมัติ (จ้างตามแพ็กเกจ) */
export const MILESTONE_FROM = 3000;

/** แปลงแผนเป็นจำนวนเงินจริง (งวดสุดท้ายรับเศษ) */
export function toMilestones(price: number, plan?: MilestonePlan[]): Milestone[] | undefined {
  if (!plan || plan.length < 2) return undefined;
  let used = 0;
  return plan.map((p, i) => {
    // ปัดลงทุกงวดยกเว้นงวดสุดท้าย → งวดสุดท้ายไม่ติดลบแม้เปอร์เซ็นต์แปลก ๆ (B-35) · ตรงกับ accept_quote ในฐาน
    const amount = i === plan.length - 1 ? price - used : Math.floor((price * p.percent) / 100);
    used += amount;
    return { title: p.title, amount, status: "todo" as const };
  });
}

/** คำถามกดเลือกตามหมวด (หน้าโพสต์งาน) — ผู้จ้างไม่ต้องคิดเองว่าต้องบอกอะไร ไม่บังคับตอบ */
export type BriefQuestion = { q: string; options: string[] };
export const BRIEF_QUESTIONS: Record<SkillCategory, BriefQuestion[]> = {
  web: [
    { q: "เว็บกี่หน้า", options: ["1 หน้า", "2–5 หน้า", "มากกว่า 5 หน้า", "ไม่แน่ใจ"] },
    { q: "ต้องมีระบบอะไร", options: ["แค่แสดงข้อมูล", "ฟอร์มติดต่อ/จอง", "ขายของ/ตะกร้า", "ไม่แน่ใจ"] },
    { q: "มีโลโก้ รูป ข้อความแล้วหรือยัง", options: ["มีครบแล้ว", "มีบางส่วน", "ยังไม่มี"] },
  ],
  design: [
    { q: "ใช้ทำอะไร", options: ["โลโก้", "โปสเตอร์/โซเชียล", "สติกเกอร์/ภาพประกอบ", "อื่น ๆ"] },
    { q: "กี่ชิ้น", options: ["1 ชิ้น", "2–5 ชิ้น", "มากกว่า 5 ชิ้น"] },
    { q: "มีแนวที่ชอบไหม", options: ["มีตัวอย่าง (ใส่ลิงก์ด้านล่าง)", "ยังไม่มี ให้ช่วยคิด"] },
  ],
  photo: [
    { q: "งานแบบไหน", options: ["รูปสินค้า", "รับปริญญา/บุคคล", "งานอีเวนต์", "ตัดต่อวิดีโอ"] },
    { q: "ปริมาณงาน", options: ["ไม่เกิน 1 ชม. / 10 ชิ้น", "1–3 ชม. / 10–30 ชิ้น", "มากกว่านั้น"] },
    { q: "ต้องแต่งรูปหรือตัดต่อไหม", options: ["ต้อง", "ไม่ต้อง"] },
  ],
  writing: [
    { q: "งานแบบไหน", options: ["แปลไทย → อังกฤษ", "แปลอังกฤษ → ไทย", "เขียนคอนเทนต์", "พิสูจน์อักษร"] },
    { q: "ยาวประมาณไหน", options: ["ไม่เกิน 1 หน้า", "2–5 หน้า", "มากกว่า 5 หน้า"] },
    { q: "ใช้ที่ไหน", options: ["เมนู/ร้าน", "เว็บ/โซเชียล", "เอกสารธุรกิจ"] },
  ],
  tutor: [
    { q: "วิชา", options: ["คณิต", "ฟิสิกส์", "อังกฤษ", "เขียนโปรแกรม", "อื่น ๆ"] },
    { q: "ระดับ", options: ["ม.ต้น", "ม.ปลาย", "มหาวิทยาลัย"] },
    { q: "กี่ชั่วโมง", options: ["1–2 ชม.", "3–5 ชม.", "มากกว่า 5 ชม."] },
  ],
  cad: [
    { q: "ชิ้นงานแบบไหน", options: ["ชิ้นเดียวง่าย ๆ", "หลายชิ้นประกอบกัน", "ซับซ้อน/มีกลไก"] },
    { q: "ใช้ทำอะไร", options: ["พิมพ์ 3 มิติ", "ภาพเรนเดอร์", "แบบสำหรับผลิต"] },
    { q: "มีภาพร่างหรือขนาดไหม", options: ["มีครบ", "มีบางส่วน", "ยังไม่มี"] },
  ],
  it: [
    { q: "งานแบบไหน", options: ["ซ่อม/ล้างเครื่อง", "ลงโปรแกรม/วินโดวส์", "Excel/ชีต", "อื่น ๆ"] },
    { q: "อุปกรณ์", options: ["โน้ตบุ๊ก", "คอมตั้งโต๊ะ", "มือถือ/แท็บเล็ต", "ไม่เกี่ยวกับอุปกรณ์"] },
    { q: "ด่วนไหม", options: ["ภายในวันนี้", "ภายในสัปดาห์", "ไม่รีบ"] },
  ],
  event: [
    { q: "งานอะไร", options: ["งานเลี้ยง/วันเกิด", "คาเฟ่/ร้าน", "งานบริษัท/อีเวนต์"] },
    { q: "กี่ชั่วโมง", options: ["1 ชม.", "2–3 ชม.", "มากกว่า 3 ชม."] },
    { q: "มีเครื่องเสียงให้ไหม", options: ["มี", "ไม่มี ต้องเอามาเอง"] },
  ],
  other: [
    { q: "ขนาดงาน", options: ["ครั้งเดียว/ชิ้นเดียว", "หลายชิ้น/หลายครั้ง", "ต่อเนื่องรายเดือน"] },
    { q: "ต้องการเมื่อไร", options: ["ภายใน 1–2 วัน", "ภายในสัปดาห์", "ไม่รีบ"] },
    { q: "มีตัวอย่างที่ชอบไหม", options: ["มี (ใส่ลิงก์ด้านล่าง)", "ยังไม่มี ให้ช่วยคิด"] },
  ],
};

/** จำนวนผลงาน/รูปประกอบสูงสุดต่อบริการ */
export const PORTFOLIO_MAX = 20;
