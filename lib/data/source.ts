import type {
  Activity,
  ActivityCategory,
  AdminChatLine,
  AdminContentType,
  AdminStats,
  DisputeResolution,
  AppNotification,
  Cart,
  CartFulfil,
  CartLine,
  ChatMessage,
  ChatThread,
  DisputeReason,
  GiftMeta,
  Gig,
  BudgetRange,
  JobPost,
  MilestonePlan,
  PortfolioItem,
  Proposal,
  Tone,
  WorkMode,
  Quote,
  QuoteRequest,
  SkillCategory,
  LaundryMeta,
  LibraryMeta,
  PrintMeta,
  Listing,
  ListingCategory,
  MarketItem,
  MarketQuery,
  BannerTheme,
  ProfileReview,
  StorefrontView,
  ListingCondition,
  LostFoundPost,
  Me,
  MenuItem,
  OrderRound,
  ParcelMeta,
  PickupPoint,
  Report,
  ReportReason,
  ReportTarget,
  Review,
  Role,
  SearchResults,
  ServiceKind,
  Session,
  Store,
  StoreCategory,
  Task,
  TaskItem,
  Offer,
  RequestCategory,
  RequestUrgency,
  ServiceRequest,
  UserSummary,
  WalletEntry,
  CreditEntry,
  RewardsView,
  QuestId,
  Payout,
  WithdrawReason,
  ModerationLogEntry,
} from "@/lib/data/types";

export type NewTaskInput = {
  kind: Exclude<ServiceKind, "food">;
  title: string;
  pickup: { label: string; pointId?: string };
  dropoff: { label: string; pointId?: string; privateDetail?: string };
  items: TaskItem[];
  /** 0 = ให้คนรับงานเสนอราคา (D-057) */
  fee: number;
  /** ราคาทั่วไป (แนวทางให้คนรับงานเสนอ) */
  suggestedFee?: number;
  note?: string;
  /** เวลารอคนรับ (นาที) — ไม่ระบุใช้ค่าตามประเภทงาน (WAIT_MINUTES) */
  waitMinutes?: number;
  listingId?: string;
  /** งานฝากทั่วไป: หมวดที่คนฝากเลือก */
  requestCategory?: RequestCategory;
  laundry?: LaundryMeta;
  library?: LibraryMeta;
  parcel?: ParcelMeta;
  gift?: GiftMeta;
  print?: PrintMeta;
};

export type NewRequestInput = {
  category: RequestCategory;
  title: string;
  detail: string;
  place: { label: string; pointId?: string };
  urgency: RequestUrgency;
  budget?: number;
};

/** ใบเสนอราคาจ้างฟรีแลนซ์ */
export type NewQuoteInput = {
  title: string;
  scope: string;
  price: number;
  days: number;
  revisions: number;
  milestones?: MilestonePlan[];
  /** งานนัดเจอ (บริการแบบนัดเจอต้องใส่): วันเวลา ISO + สถานที่ */
  meetAt?: string;
  meetPlace?: string;
};

/** ฟรีแลนซ์สร้าง/แก้บริการของตัวเอง */
export type NewGigInput = {
  category: SkillCategory;
  /** จำเป็นเมื่อ category = "other" */
  customType?: string;
  tags?: string[];
  title: string;
  summary: string;
  description: string;
  mode: WorkMode;
  area?: string;
  emoji: string;
  tone: Tone;
  /** ราคาเริ่มต้น (ขั้นต่ำที่รับงาน · ไม่มีเพดาน · D-094) */
  minPrice: number;
  /** ระยะเวลาโดยทั่วไป (วัน) */
  days: number;
  includes: string[];
  portfolio: PortfolioItem[];
};

/** คำขอใบเสนอราคาจากหน้าบริการ (D-094) */
export type QuoteRequestInput = { answers?: { q: string; a: string }[]; detail: string; dueDays: number; budget?: number; mode: "online" | "onsite"; place?: string };

/** โพสต์งานหาฟรีแลนซ์ */
export type NewJobPostInput = {
  category: SkillCategory;
  /** จำเป็นเมื่อ category = "other" */
  customType?: string;
  mode: "online" | "onsite";
  place?: string;
  /** งานนัดเจอ: วันเวลาที่อยากนัด (ISO · ไม่บังคับ) */
  meetAt?: string;
  title: string;
  detail: string;
  references?: string;
  answers?: { q: string; a: string }[];
  budgetRange: BudgetRange;
  /** ตั้งราคาเดียว (D-093) · ไม่ส่ง = ให้ฟรีแลนซ์เสนอราคา */
  fixedPrice?: number;
  dueDays: number;
};

