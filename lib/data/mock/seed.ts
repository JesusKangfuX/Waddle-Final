/**
 * ข้อมูลตัวอย่างทั้งหมด (เฟส 0–5)
 *
 * TODO(คน): ร้าน เมนู ราคา ค่าหิ้ว จุดนัดรับ เบอร์ฉุกเฉิน และกฎห้องสมุด เป็นข้อมูลสมมติ
 *           ต้องแทนด้วยข้อมูลจริงจากผู้รับผิดชอบโครงงานก่อนเปิดใช้งาน (ห้ามเดา)
 */
import type { CreditEntry, Payout,
  Activity,
  AppNotification,
  Gig,
  JobPost,
  Proposal,
  Quote,
  QuoteRequest,
  Cart,
  ChatMessage,
  ChatThread,
  ListingCondition,
  Listing,
  Offer,
  ServiceRequest,
  LostFoundPost,
  Me,
  MenuItem,
  ModerationLogEntry,
  OrderRound,
  PickupPoint,
  Report,
  Review,
  Session,
  ProfileReview,
  Storefront,
  Store,
  Task,
  TaskStatus,
  UserSummary,
  WalletEntry,
  VoucherDef,
} from "@/lib/data/types";
import { createFreelanceSeed } from "@/lib/data/mock/seed-freelance";
import { createCanteenSeed } from "@/lib/data/mock/seed-canteen";
import { createVoucherSeed, type VoucherClaim, type VoucherUse } from "@/lib/data/mock/vouchers";

export type DB = {
  version: number;
  session: Session;
  me: Me;
  users: UserSummary[];
  pickupPoints: PickupPoint[];
  stores: Store[];
  menu: MenuItem[];
  rounds: OrderRound[];
  cart: Cart;
  tasks: Task[];
  listings: Listing[];
  activities: Activity[];
  lostFound: LostFoundPost[];
  threads: ChatThread[];
  messages: ChatMessage[];
  notifications: AppNotification[];
  reports: Report[];
  reviews: Review[];
  wallet: WalletEntry[];
  requests: ServiceRequest[];
  offers: Offer[];
  moderationLog: ModerationLogEntry[];
  storefronts: Storefront[];
  profileReviews: ProfileReview[];
  /** จ้างฟรีแลนซ์ */
  gigs: Gig[];
  quotes: Quote[];
  /** คำขอใบเสนอราคา (D-094) */
  quoteRequests: QuoteRequest[];
  jobPosts: JobPost[];
  proposals: Proposal[];
  /** กระเป๋า Waddle ของผู้ซื้อ: ยอดคงเหลือ + ประวัติ (D-114) */
  credit: number;
  creditLog: CreditEntry[];
  payouts: Payout[];
  favoriteStoreIds: string[];
  favoriteItemIds: string[];
  /** คูปองส่วนลด (D-120): แค็ตตาล็อก + ใบที่ฉันเก็บ + ประวัติใช้ */
  vouchers: VoucherDef[];
  voucherClaims: VoucherClaim[];
  voucherUses: VoucherUse[];
};

export const DB_VERSION = 56;
export const ME_ID = "u-me";

