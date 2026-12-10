/**
 * เมนู/ราคาจริงของร้านที่ส่งป้ายเมนูมา (D-116): พี่ป้อม · ลุงหนุ่ม Square · พี่หมี · จิรพันธ์ เครื่องดื่ม
 * รูปในเมนูตัดจากป้ายร้านเอง (public/brand/menu) · ราคาที่มีหลายขนาด (ธรรมดา/พิเศษ · ร้อน/เย็น) เป็นตัวเลือกบวกเพิ่ม
 */
import type { MenuItem, MenuOptionGroup, StoreCategory } from "@/lib/data/types";
import { WEB_MENUS } from "./seed-web-menus";

type Opt = [name: string, delta: number];
type Group = { name: string; required: boolean; max: number; options: Opt[] };
type Row = { n: string; p: number; s: string; img?: string; d?: string; g?: Group[] };

const pic = (k: string) => `/brand/menu/${k}.webp`;
/** เลือก 1 ตัวเลือกบังคับ */
const pick = (name: string, options: Opt[]): Group => ({ name, required: true, max: 1, options });
const SPECIAL = (extra: number): Group[] => [
  pick("ขนาด", [
    ["ธรรมดา", 0],
    ["พิเศษ", extra],
  ]),
];
const HOTCOLD = (extra: number): Group[] => [
  pick("ร้อน/เย็น", [
    ["ร้อน", 0],
    ["เย็น", extra],
  ]),
];
const ADDON: Group[] = [
  {
    name: "เพิ่มได้",
    required: false,
    max: 3,
    options: [
      ["ปั่น", 5],
      ["Topping", 5],
      ["วิปครีม", 10],
    ],
  },
];

const PO: Row[] = [
  { s: "เมนูเด่น", n: "กะเพราไก่ + ไข่ดาว", p: 40, img: "po-krapao", d: "Rice and Stir-fried Thai Basil Chicken and fried egg" },
  { s: "เมนูเด่น", n: "ข้าวไก่ทอด + ราดซอสมะนาว", p: 40, img: "po-friedchicken", d: "Sticky Rice and Fried Chicken" },
  { s: "ข้าวราดแกง", n: "แกง (กับข้าว)", p: 35, g: SPECIAL(5) },
  { s: "ข้าวราดแกง", n: "ข้าวราดแกง 1 อย่าง", p: 35, g: SPECIAL(5) },
  { s: "ข้าวราดแกง", n: "ข้าวราดแกง 2 อย่าง", p: 40, g: SPECIAL(10) },
  { s: "ข้าวราดแกง", n: "ข้าวเปล่า", p: 10 },
  { s: "ข้าวราดแกง", n: "ข้าวไรซ์เบอร์รี่", p: 15 },
  { s: "ก๋วยเตี๋ยว", n: "ก๋วยเตี๋ยวไก่มะระ", p: 40, g: SPECIAL(5) },
  { s: "ก๋วยเตี๋ยว", n: "ก๋วยเตี๋ยวหลอด", p: 40, g: SPECIAL(5) },
  { s: "ก๋วยเตี๋ยว", n: "บะหมี่หมูแดง + เกี๊ยว", p: 40, g: SPECIAL(5) },
  { s: "โจ๊ก", n: "โจ๊กหมู", p: 30, g: SPECIAL(10) },
  { s: "โจ๊ก", n: "โจ๊กหมู + ใส่ไข่", p: 35, g: SPECIAL(10) },
  { s: "ข้าวจานเดียว", n: "ข้าวเหนียว + หมู หรือไก่ทอด", p: 30 },
  { s: "ข้าวจานเดียว", n: "ข้าวไก่ทอด + ราดซอสชีส", p: 40 },
  { s: "ข้าวจานเดียว", n: "ข้าว + ปลาดอลลี่ชีส", p: 40 },
  { s: "ข้าวจานเดียว", n: "ข้าว + ไก่ชีส", p: 40 },
  { s: "ข้าวจานเดียว", n: "ข้าว + หมูทอดกระเทียม", p: 40 },
  { s: "ข้าวจานเดียว", n: "ข้าว + หมูยอ", p: 35 },
  { s: "ข้าวจานเดียว", n: "ข้าว + ไก่ทอด", p: 35 },
  { s: "ข้าวจานเดียว", n: "ข้าว + ไก่อบ", p: 40 },
  {
    s: "ข้าวจานเดียว",
    n: "ข้าว + ยำไก่ทอด/ไก่อบ",
    p: 40,
    g: [
      pick("เลือก", [
        ["ยำไก่ทอด", 0],
        ["ยำไก่อบ", 0],
      ]),
    ],
  },
  { s: "ของทานเล่น", n: "ลูกชิ้นทอด", p: 8, img: "po-meatball", d: "เริ่มต้น 8–18 บาท" },
  { s: "ของทานเล่น", n: "ฮอตดอก", p: 25, img: "po-hotdog" },
  { s: "ของทานเล่น", n: "เกี๊ยวซ่า (หมู) 1 ชุด 5 ชิ้น", p: 30, img: "po-gyoza" },
  { s: "ของทานเล่น", n: "ไข่กระทะ", p: 30, img: "po-panegg" },
];