/** ใบเสนอราคา/ข้อเสนอที่ฟรีแลนซ์ส่งไปแล้ว รอลูกค้าตัดสินใจ */
export type OutgoingOffer = {
  kind: "quote" | "proposal" | "bid";
  id: string;
  title: string;
  price: number;
  days: number;
  at: string;
  href: string;
  jobId?: string;
  customerId: string;
  /** ภาพวัตถุตามหมวดงาน (D-059) */ emoji?: string;
};

/** แก้ประกาศขายของของฉัน */
export type ListingEditInput = { title: string; price: number; description: string };

/** ข้อเสนอของฟรีแลนซ์ต่อโพสต์งาน */
export type NewProposalInput = {
  price: number;
  days: number;
  revisions: number;
  scope: string[];
  message: string;
  gigId?: string;
  milestones?: MilestonePlan[];
  /** ขอรับงานตามราคาที่ผู้จ้างตั้ง (D-093) — ราคาใช้ของโพสต์เสมอ */ quick?: boolean;
};

export type NewOfferInput = { price: number; etaMin: number; message: string };

export type NewShopInput = {
  name: string;
  tagline: string;
  category: StoreCategory;
  delivery: "pickup" | "runner" | "both";
  pickupPointId: string;
  homemade: boolean;
  preorder: boolean;
  openHours: string;
  allergens?: string;
};

export type NewProductInput = {
  name: string;
  description: string;
  price: number;
  stock: number;
  allergens?: string;
  photo?: string;
  section?: string;
  /** ตัวเลือกให้ลูกค้าเลือก 1 อย่าง เช่น ขนาด/รส (อย่างน้อย 2 ตัวเลือก) */ optionGroupName?: string;
  optionNames?: string[];
};

export type NewListingInput = {
  title: string;
  price: number;
  condition: ListingCondition;
  category: ListingCategory;
  description: string;
  pickupPointId: string;
};

export type NewActivityInput = {
  title: string;
  category: ActivityCategory;
  startAt: string;
  place: string;
  capacity: number;
  description: string;
} & Partial<Pick<Activity, "poster" | "deadline" | "teamSize" | "prize" | "days" | "link" | "level" | "subject" | "bring">>;

export type NewLostFoundInput = Pick<LostFoundPost, "type" | "title" | "description" | "place" | "valuable" | "category">;

/**
 * สัญญาของแหล่งข้อมูล — mock (เฟส 0–5) และ supabase (เฟส 6) ต้อง implement ให้ครบ
 * เงินทุกจำนวนในเฟส 6 ต้องคำนวณฝั่งเซิร์ฟเวอร์ (ค่าที่ส่งมาจากหน้าจอเป็นเพียงข้อเสนอ)
 */
export interface DataSource {
  subscribe(listener: () => void): () => void;

  // session / users
  getSession(): Promise<Session>;
  getMe(): Promise<Me>;
  getUser(id: string): Promise<UserSummary | null>;
  listUsers(): Promise<UserSummary[]>;
  listReviewsFor(userId: string): Promise<Review[]>;
  setRole(role: Role): Promise<void>;
  setAntOnline(online: boolean): Promise<void>;
  login(): Promise<void>;
  logout(): Promise<void>;
  blockUser(userId: string): Promise<void>;
  unblockUser(userId: string): Promise<void>;
  /** เริ่มข้อมูลเดโมใหม่ · ระบุ mode เพื่ออยู่โหมดเดิม (shop = เปิดร้านตัวอย่างพร้อมออเดอร์ให้เลย) */
  resetDemo(mode?: Role, resetKey?: string): Promise<void>;

  // places
  listPickupPoints(): Promise<PickupPoint[]>;
  /** กรอกสถานที่นัดรับเอง → เก็บเป็น "จุดของฉัน" ใช้ซ้ำได้ (D-082) */
  addPickupPoint(input: { name: string; hint?: string }): Promise<PickupPoint>;
  deletePickupPoint(id: string): Promise<void>;