export function createSeed(now: number = Date.now()): DB {
  const ago = (min: number) => new Date(now - min * 60_000).toISOString();
  const ahead = (min: number) => new Date(now + min * 60_000).toISOString();
  const day = (d: number, h: number, m = 0) => {
    const t = new Date(now);
    t.setDate(t.getDate() + d);
    t.setHours(h, m, 0, 0);
    return t.toISOString();
  };
  const timeline = (status: TaskStatus, startMinAgo: number, steps: TaskStatus[]) =>
    steps.map((s, i) => ({ status: s, at: ago(startMinAgo - i * 6) })).concat(
      steps.includes(status) ? [] : [{ status, at: ago(Math.max(1, startMinAgo - steps.length * 6)) }],
    );

  const me: Me = {
    id: ME_ID,
    name: "ฟ้า",
    faculty: "คณะวิศวกรรมศาสตร์",
    year: 2,
    tone: "sky",
    rating: 4.9,
    reviewCount: 23,
    antJobsDone: 24,
    verified: true,
    joinedAt: day(-120, 9),
    bio: "ติดแล็บบ่อย ชอบข้าวแกง รับหิ้วช่วงเย็น ๆ",
    email: "fah.example@mail.kmutt.ac.th",
    phone: "08x-xxx-2468 (ตัวอย่าง)",
    requestsDone: 9,
    account: {
      type: "kmutt",
      email: "fah.example@mail.kmutt.ac.th",
      emailVerified: true,
      studentId: "66070500001",
      studentCard: "approved",
      idCard: "none",
      linked: { google: false, facebook: false },
    },
  };

  const users: UserSummary[] = [
    me,
    { id: "u-ton", avatar: "preset:goose-designer", phone: "08x-xxx-1123 (ตัวอย่าง)", name: "ต้น", faculty: "คณะสถาปัตยกรรมศาสตร์และการออกแบบ", year: 3, tone: "grass", rating: 4.8, reviewCount: 96, antJobsDone: 128, verified: true, joinedAt: day(-300, 10), bio: "เดินผ่านโรงอาหารทุกเที่ยง ฝากได้" },
    { id: "u-may", avatar: "preset:goose-writer", phone: "09x-xxx-4410 (ตัวอย่าง)", name: "เมย์", faculty: "คณะวิทยาศาสตร์ (ป.โท)", tone: "orange", rating: 4.9, reviewCount: 41, antJobsDone: 8, verified: true, joinedAt: day(-500, 13), bio: "ขายหนังสือมือสองสภาพดี" },
    { id: "u-bank", avatar: "preset:goose-tutor", phone: "06x-xxx-7788 (ตัวอย่าง)", name: "แบงก์", faculty: "คณะวิศวกรรมศาสตร์", year: 4, tone: "sun", rating: 4.6, reviewCount: 57, antJobsDone: 74, verified: true, joinedAt: day(-410, 8) },
    { id: "u-ploy", avatar: "preset:goose-pink", phone: "09x-xxx-1357 (ตัวอย่าง)", name: "พลอย", faculty: "คณะครุศาสตร์อุตสาหกรรมและเทคโนโลยี", year: 1, tone: "red", rating: 5, reviewCount: 4, antJobsDone: 0, verified: true, joinedAt: day(-30, 16) },
    { id: "u-nut", avatar: "preset:goose-tech", phone: "06x-xxx-8080 (ตัวอย่าง)", name: "นัท", faculty: "คณะเทคโนโลยีสารสนเทศ", year: 3, tone: "sky", rating: 4.7, reviewCount: 19, antJobsDone: 21, verified: true, joinedAt: day(-200, 11) },
    // ผู้ขายมือใหม่ในตลาดนักศึกษา (เพิ่งเข้าแอป ≤ 60 วัน → ขึ้น New Product)
    { id: "u-mew", avatar: "preset:goose-artist", phone: "08x-xxx-5521 (ตัวอย่าง)", name: "มิว", faculty: "คณะศิลปศาสตร์", year: 1, tone: "red", rating: 5, reviewCount: 6, antJobsDone: 0, verified: true, joinedAt: day(-12, 10), bio: "วาดสติกเกอร์ห่าน ๆ ขายเอง" },
    { id: "u-pun", avatar: "preset:goose-music", phone: "09x-xxx-3390 (ตัวอย่าง)", name: "ปั้น", faculty: "คณะพลังงานสิ่งแวดล้อมและวัสดุ", year: 2, tone: "sun", rating: 4.9, reviewCount: 18, antJobsDone: 2, verified: true, joinedAt: day(-6, 9), bio: "ชงชาไทยขวดทุกเช้า" },
    { id: "u-june", phone: "06x-xxx-7015 (ตัวอย่าง)", name: "จูน", faculty: "คณะวิทยาศาสตร์", year: 3, tone: "grass", rating: 4.8, reviewCount: 9, antJobsDone: 1, verified: true, joinedAt: day(-25, 15), bio: "ทำสมุดโน้ตทำมือ" },
    { id: "u-admin", phone: "02x-xxx-0000 (ตัวอย่าง)", name: "แอดมิน Waddle", faculty: "ทีมโครงงาน", tone: "ink", rating: 5, reviewCount: 0, antJobsDone: 0, verified: true, joinedAt: day(-365, 9) },
  ];

  const pickupPoints: PickupPoint[] = [
    { id: "pp-canteen", name: "หน้าโรงอาหารกลาง", area: "โซนกลาง", hint: "ข้างตู้น้ำดื่ม", mapX: 48, mapY: 46, isExample: true },
    { id: "pp-lecture", name: "ใต้อาคารเรียนรวม", area: "โซนเรียน", hint: "ม้านั่งหน้าลิฟต์", mapX: 30, mapY: 30, isExample: true },
    { id: "pp-library", name: "หน้าหอสมุด", area: "โซนกลาง", hint: "ใต้ต้นไม้ใหญ่", mapX: 62, mapY: 26, isExample: true },
    { id: "pp-dorm", name: "ล็อบบี้หอพักนักศึกษา", area: "โซนหอพัก", hint: "เคาน์เตอร์ รปภ.", mapX: 78, mapY: 70, isExample: true },
    { id: "pp-gate", name: "ประตูหน้ามหาวิทยาลัย", area: "ทางเข้า", hint: "ป้อม รปภ.", mapX: 14, mapY: 78, isExample: true },
    { id: "pp-gym", name: "หน้าโรงยิม", area: "โซนกีฬา", hint: "ลานจอดจักรยาน", mapX: 70, mapY: 48, isExample: true },
  ];

  const stores: Store[] = [
    { id: "st-padaeng", photo: "/food/curry-rice.jpg", name: "ข้าวแกงป้าแดง", category: "rice", tagline: "ข้าวแกง 2 อย่าง ราดจุใจ", location: "โรงอาหารกลาง", rating: 4.7, ratingCount: 212, etaMin: 15, fee: 10, distanceM: 180, isOpen: true, openHours: "07:00–14:00 น.", tone: "orange", isExample: true },
    { id: "st-boat", photo: "/food/boat-noodle.jpg", name: "ก๋วยเตี๋ยวเรือลุงหมี", category: "noodle", tagline: "น้ำตกเข้มข้น เส้นเหนียวนุ่ม", location: "โรงอาหารกลาง", rating: 4.6, ratingCount: 158, etaMin: 18, fee: 10, distanceM: 200, isOpen: true, openHours: "08:00–15:00 น.", tone: "red", isExample: true },
    { id: "st-cha", photo: "/food/stock/thaitea.webp", name: "ชาเย็นมดแดง", category: "drink", tagline: "ชาไทย นมสด ไข่มุกนุ่ม", location: "ใต้อาคารเรียนรวม", rating: 4.8, ratingCount: 320, etaMin: 10, fee: 8, distanceM: 90, isOpen: true, openHours: "08:00–18:00 น.", tone: "sun", isExample: true },
    { id: "st-salad", photo: "/food/chicken-salad.jpg", name: "สลัดบ้านสวน", category: "healthy", tagline: "ผักสดทุกเช้า น้ำสลัดทำเอง", location: "โซนหอพัก", rating: 4.5, ratingCount: 76, etaMin: 20, fee: 12, distanceM: 650, isOpen: true, openHours: "10:00–19:00 น.", tone: "grass", isExample: true },
    { id: "st-sweet", photo: "/food/mango-dessert.jpg", name: "ขนมหวานแม่มด", category: "dessert", tagline: "บิงซู เค้กกล้วยหอม", location: "หน้าหอสมุด", rating: 4.9, ratingCount: 98, etaMin: 14, fee: 10, distanceM: 320, isOpen: true, openHours: "11:00–20:00 น.", tone: "sky", isExample: true },
    {
      id: "st-ploy-cookie", photo: "/products/cookie.jpg", name: "คุกกี้บ้านพลอย", category: "dessert", tagline: "คุกกี้โฮมเมด อบสดทุกเช้า", location: "ร้านนักศึกษา · รับที่หน้าหอสมุด",
      rating: 4.9, ratingCount: 37, etaMin: 10, fee: 0, distanceM: 320, isOpen: true, openHours: "สั่งล่วงหน้าได้ถึง 20:00 น.", tone: "sun", isExample: true,
      ownerId: "u-ploy", homemade: true, preorder: true, delivery: "pickup", pickupPointId: "pp-library", allergens: "แป้งสาลี นม ไข่ ถั่ว", createdAt: day(-20, 9),
    },
    { id: "st-ping", photo: "/food/grilled-skewers.jpg", name: "ลูกชิ้นปิ้งหน้าหอ", category: "snack", tagline: "ไม้ละ 10 น้ำจิ้มสูตรเด็ด", location: "หน้าหอพัก", rating: 4.4, ratingCount: 64, etaMin: 12, fee: 8, distanceM: 700, isOpen: false, openHours: "16:00–22:00 น.", tone: "orange", isExample: true },

  ];

  const spicy = { id: "spicy", name: "ระดับความเผ็ด", required: true, max: 1, options: [{ id: "none", name: "ไม่เผ็ด", price: 0 }, { id: "mild", name: "เผ็ดน้อย", price: 0 }, { id: "hot", name: "เผ็ดมาก", price: 0 }] };
  const egg = { id: "egg", name: "ท็อปปิ้ง", required: false, max: 2, options: [{ id: "fried", name: "ไข่ดาว", price: 10 }, { id: "omelet", name: "ไข่เจียว", price: 10 }, { id: "extra", name: "เพิ่มข้าว", price: 5 }] };
  const size = { id: "size", name: "ขนาด", required: true, max: 1, options: [{ id: "reg", name: "ธรรมดา", price: 0 }, { id: "big", name: "พิเศษ", price: 10 }] };
  const sweet = { id: "sweet", name: "ความหวาน", required: true, max: 1, options: [{ id: "0", name: "ไม่หวาน", price: 0 }, { id: "50", name: "หวานน้อย", price: 0 }, { id: "100", name: "หวานปกติ", price: 0 }] };
  const pearl = { id: "pearl", name: "เพิ่ม", required: false, max: 2, options: [{ id: "pearl", name: "ไข่มุก", price: 10 }, { id: "jelly", name: "บุก", price: 10 }] };

  const menu: MenuItem[] = [
    { id: "m-1", photo: "/food/curry-rice.jpg", storeId: "st-padaeng", name: "ข้าวแกง 2 อย่าง", description: "เลือกกับข้าว 2 อย่างจากหน้าร้าน", price: 40, section: "ขายดี", art: "rice", popular: true, optionGroups: [spicy, egg] },
    { id: "m-2", photo: "/food/kaprao-egg.jpg", storeId: "st-padaeng", name: "ข้าวกะเพราหมูสับ", description: "กะเพราใบเยอะ ผัดแห้ง ๆ", price: 45, section: "ขายดี", art: "rice", popular: true, optionGroups: [spicy, egg] },
    { id: "m-3", photo: "/food/fried-rice.jpg", storeId: "st-padaeng", name: "ข้าวผัดต้มยำ", description: "หอมเครื่องต้มยำ", price: 50, section: "จานเดียว", art: "rice", optionGroups: [spicy, egg] },
    { id: "m-4", photo: "/products/rice-egg.jpg", storeId: "st-padaeng", name: "ข้าวไข่เจียวหมูสับ", description: "ไข่เจียวฟูกรอบ", price: 35, section: "จานเดียว", art: "rice", optionGroups: [egg] },
    { id: "m-5", photo: "/food/green-curry.jpg", storeId: "st-padaeng", name: "แกงเขียวหวานไก่ (ถุง)", description: "สำหรับกินกับข้าวที่ห้อง", price: 40, section: "กับข้าว", art: "rice", soldOut: true, optionGroups: [] },
    { id: "m-6", photo: "/food/boat-noodle.jpg", storeId: "st-boat", name: "ก๋วยเตี๋ยวเรือหมู", description: "น้ำตก เส้นเล็ก", price: 45, section: "ขายดี", art: "noodle", popular: true, optionGroups: [size, spicy] },
    { id: "m-7", photo: "/food/beef-soup.jpg", storeId: "st-boat", name: "เกาเหลาเนื้อ", description: "ไม่มีเส้น เนื้อเปื่อย", price: 55, section: "เมนูอื่น", art: "noodle", optionGroups: [size] },
    { id: "m-8", photo: "/food/stock/thaitea.webp", storeId: "st-cha", name: "ชาไทยเย็น", description: "ชาเข้ม นมสด", price: 30, section: "ขายดี", art: "drink", popular: true, optionGroups: [sweet, pearl] },
    { id: "m-9", photo: "/food/green-tea.jpg", storeId: "st-cha", name: "ชาเขียวมะลิ", description: "หอมมะลิ สดชื่น", price: 30, section: "ชา", art: "drink", optionGroups: [sweet, pearl] },
    { id: "m-10", photo: "/food/iced-cocoa.jpg", storeId: "st-cha", name: "โกโก้เย็น", description: "โกโก้เข้มข้น", price: 35, section: "อื่น ๆ", art: "drink", optionGroups: [sweet] },
    { id: "m-11", photo: "/food/chicken-salad.jpg", storeId: "st-salad", name: "สลัดอกไก่", description: "อกไก่ย่าง น้ำสลัดงา", price: 69, section: "ขายดี", art: "healthy", popular: true, optionGroups: [] },
    { id: "m-12", photo: "/food/yogurt-parfait.jpg", storeId: "st-salad", name: "โยเกิร์ตผลไม้", description: "กราโนล่าโฮมเมด", price: 49, section: "ของว่าง", art: "healthy", optionGroups: [] },
    { id: "m-13", photo: "/food/mango-dessert.jpg", storeId: "st-sweet", name: "บิงซูมะม่วง", description: "น้ำแข็งไสนม มะม่วงสด", price: 79, section: "ขายดี", art: "dessert", popular: true, optionGroups: [] },
    { id: "m-14", photo: "/products/banana-cake.jpg", storeId: "st-sweet", name: "เค้กกล้วยหอม", description: "ชิ้นใหญ่ นุ่มชุ่ม", price: 35, section: "เค้ก", art: "dessert", optionGroups: [] },
    { id: "m-ck1", photo: "/products/cookie.jpg", pic: "cookie", soldCount: 142, createdAt: day(-18, 9), storeId: "st-ploy-cookie", name: "คุกกี้ช็อกชิป (กล่อง 6 ชิ้น)", description: "ช็อกชิปเยอะ ขอบกรอบ กลางนุ่ม", price: 59, section: "คุกกี้", art: "dessert", popular: true, optionGroups: [], stock: 12, allergens: "แป้งสาลี นม ไข่" },
    { id: "m-ck2", photo: "/products/brownie.jpg", pic: "brownie", soldCount: 97, createdAt: day(-9, 9), storeId: "st-ploy-cookie", name: "บราวนี่หนึบ", description: "ช็อกโกแลตเข้มข้น ชิ้นใหญ่", price: 45, section: "บราวนี่", art: "dessert", optionGroups: [], stock: 8, allergens: "แป้งสาลี นม ไข่ ถั่ว" },
    { id: "m-ck3", photo: "/products/butter-cookie.jpg", pic: "butter-cookie", soldCount: 40, createdAt: day(-3, 9), storeId: "st-ploy-cookie", name: "คุกกี้เนยสด (กล่อง 6 ชิ้น)", description: "หอมเนย ละลายในปาก", price: 55, section: "คุกกี้", art: "dessert", optionGroups: [], stock: 0, allergens: "แป้งสาลี นม ไข่" },
    { id: "m-15", photo: "/food/grilled-skewers.jpg", storeId: "st-ping", name: "ลูกชิ้นปิ้ง 5 ไม้", description: "หมู/เนื้อ คละได้", price: 50, section: "ขายดี", art: "snack", popular: true, optionGroups: [spicy] },

  ];

  // ร้านในโรงอาหารหอหญิง · หอชาย · ร้านอื่นในมอ (D-088 · D-090)
  const canteen = createCanteenSeed();
  stores.push(...canteen.stores);
  menu.push(...canteen.menu);

  const rounds: OrderRound[] = [
    { id: "r-1", storeId: "mh-female-dorm-05", antId: "u-ton", departAt: ahead(20), slotsLeft: 3, pickupPointId: "pp-lecture", feeShare: 5 },
    { id: "r-2", storeId: "mh-female-dorm-09", antId: "u-bank", departAt: ahead(35), slotsLeft: 2, pickupPointId: "pp-library", feeShare: 4 },
  ];

  const tasks: Task[] = [
    {
      id: "t-1001", kind: "food", title: "ข้าวแกงป้าแดง", status: "in_progress", createdAt: ago(26), requesterId: ME_ID, antId: "u-ton", storeId: "st-padaeng",
      pickup: { label: "ข้าวแกงป้าแดง · โรงอาหารกลาง" }, dropoff: { label: "ใต้อาคารเรียนรวม", pointId: "pp-lecture", privateDetail: "ม้านั่งหน้าลิฟต์ ฝั่งซ้าย" },
      items: [{ name: "ข้าวกะเพราหมูสับ", qty: 1, price: 55, detail: "เผ็ดน้อย · ไข่ดาว" }, { name: "ข้าวแกง 2 อย่าง", qty: 1, price: 40, detail: "ไม่เผ็ด" }],
      itemsTotal: 95, fee: 10, total: 105, contactPhone: "08x-xxx-2468 (ตัวอย่าง)", etaMin: 8,
      timeline: timeline("in_progress", 26, ["open", "awaiting_payment", "paid", "in_progress"]), threadId: "th-1",
    },
    {
      id: "t-1002", kind: "parcel", title: "ส่งชีทเลกเชอร์", status: "open", createdAt: ago(6), expiresAt: ahead(24), requesterId: ME_ID,
      pickup: { label: "ใต้อาคารเรียนรวม", pointId: "pp-lecture" }, dropoff: { label: "ล็อบบี้หอพักนักศึกษา", pointId: "pp-dorm", privateDetail: "ห้อง 512 (ตัวอย่าง)" },
      items: [{ name: "ซองเอกสาร A4", qty: 1, price: 0 }], itemsTotal: 0, fee: 0, total: 0, openPrice: true, suggestedFee: 15, contactPhone: "08x-xxx-2468 (ตัวอย่าง)",
      parcel: { mode: "send", size: "S", fragile: false }, timeline: timeline("open", 6, ["open"]),
    },
    // ตัวอย่างเดโมครบทุกขั้นของคนฝาก: รอจ่าย · จ่ายแล้ว · ได้รับของแล้วรอรีวิว
    {
      id: "t-1008", kind: "food", title: "ก๋วยเตี๋ยวเรือลุงหมี", status: "awaiting_payment", createdAt: ago(14), requesterId: ME_ID, antId: "u-bank", storeId: "st-boat",
      pickup: { label: "ก๋วยเตี๋ยวเรือลุงหมี · โรงอาหารกลาง" }, dropoff: { label: "หน้าหอสมุด", pointId: "pp-library" },
      items: [{ name: "ก๋วยเตี๋ยวเรือหมู", qty: 2, price: 40 }], itemsTotal: 80, fee: 10, total: 90, contactPhone: "08x-xxx-2468 (ตัวอย่าง)",
      timeline: timeline("awaiting_payment", 14, ["open", "awaiting_payment"]),
    },
    {
      id: "t-1009", kind: "parcel", title: "รับพัสดุที่ป้อม รปภ.", status: "paid", createdAt: ago(20), requesterId: ME_ID, antId: "u-ton",
      pickup: { label: "ป้อม รปภ. หน้ามหาวิทยาลัย" }, dropoff: { label: "ล็อบบี้หอพักนักศึกษา", pointId: "pp-dorm", privateDetail: "ห้อง 512 (ตัวอย่าง)" },
      items: [{ name: "พัสดุ 1 กล่อง", qty: 1, price: 0 }], itemsTotal: 0, fee: 20, total: 20, contactPhone: "08x-xxx-2468 (ตัวอย่าง)",
      parcel: { mode: "pickup", size: "M", fragile: false }, timeline: timeline("paid", 20, ["open", "awaiting_payment", "paid"]),
    },
    {
      id: "t-1010", kind: "gift", title: "ฝากช็อกโกแลตให้เพื่อน", status: "released", createdAt: ago(60 * 5), requesterId: ME_ID, antId: "u-ton", storeId: "st-sweet",
      pickup: { label: "ขนมหวานแม่มด · หน้าหอสมุด" }, dropoff: { label: "หน้าโรงยิม", pointId: "pp-gym" },
      items: [{ name: "บราวนี่", qty: 2, price: 35 }], itemsTotal: 70, fee: 20, total: 90, handoffPhoto: "demo-photo", contactPhone: "08x-xxx-2468 (ตัวอย่าง)",
      gift: { recipientName: "มุก", message: "ขอบคุณที่ช่วยนะ", source: "buy" },
      timeline: timeline("released", 60 * 5, ["open", "awaiting_payment", "paid", "in_progress", "delivered", "released"]),
    },
    {
      id: "t-1007", kind: "parcel", title: "ส่งหนังสือคืนหอสมุด", status: "expired", createdAt: ago(60 * 30), expiresAt: ago(60 * 30 - 30), requesterId: ME_ID,
      pickup: { label: "ล็อบบี้หอพักนักศึกษา", pointId: "pp-dorm" }, dropoff: { label: "หน้าหอสมุด", pointId: "pp-library" },
      items: [{ name: "หนังสือ 2 เล่ม", qty: 1, price: 0 }], itemsTotal: 0, fee: 20, total: 20, contactPhone: "08x-xxx-2468 (ตัวอย่าง)",
      parcel: { mode: "send", size: "M", fragile: false }, timeline: timeline("expired", 60 * 30, ["open"]),
      closedReason: "ไม่มีคนรับงานภายในเวลาที่กำหนด งานปิดอัตโนมัติ",
    },
    {
      id: "t-1005", kind: "gift", title: "ฝากเค้กวันเกิดให้พลอย", status: "delivered", createdAt: ago(90), requesterId: ME_ID, antId: "u-bank", storeId: "st-sweet",
      pickup: { label: "ขนมหวานแม่มด · หน้าหอสมุด" }, dropoff: { label: "หน้าโรงยิม", pointId: "pp-gym" },
      items: [{ name: "เค้กกล้วยหอม", qty: 2, price: 35 }], itemsTotal: 70, fee: 20, total: 90, handoffPhoto: "demo-photo",
      contactPhone: "08x-xxx-2468 (ตัวอย่าง)", gift: { recipientName: "พลอย", message: "สุขสันต์วันเกิดนะ!", source: "buy" },
      timeline: timeline("delivered", 90, ["open", "awaiting_payment", "paid", "in_progress", "delivered"]), threadId: "th-3",
    },
    {
      id: "t-1006", kind: "market", title: "เครื่องคิดเลขวิทยาศาสตร์", status: "disputed", createdAt: ago(60 * 26), requesterId: ME_ID, antId: "u-bank", listingId: "l-2",
      pickup: { label: "หน้าหอสมุด", pointId: "pp-library" }, dropoff: { label: "ใต้อาคารเรียนรวม", pointId: "pp-lecture" },
      items: [{ name: "เครื่องคิดเลขวิทยาศาสตร์", qty: 1, price: 350 }], itemsTotal: 350, fee: 15, total: 365, handoffPhoto: "demo-photo",
      contactPhone: "08x-xxx-2468 (ตัวอย่าง)",
      timeline: timeline("disputed", 60 * 26, ["open", "awaiting_payment", "paid", "in_progress", "delivered"]),
      dispute: { reason: "wrong_item", detail: "ได้รุ่นที่ไม่ตรงกับในประกาศ หน้าจอมีรอยร้าว", openedAt: ago(60 * 25), openedBy: ME_ID },
    },
    {
      id: "t-1003", kind: "laundry", title: "ซักผ้า เครื่อง 9 กก. × 2", status: "released", createdAt: ago(60 * 50), requesterId: ME_ID, antId: "u-ton",
      pickup: { label: "ล็อบบี้หอพักนักศึกษา", pointId: "pp-dorm" }, dropoff: { label: "ล็อบบี้หอพักนักศึกษา", pointId: "pp-dorm" },
      items: [{ name: "เครื่อง 9 กก. · ซัก ฿40 + อบ ฿40 + น้ำยา ฿10", qty: 2, price: 90 }], itemsTotal: 180, fee: 20, total: 200, handoffPhoto: "demo-photo", contactPhone: "08x-xxx-2468 (ตัวอย่าง)",
      laundry: { loads: [{ kg: 9, qty: 2 }], service: "wash_dry", detergent: "shop", returnBy: ago(60 * 30) },
      timeline: timeline("released", 60 * 50, ["open", "awaiting_payment", "paid", "in_progress", "delivered", "released"]),
      review: { id: "rv-1", taskId: "t-1003", fromId: ME_ID, toId: "u-ton", rating: 5, comment: "พับผ้าเรียบร้อยมาก ขอบคุณค่ะ", at: ago(60 * 29) },
    },
    {
      id: "t-1004", kind: "library", title: "จองที่นั่งห้องสมุด", status: "cancelled", createdAt: ago(60 * 70), requesterId: ME_ID,
      pickup: { label: "หอสมุด" }, dropoff: { label: "หน้าหอสมุด", pointId: "pp-library" },
      items: [], itemsTotal: 0, fee: 15, total: 15, contactPhone: "08x-xxx-2468 (ตัวอย่าง)",
      library: { date: day(-3, 0), startTime: "13:00", holdMinutes: 30, seats: 2, zone: "โซนอ่านเงียบ" },
      timeline: timeline("cancelled", 60 * 70, ["open"]), closedReason: "คนฝากยกเลิกก่อนมีคนรับงาน",
    },
    // งานเปิดให้คนรับ (ของคนอื่น)
    {
      id: "t-2001", kind: "food", title: "ก๋วยเตี๋ยวเรือลุงหมี", status: "open", createdAt: ago(4), expiresAt: ahead(16), requesterId: "u-ploy", storeId: "st-boat",
      pickup: { label: "ก๋วยเตี๋ยวเรือลุงหมี · โรงอาหารกลาง" }, dropoff: { label: "หน้าหอสมุด", pointId: "pp-library", privateDetail: "โต๊ะหน้าประตูกระจก" },
      items: [{ name: "ก๋วยเตี๋ยวเรือหมู", qty: 2, price: 45, detail: "ธรรมดา · เผ็ดน้อย" }], itemsTotal: 90, fee: 15, total: 105, contactPhone: "09x-xxx-1357 (ตัวอย่าง)",
      timeline: timeline("open", 4, ["open"]),
    },
    {
      id: "t-2002", kind: "parcel", title: "พัสดุจากป้อม รปภ.", status: "open", createdAt: ago(9), expiresAt: ahead(21), requesterId: "u-nut",
      pickup: { label: "ประตูหน้ามหาวิทยาลัย", pointId: "pp-gate" }, dropoff: { label: "ล็อบบี้หอพักนักศึกษา", pointId: "pp-dorm", privateDetail: "ห้อง 304 (ตัวอย่าง)" },
      items: [{ name: "กล่องพัสดุขนาดกลาง", qty: 1, price: 0 }], itemsTotal: 0, fee: 0, total: 0, openPrice: true, suggestedFee: 20, contactPhone: "06x-xxx-8080 (ตัวอย่าง)",
      parcel: { mode: "pickup", size: "M", fragile: false, labelName: "ณัฐ ใจดี (ตัวอย่าง)", tracking: "…4821", carrier: "Flash Express" }, timeline: timeline("open", 9, ["open"]),
    },
    {
      id: "t-2003", kind: "laundry", title: "ซักผ้า เครื่อง 9 กก. × 1 (พับให้ด้วย)", status: "open", createdAt: ago(15), expiresAt: ahead(45), requesterId: "u-may",
      pickup: { label: "ล็อบบี้หอพักนักศึกษา", pointId: "pp-dorm" }, dropoff: { label: "ล็อบบี้หอพักนักศึกษา", pointId: "pp-dorm" },
      items: [{ name: "เครื่อง 9 กก. · ซัก ฿40 + อบ ฿40 + น้ำยา ฿10 + พับ ฿20", qty: 1, price: 110 }], itemsTotal: 110, fee: 20, total: 130, contactPhone: "08x-xxx-7777 (ตัวอย่าง)",
      laundry: { loads: [{ kg: 9, qty: 1 }], service: "wash_dry_fold", detergent: "shop", returnBy: ahead(60 * 20) }, timeline: timeline("open", 15, ["open"]),
    },
    // งานฝากอื่น ๆ: คนฝากตั้งค่าจ้างเอง ใครว่างก็กดรับได้ (ไม่ต้องเสนอราคา)
    {
      id: "t-2004", kind: "custom", title: "หาคนช่วยถ่ายรูปวันรับปริญญาพี่สาว (2 ชม.)", status: "open", createdAt: ago(6), expiresAt: ahead(60 * 24 * 3), requesterId: ME_ID,
      pickup: { label: "ประตูหน้ามหาวิทยาลัย", pointId: "pp-gate" }, dropoff: { label: "ประตูหน้ามหาวิทยาลัย", pointId: "pp-gate" },
      items: [{ name: "หาคนช่วยถ่ายรูปวันรับปริญญาพี่สาว (2 ชม.)", qty: 1, price: 0, detail: "อื่น ๆ" }], itemsTotal: 0, fee: 300, total: 300, contactPhone: me.phone,
      note: "ใช้มือถือของเราเองก็ได้ ช่วงเช้าวันเสาร์ หน้าหอประชุม", timeline: timeline("open", 6, ["open"]),
    },
    {
      id: "t-2005", kind: "custom", requestCategory: "print", title: "ปริ้นสไลด์ 20 หน้า (สี) เย็บมุม", status: "open", createdAt: ago(8), expiresAt: ahead(60 * 6), requesterId: "u-ploy",
      pickup: { label: "ร้านถ่ายเอกสารหน้ามอ" }, dropoff: { label: "ใต้อาคารเรียนรวม", pointId: "pp-lecture" },
      items: [{ name: "ปริ้นสไลด์ 20 หน้า (สี) เย็บมุม", qty: 1, price: 60, detail: "ฝากปริ้นงาน · ค่าปริ้นโดยประมาณ" }], itemsTotal: 60, fee: 25, total: 85, contactPhone: "09x-xxx-1357 (ตัวอย่าง)",
      note: "ไฟล์ส่งในแชทหลังรับงาน ปริ้นร้านถ่ายเอกสารหน้ามอได้เลย", timeline: timeline("open", 8, ["open"]),
      print: { pages: 20, perSheet: 1, copies: 1, color: true, duplex: false, binding: "staple" },
    },
    {
      id: "t-2006", kind: "custom", requestCategory: "carry", title: "ช่วยยกกล่องหนังสือ 2 กล่อง ไปลานจอดรถ", status: "open", createdAt: ago(3), expiresAt: ahead(27), requesterId: "u-may",
      pickup: { label: "หน้าหอสมุด", pointId: "pp-library" }, dropoff: { label: "ลานจอดรถหลังหอสมุด" },
      items: [{ name: "ช่วยยกกล่องหนังสือ 2 กล่อง ไปลานจอดรถ", qty: 1, price: 0, detail: "ช่วยยกของ" }], itemsTotal: 0, fee: 40, total: 40, contactPhone: "09x-xxx-4410 (ตัวอย่าง)",
      note: "กล่องละประมาณ 5 กก. จากหน้าหอสมุดไปลานจอดรถ ใช้เวลาไม่เกิน 10 นาที", timeline: timeline("open", 3, ["open"]),
    },
    {
      id: "t-2007", kind: "custom", requestCategory: "queue", title: "ต่อคิวรับเอกสารที่กองทะเบียนแทนช่วงบ่ายโมง", status: "open", createdAt: ago(14), expiresAt: ahead(60 * 3), requesterId: "u-nut",
      pickup: { label: "กองทะเบียน อาคารสำนักงานอธิการบดี" }, dropoff: { label: "หน้าหอสมุด", pointId: "pp-library" },
      items: [{ name: "ต่อคิวรับเอกสารที่กองทะเบียนแทนช่วงบ่ายโมง", qty: 1, price: 0, detail: "ต่อคิวแทน" }], itemsTotal: 0, fee: 50, total: 50, contactPhone: "06x-xxx-8080 (ตัวอย่าง)",
      note: "แค่ต่อคิวให้ พอใกล้ถึงคิวทักมา เดี๋ยวเดินไปยื่นเอง (ใช้บัตรนักศึกษาตัวเอง)", timeline: timeline("open", 14, ["open"]),
    },
    // งานที่ฉันรับเป็นคนรับงาน
    {
      id: "t-3001", kind: "food", title: "ชาเย็นมดแดง", status: "paid", createdAt: ago(12), requesterId: "u-nut", antId: ME_ID, storeId: "st-cha",
      pickup: { label: "ชาเย็นมดแดง · ใต้อาคารเรียนรวม" }, dropoff: { label: "หน้าโรงยิม", pointId: "pp-gym", privateDetail: "ลานจอดจักรยาน แถวที่ 2" },
      items: [{ name: "ชาไทยเย็น", qty: 2, price: 40, detail: "หวานน้อย · ไข่มุก" }], itemsTotal: 80, fee: 8, total: 88, contactPhone: "06x-xxx-8080 (ตัวอย่าง)",
      timeline: timeline("paid", 12, ["open", "awaiting_payment", "paid"]), threadId: "th-4",
    },
  ];

  const listing = (
    id: string, sellerId: string, title: string, price: number, condition: ListingCondition, category: Listing["category"],
    description: string, pickupPointId: string, tone: Listing["tone"], minAgo: number, status: Listing["status"] = "available",
  ): Listing => ({ id, sellerId, title, price, condition, category, description, pickupPointId, tone, createdAt: ago(minAgo), status, isExample: true });

  const listings: Listing[] = [
    { ...listing("l-1", "u-may", "หนังสือแคลคูลัส 1 (มือสอง)", 180, "good", "book", "มีไฮไลต์บางหน้า ไม่มีขาด เหมาะกับปี 1", "pp-library", "sky", 40), photo: "/products/books.jpg" },
    { ...listing("l-2", "u-nut", "เครื่องคิดเลขวิทยาศาสตร์", 350, "like_new", "electronics", "ใช้สอบไปเทอมเดียว มีฝาครอบ", "pp-lecture", "grass", 200, "sold"), photo: "/products/calculator.jpg" },
    listing("l-3", "u-bank", "พัดลมตั้งโต๊ะ 12 นิ้ว", 250, "good", "dorm", "ลมแรง เสียงเบา ย้ายหอเลยขาย", "pp-dorm", "orange", 300),
    { ...listing("l-4", "u-ploy", "เสื้อช็อปไซซ์ M", 150, "like_new", "fashion", "ใส่ 2 ครั้ง ซักรีดแล้ว", "pp-gym", "sun", 600), photo: "/products/tshirt.jpg" },
    { ...listing("l-5", "u-ton", "ไม้แบดมินตัน + ลูก 3 ลูก", 400, "good", "sport", "ไม้ขึ้นเอ็นใหม่ ลูกขนไก่", "pp-gym", "red", 900), photo: "/products/badminton.jpg" },
    listing(
      "l-6", ME_ID, "กล่องเก็บของพับได้ 2 ใบ", 90, "new", "dorm", "ยังไม่แกะซีล ซื้อเกิน", "pp-dorm", "sky", 1500, "reserved",
    ),
    // ตลาดนักศึกษา: ของกิน ขนม เครื่องดื่ม สติกเกอร์ เครื่องเขียน งานแฮนด์เมด (ตัวอย่าง)
    { ...listing("l-7", "u-mew", "สติกเกอร์ห่านมดหิ้ว ชุด 6 ดวง", 39, "new", "sticker", "กันน้ำ ไดคัทรอบตัว ติดโน้ตบุ๊ก/กระบอกน้ำได้", "pp-lecture", "sun", 60 * 30), soldCount: 54 },
    { ...listing("l-8", "u-mew", "พวงกุญแจไหมพรมรูปส้ม", 59, "new", "craft", "ถักเองทีละชิ้น สีส้มสดใส ขนาด 5 ซม.", "pp-library", "orange", 60 * 8), soldCount: 12 },
    { ...listing("l-9", "u-pun", "ชาไทยบ้านปั้น ขวด 350 มล.", 35, "new", "drink", "ชงสดทุกเช้า หวานน้อยได้ บอกในแชท", "pp-canteen", "orange", 60 * 20), soldCount: 88, art: "drink", photo: "/food/stock/thaitea.webp" },
    { ...listing("l-10", "u-pun", "น้ำอัญชันมะนาว", 30, "new", "drink", "สีม่วงสวย เปรี้ยวหวานสดชื่น ใส่น้ำแข็งแยก", "pp-canteen", "sky", 60 * 3), soldCount: 20, art: "drink", photo: "/food/stock/pea.webp" },
    { ...listing("l-11", "u-june", "สมุดโน้ตลายตาราง A5 ทำมือ", 45, "new", "stationery", "กระดาษ 100 แกรม 80 แผ่น เย็บกี่ ปกผ้าแคนวาส", "pp-library", "grass", 60 * 26), soldCount: 15, pic: "notebook", photo: "/products/notebook.jpg" },
    { ...listing("l-12", "u-june", "สติกเกอร์ไดคัทเกียร์วิศวะ", 25, "new", "sticker", "สีสด กันน้ำ ขนาด 6 ซม.", "pp-lecture", "red", 60 * 5), soldCount: 31, pic: "gear-sticker", photo: "/products/sticker-sheet.jpg" },
    { ...listing("l-13", "u-ton", "ข้าวกล่องกะเพราไก่ไข่ดาว (สั่งล่วงหน้า)", 45, "new", "food", "ทำเช้า ส่งเที่ยง สั่งก่อน 10 โมง รับที่โรงอาหาร", "pp-canteen", "orange", 60 * 24 * 10), soldCount: 130, art: "rice", photo: "/products/rice-egg.jpg" },
    { ...listing("l-14", "u-bank", "ขนมปังกรอบเนยน้ำตาล", 25, "new", "snack", "อบใหม่ทุกวัน กรอบหอมเนย ถุงละ 10 ชิ้น", "pp-gym", "sun", 60 * 24 * 4), soldCount: 76, art: "snack", pic: "toast", photo: "/food/stock/toast.webp" },
    { ...listing("l-15", "u-may", "แซนด์วิชทูน่า", 35, "new", "food", "ขนมปังโฮลวีต ทูน่า ผักสด ทำสดทุกเช้า", "pp-library", "grass", 60 * 24 * 6), soldCount: 64, art: "healthy", pic: "sandwich", photo: "/products/sandwich.jpg" },
    { ...listing("l-16", "u-ploy", "เค้กกล้วยหอมชิ้นใหญ่", 30, "new", "snack", "หอมกล้วย นุ่มชุ่ม ไม่ใส่สารกันบูด", "pp-library", "sky", 60 * 9), soldCount: 23, art: "dessert", photo: "/products/banana-cake.jpg" },
  ];

  const activities: Activity[] = [
    { id: "a-1", hostId: "u-ton", title: "ค่ายอาสาสร้างฝายชะลอน้ำ", category: "camp", startAt: day(9, 7), place: "จ.ราชบุรี (เดินทางรถมหาวิทยาลัย)", capacity: 30, participantIds: ["u-ploy", "u-nut", "u-bank"], description: "ค่ายอาสา 2 วัน 1 คืน ฝึกทำฝาย ปลูกป่า มีพี่เลี้ยงดูแล ไม่มีค่าใช้จ่าย", isExample: true },
    { id: "a-2", hostId: "u-nut", title: "หาเพื่อนร่วมทีม Hackathon", category: "competition", startAt: day(14, 9), place: "ออนไลน์ + ห้องประชุมอาคารเรียนรวม", capacity: 4, participantIds: ["u-nut", ME_ID], description: "ขาด designer 1 คน และ backend 1 คน หัวข้อเมืองอัจฉริยะ", isExample: true },
    { id: "a-3", hostId: "u-bank", title: "ฟุตซอลหลังเลิกเรียน", category: "sport", startAt: day(2, 17, 30), place: "สนามฟุตซอลในร่ม", capacity: 10, participantIds: ["u-bank", "u-ton", "u-nut", "u-ploy", "u-may", "u-admin", "u-x1", "u-x2", "u-x3", "u-x4"], description: "เล่นชิล ๆ ทุกระดับ ใส่รองเท้าพื้นยาง", isExample: true },
    { id: "a-4", hostId: "u-ploy", title: "วิ่งรอบมหาลัยตอนเช้า", category: "exercise", startAt: day(1, 6, 30), place: "หน้าโรงยิม", capacity: 15, participantIds: ["u-ploy"], description: "วิ่งเบา ๆ 3 กม. แล้วไปกินข้าวเช้าด้วยกัน", isExample: true },
    { id: "a-5", hostId: "u-may", title: "บัดดี้อ่านหนังสือสอบไฟนอล", category: "study_buddy", startAt: day(3, 18), place: "หอสมุด ชั้น 3 โซนกลุ่ม", capacity: 6, participantIds: ["u-may", "u-ton"], description: "ต่างคนต่างอ่าน ช่วยกันตั้งใจ ไม่ลอกการบ้าน ไม่แชร์ข้อสอบ", isExample: true },
  ];

  const lostFound: LostFoundPost[] = [
    { id: "lf-1", type: "lost", title: "บัตรนักศึกษา ชื่อ นัท", description: "น่าจะทำหล่นแถวโรงอาหารช่วงเที่ยง", place: "โรงอาหารกลาง", at: ago(180), posterId: "u-nut", valuable: true, category: "card", status: "open", isExample: true },
    { id: "lf-2", type: "found", title: "กระบอกน้ำสีฟ้า", description: "มีสติกเกอร์แมวติดอยู่ ฝากไว้ที่เคาน์เตอร์หอสมุด", place: "หอสมุด ชั้น 2", at: ago(300), posterId: "u-may", valuable: false, category: "bottle", status: "open", isExample: true },
    { id: "lf-3", type: "lost", title: "หูฟังไร้สาย กล่องขาว", description: "ลืมไว้ในห้องเรียนรวม 301", place: "อาคารเรียนรวม", at: ago(60 * 20), posterId: "u-ploy", valuable: true, category: "electronics", status: "open", isExample: true },
    { id: "lf-4", type: "found", title: "พวงกุญแจรูปห่าน", description: "เจอที่ลานจอดจักรยาน", place: "หน้าโรงยิม", at: ago(60 * 5), posterId: "u-ton", valuable: false, category: "key", status: "open", isExample: true },
    { id: "lf-5", type: "found", title: "หนังสือฟิสิกส์ 1", description: "มีชื่อเขียนหน้าปก ส่งคืนเจ้าของแล้ว", place: "ใต้อาคารเรียนรวม", at: ago(60 * 48), posterId: "u-bank", valuable: false, category: "book", status: "resolved", isExample: true },
  ];

  const threads: ChatThread[] = [
    { id: "th-1", taskId: "t-1001", title: "ข้าวแกงป้าแดง", participantIds: [ME_ID, "u-ton"], lastMessage: "ต่อคิวอยู่ อีก 5 นาทีได้ครับ", lastAt: ago(3), unread: 1 },
    { id: "th-4", taskId: "t-3001", title: "ชาเย็นมดแดง (งานที่รับ)", participantIds: [ME_ID, "u-nut"], lastMessage: "ขอหวานน้อยจริง ๆ นะ", lastAt: ago(10), unread: 1 },
    { id: "th-2", listingId: "l-1", title: "หนังสือแคลคูลัส 1 (มือสอง)", participantIds: [ME_ID, "u-may"], lastMessage: "พรุ่งนี้บ่ายสองที่หน้าหอสมุดได้ไหมคะ", lastAt: ago(55), unread: 0 },
    { id: "th-3", taskId: "t-1005", title: "ฝากเค้กวันเกิดให้พลอย", participantIds: [ME_ID, "u-bank"], lastMessage: "ส่งให้พลอยเรียบร้อยครับ 🎂", lastAt: ago(70), unread: 0 },
  ];

  const messages: ChatMessage[] = [
    { id: "msg-1", threadId: "th-1", senderId: "system", text: "ต้น รับงานแล้ว · คุยกันได้เฉพาะเรื่องงานนี้", at: ago(20) },
    { id: "msg-2", threadId: "th-1", senderId: ME_ID, text: "กะเพราขอเผ็ดน้อยนะคะ", at: ago(18) },
    { id: "msg-3", threadId: "th-1", senderId: "u-ton", text: "ได้ครับ ไข่ดาวไม่สุกใช่ไหม", at: ago(16) },
    { id: "msg-4", threadId: "th-1", senderId: ME_ID, text: "ใช่ค่ะ ขอบคุณมาก", at: ago(15) },
    { id: "msg-5a", threadId: "th-1", senderId: "u-ton", text: "ถึงร้านแล้วครับ คิวยาวนิดนึง", at: ago(5) },
    { id: "msg-5b", threadId: "th-1", senderId: "u-ton", text: "กะเพราหมดไข่ดาวพอดี เปลี่ยนเป็นไข่เจียวได้ไหมครับ", at: ago(4) },
    { id: "msg-5", threadId: "th-1", senderId: "u-ton", text: "ต่อคิวอยู่ อีก 5 นาทีได้ครับ", at: ago(3) },
    { id: "msg-6", threadId: "th-2", senderId: ME_ID, text: "สนใจหนังสือแคลคูลัสค่ะ ยังอยู่ไหม", at: ago(80) },
    { id: "msg-7", threadId: "th-2", senderId: "u-may", text: "พรุ่งนี้บ่ายสองที่หน้าหอสมุดได้ไหมคะ", at: ago(55) },
    { id: "msg-8", threadId: "th-3", senderId: "system", text: "แบงก์ ส่งมอบแล้ว พร้อมรูปยืนยัน", at: ago(72) },
    { id: "msg-9", threadId: "th-3", senderId: "u-bank", text: "ส่งให้พลอยเรียบร้อยครับ 🎂", at: ago(70) },
    { id: "msg-10", threadId: "th-4", senderId: "system", text: "คุณรับงานนี้แล้ว · ไปรับของที่ร้านได้เลย", at: ago(11) },
    { id: "msg-11", threadId: "th-4", senderId: "u-nut", text: "ขอหวานน้อยจริง ๆ นะ", at: ago(10) },
  ];

  const notifications: AppNotification[] = [
    { id: "n-1", kind: "task", title: "มีคนรับงานแล้ว", body: "ต้นกำลังต่อคิวที่ข้าวแกงป้าแดง", at: ago(8), read: false, href: "/tasks/t-1001" },
    { id: "n-2", kind: "chat", title: "ข้อความใหม่จากต้น", body: "ต่อคิวอยู่ อีก 5 นาทีได้ครับ", at: ago(3), read: false, href: "/chat/th-1" },
    { id: "n-3", kind: "task", title: "ส่งมอบแล้ว รอปล่อยเงิน", body: "ฝากเค้กวันเกิดให้พลอย — ตรวจรูปแล้วกดยืนยัน", at: ago(70), read: false, href: "/tasks/t-1005" },
    { id: "n-4", kind: "activity", title: "มีคนเข้าร่วม Hackathon เพิ่ม", body: "ทีมของคุณเหลืออีก 2 ที่", at: ago(60 * 5), read: true, href: "/activities/a-2" },
    { id: "n-5", kind: "market", title: "มีคนสนใจกล่องเก็บของ", body: "จองไว้แล้ว นัดรับที่ล็อบบี้หอพัก", at: ago(60 * 9), read: true, href: "/market/l-6" },
    { id: "n-6", kind: "system", title: "ยินดีต้อนรับสู่ Waddle", body: "โครงงานรายวิชา · ทุกการชำระเงินเป็น DEMO", at: ago(60 * 24 * 3), read: true, href: "/safety" },
  ];

  const reports: Report[] = [
    { id: "rp-1", reporterId: "u-ploy", target: { type: "listing", id: "l-3" }, reason: "scam", detail: "รูปไม่ตรงกับของจริง", at: ago(60 * 6), status: "open" },
    { id: "rp-2", reporterId: "u-may", target: { type: "user", id: "u-x9" }, reason: "academic_dishonesty", detail: "ขอให้ช่วยทำการบ้านแลกเงินในแชท", at: ago(60 * 30), status: "reviewing" },
  ];

  const reviews: Review[] = [
    { id: "rv-1", taskId: "t-1003", fromId: ME_ID, toId: "u-ton", rating: 5, comment: "พับผ้าเรียบร้อยมาก ขอบคุณค่ะ", at: ago(60 * 29) },
    { id: "rv-2", taskId: "t-x1", fromId: "u-ploy", toId: "u-ton", rating: 5, comment: "มาเร็วมาก ใจดี", at: ago(60 * 80) },
    { id: "rv-3", taskId: "t-x2", fromId: "u-nut", toId: "u-ton", rating: 4, comment: "ของครบ ช้านิดหน่อยเพราะคิวยาว", at: ago(60 * 140) },
    { id: "rv-4", taskId: "t-x3", fromId: "u-nut", toId: ME_ID, rating: 5, comment: "สื่อสารดี ส่งตรงจุดนัด", at: ago(60 * 200) },
    { id: "rv-5", taskId: "t-x4", fromId: "u-bank", toId: ME_ID, rating: 5, comment: "คนฝากใจดี มารับตรงเวลา", at: ago(60 * 300) },
  ];

  const wallet: WalletEntry[] = [
    { id: "w-1", taskId: "t-3001", label: "ชาเย็นมดแดง · เงินที่ระบบถือไว้", amount: 88, kind: "hold", at: ago(1), reimburse: 80 },
    { id: "w-2", taskId: "t-x5", label: "ส่งพัสดุให้นัท", amount: 20, kind: "release", at: ago(60 * 26) },
    { id: "w-3", taskId: "t-x6", label: "ข้าวมันไก่ 2 กล่อง", amount: 12, kind: "release", at: ago(60 * 50) },
    { id: "w-4", taskId: "t-x7", label: "งานถูกยกเลิก (คืนคนฝาก)", amount: 10, kind: "refund", at: ago(60 * 72) },
  ];

  /* ---------------- คำขอ "ฝากอื่น ๆ" ---------------- */
  const okVerdict = { level: "ok" as const, reasons: [], matched: [], categories: [] };
  const requests: ServiceRequest[] = [
    {
      id: "rq-1", requesterId: ME_ID, category: "borrow", title: "ขอยืมเครื่องคิดเลข fx-991 ใช้สอบบ่ายนี้",
      detail: "สอบ 13:00 ที่อาคารเรียนรวม คืนให้ทันทีหลังสอบ (ประมาณ 16:00) มีค่าน้ำใจให้",
      place: { label: "ใต้อาคารเรียนรวม", pointId: "pp-lecture" }, urgency: "today", budget: 40,
      createdAt: ago(25), openedAt: ago(25), expiresAt: ahead(60 * 5), status: "open", moderation: okVerdict,
    },
    {
      id: "rq-7", requesterId: "u-nut", category: "borrow", title: "ขอยืมเสื้อกาวน์ไซซ์ M ใช้แล็บเช้าพรุ่งนี้",
      detail: "แล็บเคมี 8 โมง คืนหลังเลิกแล็บเที่ยง ซักรีดให้ก่อนคืน",
      place: { label: "ใต้อาคารเรียนรวม", pointId: "pp-lecture" }, urgency: "today", budget: 30,
      createdAt: ago(18), openedAt: ago(18), expiresAt: ahead(60 * 8), status: "open", moderation: okVerdict,
    },
    {
      id: "rq-8", requesterId: "u-may", category: "borrow", title: "ขอยืมร่ม 1 คัน ฝนตกหนักมาก",
      detail: "อยู่หอสมุด จะเดินไปตึกเรียนรวม คืนที่หน้าหอสมุดเย็นนี้",
      place: { label: "หน้าหอสมุด", pointId: "pp-library" }, urgency: "30m", budget: 15,
      createdAt: ago(5), openedAt: ago(5), expiresAt: ahead(25), status: "open", moderation: okVerdict,
    },
    {
      id: "rq-6", requesterId: "u-bank", category: "borrow", title: "ขอยืมสายชาร์จ USB-C 1 ชม.",
      detail: "นั่งอยู่โรงอาหารกลาง โต๊ะริมหน้าต่าง คืนตรงจุดนัดรับ",
      place: { label: "หน้าโรงอาหารกลาง", pointId: "pp-canteen" }, urgency: "30m", budget: 20,
      createdAt: ago(1), openedAt: ago(1), expiresAt: ahead(29), status: "open", moderation: okVerdict,
    },
  ];

  const offers: Offer[] = [
    { id: "of-1", requestId: "rq-1", antId: "u-ton", price: 30, etaMin: 15, message: "มีเครื่องเลยครับ เดินผ่านตึกเรียนรวมพอดี", status: "active", createdAt: ago(20), threadId: "th-rq1-ton" },
    { id: "of-2", requestId: "rq-1", antId: "u-bank", price: 25, etaMin: 25, message: "ยืมเพื่อนในห้องมาให้ได้ ใช้เวลานิดนึง", status: "active", createdAt: ago(12), threadId: "th-rq1-bank" },
  ];
  threads.unshift(
    { id: "th-rq1-ton", requestId: "rq-1", title: "ขอยืมเครื่องคิดเลข fx-991", participantIds: [ME_ID, "u-ton"], lastMessage: "ข้อเสนอ ฿30 · ถึงใน 15 นาที", lastAt: ago(20), unread: 1 },
    { id: "th-rq1-bank", requestId: "rq-1", title: "ขอยืมเครื่องคิดเลข fx-991", participantIds: [ME_ID, "u-bank"], lastMessage: "ข้อเสนอ ฿25 · ถึงใน 25 นาที", lastAt: ago(12), unread: 1 },
  );
  messages.push(
    { id: "msg-rq1-a", threadId: "th-rq1-ton", senderId: "system", text: "ห้องนี้เปิดจากข้อเสนอราคา · ตกลงราคาผ่านการ์ดข้อเสนอเท่านั้น ห้ามโอนเงินนอกแอป", at: ago(20) },
    { id: "msg-rq1-b", threadId: "th-rq1-ton", senderId: "u-ton", text: "", at: ago(20), offerId: "of-1" },
    { id: "msg-rq1-c", threadId: "th-rq1-bank", senderId: "system", text: "ห้องนี้เปิดจากข้อเสนอราคา · ตกลงราคาผ่านการ์ดข้อเสนอเท่านั้น ห้ามโอนเงินนอกแอป", at: ago(12) },
    { id: "msg-rq1-d", threadId: "th-rq1-bank", senderId: "u-bank", text: "", at: ago(12), offerId: "of-2" },
  );

  /* บันทึกการคัดกรองอัตโนมัติ (ตัวอย่างให้แอดมินดูย้อนหลัง) */
  const moderationLog: ModerationLogEntry[] = [
    {
      id: "ml-1", at: ago(45), userId: "u-x9", where: "โพสต์คำขอ", excerpt: "รับทำการบ้านแคลคูลัส 1 ทั้งเล่ม ราคาคุยกันได้",
      reasons: ["งานทุจริตการศึกษา (รับทำการบ้าน/รายงาน/สอบแทน)"], categories: ["academic"],
    },
    {
      id: "ml-2", at: ago(60 * 3), userId: "u-x8", where: "แชท", excerpt: "เหงาจัง คืนนี้มาหาที่ห้องหน่อย",
      reasons: ["หาคู่/หาเพื่อนแก้เหงา/นัดส่วนตัว (แอปนี้ใช้ฝากงานเท่านั้น)", "นัดเข้าห้องพักหรือค้างคืน — นัดที่จุดนัดรับเท่านั้น"], categories: ["companionship", "private_room"],
    },
    {
      id: "ml-3", at: ago(60 * 20), userId: "u-x7", where: "ตลาด", excerpt: "ขายพอตกลิ่นมิกซ์เบอร์รี่ ส่งไว",
      reasons: ["สินค้าต้องห้าม (บุหรี่ แอลกอฮอล์ สารเสพติด ยาควบคุม)"], categories: ["substance"],
    },
  ];

  const online = createFreelanceSeed(now);
  const promo = createVoucherSeed(now);

  return {
    version: DB_VERSION,
    session: { userId: ME_ID, loggedIn: true, role: "user", antOnline: true, blockedUserIds: [], pinnedThreadIds: ["th-1"], nicknames: { "u-nut": "นัท ลูกค้าประจำชาเย็น" } },
    me,
    users: [...users, ...online.users],
    pickupPoints,
    stores,
    menu,
    rounds,
    cart: { storeId: null, lines: [], pickupPointId: "pp-lecture", roundId: null },
    credit: 250,
    creditLog: [{ id: "cr-seed", label: "เติมเงินครั้งแรก (ตัวอย่าง)", amount: 250, at: ago(60 * 48), bank: "K PLUS" }],
    favoriteStoreIds: [],
    favoriteItemIds: [],
    payouts: [],
    vouchers: promo.vouchers,
    voucherClaims: promo.claims,
    voucherUses: [],
    tasks: [...online.tasks, ...tasks],
    listings,
    activities,
    lostFound,
    threads: [...online.threads, ...threads],
    messages: [...messages, ...online.messages],
    notifications: [...online.notifications, ...notifications],
    reports,
    reviews,
    wallet,
    requests,
    offers,
    moderationLog,
    // หน้าโปรไฟล์ร้าน (แบนเนอร์ ข้อความ สินค้าแนะนำ ผู้ติดตาม)
    storefronts: [
      { userId: "u-ploy", theme: "pink", headline: "คุกกี้โฮมเมด อบสดทุกเช้า", pinnedIds: ["m-ck1", "m-ck2", "l-16"], followerIds: [ME_ID], baseFollowers: 128, sections: { "l-16": "เค้ก", "l-4": "ของมือสอง" } },
      { userId: "u-mew", theme: "sun", headline: "สติกเกอร์ห่าน ๆ วาดเองทุกลาย", pinnedIds: ["l-7", "l-8"], followerIds: [], baseFollowers: 46, sections: { "l-7": "สติกเกอร์ลายห่าน", "l-8": "ของถักไหมพรม" } },
      { userId: "u-pun", theme: "orange", headline: "ชาไทยขวด ชงสดทุกเช้า", pinnedIds: ["l-9", "l-10"], followerIds: [], baseFollowers: 61 },
      { userId: "u-june", theme: "grape", headline: "สมุดทำมือ & สติกเกอร์", pinnedIds: ["l-11", "l-12"], followerIds: [], baseFollowers: 22, sections: { "l-11": "สมุดทำมือ", "l-12": "สติกเกอร์วิศวะ" } },
      { userId: "u-ton", theme: "sky", headline: "ข้าวกล่องสั่งล่วงหน้า + รับหิ้วของ", pinnedIds: ["l-13"], followerIds: [], baseFollowers: 210 },
      { userId: ME_ID, theme: "mint", headline: "รับทำสไลด์และอินโฟกราฟิก", pinnedIds: [], followerIds: ["u-ton", "u-ploy", "u-nut"], baseFollowers: 0 },
    ],
    gigs: online.gigs,
    quotes: online.quotes,
    quoteRequests: [],
    jobPosts: online.jobPosts,
    proposals: online.proposals,
    profileReviews: [
      { id: "pr-1", toId: "u-ploy", fromId: "u-nut", rating: 5, comment: "คุกกี้กรอบนอกนุ่มใน หอมเนยมาก ซื้อซ้ำแล้ว", tags: ["อร่อย", "ของดีตรงปก"], at: ago(60 * 20), source: "profile", verified: true },
      { id: "pr-2", toId: "u-ploy", fromId: "u-may", rating: 5, comment: "แพ็กน่ารักมาก นัดรับตรงเวลา", tags: ["แพ็กดี", "น่ารัก เป็นกันเอง"], at: ago(60 * 50), source: "profile", verified: false },
      { id: "pr-3", toId: "u-pun", fromId: "u-may", rating: 5, comment: "ชาไทยหวานกำลังดี เข้มข้น", tags: ["อร่อย"], at: ago(60 * 7), source: "profile", verified: true },
      { id: "pr-4", toId: "u-mew", fromId: "u-june", rating: 5, comment: "สติกเกอร์น่ารัก ติดกระบอกน้ำแล้วไม่ลอก", tags: ["ของดีตรงปก"], at: ago(60 * 30), source: "profile", verified: false },
      { id: "pr-5", toId: ME_ID, fromId: "u-ploy", rating: 5, comment: "ฝากงานชัดเจน ใจดีมาก", tags: ["ตอบแชทไว"], at: ago(60 * 90), source: "profile", verified: true },
    ],
  };
}
