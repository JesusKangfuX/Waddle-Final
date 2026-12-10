import { BRAND_MENUS, brandMenuItems } from "./seed-brand-menus";
import { applyStockPhotos } from "./seed-stock-photos";
import type { Canteen, MenuItem, MenuOptionGroup, Store, StoreCategory, Tone } from "@/lib/data/types";
import catalog from "@/lib/data/mock/modhew-catalog.json";

/**
 * ร้านอาหารในมอ (D-088 · D-090 · D-092)
 * ร้าน/เมนู/ราคา/ตัวเลือก = ข้อมูลจริงจากเว็บมดหิ้ว (modhew.tech) → `modhew-catalog.json`
 * โรงอาหาร: หอหญิง (S6) · หอชาย (S5) · ศูนย์อาหาร KFC = KMUTT Food Centre (S14) · ร้านอื่นในมอ (ลุงหนุ่ม/ซุ้ม N19 · ร้านลับฟีโบ้ + KAMU KAMU · Starbucks)
 * ทุกร้านมี "เมนูอื่น ๆ (เขียนเอง)" · ไม่มีรูปปก → ภาพหน้าร้าน (StorefrontArt)
 */

type Catalog = {
  stores: { id: string; name: string; area: string; category: string; opens: string; closes: string }[];
  /** [ชื่อกลุ่ม, บังคับเลือก, เลือกได้สูงสุด, [ชื่อตัวเลือก, ราคาบาท][]] */
  groups: [string, boolean, number, [string, number][]][];
  /** [ร้าน, ชื่อเมนู, ราคาบาท, หมวด, ภาพ(rice|tea|noodle|""), กลุ่มตัวเลือก[]] */
  menus: [string, string, number, string, string, number[]][];
};
const CATALOG = catalog as unknown as Catalog;

const AREA_CANTEEN: Record<string, Canteen> = { S6: "girls", S5: "boys", S14: "kfc", N19: "cb", "FIBO-FRONT": "campus" };
const AREA_PLACE: Record<string, string> = {
  S6: "โรงอาหารหอหญิง",
  S5: "โรงอาหารหอชาย",
  S14: "ศูนย์อาหาร KFC (KMUTT Food Centre)",
  N19: "N19",
  "FIBO-FRONT": "ร้านลับฟีโบ้ (หน้า FIBO)",
};
const TONES: Tone[] = ["orange", "red", "sun", "grass", "sky"];

// "น้ำ"/"นม" ในชื่ออาหาร (น้ำตก น้ำปลา น้ำมันหอย น้ำพริก ขนมจีน …) ไม่ใช่เครื่องดื่ม — เคยทำให้ก๋วยเตี๋ยวน้ำตกได้ภาพชานม
const DRINK = /น้ำ(?!ตก|พริก|ซุป|ใส|ข้น|แกง|ปลา|มัน|จิ้ม|ราด|ผึ้ง|ยา|เงี้ยว|เต้าหู้|ซอส|สลัด)|ชา(?!บู)|กาแฟ|ปั่น|นม(?!ปัง|จีน|ครก|เบื้อง|ต้ม|ชั้น)|โยเกิร์ต|Coffee|Soda|Signature|เครื่องดื่ม|Boost|อโวคาโด/i;
const FOOD = /ข้าว|ขนมจีน|ก๋วยเตี๋ยว|ทอด|แกง|ผัด|ต้ม|ยำ|ไข่เจียว|กะเพรา|หมู|ไก่|เนื้อ|ปลา|กุ้ง/;
const NOODLE = /ก๋วยเตี๋ยว|เส้น|บะหมี่|เกาเหลา|เกี๊ยว|มาม่า|ราดหน้า|ผัดซีอิ๊ว|สปาเก็ตตี้|พาสต้า|ต้มยำ/;
const SNACK = /ทานเล่น|กินเล่น|ลูกชิ้น/;