  // food
  listStores(category?: StoreCategory | "all"): Promise<Store[]>;
  getStore(id: string): Promise<Store | null>;
  listMenu(storeId: string): Promise<MenuItem[]>;
  /** เมนูของหลายร้านในคำขอเดียว (หน้าค้นหา) — เรียงตามร้านแบบเดียวกับ listMenu */
  listMenus(storeIds: string[]): Promise<MenuItem[]>;
  getMenuItem(itemId: string): Promise<MenuItem | null>;
  listRounds(): Promise<OrderRound[]>;
  getCart(): Promise<Cart>;
  /** ร้านต่างกลุ่ม (คนละศูนย์อาหาร) → ไม่ใส่ให้ ได้ split: true · ส่ง { replace: true } เพื่อล้างตะกร้าเดิมแล้วเริ่มใหม่ */
  addToCart(storeId: string, line: Omit<CartLine, "lineId">, opts?: { replace?: boolean }): Promise<{ replacedStore: boolean; split?: boolean }>;
  updateCartQty(lineId: string, qty: number): Promise<void>;
  setCartPickup(pointId: string): Promise<void>;
  setCartRound(roundId: string | null): Promise<void>;
  /** เลือกวิธีรับของ (ร้านนักศึกษา/ของในตลาด): นัดรับเอง หรือให้คนรับงานหิ้วส่ง (D-130) */
  setCartFulfil(mode: CartFulfil): Promise<void>;
  clearCart(): Promise<void>;
  /** fee = ค่าหิ้วที่ผู้สั่งตั้งเอง (ออเดอร์ปกติ · 0 = ให้คนรับงานเสนอราคา) · สั่งรวมรอบใช้ส่วนแบ่งของรอบ · ร้านนักศึกษาแบบรับเอง = 0 */
  /** mode: หลายสถานที่ → "together" ไรเดอร์คนเดียว (ค่าหิ้ว × จำนวนสถานที่) · "split" แยกเป็นงานละสถานที่ (คืนงานแรก) */
  checkoutCart(note?: string, fee?: number, mode?: "together" | "split"): Promise<Task>;

  // tasks
  listMyTasks(): Promise<Task[]>;
  getTask(id: string): Promise<Task | null>;
  createTask(input: NewTaskInput): Promise<Task>;
  /** คนฝากจ่าย — ทำได้หลังมีคนรับงานแล้วเท่านั้น (ระบบถือเงินไว้) */
  /** method = credit → ตัดจากกระเป๋า Waddle (ต้องมียอดพอ) · demo = จำลอง ไม่ตัดเงิน */
  payTask(id: string, method?: "credit" | "demo", couponId?: string): Promise<void>;
  cancelTask(id: string): Promise<void>;
  /** แก้ไขงานของฉันที่ยังไม่มีคนรับ (สถานะ open): หมายเหตุ ค่าหิ้ว จุดส่ง */
  updateTask(id: string, input: { note: string; fee: number; dropoffPointId?: string }): Promise<void>;
  /** คนฝากกด "ได้รับของแล้ว" → โอนเงินให้คนรับงานทันที (ไม่มีรหัสยืนยัน) */
  releaseTask(id: string): Promise<void>;
  /** คนฝากขอเปลี่ยนคนรับงาน (ก่อนคนรับงานเริ่มงาน) → งานกลับขึ้นบอร์ด */
  replaceRunner(id: string): Promise<void>;
  /** โพสต์งานที่หมดเวลาอีกครั้ง */
  repostTask(id: string): Promise<void>;
  /** ลบงานของฉันที่หมดเวลา/ยกเลิกแล้วออกจากรายการ */
  deleteTask(id: string): Promise<void>;
  /** ปิดงาน/คำขอที่เลยเวลารอคนรับ — คืน true ถ้ามีอะไรเปลี่ยน */
  sweepExpired(): Promise<boolean>;
  /** DEMO: ทำให้งาน/คำขอหมดเวลาทันที */
  demoExpire(target: { type: "task" | "request"; id: string }): Promise<void>;
  /** DEMO: คนรับงานของงานนี้มีเหตุฉุกเฉินแล้วถอนตัว (ดูจากฝั่งคนฝาก) */
  demoRunnerWithdraw(id: string): Promise<void>;
  /** photos = data URL รูปหลักฐาน (สูงสุด 4) เก็บไว้ให้แอดมินเห็น (B-52) */
  openDispute(id: string, reason: DisputeReason, detail: string, photos?: string[]): Promise<void>;
  submitReview(id: string, rating: number, comment: string): Promise<void>;
  /** รีวิวร้านของออเดอร์นี้ (แยกจากรีวิวคนรับงาน) · โหมด supabase ยังไม่รองรับ */
  /** storeId = ร้านที่รีวิว (ออเดอร์หลายร้าน) · ไม่ระบุ = ร้านหลักของออเดอร์ */
  submitStoreReview(taskId: string, rating: number, comment: string, storeId?: string): Promise<void>;
  /** รีวิวของร้าน (ใหม่สุดก่อน) */
  listStoreReviews(storeId: string): Promise<Review[]>;
  /** DEMO: เลื่อนสถานะแทนอีกฝ่าย (ผู้ทดสอบมีบัญชีเดียว) */
  simulateNext(id: string): Promise<void>;

