/**
 * Domain types ของ ModHiw — ใช้ร่วมกันทั้ง mock (เฟส 0–5) และ supabase (เฟส 6)
 * หน้าจอ import ผ่าน "@/lib/data" เท่านั้น
 */

export type Role = "user" | "ant";

/**
 * ลำดับงาน: รอคนรับ → มดรับงาน (รอจ่าย) → จ่ายแล้ว (พักเงินกลาง) → กำลังทำ → ส่งของแล้ว → โอนเงินให้มด
 * นอกลำดับ: ข้อพิพาท · ยกเลิก · หมดเวลา (ไม่มีใครรับภายในเวลาที่กำหนด)
 */
export type TaskStatus =
  | "open"
  | "awaiting_payment"
  | "paid"
  | "in_progress"
  | "delivered"
  | "released"
  | "disputed"
  | "cancelled"
  | "expired";

export type ServiceKind = "food" | "parcel" | "gift" | "laundry" | "library" | "market" | "custom";

export type Tone = "orange" | "sky" | "grass" | "sun" | "red" | "ink";

export type UserSummary = {
  id: string;
  name: string;
  faculty: string;
  year?: number;
  tone: Tone;
  rating: number;
  reviewCount: number;
  antJobsDone: number;
  verified: boolean;
  joinedAt: string;
  bio?: string;
  /** รูปโปรไฟล์ที่ผู้ใช้ตั้ง: data URL (เดโม) หรือ "preset:<key>" (หน้าห่านสำเร็จรูป) — ไม่มี = อักษรย่อ */
  avatar?: string;
  /** เบอร์ (ตัวอย่าง) — เปิดเผยในแชทเฉพาะงานที่ชำระเงินแล้ว */
  phone?: string;
};

/* ---------------- บัญชีและการยืนยันตัวตน ---------------- */
export type AccountType = "kmutt" | "external";
export type DocStatus = "none" | "pending" | "approved" | "rejected";

export type Account = {
  /** kmutt = นักศึกษา/บุคลากร มจธ. · external = บุคคลทั่วไป */
  type: AccountType;
  email?: string;
  emailVerified: boolean;
  studentId?: string;
  studentCard: DocStatus;
  idCard: DocStatus;
  linked: { google: boolean; facebook: boolean; phone?: string };
  /** DEMO เท่านั้น: รหัส OTP ล่าสุด (ระบบจริงส่งทางอีเมล/SMS) */
  pendingOtp?: { channel: "email" | "phone"; target: string; code: string };
};

export type Me = UserSummary & {
  email: string;
  phone: string;
  account: Account;
  /** จำนวนงานที่ฝากสำเร็จ (ใช้คำนวณร่างของห่านนักฝาก) */
  requestsDone: number;
};

export type Session = {
  userId: string;
  loggedIn: boolean;
  role: Role;
  antOnline: boolean;
  blockedUserIds: string[];
  /** แชทที่ปักหมุดไว้ (ล่าสุดอยู่หน้า) */
  pinnedThreadIds: string[];
  /** ชื่อเล่นที่ฉันตั้งให้คนอื่น เช่น ลูกค้าประจำ (เห็นเฉพาะฉัน) — key = userId */
  nicknames: Record<string, string>;
  /** ห่านเพิ่งกลายร่าง — รอแสดงฉากฉลอง */
  evolution?: { track: "user" | "ant"; fromLevel: number; toLevel: number } | null;
};

export type PickupPoint = {
  id: string;
  name: string;
  area: string;
  hint: string;
  /** ตำแหน่งบนภาพแผนที่ตัวอย่าง (0–100) — แผนที่จริงใช้ MapLibre เฟส 7 */
  mapX: number;
  mapY: number;
  isExample: true;
};

export type StoreCategory = "rice" | "noodle" | "drink" | "snack" | "healthy" | "dessert";

export type Store = {
  id: string;
  name: string;
  category: StoreCategory;
  tagline: string;
  location: string;
  rating: number;
  ratingCount: number;
  etaMin: number;
  fee: number;
  distanceM: number;
  isOpen: boolean;
  openHours: string;
  tone: Tone;
  isExample?: true;
  /** ร้านของนักศึกษา (เปิดร้านในแอป) */
  ownerId?: string;
  homemade?: boolean;
  preorder?: boolean;
  /** pickup = ผู้ซื้อมารับที่จุดนัดรับของร้าน · runner = ให้มดส่ง */
  delivery?: "pickup" | "runner";
  pickupPointId?: string;
  allergens?: string;
  createdAt?: string;
};

export type MenuOption = { id: string; name: string; price: number };

