/**
 * Domain types ของ ModHiw — ใช้ร่วมกันทั้ง mock (เฟส 0–5) และ supabase (เฟส 6)
 * หน้าจอ import ผ่าน "@/lib/data" เท่านั้น
 */

export type Role = "user" | "ant" | "shop";

/**
 * ลำดับงาน: รอคนรับ → คนรับงาน (รอจ่าย) → จ่ายแล้ว (ระบบถือเงินไว้) → กำลังทำ → ส่งของแล้ว → โอนเงินให้คนรับงาน
 * นอกลำดับ: ข้อพิพาท · ยกเลิก · หมดเวลา (ไม่มีใครรับภายในเวลาที่กำหนด)
 */
/**
 * ข้อเสนอค่าหิ้วจากคนรับงาน (งานในมอที่ยังไม่มีคนรับ · D-054)
 * คนรับงานกดรับตามราคาที่คนฝากตั้งได้ทันที หรือเสนอราคาอื่น + ข้อความ → คนฝากเลือกข้อเสนอ
 */
export type TaskBid = { id: string; antId: string; fee: number; message?: string; at: string; status: "active" | "accepted" | "declined" | "withdrawn" | "closed" };

export type TaskStatus = "open" | "awaiting_payment" | "paid" | "in_progress" | "delivered" | "released" | "disputed" | "cancelled" | "expired";

/** freelance = จ้างฟรีแลนซ์ (เลือกคนตามฝีมือ ตกลงราคาก่อน) — ทำออนไลน์หรือนัดเจอก็ได้ */
export type ServiceKind = "food" | "parcel" | "gift" | "laundry" | "library" | "market" | "custom" | "freelance";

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
  /** ชื่อผู้ใช้ (@username) ไม่ซ้ำกัน — ตัวพิมพ์เล็ก/ตัวเลข/_ . 3–20 ตัว · ไม่ตั้ง = ไม่แสดง */
  username?: string;
  /** เบอร์ (ตัวอย่าง) — เปิดเผยในแชทเฉพาะงานที่ชำระเงินแล้ว */
  phone?: string;
  /** แอดมินระงับบัญชีนี้แล้ว (B-107) */
  suspended?: boolean;
};

/** เนื้อหาที่แอดมินนำออกได้ (B-107) */
export type AdminContentType = "listing" | "gig" | "job_post" | "lostfound" | "activity";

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
  /** แอดมิน (profiles.is_admin) — ใช้กันหน้า /admin (B-01) · ข้อมูลจริงยังกันด้วย RLS/RPC */
  isAdmin?: boolean;
  /** บัญชีถูกแอดมินระงับ (B-107) */
  suspended?: boolean;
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
  /** ตำแหน่งบนภาพแผนที่ตัวอย่าง (0–100) — แผนที่จริงใช้ MapLibre เฟส 7 · จุดที่ผู้ใช้กรอกเองไม่มีพิกัด */
  mapX?: number;
  mapY?: number;
  isExample?: true;
  /** จุดที่ผู้ใช้กรอกเอง (D-082) — เห็นและใช้ได้เฉพาะเจ้าของ */
  ownerId?: string;
};

/** โรงอาหาร: หอหญิง · หอชาย · ร้านอื่นในมอ (D-088 · D-090) */
export type Canteen = "girls" | "boys" | "kfc" | "cb" | "campus";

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
  /** รูปปกร้าน (ตัวอย่าง: public/food · CC0) */
  photo?: string;
  /** อยู่ในโรงอาหารไหน (D-088) · ไม่ระบุ = ไม่แสดงในหน้าฝากซื้ออาหาร (ร้านเก่า/ร้านนักศึกษา) */
  canteen?: Canteen;
  /** ของเด่นบนเคาน์เตอร์ในภาพหน้าร้าน (StorefrontArt) */
  counterEmoji?: string;
  isExample?: true;
  /** ร้านของนักศึกษา (เปิดร้านในแอป) — ownerId = Host (เจ้าของธุรกิจ) คนเดียว */
  ownerId?: string;
  /** คนช่วยดูแลร้านที่ Host ชวน (รับออเดอร์/แชท/ดูรายได้ได้ ถอนเงินไม่ได้) */
  staffIds?: string[];
  /** คนที่ Host ส่งคำชวนไปแล้ว รอตอบรับ (B-99) */
  invitedIds?: string[];
  /** Host ของร้านตัวอย่าง (ร้านจริงในโรงอาหารที่ยังไม่มีเจ้าของในแอป) — ใช้โชว์ทีมในโหมดร้านค้า */
  hostId?: string;
  /** โลโก้ร้าน (สี่เหลี่ยมจัตุรัส) และแบนเนอร์เมนู/โปรโมชัน (ภาพกว้าง) — ไฟล์ที่ร้านให้มา */
  logo?: string;
  banner?: string;
  homemade?: boolean;
  preorder?: boolean;
  /** pickup = ผู้ซื้อมารับที่จุดนัดรับของร้าน · runner = ให้คนรับงานส่ง · both = ให้ลูกค้าเลือกเองตอนสั่ง */
  delivery?: "pickup" | "runner" | "both";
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
  pic?: ProductPic;
  /** "เมนูอื่น ๆ (เขียนเอง)" — ต้องเขียนในหมายเหตุว่าอยากได้อะไร (D-090) */
  custom?: true;
  /** รูปถ่ายจริงของสินค้า */
  photo?: string;
};