  // ant
  listOpenJobs(): Promise<Task[]>;
  listMyJobs(): Promise<Task[]>;
  acceptJob(id: string): Promise<void>;
  /** คนรับงาน (ฉัน) เสนอค่าหิ้วอื่นให้งานในมอที่ยังไม่มีคนรับ — เสนอซ้ำ = แก้ข้อเสนอเดิม (D-054) */
  bidJob(id: string, input: { fee: number; message?: string }): Promise<void>;
  /** คนรับงาน (ฉัน) ถอนข้อเสนอค่าหิ้วของงานนี้ */
  withdrawBid(id: string): Promise<void>;
  /** คนฝาก (ฉัน) เลือกข้อเสนอค่าหิ้ว → คนเสนอได้งานในราคานั้น รอคนฝากชำระเงิน */
  acceptBid(taskId: string, bidId: string): Promise<void>;
  declineBid(taskId: string, bidId: string): Promise<void>;
  /** DEMO: คนรับงานคนอื่นเสนอค่าหิ้วเข้ามาที่งานของฉัน */
  demoTaskBid(id: string): Promise<void>;
  /** DEMO: คนฝากเลือกข้อเสนอค่าหิ้วของฉัน */
  demoAcceptMyBid(id: string): Promise<void>;
  startJob(id: string): Promise<void>;
  /** ฟรีแลนซ์ขอเลื่อนกำหนดส่ง (บวกวัน) · แจ้งผู้จ้างในแชท */
  extendFreelanceDeadline(id: string, days: number, reason: string): Promise<void>;
  /** ออเดอร์ร้าน: แจ้งลูกค้าว่าของพร้อมให้รับแล้ว */
  markOrderReady(id: string): Promise<void>;
  /** คนรับงานส่งใบเสร็จค่าของ (รูป + ยอดจริง) → ระบบคืนส่วนต่างจากงบให้คนฝาก */
  submitReceipt(id: string, photo: string, amount: number): Promise<void>;
  /** คนรับงานกดยกเลิกงานให้ (คนฝากทักแชทมาขอ) — คนฝากยกเลิกเองไม่ได้หลังมีคนรับงาน */
  runnerCancelJob(id: string, note?: string): Promise<void>;
  /** คนรับงานแจ้งว่าส่งของแล้ว (รูปไม่บังคับ) */
  /** handoff "drop" (วางไว้ให้) ต้องมีรูป · D-101 */
  deliverJob(id: string, photo?: string, handoff?: "hand" | "drop"): Promise<void>;
  /** DEMO: ทำเหมือนเลยเวลาโอนอัตโนมัติแล้ว */
  demoAutoRelease(id: string): Promise<void>;
  /** คนรับงานถอนตัว/เหตุฉุกเฉิน → ออกจากงาน งานกลับขึ้นบอร์ดให้คนอื่นรับต่อ */
  withdrawJob(id: string, reason: WithdrawReason, note?: string): Promise<void>;
  listWallet(): Promise<WalletEntry[]>;
  /** กระเป๋า Waddle ของผู้ซื้อ (DEMO) */
  getCredit(): Promise<number>;
  /** เหรียญ Waddle (DEMO): ภารกิจรายวัน · ดูโฆษณา · แลกคูปอง */
  getRewards(): Promise<RewardsView>;
  checkIn(): Promise<number>;
  watchAd(): Promise<number>;
  claimQuest(id: QuestId): Promise<number>;
  redeemCoupon(offerId: string): Promise<void>;
  /** คูปองที่ยังใช้ได้ (ไม่หมดอายุ ยังไม่ใช้) */
  listMyCoupons(): Promise<import("@/lib/data/types").Coupon[]>;
  listCreditLog(): Promise<CreditEntry[]>;
  topUp(amount: number, bank: string): Promise<number>;
  /** ประวัติถอนเงิน (ไรเดอร์ + ร้านที่ฉันเป็น Host) */
  listPayouts(): Promise<Payout[]>;
  /** ถอนเงินรายได้: scope "shop" ได้เฉพาะ Host เท่านั้น (D-115) */
  withdraw(scope: "rider" | "shop", amount: number, bank: string): Promise<Payout>;
  /** Host ชวนเพื่อนมาช่วยดูแลร้าน / เอาออก */
  addShopStaff(userId: string): Promise<void>;
  removeShopStaff(userId: string): Promise<void>;
  /** ผู้ช่วยออกจากร้านเอง (B-99) */
  leaveShopStaff(): Promise<void>;
  /** ร้านที่ชวนฉันเป็นผู้ช่วยและยังรอฉันตอบ (B-99) */
  listMyShopInvites(): Promise<Store[]>;
  respondShopInvite(storeId: string, accept: boolean): Promise<void>;
  getFavoriteStoreIds(): Promise<string[]>;
  /** เมนูอาหารที่กดหัวใจไว้ (ทุกเมนูกดได้) */
  getFavoriteItemIds(): Promise<string[]>;
  listFavoriteMenu(): Promise<(MenuItem & { storeName: string })[]>;
  toggleFavoriteItem(itemId: string): Promise<boolean>;
  /** คืนค่าสถานะใหม่ (true = ถูกใจแล้ว) */
  toggleFavoriteStore(storeId: string): Promise<boolean>;