export type MenuOptionGroup = {
  id: string;
  name: string;
  required: boolean;
  max: number;
  options: MenuOption[];
};

export type MenuItem = {
  id: string;
  storeId: string;
  name: string;
  description: string;
  price: number;
  section: string;
  art: StoreCategory;
  popular?: boolean;
  soldOut?: boolean;
  optionGroups: MenuOptionGroup[];
  /** สินค้าของร้านนักศึกษา: จำนวนคงเหลือ (ไม่ระบุ = ไม่จำกัด) */
  stock?: number;
  allergens?: string;
  /** ขายไปแล้วกี่ชิ้น (ใช้จัด Popular Now) */
  soldCount?: number;
  createdAt?: string;
};

export type CartLineOption = { groupId: string; optionId: string; name: string; price: number };

export type CartLine = {
  lineId: string;
  itemId: string;
  name: string;
  art: StoreCategory;
  basePrice: number;
  options: CartLineOption[];
  qty: number;
  note: string;
};

export type Cart = {
  storeId: string | null;
  lines: CartLine[];
  pickupPointId: string;
  roundId: string | null;
};

export type OrderRound = {
  id: string;
  storeId: string;
  antId: string;
  departAt: string;
  slotsLeft: number;
  pickupPointId: string;
  feeShare: number;
};

export type TaskItem = { name: string; qty: number; price: number; detail?: string };

export type TaskPlace = {
  label: string;
  pointId?: string;
  /** รายละเอียดอ่อนไหว (เลขห้อง ฯลฯ) — แสดงเฉพาะหลังมดรับงาน */
  privateDetail?: string;
};

export type TaskTimelineEntry = { status: TaskStatus; at: string };

export type Review = {
  id: string;
  taskId: string;
  fromId: string;
  toId: string;
  rating: number;
  comment: string;
  at: string;
};

export type DisputeReason = "not_received" | "wrong_item" | "damaged" | "behavior" | "other";

export type Dispute = {
  reason: DisputeReason;
  detail: string;
  openedAt: string;
  openedBy: string;
  resolution?: "refund_user" | "release_ant";
  resolvedAt?: string;
};

export type LaundryMeta = { bags: number; service: "wash_dry" | "wash_dry_fold"; returnBy: string };
export type LibraryMeta = { date: string; timeSlot: string; seats: number; zone: string };
export type ParcelMeta = { size: "S" | "M" | "L"; fragile: boolean };
export type GiftMeta = { recipientName: string; message?: string };

export type Task = {
  id: string;
  kind: ServiceKind;
  title: string;
  status: TaskStatus;
  createdAt: string;
  requesterId: string;
  antId?: string;
  storeId?: string;
  listingId?: string;
  roundId?: string;
  pickup: TaskPlace;
  dropoff: TaskPlace;
  items: TaskItem[];
  itemsTotal: number;
  fee: number;
  total: number;
  /** รูปตอนส่งของ (ไม่บังคับ) — ไม่มีรหัสยืนยันแล้ว ผู้ฝากกด "ได้รับของแล้ว" เอง */
  handoffPhoto?: string;
  /** เส้นตายให้มีคนรับงาน (สถานะ open) — เลยแล้วงานปิดเอง */
  expiresAt?: string;
  /** เหตุผลที่งานปิด/ยกเลิก (แสดงในใบสรุป) */
  closedReason?: string;
  /** ประวัติคนรับงานที่ถอนตัว/ถูกเปลี่ยน — งานกลับขึ้นบอร์ดให้คนอื่นรับต่อ */
  runnerHistory?: RunnerChange[];
  contactPhone: string;
  note?: string;
  etaMin?: number;
  timeline: TaskTimelineEntry[];
  threadId?: string;
  /** งานที่เกิดจากคำขอ "ฝากอื่น ๆ" + ข้อเสนอที่ยอมรับ */
  requestId?: string;
  offerId?: string;
  laundry?: LaundryMeta;
  library?: LibraryMeta;
  parcel?: ParcelMeta;
  gift?: GiftMeta;
  review?: Review;
  dispute?: Dispute;
};

export type WithdrawReason = "emergency" | "busy" | "requester_asked" | "unsafe" | "other";

export type RunnerChange = {
  antId: string;
  at: string;
  by: "ant" | "requester";
  reason: WithdrawReason | "replaced";
  note?: string;
};

export type ListingCondition = "new" | "like_new" | "good" | "fair";
/** หมวดตลาดนักศึกษา — 7 หมวดแรกขึ้นหน้าแรก ที่เหลือดูได้ใน "Other / ดูทั้งหมด" */
export type ListingCategory =
  | "food"
  | "snack"
  | "drink"
  | "dorm"
  | "sticker"
  | "stationery"
  | "craft"
  | "book"
  | "electronics"
  | "fashion"
  | "sport"
  | "other";