export type CartLineOption = { groupId: string; optionId: string; name: string; price: number };

export type CartLine = {
  lineId: string;
  itemId: string;
  /** ร้านของเมนูนี้ (ตะกร้ารวมหลายร้านในศูนย์อาหารเดียวกันได้ · D-114) */
  storeId?: string;
  storeName?: string;
  name: string;
  art: StoreCategory;
  photo?: string;
  basePrice: number;
  options: CartLineOption[];
  qty: number;
  note: string;
  /** สินค้าจากตลาด (ประกาศของนักศึกษา) แทนเมนูร้าน — จำนวนคงที่ 1 ชิ้น · storeId = "seller:<sellerId>" (D-130) */
  listingId?: string;
  sellerId?: string;
};

/** วิธีรับของของตะกร้า: runner = ให้คนรับงานหิ้วส่ง · pickup = นัดรับเองกับผู้ขาย (ไม่มีค่าหิ้ว) */
export type CartFulfil = "runner" | "pickup";

export type Cart = {
  storeId: string | null;
  lines: CartLine[];
  pickupPointId: string;
  roundId: string | null;
  /** ร้านในโรงอาหาร = runner เสมอ · ร้านนักศึกษา/ของในตลาด = เริ่มที่ pickup */
  fulfil: CartFulfil;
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

export type TaskItem = {
  name: string;
  qty: number;
  price: number;
  detail?: string;
  /** ร้านที่เมนูนี้มาจาก (ออเดอร์หลายร้าน) · ใช้สั่งเหมือนเดิม/รีวิวรายร้าน */
  storeId?: string;
  storeName?: string;
  /** ตัวเลือกเสริมที่เลือกไว้ (ชื่อ + ราคา) · ใช้สั่งเหมือนเดิม */
  options?: { name: string; price: number }[];
  /** หมายเหตุที่ผู้สั่งพิมพ์เอง (ไม่รวมตัวเลือก/ชื่อร้าน) */
  note?: string;
};

export type TaskPlace = {
  label: string;
  pointId?: string;
  /** รายละเอียดอ่อนไหว (เลขห้อง ฯลฯ) — แสดงเฉพาะหลังคนรับงาน */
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
  /** split = แอดมินแบ่งเงิน: คืนคนฝาก refundAmount ที่เหลือโอนให้คนรับงาน (D-127) */
  resolution?: DisputeResolution;
  resolvedAt?: string;
  /** ยอดที่คืนคนฝาก (เฉพาะ split) */
  refundAmount?: number;
  /** เหตุผลที่แอดมินเขียน (ส่งเข้าแชทให้ทั้งสองฝ่ายด้วย) */
  note?: string;
  /** รูปหลักฐานที่แนบตอนแจ้งปัญหา (เห็นเฉพาะคนในงาน + แอดมิน · B-52) */
  photos?: string[];
};

export type DisputeResolution = "refund_user" | "release_ant" | "split";

/** ข้อความในห้องแชทของงาน สำหรับแอดมินอ่านประกอบข้อพิพาท (อ่านอย่างเดียว · D-127) */
export type AdminChatLine = {
  id: string;
  role: "requester" | "runner" | "system" | "other";
  senderName?: string;
  text: string;
  voice?: boolean;
  at: string;
};

/** ขนาดเครื่องซักหยอดเหรียญ (กก.) — 9 = ผ้า ~1 สัปดาห์, 14 = ~2 สัปดาห์, 18 = ผ้านวม/ผ้าห่ม */
export type LaundryMachine = 9 | 14 | 18;
export type LaundryMeta = {
  /** เครื่องซักที่เลือก: ขนาดเครื่อง × จำนวนเครื่อง */
  loads: { kg: LaundryMachine; qty: number }[];
  /** wash = ซักอย่างเดียว (คืนแบบหมาด ตากเอง) · wash_dry = ซัก+อบ · wash_dry_fold = ซัก+อบ+พับ */
  service: "wash" | "wash_dry" | "wash_dry_fold";
  /** shop = ใช้น้ำยาซัก+ปรับผ้านุ่มของร้าน · own = คนฝากใส่น้ำยามาในถุงเอง */
  detergent: "shop" | "own";
  returnBy: string;
};
export type LibraryMeta = {
  date: string;
  /** เวลาที่ต้องมีที่นั่งรอแล้ว ("13:00") หรือ "asap" = เร็วที่สุด */
  startTime: string;
  /** นั่งเฝ้าที่รอคนฝากได้นานสุด (นาที) — เลยเวลานี้คนรับงานปล่อยที่ได้ */
  holdMinutes: number;
  seats: number;
  zone: string;
  needsPlug?: boolean;
};
export type ParcelMeta = {
  /** pickup = ไปรับพัสดุของคนฝากที่ป้อม/ห้องพัสดุ · send = ส่งของจากจุดหนึ่งไปอีกจุด */
  mode: "pickup" | "send";
  size: "S" | "M" | "L";
  fragile: boolean;
  /** ชื่อผู้รับหน้ากล่อง (โหมด pickup) — แสดงกับคนรับงานหลังคนฝากชำระเงิน */
  labelName?: string;
  /** เลขพัสดุ (ท้าย 4–6 ตัวก็พอ) */
  tracking?: string;
  carrier?: string;
  /** ยอดเก็บเงินปลายทาง (COD) ที่คนรับงานสำรองจ่าย */
  cod?: number;
  /** ส่งถึงหน้าห้อง (ค่าหิ้วเพิ่ม) */
  toDoor?: boolean;
  /** ผู้รับปลายทาง ถ้าไม่ใช่คนฝาก (โหมด send) */
  receiverName?: string;
  /** รูปพัสดุ/ของที่ฝาก (data URL) */
  photo?: string;
};
export type GiftMeta = {
  recipientName: string;
  message?: string;
  /** buy = คนรับงานซื้อของให้ · have = คนฝากมีของแล้ว คนรับงานมารับไปส่ง */
  source: "buy" | "have";
  /** อยากให้ถึงมือผู้รับเวลา (ISO) — ไม่มี = เร็วที่สุด */
  deliverAt?: string;
  /** ไม่บอกชื่อผู้ส่ง (เซอร์ไพรส์) */
  anonymous?: boolean;
};
/** ฝากปริ้นงาน (คำขอหมวด print) — ใช้คำนวณค่าปริ้นโดยประมาณ */
export type PrintMeta = {
  /** ชนิดงานพิมพ์ (ไม่ระบุ = เอกสาร) */
  product?: "doc" | "photo" | "poster" | "standee" | "banner" | "sticker" | "flyer" | "card" | "laminate" | "other";
  /** เอกสาร: ขนาดกระดาษ (ไม่ระบุ = A4) */
  paper?: "a4" | "a3";
  /** งานแบบชิ้น: ขนาด (ข้อความที่แสดง) */
  size?: string;
  /** จำนวนหน้าในไฟล์ */
  pages: number;
  /** จำนวนสไลด์ต่อหน้ากระดาษ (1 = ปกติ) */
  perSheet: 1 | 2 | 4 | 6;
  copies: number;
  color: boolean;
  /** พิมพ์หน้า-หลัง */
  duplex: boolean;
  binding: "none" | "staple" | "glue" | "ring";
  /** ลิงก์ไฟล์ — แสดงกับคนรับงานหลังคนฝากชำระเงิน (ไม่มี = ส่งไฟล์ในแชท) */
  fileLink?: string;
};

export type Task = {
  id: string;
  kind: ServiceKind;
  title: string;
  status: TaskStatus;
  createdAt: string;
  requesterId: string;
  antId?: string;
  /** ข้อเสนอค่าหิ้วจากคนรับงาน (งานในมอที่ยังไม่มีคนรับ) */
  bids?: TaskBid[];
  /** แก้ไขล่าสุดเมื่อ (D-071) — แก้แล้วข้อเสนอค่าหิ้วเดิมปิดทั้งหมด */
  editedAt?: string;
  /** คนฝากไม่ได้ตั้งค่าหิ้ว → รอคนรับงานเสนอราคา (fee = 0 จนเลือกข้อเสนอ · D-057) */
  openPrice?: boolean;
  /** ราคาทั่วไปของงานแบบนี้ (แนวทางให้คนรับงานเสนอ) */
  suggestedFee?: number;
  storeId?: string;
  listingId?: string;
  roundId?: string;
  /** เวลาที่รอบสั่งรวมออก (เก็บไว้ตอนสั่ง เพราะรอบหายจากรายการเมื่อออกไปแล้ว) */
  roundDepartAt?: string;
  /** งานฝากทั่วไป: หมวดที่คนฝากเลือก (ฝากซื้อของ ปริ้นงาน …) ใช้แสดงชื่อประเภทงาน */
  requestCategory?: RequestCategory;
  /** ค่าหิ้วได้มาจากการเลือกข้อเสนอของงานที่ให้เสนอราคา — เปลี่ยนคนรับงานแล้วกลับไปให้เสนอราคาใหม่ */
  wasOpenPrice?: true;
  pickup: TaskPlace;
  dropoff: TaskPlace;
  items: TaskItem[];
  itemsTotal: number;
  fee: number;
  total: number;
  /** คูปองที่ใช้ตอนชำระ (ส่วนลดจากเหรียญ — ระบบออกส่วนต่างให้ คนรับงานยังได้เต็มจำนวน) */
  coupon?: { label: string; amount: number };
  /** รูปตอนส่งของ — บังคับเมื่อวางของไว้ให้ (ไม่ได้ส่งถึงมือ · D-101) · ไม่มีรหัสยืนยันแล้ว คนฝากกด "ได้รับของแล้ว" เอง */
  handoffPhoto?: string;
  /** ส่งถึงมือ หรือวางไว้ให้ (หน้าห้อง/จุดนัด) */
  handoff?: "hand" | "drop";
  /** สถานะ delivered: เลยเวลานี้แล้วอีกฝ่ายยังไม่ตอบ → ระบบโอนเงินอัตโนมัติ (D-101) */
  autoReleaseAt?: string;
  /** โอนเงินเพราะเลยเวลา (ไม่ได้กดยืนยันเอง) */
  autoReleased?: true;
  /** เส้นตายให้มีคนรับงาน (สถานะ open) — เลยแล้วงานปิดเอง */
  expiresAt?: string;
  /** เหตุผลที่งานปิด/ยกเลิก (แสดงในใบสรุป) */
  closedReason?: string;
  /** ออเดอร์ร้าน: ร้านแจ้ง "พร้อมให้รับ" แล้ว (ก่อนส่งมอบ) */
  readyAt?: string;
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
  print?: PrintMeta;
  /** งานจ้างฟรีแลนซ์ */
  freelance?: FreelanceMeta;
  /** ใบเสร็จค่าของที่คนรับงานสำรองจ่าย — ระบบคืนส่วนต่างจากงบให้คนฝาก */
  receipt?: TaskReceipt;
  /** ร้านกดเตือนลูกค้าล่าสุดเมื่อไร (เว้นอย่างน้อย 30 นาที · B-122) */
  remindedAt?: string;
  review?: Review;
  /** รีวิวร้าน (แยกจากรีวิวคนรับงาน) — ออเดอร์ร้านที่มีคนรับงานคนอื่นไปรับให้ · toId = id ร้าน */
  storeReview?: Review;
  /** รีวิวร้านทุกร้านในออเดอร์หลายร้าน (storeReview = ร้านหลัก) */
  storeReviews?: Review[];
  dispute?: Dispute;
};

export type TaskReceipt = {
  photo: string;
  /** ค่าของที่จ่ายจริงตามใบเสร็จ */
  amount: number;
  /** งบค่าของที่คนฝากตั้งไว้ (ถือไว้ตอนจ่าย) */
  budget: number;
  /** ส่วนต่างที่คืนคนฝาก = งบ − จ่ายจริง */
  refund: number;
  at: string;
};

/* ---------------- จ้างฟรีแลนซ์ (เลือกคนตามฝีมือ · ทำออนไลน์หรือนัดเจอ) ---------------- */

/** หมวดฟรีแลนซ์ · "other" = งานแบบอื่น ฟรีแลนซ์/ผู้จ้างตั้งชื่อประเภทเอง (D-049) */
export type SkillCategory = "web" | "design" | "photo" | "writing" | "tutor" | "cad" | "it" | "event" | "other";

/** online = ส่งงานเป็นไฟล์/ลิงก์ · onsite = นัดเจอทำงานที่สถานที่ · both = ได้ทั้งสองแบบ */
export type WorkMode = "online" | "onsite" | "both";

/** ผลงานในพอร์ต (เดโมใช้อีโมจิบนพื้นสี แทนรูปจริง) */
export type PortfolioItem = {
  id: string;
  title: string;
  caption: string;
  /** ทำให้ใคร / ลูกค้า / โปรเจกต์ (ไม่บังคับ) เช่น ชมรมดนตรี มจธ. */
  client?: string;
  emoji: string;
  tone: Tone;
  /** รูปผลงาน (ตัวอย่าง: public/freelance · CC0) */
  photo?: string;
  /** ราคาจริงของงานนี้ (ไม่บังคับ · D-094) — ช่วยลูกค้าเดาราคาเมื่อยังไม่มีประวัติงานในแอป */
  price?: number;
};

export type GigReview = { id: string; fromId: string; rating: number; comment: string; at: string };

/** บริการที่นักศึกษา มจธ. เปิดรับจ้าง (เหมือนหน้าบริการใน Fastwork) */
export type Gig = {
  id: string;
  ownerId: string;
  category: SkillCategory;
  /** หมวด "อื่น ๆ": ประเภทงานที่ฟรีแลนซ์ตั้งเอง เช่น "แต่งหน้า/ทำผม" (ลูกค้าเห็นแทนชื่อหมวด) */
  customType?: string;
  /** คำค้น/ทักษะ ไม่เกิน 5 คำ เช่น Figma, Canva — ช่วยให้ลูกค้าค้นเจอ */
  tags?: string[];
  mode: WorkMode;
  /** พื้นที่ที่รับนัดเจอ (เฉพาะ onsite/both) */
  area?: string;
  title: string;
  /** บรรทัดเดียวบนการ์ด */
  summary: string;
  description: string;
  emoji: string;
  tone: Tone;
  /** ราคาเริ่มต้น = ราคาต่ำสุดที่รับงาน ไม่มีเพดาน (D-094) · ราคาจริงมาจากใบเสนอราคาหลังลูกค้าบอกรายละเอียด */
  minPrice: number;
  /** ระยะเวลาโดยทั่วไป (วัน) · งานจริงตกลงในใบเสนอราคา */
  days: number;
  /** บริการนี้ทำอะไรได้บ้าง (1 ข้อต่อบรรทัด) */
  includes: string[];
  /** ราคางานที่จบจริงล่าสุด (เก็บสูงสุด 20) → ลูกค้าเห็นเป็นช่วง "งานที่รับจริง" (D-094) */
  recentPrices?: number[];
  portfolio: PortfolioItem[];
  reviews: GigReview[];
  rating: number;
  ordersDone: number;
  /** ตอบแชทภายในกี่ชั่วโมงโดยประมาณ */
  responseHours: number;
  createdAt: string;
  /** paused = พักรับงานชั่วคราว (ไม่ขึ้นในรายการ แต่ลิงก์เดิมยังเปิดได้) */
  status?: "active" | "paused";
  isExample?: true;
};

/** โพสต์งานหาฟรีแลนซ์ (ผู้จ้างไม่รู้จะเลือกใคร → ให้ฟรีแลนซ์ส่งข้อเสนอเข้ามา แบบบอร์ดงานของ Fastwork) */
export type JobPost = {
  id: string;
  requesterId: string;
  category: SkillCategory;
  /** หมวด "อื่น ๆ": ผู้จ้างบอกเองว่าเป็นงานประเภทไหน */
  customType?: string;
  mode: "online" | "onsite";
  /** นัดเจอที่ไหน (เฉพาะ onsite) */
  place?: string;
  /** นัดเจอวันเวลาไหน (ISO · เฉพาะ onsite · ไม่บังคับ) */
  meetAt?: string;
  title: string;
  detail: string;
  /** ช่วงงบประมาณ (ไม่บังคับ — "unsure" = ให้ฟรีแลนซ์ประเมิน) · ใช้เมื่อให้ฟรีแลนซ์เสนอราคา */
  budgetRange: BudgetRange;
  /** ตั้งราคาเดียว (D-093): ฟรีแลนซ์กด "ขอรับงาน" ที่ราคานี้ได้ แล้วผู้จ้างเลือกคน · ไม่มี = ให้ฟรีแลนซ์เสนอราคา */
  fixedPrice?: number;
  /** ตัวอย่างที่ชอบ / ไฟล์ที่มีให้ (ลิงก์หรือคำอธิบาย) */
  references?: string;
  /** คำตอบจากคำถามกดเลือกตามหมวด */
  answers?: { q: string; a: string }[];
  /** อยากได้งานภายในกี่วัน */
  dueDays: number;
  status: "open" | "hired" | "closed";
  createdAt: string;
  /** แก้ไขล่าสุดเมื่อ (D-071) — แก้แล้วข้อเสนอเดิมปิดทั้งหมด ฟรีแลนซ์ต้องดูรายละเอียดใหม่ก่อนเสนออีกครั้ง */
  editedAt?: string;
  expiresAt: string;
  taskId?: string;
};

export type BudgetRange = "unsure" | "lt1k" | "1k3k" | "3k10k" | "gt10k";

export type Proposal = {
  id: string;
  jobId: string;
  freelancerId: string;
  price: number;
  days: number;
  /** ได้อะไรบ้าง (1 ข้อต่อบรรทัด) */
  scope: string[];
  revisions: number;
  milestones?: MilestonePlan[];
  message: string;
  /** บริการของฟรีแลนซ์ที่แนบมาเป็นผลงานอ้างอิง */
  gigId?: string;
  /** ขอรับงานตามราคาที่ผู้จ้างตั้ง (กดปุ่มเดียว · D-093) · ไม่มี = ฟรีแลนซ์เสนอราคาเอง */
  quick?: true;
  status: "active" | "accepted" | "declined" | "closed";
  createdAt: string;
};

export type QuoteStatus = "active" | "accepted" | "declined" | "superseded";

/** ใบเสนอราคาในแชท (ฟรีแลนซ์ส่งหลังคุยรายละเอียด) */
export type Quote = {
  id: string;
  threadId: string;
  gigId?: string;
  sellerId: string;
  buyerId: string;
  title: string;
  scope: string;
  price: number;
  days: number;
  revisions: number;
  /** แบ่งจ่ายเป็นงวด (ไม่มี = งวดเดียว) */
  milestones?: MilestonePlan[];
  /** งานนัดเจอ: วันเวลา (ISO) และสถานที่นัดที่ตกลงกัน */
  meetAt?: string;
  meetPlace?: string;
  status: QuoteStatus;
  /** เหตุผลที่ผู้จ้างปฏิเสธ (D-094) */
  declineReason?: string;
  createdAt: string;
  taskId?: string;
};

/** คำขอใบเสนอราคา (D-094): ลูกค้าบอกรายละเอียดจากหน้าบริการ → ฟรีแลนซ์ประเมินแล้วส่งใบเสนอราคา (ไม่ต่ำกว่าราคาเริ่มต้น) */
export type QuoteRequest = {
  id: string;
  threadId: string;
  gigId: string;
  buyerId: string;
  sellerId: string;
  /** คำตอบจากคำถามกดเลือกตามหมวด */
  answers?: { q: string; a: string }[];
  detail: string;
  /** อยากได้ภายในกี่วัน */
  dueDays: number;
  /** งบที่มี (ไม่บังคับ) */
  budget?: number;
  mode: "online" | "onsite";
  /** งานนัดเจอ: สถานที่ที่สะดวก (ไม่บังคับ · ตกลงจริงในใบเสนอราคา) */
  place?: string;
  createdAt: string;
};

/** แผนแบ่งงวด: ชื่องวด + สัดส่วนเงิน (รวม 100) */
export type MilestonePlan = { title: string; percent: number };

/** งวดงานจริงในงานจ้าง — ผู้จ้างจ่ายครั้งเดียวให้ระบบถือไว้ ระบบโอนให้ฟรีแลนซ์ทีละงวดเมื่ออนุมัติ */
export type Milestone = { title: string; amount: number; status: "todo" | "delivered" | "released" };

export type Deliverable = { note: string; link?: string; at: string };

export type FreelanceMeta = {
  gigId?: string;
  /** ทำออนไลน์ หรือนัดเจอ */
  mode: "online" | "onsite";
  /** นัดเจอที่ไหน / เมื่อไร (เฉพาะ onsite) */
  place?: string;
  when?: string;
  quoteId?: string;
  packageName?: string;
  /** รายละเอียดงานที่ลูกค้าบอก */
  brief: string;
  days: number;
  /** ฟรีแลนซ์เลื่อนกำหนดส่งไปแล้วกี่ครั้ง / รวมกี่วัน (สูงสุด 2 ครั้ง · 14 วัน · B-86) */
  extensions?: number;
  extendedDays?: number;
  revisionsTotal: number;
  revisionsLeft: number;
  /** ส่งงานแต่ละรอบ (รอบล่าสุดอยู่ท้าย) */
  deliveries: Deliverable[];
  /** คำขอแก้ของลูกค้า */
  revisionNotes: Deliverable[];
  /** แบ่งจ่ายเป็นงวด (ไม่มี = จ่ายครั้งเดียวเมื่ออนุมัติ) */
  milestones?: Milestone[];
};

export type WithdrawReason = "emergency" | "busy" | "requester_asked" | "unsafe" | "other";

export type RunnerChange = {
  antId: string;
  at: string;
  by: "ant" | "requester";
  reason: WithdrawReason | "replaced" | "unpaid";
  note?: string;
};

export type ListingCondition = "new" | "like_new" | "good" | "fair";
/** หมวดตลาดนักศึกษา — 7 หมวดแรกขึ้นหน้าแรก ที่เหลือดูได้ใน "Other / ดูทั้งหมด" */
export type ListingCategory = "food" | "snack" | "drink" | "dorm" | "sticker" | "stationery" | "craft" | "book" | "electronics" | "fashion" | "sport" | "other";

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
  pic?: ProductPic;
  /** รูปถ่ายจริงของสินค้า (path ใน public/ หรือ URL) — ไม่มี = อีโมจิของหมวด */
  photo?: string;
  isExample: true;
};