function artOf(raw: string, image: string): StoreCategory {
  const text = raw.replace(/แหนม/g, ""); // "แหนม" มีคำว่า "นม"
  // รูปต้นทาง "tea" ติดมากับอาหารบางเมนูด้วย → เชื่อเฉพาะเมนูที่ไม่ใช่อาหารชัด ๆ
  if (image === "tea" && !(FOOD.test(text) && !DRINK.test(text))) return "drink";
  if (image === "noodle") return "noodle";
  if (/ของหวาน/.test(text)) return "dessert";
  if (SNACK.test(text)) return "snack";
  if (NOODLE.test(text)) return "noodle";
  if (DRINK.test(text)) return "drink";
  return "rice";
}

/** id ร้านจากต้นทางบางร้านมีอักษรไทย → ใช้ id สั้นที่อ่านง่ายใน URL */
const storeIdOf = (raw: string, i: number) => (/^[a-z0-9-]+$/i.test(raw) ? `mh-${raw}` : `mh-s${i + 1}`);

const opt = (id: string, name: string, required: boolean, max: number, options: [string, string, number][]): MenuOptionGroup => ({
  id,
  name,
  required,
  max,
  options: options.map(([oid, oname, price]) => ({ id: oid, name: oname, price })),
});
const sweet = opt("sweet", "ความหวาน", true, 1, [
  ["0", "ไม่หวาน", 0],
  ["25", "หวานน้อย", 0],
  ["50", "หวานปกติ", 0],
  ["100", "หวานมาก", 0],
]);
const topping = opt("topping", "เพิ่ม", false, 2, [
  ["pearl", "ไข่มุก", 10],
  ["jelly", "บุก", 10],
  ["pudding", "พุดดิ้ง", 15],
]);
const ice = opt("ice", "น้ำแข็ง", true, 1, [
  ["normal", "ปกติ", 0],
  ["less", "น้อย", 0],
  ["no", "ไม่ใส่", 0],
]);
const shot = opt("shot", "เพิ่มช็อต", false, 1, [["shot", "เพิ่มช็อตกาแฟ", 20]]);
/** เมนูอื่น ๆ: ไม่รู้ราคาแน่ชัด → เลือกงบต่อจาน คนรับงานจ่ายตามจริงไม่เกินงบ */
const budget = opt("budget", "งบต่อจาน (จ่ายตามจริงไม่เกินนี้)", true, 1, [
  ["40", "ไม่เกิน ฿40", 40],
  ["50", "ไม่เกิน ฿50", 50],
  ["60", "ไม่เกิน ฿60", 60],
  ["80", "ไม่เกิน ฿80", 80],
  ["100", "ไม่เกิน ฿100", 100],
]);