export type Listing = {
  id: string;
  sellerId: string;
  title: string;
  price: number;
  condition: ListingCondition;
  category: ListingCategory;
  description: string;
  pickupPointId: string;
  tone: Tone;
  createdAt: string;
  status: "available" | "reserved" | "sold";
  /** ขายไปแล้วกี่ชิ้น (ใช้จัด Popular Now) */
  soldCount?: number;
  /** ภาพอาหารลายเส้น (ของกิน/ขนม/เครื่องดื่ม) */
  art?: StoreCategory;
  isExample: true;
};

/** สินค้าในฟีดตลาดหน้าแรก = ประกาศในตลาด + สินค้าในร้านของนักศึกษา รวมเป็นแบบเดียว */
export type MarketItem = {
  id: string;
  source: "listing" | "shop";
  title: string;
  price: number;
  category: ListingCategory;
  sellerId: string;
  /** ชื่อร้าน (สินค้าจากร้านของนักศึกษา) */
  shopName?: string;
  href: string;
  tone: Tone;
  art?: StoreCategory;
  soldCount: number;
  createdAt: string;
  /** ผู้ขายมือใหม่ (เพิ่งเข้าแอป/เพิ่งเปิดร้าน) — ดันขึ้น New Product */
  newSeller: boolean;
  /** หมวดย่อยในหน้าร้าน (ผู้ขายตั้งเอง · ค่าเริ่มต้น = หมวดเมนูของร้าน หรือชื่อหมวดตลาด) */
  section: string;
  status: "available" | "reserved" | "soldout";
  pickupPointId?: string;
  preorder?: boolean;
};

/** ธีมแบนเนอร์หน้าโปรไฟล์ร้าน */
export type BannerTheme = "orange" | "pink" | "sky" | "mint" | "grape" | "sun";

/** หน้าร้านบนโปรไฟล์ (แบบตะกร้า TikTok): แบนเนอร์หลังรูป + ข้อความ + สินค้าแนะนำ + ผู้ติดตาม */
export type Storefront = {
  userId: string;
  theme: BannerTheme;
  /** รูปแบนเนอร์ (เดโมเก็บเป็น data URL ย่อขนาดแล้ว) */
  bannerImage?: string;
  /** ข้อความบนแบนเนอร์ */
  headline: string;
  /** สินค้าแนะนำ (สูงสุด 3) — id ของ MarketItem */
  pinnedIds: string[];
  /** หมวดย่อยในร้านที่ผู้ขายตั้งเอง: id สินค้า → ชื่อหมวด */
  sections?: Record<string, string>;
  /** ผู้ติดตาม (ฐานลูกค้า) */
  followerIds: string[];
  /** ผู้ติดตามตั้งต้นของข้อมูลตัวอย่าง (ไม่มีรายชื่อ) */
  baseFollowers: number;
  updatedAt?: string;
};

export type StorefrontView = Storefront & {
  followers: number;
  /** ฉันติดตามคนนี้อยู่ */
  following: boolean;
  isMe: boolean;
  itemsCount: number;
  soldTotal: number;
  rating: number;
  reviewCount: number;
  shopId?: string;
  shopName?: string;
};

/** รีวิว/คำชมบนหน้าโปรไฟล์ (ทุกคนมีหน้ารีวิว) */
export type ProfileReview = {
  id: string;
  toId: string;
  fromId: string;
  rating: number;
  comment: string;
  tags: string[];
  at: string;
  /** task = รีวิวหลังจบงานฝาก · profile = ลูกค้าเขียนชมบนหน้าโปรไฟล์ */
  source: "task" | "profile";
  /** เคยทำงาน/ซื้อขายกันจริงในแอป */
  verified: boolean;
};

export type MarketQuery = {
  category?: ListingCategory | "all";
  /** สินค้าของผู้ขายคนนี้เท่านั้น (หน้าโปรไฟล์ร้าน) */
  sellerId?: string;
  sort?: "popular" | "new";
  query?: string;
  newSellers?: boolean;
  limit?: number;
};

export type ActivityCategory = "camp" | "competition" | "sport" | "exercise" | "study_buddy";

export type Activity = {
  id: string;
  hostId: string;
  title: string;
  category: ActivityCategory;
  startAt: string;
  place: string;
  capacity: number;
  participantIds: string[];
  description: string;
  isExample: true;
};