const L = "ln-";
const frozen = (n: string, p: number, k: string, d = ""): Row => ({ s: "Frozen ปั่น", n, p, img: L + k, d });
const LN: Row[] = [
  frozen("Blueberry & Cream Frozen", 45, "blueberry"),
  frozen("Cantaloupe & Cream Frozen", 40, "cantaloupe"),
  frozen("Fuji Green Tea Frozen", 40, "fuji"),
  frozen("White Malt Cookies Frozen", 45, "whitemalt"),
  frozen("Fuji White White Honey Corn Flake Frozen", 45, "fujiwhite"),
  frozen("Pink Milk Frozen", 40, "pinkmilk"),
  frozen("Corn Milk Frozen", 40, "cornmilk"),
  frozen("Extra Milo Raw Frozen", 50, "extramilo"),
  frozen("X-tream Caramel Milo Frozen", 45, "xtream"),
  frozen("Extra Black & White Cookies Frozen", 45, "extrabw"),
  frozen("Pink Sky Frozen", 45, "pinksky"),
  frozen("Taro Milk & Cream Frozen", 40, "taro"),
  frozen("Elsa Frozen", 40, "elsa"),
  frozen("Strawberry Yogurt Frozen", 45, "strawyogurt"),
  frozen("Anna Frozen", 40, "anna"),
  frozen("Mint Frozen", 40, "mint"),
  frozen("Vanilla Charcoal Frozen", 40, "vanilla"),
  frozen("Mocha Cookie Frozen", 45, "mocha"),
  frozen("Banana & Cream Frozen", 40, "banana"),
  frozen("Strawberry & Cream Frozen", 40, "strawberry"),
  frozen("Black Widow", 40, "blackwidow"),
  frozen("Chathai Frozen", 45, "chathai"),
  frozen("Extra Cocoa Aftershock Frozen", 45, "extracocoa"),
  frozen("Strawberry Cream Cheese", 45, "strawcc"),
  frozen("DSI", 45, "dsi"),
  { s: "Frozen ปั่น", n: "บราวน์ชูการ์มิลค์", p: 40 },
  { s: "Frozen ปั่น", n: "CS (corn sci)", p: 50 },
  {
    s: "ของทานเล่น",
    n: "ทาโกะยากิ 3 ลูก",
    p: 20,
    img: L + "takoyaki",
    d: "ลูกละ 7 บาท · เลือกไส้ได้",
    g: [
      {
        name: "ไส้",
        required: true,
        max: 1,
        options: [
          ["หอยแมลงภู่", 0],
          ["ปลาหมึก", 0],
          ["ไส้กรอก", 0],
          ["ปูอัด", 0],
          ["ปลาแซลมอน", 0],
          ["ไข่กุ้ง", 0],
        ],
      },
    ],
  },
  ...(
    [
      ["กล้วยหอม", "banana"],
      ["อัลมอนด์", "almond"],
      ["ช็อกโกแลต", "choco"],
      ["สตรอเบอร์รี่", "strawberry"],
    ] as const
  ).map(([th, k]): Row => ({ s: "วาฟเฟิล 12.-", n: `วาฟเฟิล ${th}`, p: 12, img: `${L}waffle-${k}` })),
  { s: "วาฟเฟิล 12.-", n: "วาฟเฟิล บลูเบอร์รี่", p: 12 },
  { s: "วาฟเฟิล 12.-", n: "วาฟเฟิล นมเนย", p: 12 },
  { s: "วาฟเฟิล 12.-", n: "วาฟเฟิล ใบเตย", p: 12 },
  {
    s: "โกโก้ · กาแฟ",
    n: "โกโก้นมเหนียว (Sticky Cocoa Milk)",
    p: 35,
    img: L + "stickycocoa",
    g: [
      pick("ขนาด", [
        ["แก้วเล็ก", 0],
        ["แก้วใหญ่", 5],
      ]),
    ],
  },
  { s: "โกโก้ · กาแฟ", n: "Macchiato", p: 30, img: L + "coffee", g: HOTCOLD(5) },
  ...(["Espresso", "Mocca", "Cappuccino", "Latte", "Americano"] as const).map((n): Row => ({ s: "โกโก้ · กาแฟ", n, p: 25, img: L + "coffee", g: HOTCOLD(5) })),
  { s: "ปั่น", n: "มะพร้าวปั่น (Coconut Smoothie)", p: 30, img: L + "coconut" },
  {
    s: "ปั่น",
    n: "นมหมีปั่น",
    p: 30,
    img: L + "bearmilk",
    g: [
      pick("รส", [
        ["นมหมีคาราเมล", 0],
        ["นมหมีน้ำผึ้ง", 0],
        ["นมหมีช็อกโกแลต", 0],
      ]),
    ],
  },
  ...(["ส้ม", "แตงโม", "สตรอเบอร์รี่", "สับปะรด", "แครอท"] as const).map((n): Row => ({ s: "น้ำผลไม้ปั่น", n: `${n}ปั่น`, p: 30, img: L + "fruitsmoothie" })),
  { s: "น้ำผลไม้ปั่น", n: "ผลไม้รวมปั่น", p: 35, img: L + "fruitsmoothie" },
  { s: "น้ำผลไม้ปั่น", n: "สตรอเบอร์รี่โยเกิร์ต", p: 30, img: L + "yoghurt" },
  ...(["ลิ้นจี่โซดา", "บลูฮาวาย", "บลูเบอร์รี่โซดา", "สตรอเบอร์รี่โซดา"] as const).map((n): Row => ({ s: "อิตาเลี่ยนโซดา", n, p: 25, img: L + "italian" })),
  { s: "Butter Beer", n: "Butter Beer Original", p: 35, img: L + "bb-original", d: "ไม่มีส่วนผสมแอลกอฮอล์" },
  { s: "Butter Beer", n: "Slytherin (Apple)", p: 40, img: L + "bb-slytherin" },
  { s: "Butter Beer", n: "Gryffindor (Strawberry)", p: 40, img: L + "bb-gryffindor" },
  { s: "Butter Beer", n: "Ravenclaw (Blue Hawaii)", p: 40, img: L + "bb-ravenclaw" },
  { s: "Butter Beer", n: "Hufflepuff (Lychee)", p: 40, img: L + "bb-hufflepuff" },
  { s: "Butter Beer", n: "Blueberry", p: 40, img: L + "bb-blueberry" },
  { s: "ชา · นม", n: "ชาเย็น (Thai Tea)", p: 25, img: L + "thaitea" },
  { s: "ชา · นม", n: "ชานม (Milk Tea)", p: 25, img: L + "milktea" },
  { s: "ชา · นม", n: "โกโก้ (Cocoa)", p: 25, img: L + "cocoa" },
  { s: "ชา · นม", n: "ชาเขียว (Green Tea)", p: 25, img: L + "greentea" },
  { s: "ชา · นม", n: "ไวท์มอลต์ (White Malt)", p: 25, img: L + "whitemalt-tea" },
  { s: "ชา · นม", n: "ชาชีส (MDT)", p: 25, img: L + "cheesetea" },
];

