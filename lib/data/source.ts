import type {
  Activity,
  ActivityCategory,
  AdminStats,
  AppNotification,
  Cart,
  CartLine,
  ChatMessage,
  ChatThread,
  DisputeReason,
  GiftMeta,
  LaundryMeta,
  LibraryMeta,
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
  WithdrawReason,
  ModerationLogEntry,
} from "@/lib/data/types";

export type NewTaskInput = {
  kind: Exclude<ServiceKind, "food">;
  title: string;
  pickup: { label: string; pointId?: string };
  dropoff: { label: string; pointId?: string; privateDetail?: string };
  items: TaskItem[];
  fee: number;
  note?: string;
  /** เวลารอคนรับ (นาที) — ไม่ระบุใช้ค่าตามประเภทงาน (WAIT_MINUTES) */
  waitMinutes?: number;
  listingId?: string;
  laundry?: LaundryMeta;
  library?: LibraryMeta;
  parcel?: ParcelMeta;
  gift?: GiftMeta;
};

export type NewRequestInput = {
  category: RequestCategory;
  title: string;
  detail: string;
  place: { label: string; pointId?: string };
  urgency: RequestUrgency;
  budget?: number;
};

export type NewOfferInput = { price: number; etaMin: number; message: string };

export type NewShopInput = {
  name: string;
  tagline: string;
  category: StoreCategory;
  delivery: "pickup" | "runner";
  pickupPointId: string;
  homemade: boolean;
  preorder: boolean;
  openHours: string;
  allergens?: string;
};