export type LostFoundPost = {
  id: string;
  type: "lost" | "found";
  title: string;
  description: string;
  place: string;
  at: string;
  posterId: string;
  valuable: boolean;
  category: "card" | "electronics" | "bag" | "bottle" | "book" | "key" | "other";
  status: "open" | "resolved";
  isExample: true;
};

export type ChatMessage = {
  id: string;
  threadId: string;
  senderId: string | "system";
  text: string;
  at: string;
  /** ข้อความนี้คือการ์ดข้อเสนอราคา */
  offerId?: string;
  /** ข้อความเสียง (เดโมเก็บเป็น data URL ในเครื่อง) */
  voice?: { durationSec: number; src?: string };
};

export type ChatThread = {
  id: string;
  taskId?: string;
  listingId?: string;
  requestId?: string;
  title: string;
  participantIds: string[];
  lastMessage: string;
  lastAt: string;
  unread: number;
  /** คำนวณตอนอ่าน: ฉันปักหมุดห้องนี้ไว้ */
  pinned?: boolean;
};

export type NotificationKind = "task" | "chat" | "market" | "activity" | "system";

export type AppNotification = {
  id: string;
  kind: NotificationKind;
  title: string;
  body: string;
  at: string;
  read: boolean;
  href: string;
};

export type ReportTarget = { type: "task" | "user" | "listing" | "message" | "lostfound"; id: string };
export type ReportReason = "unsafe" | "prohibited_item" | "academic_dishonesty" | "harassment" | "scam" | "other";

export type Report = {
  id: string;
  reporterId: string;
  target: ReportTarget;
  reason: ReportReason;
  detail: string;
  at: string;
  status: "open" | "reviewing" | "closed";
};

export type WalletEntry = {
  id: string;
  taskId: string;
  label: string;
  amount: number;
  kind: "hold" | "release" | "refund";
  at: string;
};

export type AdminStats = {
  activeTasks: number;
  openDisputes: number;
  openReports: number;
  users: number;
  listings: number;
  activities: number;
  /** โพสต์/ข้อความที่ระบบคัดกรองอัตโนมัติบล็อกไว้ */
  blockedPosts: number;
};

export type SearchResults = {
  stores: Store[];
  menuItems: (MenuItem & { storeName: string })[];
  listings: Listing[];
  activities: Activity[];
};

/* ---------------- คำขอ "ฝากอื่น ๆ" + ข้อเสนอราคา ---------------- */

export type RequestCategory = "buy" | "deliver" | "carry" | "queue" | "print" | "borrow" | "other";
export type RequestUrgency = "30m" | "today" | "week";
export type RequestStatus = "open" | "matched" | "expired" | "removed";

/** หมวดที่ระบบคัดกรองอัตโนมัติจับได้ (lib/moderation.ts) */
export type ModerationCategory =
  | "profanity"
  | "sexual"
  | "companionship"
  | "sex_work"
  | "private_room"
  | "violence"
  | "self_harm"
  | "academic"
  | "substance"
  | "weapon"
  | "gamble"
  | "account"
  | "money"
  | "contact"
  | "price";

/** ผลคัดกรองอัตโนมัติ — ผ่าน หรือ ไม่ผ่าน เท่านั้น (ไม่มีคิวรอแอดมินอนุมัติ) */
export type ModerationVerdict = {
  level: "ok" | "block";
  reasons: string[];
  /** คำที่จับได้ (ปิดบางตัวอักษรแล้ว) */
  matched: string[];
  categories: ModerationCategory[];
  /** ข้อความช่วยเหลือ เช่น สายด่วนสุขภาพจิต */
  support?: string;
};

export type ModerationLogEntry = {
  id: string;
  at: string;
  userId: string;
  /** โพสต์คำขอ / แชท / ตลาด ฯลฯ */
  where: string;
  excerpt: string;
  reasons: string[];
  categories: ModerationCategory[];
};

export type ServiceRequest = {
  id: string;
  requesterId: string;
  category: RequestCategory;
  title: string;
  detail: string;
  place: { label: string; pointId?: string };
  urgency: RequestUrgency;
  createdAt: string;
  expiresAt: string;
  budget?: number;
  status: RequestStatus;
  moderation: ModerationVerdict;
  acceptedOfferId?: string;
  taskId?: string;
  /** ใช้จำลองข้อเสนอจากมด (DEMO) */
  openedAt?: string;
};

export type OfferStatus = "active" | "superseded" | "accepted" | "declined" | "closed" | "withdrawn";

export type Offer = {
  id: string;
  requestId: string;
  antId: string;
  price: number;
  etaMin: number;
  message: string;
  status: OfferStatus;
  createdAt: string;
  threadId: string;
};