const MILK25 = ["ชานมไต้หวัน", "ชานมเผือก", "ชานมสตรอว์เบอร์รี่", "ชานมโกโก้", "ชานมแคนตาลูป", "ชานมบราวน์ชูก้า"];
const PM: Row[] = [
  { s: "เมนูกาแฟสด", n: "อเมริกาโน่", p: 30, g: HOTCOLD(5) },
  ...(["เอสเพรสโซ่", "คาปูชิโน่", "คาราเมลมัคคิอาโต้", "ลาเต้", "มอคค่า", "กาแฟน้ำส้ม"] as const).map((n): Row => ({ s: "เมนูกาแฟสด", n, p: 30, g: HOTCOLD(10) })),
  ...MILK25.map((n): Row => ({ s: "เมนูชานม", n, p: 25, img: "pm-bubble", d: "ฟรีไข่มุก/ฟองนมทุกเมนู" })),
  { s: "เมนูเครื่องดื่ม", n: "เนสกาแฟเย็น", p: 25 },
  { s: "เมนูเครื่องดื่ม", n: "โอเลี้ยง", p: 20 },
  { s: "เมนูเครื่องดื่ม", n: "กาแฟเย็น", p: 25 },
  {
    s: "เมนูเครื่องดื่ม",
    n: "โกโก้/โอวัลติน",
    p: 25,
    g: [
      pick("เลือก", [
        ["โกโก้", 0],
        ["โอวัลติน", 0],
      ]),
    ],
  },
  { s: "เมนูเครื่องดื่ม", n: "ไมโล", p: 25 },
  { s: "เมนูเครื่องดื่ม", n: "ไวท์มอลต์", p: 25 },
  { s: "เมนูเครื่องดื่ม", n: "ชาดำเย็น", p: 20 },
  { s: "เมนูเครื่องดื่ม", n: "ชาไทย", p: 25 },
  { s: "เมนูเครื่องดื่ม", n: "ชาเขียว", p: 25 },
  ...(["นมสด", "นมชมพู", "นมมรกต", "นมเผือก", "นมอัญชัน", "นมแคนตาลูป", "นมสตรอว์เบอร์รี่"] as const).map((n): Row => ({ s: "นมวัวแท้ 100%", n, p: 30, g: ADDON })),
  ...(["โคล่า", "ซาสี่", "บ๊วย", "ส้ม", "องุ่น", "ลิ้นจี่", "สตรอว์เบอร์รี่", "บลูฮาวาย", "ครีมโซดา", "แดงโซดา", "เขียวโซดา"] as const).map((n): Row => ({
    s: "อิตาเลี่ยนโซดา",
    n: n.endsWith("โซดา") ? n : `${n}โซดา`,
    p: 20,
    img: "pm-soda",
    d: "แก้วละ 20 บาท",
  })),
  ...(["กล้วย", "แอปเปิ้ล", "มะพร้าว", "ส้ม", "แตงโม", "มะนาว", "แครอท", "สตรอว์เบอร์รี่"] as const).map((n): Row => ({ s: "น้ำผลไม้ปั่นสมูทตี้", n: `${n}ปั่น`, p: 30 })),
  { s: "น้ำผลไม้ปั่นสมูทตี้", n: "ผลไม้รวมปั่น", p: 35 },
  { s: "สมูทตี้โยเกิร์ต", n: "สตรอว์เบอร์รี่โยเกิร์ตสมูทตี้", p: 30 },
  { s: "สมูทตี้โยเกิร์ต", n: "ปีโป้โยเกิร์ตสมูทตี้", p: 30 },
  { s: "สมูทตี้โยเกิร์ต", n: "นมเปรี้ยวปีโป้สมูทตี้", p: 30 },
  { s: "สมูทตี้โยเกิร์ต", n: "บลูเบอร์รี่โยเกิร์ตสมูทตี้", p: 45 },
  {
    s: "ซาลาเปา",
    n: "ซาลาเปา",
    p: 18,
    img: "pm-bun",
    d: "1 ลูก 18.- · 2 ลูก 35.-",
    g: [
      pick("ไส้", [
        ["ไส้หมูสับ", 0],
        ["ไส้หมูแดง", 0],
        ["ไส้ครีม", 0],
        ["ไส้ถั่วดำ", 0],
        ["หมั่นโถว", 0],
      ]),
      pick("จำนวน", [
        ["1 ลูก", 0],
        ["2 ลูก", 17],
      ]),
    ],
  },
  {
    s: "ขนมจีบ",
    n: "ขนมจีบ ชุดละ 4 ลูก",
    p: 20,
    img: "pm-dumpling",
    g: [
      pick("ไส้", [
        ["หมู", 0],
        ["ปู", 0],
        ["กุ้ง", 0],
        ["สาหร่ายห่อหมู", 0],
      ]),
    ],
  },
];