  // คำขอ "ฝากอื่น ๆ" + ข้อเสนอราคา
  listMyRequests(): Promise<ServiceRequest[]>;
  /** บอร์ดคำขอของคนอื่น (ฝั่งคนรับงาน) */
  listRequestBoard(): Promise<ServiceRequest[]>;
  getRequest(id: string): Promise<ServiceRequest | null>;
  listOffers(requestId: string): Promise<Offer[]>;
  getOffer(id: string): Promise<Offer | null>;
  /** ตรวจโพสต์ก่อนสร้าง — block จะ throw พร้อมเหตุผล */
  createRequest(input: NewRequestInput): Promise<ServiceRequest>;
  cancelRequest(id: string): Promise<void>;
  /** แก้ประกาศ (ยังเปิดอยู่) → ข้อเสนอเดิมปิดทั้งหมด ผู้เสนอต้องดูรายละเอียดใหม่ (D-071) */
  updateRequest(id: string, input: { title: string; detail: string; budget?: number }): Promise<void>;
  extendRequest(id: string): Promise<void>;
  /** คนรับงาน (ฉัน) เสนอราคา/แก้ข้อเสนอ → คืน threadId */
  sendOffer(requestId: string, input: NewOfferInput): Promise<string>;
  /** คนฝาก (ฉัน) ยอมรับข้อเสนอ → สร้างงานรอจ่าย */
  acceptOffer(offerId: string): Promise<Task>;
  declineOffer(offerId: string): Promise<void>;
  /** DEMO: เดินเวลาให้คนรับงานส่งข้อเสนอเข้ามา / ให้คนฝากยอมรับข้อเสนอของฉัน */
  tickRequest(id: string): Promise<void>;
  simulateRequesterAccept(offerId: string): Promise<string>;
  // แอดมิน: บันทึกการคัดกรองอัตโนมัติ (ดูย้อนหลังเท่านั้น ไม่ต้องอนุมัติ)
  listModerationLog(): Promise<ModerationLogEntry[]>;

  // บัญชีและการยืนยันตัวตน (DEMO: รหัส OTP คืนค่ากลับมาให้แสดงบนจอ)
  startEmailOtp(email: string): Promise<string>;
  confirmEmailOtp(code: string): Promise<void>;
  submitStudentCard(studentId: string, photo: string): Promise<void>;
  startPhoneOtp(phone: string): Promise<string>;
  confirmPhoneOtp(code: string): Promise<void>;
  linkSocial(provider: "google" | "facebook"): Promise<void>;
  /** บุคคลทั่วไป: บัตรประชาชนไทย (13 หลัก) หรือพาสปอร์ต (6–9 ตัว + ประเทศที่ออก) · D-122 */
  submitIdCard(idNumber: string, cardPhoto: string, selfie: string, consent: boolean, docType?: "thai_id" | "passport", country?: string): Promise<void>;
  /** บุคคลทั่วไป: สมัครด้วยอีเมล + รหัสผ่าน แล้วเข้าสู่ระบบให้เลย (D-122) */
  signUpWithPassword(email: string, password: string, name: string): Promise<void>;
  signInWithPassword(email: string, password: string): Promise<void>;
  /** เข้าสู่ระบบ/สมัครด้วย Google — true = เบราว์เซอร์กำลังเด้งไปหน้า Google (กลับมาที่ next) · false = เข้าเสร็จแล้วในหน้าเดิม (เดโม) */
  signInWithGoogle(next?: string): Promise<boolean>;
  /** DEMO: อนุมัติเอกสารที่รอตรวจแทนแอดมิน */
  demoApproveVerification(): Promise<void>;
  /** DEMO: เข้าใช้เป็นนักศึกษา มจธ. (ยืนยันแล้ว) หรือคนนอก (ยังไม่ยืนยัน) */
  demoSignInAs(persona: "kmutt" | "external", via?: "google" | "facebook" | "phone"): Promise<void>;
  /** เข้าสู่ระบบด้วยอีเมลมหาวิทยาลัย (@mail.kmutt.ac.th): ขอรหัส 6 หลัก — เดโมคืนรหัสกลับมาแสดง ระบบจริงส่งเข้าอีเมล */
  requestLoginCode(email: string): Promise<string>;
  confirmLoginCode(email: string, code: string): Promise<void>;