/** [ชื่อ, ราคา, หมวด, คำอธิบาย, ตัวเลือก] — KAMU KAMU / Starbucks (ไม่มีในเว็บมดหิ้ว · เมนูและราคาเป็นตัวอย่าง · D-090) */
type Row = [string, number, string, string, MenuOptionGroup[]];
const KAMU: Row[] = [
  ["ชานมไข่มุกทองคำ", 75, "ขายดี", "ไข่มุกทองคำหนึบ", [sweet, ice, topping]],
  ["โกลเด้นบับเบิ้ลมิลค์ที", 80, "ขายดี", "ชานม + ไข่มุก", [sweet, ice, topping]],
  ["มัทฉะลาเต้", 85, "ขายดี", "มัทฉะเข้ม นมสด", [sweet, ice, topping]],
  ["ชานมคาราเมล", 80, "ชานม", "หวานหอมคาราเมล", [sweet, ice, topping]],
  ["ชานมอูหลง", 75, "ชานม", "หอมอูหลงคั่ว", [sweet, ice, topping]],
  ["ชานมเอิร์ลเกรย์", 75, "ชานม", "หอมเบอร์กาม็อต", [sweet, ice, topping]],
  ["ชาไทยนมสด", 70, "ชานม", "ชาไทยนมสดหอมมัน", [sweet, ice, topping]],
  ["ชาเขียวมะลิ", 55, "ชาใส", "ไม่ใส่นม", [sweet, ice]],
  ["ชาอูหลงคั่ว", 55, "ชาใส", "ไม่ใส่นม", [sweet, ice]],
  ["ชาดำ", 50, "ชาใส", "ไม่ใส่นม", [sweet, ice]],
  ["ชาเลมอนน้ำผึ้ง", 70, "ชาผลไม้", "เปรี้ยวหวาน", [sweet, ice]],
  ["ชาเสาวรสเขียว", 75, "ชาผลไม้", "เสาวรสสด", [sweet, ice, topping]],
  ["ชาพีชอูหลง", 75, "ชาผลไม้", "หอมพีช", [sweet, ice, topping]],
  ["โยเกิร์ตกรีนที", 80, "โยเกิร์ต", "เปรี้ยวนิด ๆ", [sweet, ice]],
  ["ช็อกโกแลตมิลค์", 80, "ไม่มีชา", "โกโก้เข้ม", [sweet, ice, topping]],
  ["นมสดบราวน์ชูการ์", 85, "ไม่มีชา", "น้ำตาลทรายแดง ไข่มุก", [ice, topping]],
];
const AMAZON: Row[] = [
  ["อเมริกาโน่เย็น", 55, "ขายดี", "กาแฟเข้ม สดชื่น", [sweet, ice, shot]],
  ["ลาเต้เย็น", 65, "ขายดี", "เอสเปรสโซ นมสด", [sweet, ice, shot]],
  ["คาปูชิโน่เย็น", 65, "กาแฟ", "ฟองนมนุ่ม", [sweet, ice, shot]],
  ["มอคค่าเย็น", 70, "กาแฟ", "กาแฟ + ช็อกโกแลต", [sweet, ice, shot]],
  ["คาราเมลมัคคิอาโต้เย็น", 75, "กาแฟ", "หวานหอมคาราเมล", [sweet, ice, shot]],
  ["ชาไทยเย็น", 55, "ชา", "ชาไทยเข้มข้น", [sweet, ice, topping]],
  ["ชาเขียวนมเย็น", 60, "ชา", "ชาเขียวหอมนุ่ม", [sweet, ice, topping]],
  ["ชามะนาว", 50, "ชา", "เปรี้ยวหวาน ดับร้อน", [sweet, ice]],
  ["โกโก้เย็น", 60, "ไม่มีกาแฟ", "โกโก้เข้ม", [sweet, ice, topping]],
  ["นมสดปั่น", 65, "ปั่น", "นมสดปั่นเย็น", [sweet, topping]],
  ["โออิชิ ปั่นมัทฉะ", 75, "ปั่น", "มัทฉะปั่น", [sweet, topping]],
];
const SBUX: Row[] = [
  ["ไอซ์ คาราเมล มัคคิอาโต้", 145, "ขายดี", "ช็อตเอสเปรสโซ วานิลลา คาราเมล", [sweet, ice, shot]],
  ["ไอซ์ ลาเต้", 120, "ขายดี", "เอสเปรสโซ นมสด", [sweet, ice, shot]],
  ["ไอซ์ อเมริกาโน่", 105, "ขายดี", "เข้ม สดชื่น", [sweet, ice, shot]],
  ["ไอซ์ มอคค่า", 135, "เอสเปรสโซ", "กาแฟ + ช็อกโกแลต", [sweet, ice, shot]],
  ["ไอซ์ คาปูชิโน่", 120, "เอสเปรสโซ", "ฟองนมหนา", [sweet, ice, shot]],
  ["ไอซ์ ไวท์ช็อกโกแลตมอคค่า", 145, "เอสเปรสโซ", "หวานมัน", [sweet, ice, shot]],
  ["เอสเปรสโซ", 90, "เอสเปรสโซ", "ช็อตเดี่ยว ร้อน", []],
  ["คอลด์บรูว์", 125, "คอลด์บรูว์", "สกัดเย็น 20 ชม.", [sweet, ice]],
  ["คอลด์บรูว์ วานิลลาสวีทครีม", 145, "คอลด์บรูว์", "ครีมวานิลลาด้านบน", [ice]],
  ["คาราเมล แฟรปปูชิโน่", 150, "แฟรปปูชิโน่", "กาแฟปั่น คาราเมล", [sweet, shot]],
  ["มอคค่า แฟรปปูชิโน่", 150, "แฟรปปูชิโน่", "กาแฟปั่น ช็อกโกแลต", [sweet, shot]],
  ["จาวาชิป แฟรปปูชิโน่", 160, "แฟรปปูชิโน่", "ช็อกชิปกรุบ", [sweet, shot]],
  ["กรีนทีครีม แฟรปปูชิโน่", 155, "แฟรปปูชิโน่", "ชาเขียวปั่น ไม่มีกาแฟ", [sweet]],
  ["ไอซ์ แมทชะ ลาเต้", 135, "ชา", "ชาเขียวนมสด", [sweet, ice]],
  ["ไอซ์ ชาไทยลาเต้", 120, "ชา", "ชาไทยนมสด", [sweet, ice]],
  ["ไอซ์ ช็อกโกแลต", 125, "ไม่มีกาแฟ", "โกโก้เย็น", [sweet, ice]],
  ["สตรอว์เบอร์รีครีม แฟรปปูชิโน่", 155, "ไม่มีกาแฟ", "สตรอว์เบอร์รีปั่น", [sweet]],
];