const J = (s: string, n: string, p: number, img?: string): Row => ({ s, n, p, img });
const JR: Row[] = [
  ...(["ส้ม", "มะพร้าว", "ฝรั่ง", "ลำไย", "สับปะรด + เงาะ", "กระเจี๊ยบพุทราจีน", "น้ำผึ้งมะนาว", "วุ้นใบเตย", "ใบบัวบก", "เก๊กฮวย"] as const).map((n) => J("เมนูเครื่องดื่ม", n, 15, "jr-juice")),
  ...(["ชาเย็น", "ชาดำเย็น", "ชามะนาว", "ชาเขียวมะลิ", "กาแฟโบราณ", "ชาเขียวนม", "โกโก้"] as const).map((n) => J("เมนูเครื่องดื่ม", n, 15, "jr-thaitea")),
  ...(["แอปเปิ้ลโซดา", "กีวี่โซดา", "ลิ้นจี่โซดา", "สตอเบอร์รี่โซดา", "มะม่วงโซดา", "แดงโซดา", "เขียวโซดา", "บลูเลม่อนโซดา"] as const).map((n) => J("อิตาเลี่ยนโซดา · แก้วละ 20.-", n, 20, "jr-soda")),
  ...(["ส้ม", "มะนาว", "ลิ้นจี่", "โยเกิร์ต", "แดงแมงลัก", "เฉาก๊วย", "โกโก้"] as const).map((n) => J("เมนูน้ำปั่น · แก้วละ 18.-", `${n}ปั่น`, 18, "jr-smoothie")),
];