/** ภาพสินค้าเฉพาะชิ้น (กันรูปซ้ำกันทั้งร้าน) — ไม่ระบุ = ใช้ภาพหมวด */
export type ProductPic = "cookie" | "butter-cookie" | "brownie" | "toast" | "sandwich" | "blue-drink" | "gear-sticker" | "notebook";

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
  pic?: ProductPic;
  /** รูปถ่ายจริงของสินค้า (path ใน public/ หรือ URL) — ไม่มี = อีโมจิของหมวด */
  photo?: string;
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
export type BannerTheme = "orange" | "pink" | "sky" | "mint" | "grape" | "sun" | "sunset" | "ocean" | "forest" | "night" | "peach" | "lilac";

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
  /** คนนี้ติดตามร้าน/โปรไฟล์อื่นกี่คน (D-074) */
  followingCount: number;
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
  /** โปสเตอร์/รูปรายการ (ค่าย แข่งขัน) — data URL หรือ path */
  poster?: string;
  /** ปิดรับสมัคร (ISO) */
  deadline?: string;
  /** แข่งขัน: จำนวนคนต่อทีม */
  teamSize?: number;
  /** แข่งขัน: รางวัล */
  prize?: string;
  /** ค่าย: จำนวนวัน */
  days?: number;
  /** ลิงก์สมัคร/รายละเอียด (http/https) */
  link?: string;
  /** กีฬา/ออกกำลังกาย: ระดับ */
  level?: ActivityLevel;
  /** บัดดี้อ่านหนังสือ: วิชา */
  subject?: string;
  /** ของที่ต้องเตรียม */
  bring?: string;
  isExample: true;
};