  // ร้านของนักศึกษา
  getMyShop(): Promise<Store | null>;
  createShop(input: NewShopInput): Promise<Store>;
  updateShop(patch: Partial<Pick<Store, "isOpen" | "tagline" | "openHours" | "preorder" | "delivery" | "pickupPointId">>): Promise<void>;
  addProduct(input: NewProductInput): Promise<void>;
  updateProduct(id: string, patch: Partial<Pick<MenuItem, "price" | "stock" | "name" | "description" | "soldOut">>): Promise<void>;
  removeProduct(id: string): Promise<void>;
  listShopOrders(): Promise<Task[]>;
  /** DEMO: จำลองออเดอร์ใหม่เข้าร้านของฉัน */
  simulateShopOrder(): Promise<string>;
  /** DEMO: เติมสินค้า + ออเดอร์ย้อนหลัง 30 วัน ให้หน้าภาพรวมร้านมีข้อมูล · คืนจำนวนออเดอร์ที่เติม */
  seedShopDemo(): Promise<number>;
  /** ทวงลูกค้า (ยังไม่จ่าย/ยังไม่กดรับของ) ผ่านข้อความในแชทออเดอร์ */
  remindShopCustomer(taskId: string): Promise<void>;

  // ห่านประจำตัว
  /** DEMO: เพิ่มจำนวนงานสำเร็จเพื่อดูห่านกลายร่าง */
  bumpGoose(track: "user" | "ant", by?: number): Promise<void>;
  clearEvolution(): Promise<void>;

  // market
  listListings(opts?: { category?: ListingCategory | "all"; query?: string }): Promise<Listing[]>;
  /** ฟีดตลาดหน้าแรก: ประกาศ + สินค้าร้านนักศึกษา (popular = ขายดี, new = ใหม่ล่าสุด) */
  listMarketItems(opts?: MarketQuery): Promise<MarketItem[]>;

  /* ---------- หน้าโปรไฟล์ร้าน (แบบตะกร้า TikTok) ---------- */
  getStorefront(userId: string): Promise<StorefrontView | null>;
  /** จัดหน้าร้านของฉัน: แบนเนอร์ (ธีม/รูป) ข้อความ สินค้าแนะนำ ≤ 3 แนะนำตัว */
  updateStorefront(input: {
    theme: BannerTheme;
    bannerImage?: string | null;
    headline: string;
    pinnedIds: string[];
    bio: string;
    /** หมวดย่อยในร้าน: id สินค้า → ชื่อหมวด (ค่าว่าง = ใช้ค่าเริ่มต้น) */
    sections?: Record<string, string>;
  }): Promise<void>;
  setFollow(userId: string, follow: boolean): Promise<void>;
  /** ตั้งรูปโปรไฟล์ของฉัน (รูปที่อัปโหลด หรือ "preset:<key>") · null = ใช้อักษรย่อ */
  setMyAvatar(avatar: string | null): Promise<void>;
  /** ชื่อที่แสดง (ชื่อเล่นก็ได้) 2–30 ตัวอักษร */
  setMyName(name: string): Promise<void>;
  /** คณะ/ชั้นปีของฉัน (คน มจธ. เลือกจาก lib/faculties.ts · บุคคลทั่วไป = "บุคคลทั่วไป · คำบอกสั้น ๆ") · D-129 */
  setMyFaculty(faculty: string, year: number | null): Promise<void>;
  /** เบอร์มือถือที่ผู้ใช้ใส่เอง (ยังไม่ยืนยันทาง SMS) · อีกฝ่ายเห็นหลังชำระเงิน · ว่าง = ลบ (B-68) */
  setMyPhone(phone: string): Promise<void>;
  /** ชื่อผู้ใช้ (@username) ไม่ซ้ำ · ส่ง "" = ลบ */
  setMyUsername(username: string): Promise<void>;
  /** ฐานลูกค้า = คนที่ติดตามฉัน */
  listMyFollowers(): Promise<UserSummary[]>;
  /** ร้าน/คนที่ฉันติดตาม */
  listFollowing(): Promise<UserSummary[]>;
  listProfileReviews(userId: string): Promise<ProfileReview[]>;
  submitProfileReview(userId: string, input: { rating: number; comment: string; tags: string[] }): Promise<void>;
  /** DEMO: ผู้ขายคนนี้ลงของใหม่ → ผู้ติดตามได้แจ้งเตือน */
  demoSellerPostNew(userId: string): Promise<string>;
  getListing(id: string): Promise<Listing | null>;
  createListing(input: NewListingInput): Promise<Listing>;
  /** เจ้าของประกาศ: แก้ชื่อ ราคา รายละเอียด */
  updateListing(id: string, input: ListingEditInput): Promise<void>;
  /** เจ้าของประกาศ: ขายแล้ว / ยกเลิกจอง / เปิดขายอีกครั้ง */
  setListingStatus(id: string, status: Listing["status"]): Promise<void>;
  deleteListing(id: string): Promise<void>;