export const BRAND_MENUS: Record<string, { art: StoreCategory; rows: Row[]; tagline: string }> = {
  "mh-actual-n19-24": { art: "rice", rows: PO, tagline: "ข้าวราดแกง ก๋วยเตี๋ยว โจ๊ก ข้าวจานเดียว" },
  "mh-loongnoom-square": { art: "drink", rows: LN, tagline: "Frozen · โกโก้นมเหนียว · Butter Beer · ชานม" },
  "mh-cb1-02": { art: "drink", rows: PM, tagline: "กาแฟสด ชานม นมวัวแท้ โซดา สมูทตี้ ซาลาเปา ขนมจีบ" },
  "mh-kfc-16": { art: "drink", rows: JR, tagline: "น้ำผลไม้ สมุนไพร ชา โซดา น้ำปั่น เริ่ม 15 บาท" },
  ...WEB_MENUS,
};

/** แปลงแถวย่อเป็น MenuItem เต็ม (id ตามลำดับ) */
export function brandMenuItems(storeId: string): MenuItem[] {
  const def = BRAND_MENUS[storeId];
  if (!def) return [];
  return def.rows.map((r, i) => ({
    id: `${storeId}-b${i + 1}`,
    storeId,
    name: r.n,
    description: r.d ?? "",
    price: r.p,
    section: r.s,
    art: def.art,
    photo: r.img ? pic(r.img) : undefined,
    optionGroups: (r.g ?? []).map((g, gi): MenuOptionGroup => ({
      id: `${storeId}-b${i + 1}-g${gi}`,
      name: g.name,
      required: g.required,
      max: g.max,
      options: g.options.map(([name, price], oi) => ({ id: `${storeId}-b${i + 1}-g${gi}-o${oi}`, name, price })),
    })),
  }));
}