export type ActivityLevel = "all" | "beginner" | "mid" | "pro";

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
  /** ข้อความนี้คือใบเสนอราคาจ้างฟรีแลนซ์ */
  quoteId?: string;
  /** ข้อความนี้คือคำขอใบเสนอราคา (D-094) */
  quoteRequestId?: string;
  /** ข้อความเสียง (เดโมเก็บเป็น data URL ในเครื่อง) */
  voice?: { durationSec: number; src?: string };
  /** รูปที่ส่งในแชท (เดโมเก็บเป็น data URL ในเครื่อง) */
  photo?: string;
};

export type ChatThread = {
  id: string;
  taskId?: string;
  listingId?: string;
  requestId?: string;
  /** ห้องสอบถามบริการฟรีแลนซ์ */
  gigId?: string;
  /** ห้องกลุ่มของกิจกรรม "หาเพื่อนทำกิจกรรม" — สมาชิก = ผู้ชวน + คนที่เข้าร่วม */
  activityId?: string;
  title: string;
  participantIds: string[];
  /** ห้องกลุ่มของออเดอร์: ลูกค้า + ผู้ขาย/ร้าน + ไรเดอร์ (D-114) — คุยส่วนตัวลูกค้า↔ไรเดอร์อยู่อีกห้อง */
  group?: true;
  lastMessage: string;
  lastAt: string;
  unread: number;
  /** คำนวณตอนอ่าน: ฉันปักหมุดห้องนี้ไว้ */
  pinned?: boolean;
  /** คำนวณตอนอ่าน: ข้อความล่าสุดมาจากอีกฝ่าย (รอฉันตอบ) */
  awaitingReply?: boolean;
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

export type ReportTarget = { type: "task" | "user" | "listing" | "message" | "lostfound" | "activity" | "gig" | "jobpost" | "general"; id: string };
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

/** รายการเงินในกระเป๋า Waddle ของผู้ซื้อ (เติมเงิน/จ่าย · D-114) */
/** เหรียญ Waddle (ภารกิจรายวัน · ดูโฆษณา · แลกคูปอง) */
export type CoinEntry = { id: string; label: string; amount: number; at: string };
export type CouponKind = "discount" | "freeship";
export type Coupon = { id: string; kind: CouponKind; amount: number; label: string; cost: number; at: string; expiresAt: string; usedAt?: string };
export type QuestId = "order" | "review" | "listing";
export type QuestView = { id: QuestId; title: string; hint: string; reward: number; progress: number; goal: number; claimed: boolean; href: string };
export type RewardsView = {
  coins: number;
  /** เช็กอินติดกันกี่วัน (นับรวมวันนี้ถ้าเช็กอินแล้ว) */
  streak: number;
  checkedInToday: boolean;
  /** เช็กอินไปแล้วกี่วันในรอบ 7 วันปัจจุบัน (0-7) */
  cycleDone: number;
  adsWatched: number;
  quests: QuestView[];
  coupons: Coupon[];
  log: CoinEntry[];
};

/** earnings = โอนรายได้จากงานที่รับเข้ากระเป๋า (ไม่ใช่เงินคืน ไม่หักจากค่าใช้จ่าย · B-39) */
export type CreditEntry = { id: string; label: string; amount: number; at: string; bank?: string; earnings?: true };

/** การถอนเงิน (DEMO): ไรเดอร์ถอนเข้าบัญชีตัวเอง · ร้านค้าถอนเข้าบัญชี Host เท่านั้น (D-115) */
export type Payout = { id: string; scope: "rider" | "shop"; amount: number; at: string; bank: string; storeId?: string };

export type WalletEntry = {
  id: string;
  taskId: string;
  label: string;
  amount: number;
  kind: "hold" | "release" | "refund";
  at: string;
  /** ส่วนที่เป็นเงินคืนค่าของที่สำรองจ่ายไป (ไม่ใช่รายได้) */
  reimburse?: number;
  /** ยอดขายของร้าน/สินค้าของฉัน (ไม่ใช่ค่าหิ้ว) */
  sale?: true;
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
  "profanity" | "sexual" | "companionship" | "sex_work" | "private_room" | "violence" | "self_harm" | "academic" | "substance" | "weapon" | "gamble" | "account" | "money" | "contact" | "price";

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
  /** ใช้จำลองข้อเสนอจากคนรับงาน (DEMO) */
  openedAt?: string;
  /** แก้ไขล่าสุดเมื่อ (D-071) — แก้แล้วข้อเสนอเดิมปิดทั้งหมด */
  editedAt?: string;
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