  // activities
  listActivities(category?: ActivityCategory | "all"): Promise<Activity[]>;
  getActivity(id: string): Promise<Activity | null>;
  createActivity(input: NewActivityInput): Promise<Activity>;
  /** เข้าร่วมแล้วระบบสร้าง/เข้าห้องแชทกลุ่มของกิจกรรมให้ — คืน id ห้อง */
  joinActivity(id: string): Promise<string>;
  leaveActivity(id: string): Promise<void>;
  /** คนจัดยกเลิกกิจกรรม — ลบกิจกรรมและห้องแชทกลุ่ม แจ้งสมาชิกทุกคน (B-79) */
  cancelActivity(id: string): Promise<void>;
  /** คนจัดแก้ไขกิจกรรม (ประเภทเปลี่ยนไม่ได้ · ที่นั่งไม่ต่ำกว่าคนที่เข้าร่วมแล้ว) (B-79) */
  updateActivity(id: string, input: NewActivityInput): Promise<void>;
  /** ห้องแชทกลุ่มของกิจกรรม (เฉพาะผู้ชวน/สมาชิก) — null ถ้ายังไม่ได้เข้าร่วม */
  getActivityChat(id: string): Promise<string | null>;

  // lost & found
  listLostFound(type?: "lost" | "found"): Promise<LostFoundPost[]>;
  getLostFound(id: string): Promise<LostFoundPost | null>;
  createLostFound(input: NewLostFoundInput): Promise<LostFoundPost>;
  resolveLostFound(id: string): Promise<void>;
  /** เจ้าของลบประกาศ (B-79) */
  deleteLostFound(id: string): Promise<void>;
  /** เจ้าของแก้ไขประกาศ (ประเภทหาย/เจอเปลี่ยนไม่ได้) (B-79) */
  updateLostFound(id: string, input: NewLostFoundInput): Promise<void>;

  // chat
  listThreads(): Promise<ChatThread[]>;
  getThread(id: string): Promise<ChatThread | null>;
  listMessages(threadId: string): Promise<ChatMessage[]>;
  sendMessage(threadId: string, text: string): Promise<void>;
  markThreadRead(threadId: string): Promise<void>;
  /** ปัก/เลิกปักหมุดแชท (สูงสุด MAX_PINNED ห้อง) */
  setThreadPinned(threadId: string, pinned: boolean): Promise<void>;
  /** ตั้งชื่อเล่นให้ผู้ใช้ (เห็นเฉพาะฉัน) — ส่งค่าว่างเพื่อลบ */
  setNickname(userId: string, nickname: string): Promise<void>;
  sendVoiceMessage(threadId: string, voice: { durationSec: number; src?: string }): Promise<void>;
  /** ส่งรูปในแชท · โหมด supabase ยังไม่รองรับ (ยังไม่มีคอลัมน์รูปในตาราง messages) — หน้าแชทซ่อนปุ่มเอง */
  sendPhotoMessage(threadId: string, photo: string): Promise<void>;
  openThread(target: { listingId?: string; lostFoundId?: string; userId: string; title: string }): Promise<string>;

