import type { MenuItem, MenuOptionGroup, StoreCategory } from "@/lib/data/types";

/**
 * จัดประเภทเมนูให้ตรงกับของจริง (ชื่อ + หมวดในร้าน) — ข้อมูลที่ดึงมาจากร้านเครื่องดื่ม/คาเฟ่มักปน
 * เบเกอรี่ แซนด์วิช อาหารตามสั่ง ไว้ในหมวดเครื่องดื่ม ทำให้รูป/ตัวเลือก/ปุ่มสั่งพิเศษไม่ตรงกับเมนู
 */
const NOODLE = /ก๋วยเตี๋ยว|เส้น(?!ทาง)|บะหมี่|สุกี้|ขนมจีน|ราเมน|พาสต้า|สปาเก็ตตี้|เพนเน่|ฟูซิลลี่|หมี่|เกาเหลา/;
const DESSERT = /เค้ก|บราวนี่|ไอศกรีม|ไอติม|บิงซู|โดนัท|มาการอง|พุดดิ้ง|วาฟเฟิล|ทาร์ต|มัฟฟิน|คุกกี้|ขนมหวาน|เครป|ลูกอม|ช็อกโกแลตแท่ง/;
const BAKERY =
  /^CS \(corn|ครอฟเฟิล|เดนิช|ครัวซอง|โทสต์|ป๊อปคอร์น|ปังกรอบ|เม็ดมะม่วง|ข้าวโพดคัพ|โฮลวีท|ไก่งวง|อบกรอบ|แซน(ด์)?วิช|ครัวซองท์|พาย|ขนมปัง|ซาลาเปา|ขนมจีบ|ทาโกะยากิ|ไส้กรอก|แร็พ(?!เตอร์)|แรป(?!เตอร์)|เบคอน|ทวิสต์|ซุป|มันหวาน|เฟรนช์ฟราย|นักเก็ต|ไก่ทอด|ลูกชิ้น|ออมเล็ต|ซีซาร์|ฮอทดอก|เบเกอรี|จัมโบ้|ปอเปี๊ยะ|เกี๊ยว/;
const RICE = /ข้าว|กะเพรา|กระเพรา|ราดหน้า|โจ๊ก|ผัดไทย|ทอดน้ำปลา|ผัดพริก|คั่วกลิ้ง|แกง/;
const DRINK = /ชา|กาแฟ|โกโก้|ลาเต้|ลาเต|คาปู|เอสเปรสโซ|อเมริกาโน|มัทฉะ|(?<!ข)นม|สมูทตี้|ปั่น|โซดา|ไมโล|โอวัลติน|เฟรป|ฟราเป|มอคค่า|น้ำ(?!พริก|จิ้ม|ซุป|แกง|ตก|ปลา|ยา)|Latte|Coffee|Tea|Frappe|Mocha|Americano/i;

const STRONG_FOOD = /ข้าว|ก๋วยเตี๋ยว|แซน(ด์)?วิช|ขนมปัง|ไส้กรอก|ขนมข้าวโพด|ไส้ไก่|ไส้หมู|สุกี้|น้ำใส|น้ำผึ้ง.*(ไก่|หมู)/;
const NOT_FOOD_DRINK = /^น้ำ|ปั่น|สมูทตี้|ชา|กาแฟ|โกโก้/;

export type MenuKind = "drink" | "bakery" | "dessert" | "noodle" | "rice";

/** ชื่อหมวดในร้านที่บอกว่าไม่ใช่เครื่องดื่ม / เป็นเครื่องดื่ม */
const STRONG_DRINK = /^น้ำ|ปั่น|ชา|กาแฟ|โกโก้|ลาเต้|สมูทตี้|โซดา|แฟรบปูชิโน่|โคลด์ บรูว์|Latte|Frappuccino/i;
const FOOD_SECTION = /เบเกอรี|แซนด์?วิช|ซุป|พาสต้า|ของทานเล่น|ขนมปัง|ซาลาเปา|ขนมจีบ|อาหาร|ขนมและ|ของว่าง|บิสโทร|ข้าว|ก๋วยเตี๋ยว|เส้น/;
const SWEET_SECTION = /ของหวาน|ขนมหวาน|เค้ก|วาฟเฟิล|บราวนี่|คุกกี้|ไอศกรีม/;

export function menuKindOf(name: string, art: StoreCategory, section = ""): MenuKind {
  const foodSection = FOOD_SECTION.test(section) || SWEET_SECTION.test(section);
  const isDrinkName = DRINK.test(name) && !(foodSection && !STRONG_DRINK.test(name)) && !(STRONG_FOOD.test(name) && !NOT_FOOD_DRINK.test(name));
  if (art === "drink" && isDrinkName && !NOODLE.test(name) && !BAKERY.test(name)) return "drink";
  if (NOODLE.test(name) && !isDrinkName) return "noodle";
  if (DESSERT.test(name) && !isDrinkName) return "dessert";
  if (BAKERY.test(name) && !isDrinkName) return "bakery";
  if (RICE.test(name) && !isDrinkName) return "rice";
  if (SWEET_SECTION.test(section) && !isDrinkName) return "dessert";
  if (FOOD_SECTION.test(section) && !isDrinkName) return "bakery";
  if (art === "drink") return "drink";
  if (art === "noodle") return "noodle";
  if (art === "dessert") return "dessert";
  if (art === "snack" || art === "healthy") return "bakery";
  return "rice";
}

const ART_OF: Record<MenuKind, StoreCategory> = { drink: "drink", bakery: "snack", dessert: "dessert", noodle: "noodle", rice: "rice" };

export type QuickNote = { label: string; price?: number };
const f = (...l: string[]): QuickNote[] => l.map((label) => ({ label }));
const p = (label: string, price: number): QuickNote => ({ label, price });

/** ปุ่มลัด “สั่งพิเศษ” ที่เหมาะกับประเภทเมนู · มี price = ของเพิ่มที่คิดเงินเพิ่มต่อชิ้น */
export const QUICK_NOTES: Record<MenuKind, QuickNote[]> = {
  drink: [...f("หวานน้อย", "ไม่หวาน", "น้ำแข็งน้อย", "แยกน้ำแข็ง", "ไม่ใส่วิป"), p("เพิ่มช็อตกาแฟ", 15), p("เพิ่มวิปครีม", 10), p("เพิ่มไข่มุก", 10), p("เพิ่มวุ้น", 10)],
  bakery: [...f("อุ่นให้ด้วย", "แยกซอส", "ไม่ใส่ผัก", "ผ่าครึ่ง"), p("เพิ่มชีส", 10), p("เพิ่มไส้", 15), p("ซอสเพิ่ม", 5)],
  dessert: [...f("แยกซอส", "หวานน้อย", "แพ็กกล่องแยก", "ไม่ใส่ถั่ว"), p("เพิ่มท็อปปิ้ง", 10), p("เพิ่มไอศกรีม", 15)],
  noodle: [
    ...f("เส้นเล็ก", "เส้นใหญ่", "เส้นหมี่", "บะหมี่", "ไม่ใส่ผัก", "เผ็ดน้อย", "ไม่ใส่ต้นหอม", "แยกน้ำ", "ไม่ใส่ถั่วงอก"),
    p("พิเศษ (เพิ่มเนื้อ/ท็อปปิ้ง)", 10),
    p("เพิ่มเส้น", 5),
    p("เพิ่มเนื้อสัตว์", 15),
    p("เพิ่มไข่ต้ม", 10),
    p("เพิ่มลูกชิ้น", 10),
  ],
  rice: [...f("ไม่ใส่ผัก", "เผ็ดน้อย", "ไม่เผ็ด", "แยกน้ำจิ้ม", "ไม่ใส่ต้นหอม"), p("เพิ่มไข่ดาว", 10), p("เพิ่มข้าว", 10), p("พิเศษ (เพิ่มเนื้อ)", 15), p("เพิ่มไข่เจียว", 15)],
};

const PASTA = /สปาเก็ตตี้|สปาเกตตี้|พาสต้า|เพนเน่|ฟูซิลลี่|คาโบนาร่า/;
const SUKI = /สุกี้/;
const PASTA_NOTES: QuickNote[] = [...f("ไม่เผ็ด", "เผ็ดน้อย", "ซอสเยอะ", "ไม่ใส่ผัก"), p("เพิ่มชีส", 10)];
const SUKI_NOTES: QuickNote[] = f("น้ำ", "แห้ง", "ไม่ใส่ผัก", "เผ็ดน้อย");

/**
 * ปุ่มลัด “สั่งพิเศษ” ของเมนูนี้ — พาสต้า/สุกี้ใช้รูปแบบ noodle แต่ไม่ควรมีปุ่มชนิดเส้นของก๋วยเตี๋ยวไทย
 * และตัดปุ่มที่คิดเงินซึ่งซ้ำกับตัวเลือกเสริมที่ร้านตั้งไว้เอง (เช่น ไข่ดาว) ออก ไม่ให้เลือกซ้ำคนละราคา
 */
export function quickNotesFor(name: string, kind: MenuKind, optionGroups: MenuOptionGroup[] = []): QuickNote[] {
  const base = kind === "noodle" && PASTA.test(name) ? PASTA_NOTES : kind === "noodle" && SUKI.test(name) ? SUKI_NOTES : QUICK_NOTES[kind];
  const norm = (t: string) => t.replace(/\s+/g, "").replace(/^(เพิ่ม|ขอ)/, "");
  const own = optionGroups.flatMap((g) => g.options.map((o) => norm(o.name)));
  return base.filter((c) => {
    if (!c.price) return true;
    const label = norm(c.label);
    return !own.some((o) => o.includes(label) || label.includes(o));
  });
}

export const NOTE_PLACEHOLDER: Record<MenuKind, string> = {
  drink: "เช่น หวานน้อย น้ำแข็งแยก ไม่ใส่วิป",
  bakery: "เช่น อุ่นให้ด้วย แยกซอส",
  dessert: "เช่น แยกซอส แพ็กกล่องแยก",
  noodle: "เช่น ไม่ใส่ผัก เผ็ดน้อย แยกน้ำ",
  rice: "เช่น ไม่ใส่ผัก แยกน้ำจิ้ม ไข่ดาวไม่สุก",
};

const SWEET: MenuOptionGroup = {
  id: "sweet",
  name: "ความหวาน",
  required: false,
  max: 1,
  options: [
    { id: "100", name: "หวานปกติ", price: 0 },
    { id: "50", name: "หวานน้อย", price: 0 },
    { id: "0", name: "ไม่หวาน", price: 0 },
  ],
};
const ICE: MenuOptionGroup = {
  id: "ice",
  name: "น้ำแข็ง",
  required: false,
  max: 1,
  options: [
    { id: "normal", name: "ปกติ", price: 0 },
    { id: "less", name: "น้อย", price: 0 },
    { id: "none", name: "แยกน้ำแข็ง", price: 0 },
  ],
};
const NO_SWEET_DRINK = /น้ำเปล่า|น้ำดื่ม|โซดา(?!.*(เลมอน|มะนาว))|ขวด|แพ็ก|กระป๋อง|นมกล่อง|นมสดพาสเจอร์|Water|เอสเปรสโซ|อเมริกาโน(?!.*เย็น)/i;
const HOT = /ร้อน|Hot|อุ่น/i;

/** แก้ประเภท/ตัวเลือกของเมนูทั้งหมดให้สอดคล้องกัน (เรียกครั้งเดียวตอนสร้างข้อมูลตั้งต้น) */
export function fixMenu(menu: MenuItem[]) {
  for (const m of menu) {
    if (m.custom) continue;
    const kind = menuKindOf(m.name, m.art, m.section);
    m.art = ART_OF[kind];
    const has = (re: RegExp) => m.optionGroups.some((g) => re.test(g.name));
    if (kind === "drink") {
      if (!NO_SWEET_DRINK.test(m.name) && !has(/หวาน/)) m.optionGroups = [...m.optionGroups, SWEET];
      if (!NO_SWEET_DRINK.test(m.name) && !HOT.test(m.name) && !has(/น้ำแข็ง|ร้อน\/เย็น|รูปแบบเครื่องดื่ม/)) m.optionGroups = [...m.optionGroups, ICE];
    } else {
      // อาหาร/เบเกอรี่ไม่ควรมีตัวเลือกความหวานของเครื่องดื่ม
      m.optionGroups = m.optionGroups.filter((g) => !/^(ความหวาน|ระดับความหวาน|น้ำแข็ง)$/.test(g.name));
    }
  }
}

/** ตัวเลือก/ปุ่มลัดของ “เมนูอื่น ๆ (เขียนเอง)” ตามประเภทร้าน */
export function kindOfStore(category: StoreCategory): MenuKind {
  return category === "drink" ? "drink" : category === "noodle" ? "noodle" : category === "dessert" ? "dessert" : category === "snack" || category === "healthy" ? "bakery" : "rice";
}