const customItem = (storeId: string, art: StoreCategory): MenuItem => ({
  id: `${storeId}-other`,
  storeId,
  name: "เมนูอื่น ๆ (เขียนเอง)",
  description: "อยากได้เมนูที่ไม่มีในรายการ เขียนบอกได้เลย จ่ายตามจริงไม่เกินงบที่เลือก",
  price: 0,
  section: "อื่น ๆ",
  art,
  custom: true,
  optionGroups: [budget],
});

/** ร้านในมอ + เมนู (รวม "เมนูอื่น ๆ" ทุกร้าน) */
export function createCanteenSeed(): { stores: Store[]; menu: MenuItem[] } {
  const groups: MenuOptionGroup[] = CATALOG.groups.map(([name, required, max, options], gi) => ({
    id: `g${gi}`,
    name,
    required,
    max: Math.max(1, max),
    options: options.map(([oname, price], oi) => ({ id: `g${gi}o${oi}`, name: oname, price })),
  }));
  const stores: Store[] = [];
  const menu: MenuItem[] = [];

  CATALOG.stores.forEach((raw, i) => {
    const canteen = AREA_CANTEEN[raw.area];
    if (!canteen) return;
    // ร้านที่ทีมไม่เอาเข้าแอป
    // ศูนย์อาหาร KFC: เก็บเฉพาะร้านจริงตามที่ทีมยืนยัน (ร้านอื่นในรายการนำเข้าไม่เอา)
    if (raw.area === "S14" && !/จิรพันธ์|สุดารัตน์|ฟ้าใส|หนุ่ย|Dino Papa|กรุงศรี|อร่อยไม่ซ้ำ|ป้าจาบ|โต๊ะกลม/.test(raw.name)) return;
    if (/บ้านนา\s*ประชาอุทิศ|ร้านลับฟีโบ้|^พี่หมี$/.test(raw.name)) return;
    const id = storeIdOf(raw.id, i);
    const items = CATALOG.menus.filter((m) => m[0] === raw.id);
    const counts = new Map<StoreCategory, number>();
    for (const m of items) {
      const art = artOf(`${m[3]} ${m[1]}`, m[4]);
      counts.set(art, (counts.get(art) ?? 0) + 1);
    }
    const category: StoreCategory = DRINK.test(raw.category) ? "drink" : NOODLE.test(raw.category) ? "noodle" : ([...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "rice");
    const top = items.slice(0, 2).map((m) => m[1]);
    stores.push({
      id,
      name: raw.name,
      category,
      tagline: top.length ? `${top.join(" · ")}${items.length > 2 ? " และอีกหลายเมนู" : ""}` : "สั่งผ่าน “เมนูอื่น ๆ” ได้",
      location: AREA_PLACE[raw.area] ?? raw.area,
      canteen,
      rating: 0,
      ratingCount: 0,
      etaMin: canteen === "campus" || canteen === "cb" ? 15 : 12,
      fee: 10,
      distanceM: canteen === "campus" ? 400 : canteen === "cb" ? 300 : 200,
      isOpen: true,
      openHours: `${raw.opens}–${raw.closes} น.`,
      tone: TONES[i % TONES.length],
      isExample: true,
    });
    items.forEach(([, name, price, section, image, gidx], mi) => {
      menu.push({
        id: `${id}-m${mi + 1}`,
        storeId: id,
        name,
        description: "",
        price,
        section: section || "เมนู",
        art: artOf(`${section} ${name}`, image),
        optionGroups: gidx.map((g) => groups[g]).filter(Boolean),
      });
    });
    menu.push(customItem(id, category));
  });

  // KAMU KAMU · Café Amazon · Starbucks (ร้านอื่นในมอ · D-090) · Café Amazon เพิ่ม D-114
  const extra: { id: string; name: string; tagline: string; tone: Tone; emoji?: string; rows: Row[] }[] = [
    { id: "st-c-kamu", name: "KAMU KAMU", tagline: "ชาเขียว มัทฉะ ชานมไข่มุก", tone: "grass", rows: KAMU },
    { id: "st-c-amz", name: "Café Amazon", tagline: "กาแฟ ชา เครื่องดื่มปั่น", tone: "grass", emoji: "🌿", rows: AMAZON },
    { id: "st-c-sbux", name: "Starbucks", tagline: "กาแฟ ชา เครื่องดื่มปั่น", tone: "grass", emoji: "☕", rows: SBUX },
  ];
  for (const s of extra) {
    stores.push({
      id: s.id,
      name: s.name,
      category: "drink",
      tagline: s.tagline,
      location: "ในมหาวิทยาลัย",
      canteen: "campus",
      counterEmoji: s.emoji,
      rating: 0,
      ratingCount: 0,
      etaMin: 12,
      fee: 10,
      distanceM: 350,
      isOpen: true,
      openHours: "08:00–20:00 น.",
      tone: s.tone,
      isExample: true,
    });
    s.rows.forEach(([name, price, section, description, optionGroups], mi) => menu.push({ id: `${s.id}-m${mi + 1}`, storeId: s.id, name, description, price, section, art: "drink", optionGroups }));
    menu.push(customItem(s.id, "drink"));
  }
  // ร้านอื่นในมอที่ทีมส่งรูปมา (ยังไม่มีเมนู → สั่งผ่าน "เมนูอื่น ๆ" ได้ก่อน) · cover = รูปปก/โลโก้ · banner = แบนเนอร์
  const OTHER: { id: string; name: string; tagline: string; location: string; category: StoreCategory; tone: Tone; cover: string; banner: string; asLogo?: boolean }[] = [
    { id: "st-c-delight", name: "Delight", tagline: "คาเฟ่ ขนม เครื่องดื่ม", location: "ในมหาวิทยาลัย", category: "dessert", tone: "red", cover: "delight-cover", banner: "delight-banner" },
    {
      id: "st-c-frog",
      name: "Uncle Frog (ลุงกบ)",
      tagline: "กาแฟ อาหารเช้า ข้าวจานเดียว",
      location: "อาคารเรียนรวม 5 (S11)",
      category: "rice",
      tone: "grass",
      cover: "unclefrog-cover",
      banner: "unclefrog-banner",
    },
    { id: "st-c-inthanin", name: "Inthanin", tagline: "กาแฟ ชา สมูทตี้", location: "S2", category: "drink", tone: "orange", cover: "inthanin-logo", banner: "inthanin-banner", asLogo: true },
    { id: "st-c-freshme", name: "Fresh Me", tagline: "ชานมไข่มุก ชาไทย", location: "สำนักหอสมุด (N10)", category: "drink", tone: "sun", cover: "freshme-cover", banner: "freshme-banner" },
  ];
  for (const o of OTHER) {
    stores.push({
      id: o.id,
      name: o.name,
      category: o.category,
      tagline: o.tagline,
      location: o.location,
      canteen: "campus",
      rating: 0,
      ratingCount: 0,
      etaMin: 15,
      fee: 10,
      distanceM: 400,
      isOpen: true,
      openHours: "08:00–17:00 น.",
      tone: o.tone,
      isExample: true,
      photo: `/brand/stores/${o.cover}.webp`,
      banner: `/brand/stores/${o.banner}.webp`,
      ...(o.asLogo ? { logo: `/brand/stores/${o.cover}.webp` } : {}),
    });
    menu.push(customItem(o.id, o.category));
  }
  // โลโก้ + แบนเนอร์เมนูของร้านที่ส่งไฟล์มา (public/brand/stores) · ร้านตึก N19 ที่ขึ้นเป็นแบรนด์ในหน้าแรก
  const ART: Record<string, { logo: string; banner: string }> = {
    "mh-loongnoom-square": { logo: "/brand/stores/loongnoom-logo.webp", banner: "/brand/stores/loongnoom-banner.webp" },
    "mh-actual-n19-24": { logo: "/brand/stores/pomp-logo.webp", banner: "/brand/stores/pomp-banner.webp" },
    "mh-cb1-02": { logo: "/brand/stores/peemee-logo.webp", banner: "/brand/stores/peemee-banner.webp" },
    "st-c-amz": { logo: "/brand/stores/amazon-logo.webp", banner: "" },
    "st-c-sbux": { logo: "/brand/stores/starbucks-logo.webp", banner: "" },
    "st-c-kamu": { logo: "/brand/stores/kamu-logo.webp", banner: "" },
    "mh-kfc-16": { logo: "", banner: "/brand/stores/jirapan-banner.webp" },
  };
  for (const st of stores) {
    const a = ART[st.id];
    if (!a) continue;
    if (a.banner) st.banner = a.banner;
    if (a.logo) {
      st.logo = a.logo;
      st.photo = a.logo;
    }
  }
  // ร้านจริงในศูนย์อาหาร KFC ที่ยังไม่มีในรายการนำเข้า (ยังไม่มีเมนู → สั่งผ่าน "เมนูอื่น ๆ" ได้ก่อน)
  ["ป้าอู๋", "ป้าสมจิตต์", "ครัว ส. วงศ์เสงี่ยม ฮาลาล ฟู้ดส์", "ครัวคุณอุ๊ (หาดใหญ่)"].forEach((name, k) => {
    const id = `mh-kfc-real-${k + 1}`;
    stores.push({
      id,
      name,
      category: "rice",
      tagline: "สั่งผ่าน “เมนูอื่น ๆ” ได้",
      location: AREA_PLACE.S14,
      canteen: "kfc",
      rating: 0,
      ratingCount: 0,
      etaMin: 12,
      fee: 10,
      distanceM: 200,
      isOpen: true,
      openHours: "08:00–17:00 น.",
      tone: TONES[(k + 2) % TONES.length],
      isExample: true,
    });
    menu.push(customItem(id, "rice"));
  });

  // เมนู/ราคาจริงจากป้ายร้าน (seed-brand-menus) แทนเมนูที่นำเข้ามา
  for (const id of Object.keys(BRAND_MENUS)) {
    const st = stores.find((x) => x.id === id);
    if (!st) continue;
    for (let i = menu.length - 1; i >= 0; i--) if (menu[i].storeId === id) menu.splice(i, 1);
    menu.push(...brandMenuItems(id), customItem(id, BRAND_MENUS[id].art));
    st.category = BRAND_MENUS[id].art;
    st.tagline = BRAND_MENUS[id].tagline;
    if (id === "mh-cb1-02") st.name = "ร้านพี่หมี";
  }
  applyStockPhotos(menu);
  return { stores, menu };
}