  // จ้างฟรีแลนซ์ (เลือกคนตามฝีมือ · ทำออนไลน์หรือนัดเจอ)
  listGigs(opts?: { category?: SkillCategory | "all"; query?: string; ownerId?: string; includePaused?: boolean }): Promise<Gig[]>;
  getGig(id: string): Promise<Gig | null>;
  /** ทักถามก่อน (ส่งข้อความเปิดให้) → id ห้องแชท (ยังไม่มีการเงิน) */
  openGigThread(gigId: string, opener?: string): Promise<string>;
  /** ส่งคำขอใบเสนอราคา → คืน id ห้องแชทกับฟรีแลนซ์ (D-094) */
  requestQuote(gigId: string, input: QuoteRequestInput): Promise<string>;
  listQuoteRequests(threadId: string): Promise<QuoteRequest[]>;
  listQuotes(threadId: string): Promise<Quote[]>;
  /** ใบเสนอราคา + ข้อเสนอที่ฉันส่งไปแล้ว รอลูกค้าตอบ (ฝั่งฟรีแลนซ์) */
  listMyOutgoing(): Promise<OutgoingOffer[]>;
  /** ถอนข้อเสนอที่ส่งให้โพสต์ของลูกค้า (ก่อนลูกค้าเลือก) */
  withdrawProposal(id: string): Promise<void>;
  /** ฉันเป็นฟรีแลนซ์: ส่งใบเสนอราคาในแชท */
  sendQuote(threadId: string, input: NewQuoteInput): Promise<string>;
  /** DEMO: ฟรีแลนซ์อีกฝั่งส่งใบเสนอราคามาในแชท */
  demoSellerQuote(threadId: string): Promise<string>;
  acceptQuote(quoteId: string): Promise<Task>;
  declineQuote(quoteId: string, reason?: string): Promise<void>;
  /** ฟรีแลนซ์ส่งงาน (ข้อความ + ลิงก์ไฟล์) → รอผู้จ้างตรวจ */
  deliverWork(taskId: string, input: { note: string; link?: string }): Promise<void>;
  /** ผู้จ้างขอแก้ (ใช้สิทธิ์แก้ 1 ครั้ง) → งานกลับไปกำลังทำ */
  requestRevision(taskId: string, note: string): Promise<void>;
  /** ฝั่งฟรีแลนซ์: สร้าง/แก้/พักบริการของฉัน */
  createGig(input: NewGigInput): Promise<Gig>;
  updateGig(id: string, input: NewGigInput): Promise<void>;
  setGigStatus(id: string, status: "active" | "paused"): Promise<void>;
  /** DEMO: ลูกค้าทักมาถามบริการของฉัน → id ห้องแชท */
  demoCustomerInquiry(gigId: string): Promise<string>;
  /** DEMO: ลูกค้ายอมรับใบเสนอราคาของฉันและจ่ายเงิน → id งาน */
  demoBuyerAcceptQuote(quoteId: string): Promise<string>;
  /** โพสต์งานหาฟรีแลนซ์ (ผู้จ้าง) */
  createJobPost(input: NewJobPostInput): Promise<JobPost>;
  listMyJobPosts(): Promise<JobPost[]>;
  getJobPost(id: string): Promise<JobPost | null>;
  listProposals(jobId: string): Promise<Proposal[]>;
  /** เลือกข้อเสนอ → งานรอชำระ */
  acceptProposal(proposalId: string): Promise<Task>;
  closeJobPost(id: string): Promise<void>;
  /** แก้โพสต์ (ยังเปิดรับข้อเสนอ) → ข้อเสนอเดิมปิดทั้งหมด ฟรีแลนซ์ต้องดูรายละเอียดใหม่ (D-071) */
  updateJobPost(id: string, input: NewJobPostInput): Promise<void>;
  /** ลบโพสต์ (ยังไม่ได้จ้าง) พร้อมข้อเสนอทั้งหมด */
  deleteJobPost(id: string): Promise<void>;
  /** ฝั่งฟรีแลนซ์: บอร์ดงานที่ลูกค้าโพสต์ (ไม่รวมของตัวเอง) */
  listJobBoard(): Promise<JobPost[]>;
  sendProposal(jobId: string, input: NewProposalInput): Promise<string>;
  /** DEMO: ลูกค้าเลือกข้อเสนอของฉันและจ่ายเงิน → id งาน */
  demoClientAcceptProposal(proposalId: string): Promise<string>;

  // notifications
  listNotifications(): Promise<AppNotification[]>;
  markAllNotificationsRead(): Promise<void>;

  // safety / reports
  createReport(target: ReportTarget, reason: ReportReason, detail: string): Promise<void>;

  // search
  search(query: string): Promise<SearchResults>;

  // admin
  getAdminStats(): Promise<AdminStats>;
  listDisputes(): Promise<Task[]>;
  listReports(): Promise<Report[]>;
  /** split: คืนคนฝาก opts.refund บาท ที่เหลือโอนให้คนรับงาน · opts.note = เหตุผลที่ส่งเข้าแชท (D-127) */
  resolveDispute(taskId: string, resolution: DisputeResolution, opts?: { refund?: number; note?: string }): Promise<void>;
  /** ประวัติแชทของงาน (แอดมินอ่านประกอบข้อพิพาท · อ่านอย่างเดียว) */
  adminTaskMessages(taskId: string): Promise<AdminChatLine[]>;
  setReportStatus(id: string, status: Report["status"]): Promise<void>;
  /** แอดมินนำเนื้อหาที่ถูกรายงานออก (B-107) */
  adminRemoveContent(type: AdminContentType, id: string, reason?: string): Promise<void>;
  /** แอดมินระงับ/ยกเลิกระงับบัญชี (B-107) */
  adminSetSuspended(userId: string, suspended: boolean, reason?: string): Promise<void>;
  /** รายชื่อบัญชีที่ถูกระงับ (แอดมินเท่านั้น · R-12: รายชื่อผู้ใช้ทั่วไปไม่มีสถานะระงับ) */
  adminListSuspended(): Promise<string[]>;
}