export type NewProductInput = { name: string; description: string; price: number; stock: number; allergens?: string };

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
};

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
  resetDemo(): Promise<void>;

  // places
  listPickupPoints(): Promise<PickupPoint[]>;

  // food
  listStores(category?: StoreCategory | "all"): Promise<Store[]>;
  getStore(id: string): Promise<Store | null>;
  listMenu(storeId: string): Promise<MenuItem[]>;
  getMenuItem(itemId: string): Promise<MenuItem | null>;
  listRounds(): Promise<OrderRound[]>;
  getCart(): Promise<Cart>;
  addToCart(storeId: string, line: Omit<CartLine, "lineId">): Promise<{ replacedStore: boolean }>;
  updateCartQty(lineId: string, qty: number): Promise<void>;
  setCartPickup(pointId: string): Promise<void>;
  setCartRound(roundId: string | null): Promise<void>;
  clearCart(): Promise<void>;
  checkoutCart(note?: string): Promise<Task>;

  // tasks
  listMyTasks(): Promise<Task[]>;
  getTask(id: string): Promise<Task | null>;
  createTask(input: NewTaskInput): Promise<Task>;
  /** ผู้ฝากจ่าย — ทำได้หลังมีคนรับงานแล้วเท่านั้น (เงินพักกลาง) */
  payTask(id: string): Promise<void>;
  cancelTask(id: string): Promise<void>;
  /** ผู้ฝากกด "ได้รับของแล้ว" → โอนเงินให้มดทันที (ไม่มีรหัสยืนยัน) */
  releaseTask(id: string): Promise<void>;
  /** ผู้ฝากขอเปลี่ยนคนรับงาน (ก่อนมดเริ่มงาน) → งานกลับขึ้นบอร์ด */
  replaceRunner(id: string): Promise<void>;
  /** โพสต์งานที่หมดเวลาอีกครั้ง */
  repostTask(id: string): Promise<void>;
  /** ปิดงาน/คำขอที่เลยเวลารอคนรับ — คืน true ถ้ามีอะไรเปลี่ยน */
  sweepExpired(): Promise<boolean>;
  /** DEMO: ทำให้งาน/คำขอหมดเวลาทันที */
  demoExpire(target: { type: "task" | "request"; id: string }): Promise<void>;
  /** DEMO: มดของงานนี้มีเหตุฉุกเฉินแล้วถอนตัว (ดูจากฝั่งผู้ฝาก) */
  demoRunnerWithdraw(id: string): Promise<void>;
  openDispute(id: string, reason: DisputeReason, detail: string): Promise<void>;
  submitReview(id: string, rating: number, comment: string): Promise<void>;
  /** DEMO: เลื่อนสถานะแทนอีกฝ่าย (ผู้ทดสอบมีบัญชีเดียว) */
  simulateNext(id: string): Promise<void>;

  // ant
  listOpenJobs(): Promise<Task[]>;
  listMyJobs(): Promise<Task[]>;
  acceptJob(id: string): Promise<void>;
  startJob(id: string): Promise<void>;
  /** มดแจ้งว่าส่งของแล้ว (รูปไม่บังคับ) */
  deliverJob(id: string, photo?: string): Promise<void>;
  /** มดถอนตัว/เหตุฉุกเฉิน → ออกจากงาน งานกลับขึ้นบอร์ดให้คนอื่นรับต่อ */
  withdrawJob(id: string, reason: WithdrawReason, note?: string): Promise<void>;
  listWallet(): Promise<WalletEntry[]>;

  // คำขอ "ฝากอื่น ๆ" + ข้อเสนอราคา
  listMyRequests(): Promise<ServiceRequest[]>;
  /** บอร์ดคำขอของคนอื่น (ฝั่งมด) */
  listRequestBoard(): Promise<ServiceRequest[]>;
  getRequest(id: string): Promise<ServiceRequest | null>;
  listOffers(requestId: string): Promise<Offer[]>;
  getOffer(id: string): Promise<Offer | null>;
  /** ตรวจโพสต์ก่อนสร้าง — block จะ throw พร้อมเหตุผล */
  createRequest(input: NewRequestInput): Promise<ServiceRequest>;
  cancelRequest(id: string): Promise<void>;
  extendRequest(id: string): Promise<void>;
  /** มด (ฉัน) เสนอราคา/แก้ข้อเสนอ → คืน threadId */
  sendOffer(requestId: string, input: NewOfferInput): Promise<string>;
  /** ผู้ฝาก (ฉัน) ยอมรับข้อเสนอ → สร้างงานรอจ่าย */
  acceptOffer(offerId: string): Promise<Task>;
  declineOffer(offerId: string): Promise<void>;
  /** DEMO: เดินเวลาให้มดส่งข้อเสนอเข้ามา / ให้ผู้ฝากยอมรับข้อเสนอของฉัน */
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
  submitIdCard(idNumber: string, cardPhoto: string, selfie: string, consent: boolean): Promise<void>;
  /** DEMO: อนุมัติเอกสารที่รอตรวจแทนแอดมิน */
  demoApproveVerification(): Promise<void>;
  /** DEMO: เข้าใช้เป็นนักศึกษา มจธ. (ยืนยันแล้ว) หรือคนนอก (ยังไม่ยืนยัน) */
  demoSignInAs(persona: "kmutt" | "external", via?: "google" | "facebook" | "phone"): Promise<void>;

  // ร้านของนักศึกษา
  getMyShop(): Promise<Store | null>;
  createShop(input: NewShopInput): Promise<Store>;
  updateShop(patch: Partial<Pick<Store, "isOpen" | "tagline" | "openHours" | "preorder">>): Promise<void>;
  addProduct(input: NewProductInput): Promise<void>;
  updateProduct(id: string, patch: Partial<Pick<MenuItem, "price" | "stock" | "name" | "description">>): Promise<void>;
  removeProduct(id: string): Promise<void>;
  listShopOrders(): Promise<Task[]>;
  /** DEMO: จำลองออเดอร์ใหม่เข้าร้านของฉัน */
  simulateShopOrder(): Promise<string>;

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

  // activities
  listActivities(category?: ActivityCategory | "all"): Promise<Activity[]>;
  getActivity(id: string): Promise<Activity | null>;
  createActivity(input: NewActivityInput): Promise<Activity>;
  joinActivity(id: string): Promise<void>;
  leaveActivity(id: string): Promise<void>;

  // lost & found
  listLostFound(type?: "lost" | "found"): Promise<LostFoundPost[]>;
  getLostFound(id: string): Promise<LostFoundPost | null>;
  createLostFound(input: NewLostFoundInput): Promise<LostFoundPost>;
  resolveLostFound(id: string): Promise<void>;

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
  openThread(target: { listingId?: string; lostFoundId?: string; userId: string; title: string }): Promise<string>;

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
  resolveDispute(taskId: string, resolution: "refund_user" | "release_ant"): Promise<void>;
  setReportStatus(id: string, status: Report["status"]): Promise<void>;
}
