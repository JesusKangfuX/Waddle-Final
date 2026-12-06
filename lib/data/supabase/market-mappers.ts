/**
 * แปลงแถวจากฐานข้อมูล (snake_case) → type ของหน้าจอ (lib/data/types.ts) — ส่วนของ fork D2
 * ตลาด ร้าน เมนู กิจกรรม ของหาย หน้าร้าน แชท · ฟังก์ชันล้วน ไม่แตะ Supabase (ทดสอบได้ใน Node)
 * (ผู้ใช้/งาน อยู่ใน ./mappers ของ D1)
 */
import type {
  Activity,
  BannerTheme,
  ChatMessage,
  ChatThread,
  Listing,
  LostFoundPost,
  MenuItem,
  MenuOptionGroup,
  OrderRound,
  PickupPoint,
  Store,
  Storefront,
  Tone,
} from "@/lib/data/types";

/** เวลาจาก PostgREST ("…+00:00", ไมโครวินาที) → ISO แบบเดียวกับ mock ("…Z") */
export function toIso(v: string | null | undefined): string {
  if (!v) return "";
  const t = Date.parse(v);
  return Number.isNaN(t) ? v : new Date(t).toISOString();
}
const opt = <T>(v: T | null | undefined): T | undefined => (v === null || v === undefined ? undefined : v);
const num = (v: unknown): number => (typeof v === "number" ? v : Number(v ?? 0));

/* ---------------- จุดนัดรับ ---------------- */
export type PickupPointRow = { id: string; name: string; area: string; hint: string; map_x: number | string; map_y: number | string };
/** ลำดับเดียวกับข้อมูลตัวอย่าง (ตารางไม่มีคอลัมน์ลำดับ) */
const POINT_ORDER = ["pp-canteen", "pp-lecture", "pp-library", "pp-dorm", "pp-gate", "pp-gym"];
export function mapPickupPoint(r: PickupPointRow): PickupPoint {
  return { id: r.id, name: r.name, area: r.area, hint: r.hint, mapX: num(r.map_x), mapY: num(r.map_y), isExample: true };
}
export function sortPickupPoints(list: PickupPoint[]): PickupPoint[] {
  const rank = (id: string) => {
    const i = POINT_ORDER.indexOf(id);
    return i < 0 ? POINT_ORDER.length : i;
  };
  return [...list].sort((a, b) => rank(a.id) - rank(b.id) || a.name.localeCompare(b.name, "th"));
}

/* ---------------- ร้าน + เมนู ---------------- */
export type StoreRow = {
  id: string;
  name: string;
  category: Store["category"];
  tagline: string;
  location: string;
  rating: number | string;
  rating_count: number;
  eta_min: number;
  fee: number;
  distance_m: number;
  is_open: boolean;
  open_hours: string;
  tone: Tone;
  is_example: boolean;
  owner_id: string | null;
  homemade: boolean;
  preorder: boolean;
  delivery: "pickup" | "runner" | null;
  pickup_point_id: string | null;
  allergens: string | null;
  created_at: string;
};
export function mapStore(r: StoreRow): Store {
  const s: Store = {
    id: r.id,
    name: r.name,
    category: r.category,
    tagline: r.tagline,
    location: r.location,
    rating: num(r.rating),
    ratingCount: r.rating_count,
    etaMin: r.eta_min,
    fee: r.fee,
    distanceM: r.distance_m,
    isOpen: r.is_open,
    openHours: r.open_hours,
    tone: r.tone,
    createdAt: toIso(r.created_at),
  };
  if (r.is_example) s.isExample = true;
  if (r.owner_id) {
    // ร้านของนักศึกษา: ส่งค่าครบเหมือนที่ createShop ใน mock ตั้งไว้
    s.ownerId = r.owner_id;
    s.homemade = r.homemade;
    s.preorder = r.preorder;
  } else {
    if (r.homemade) s.homemade = true;
    if (r.preorder) s.preorder = true;
  }
  if (r.delivery) s.delivery = r.delivery;
  if (r.pickup_point_id) s.pickupPointId = r.pickup_point_id;
  if (r.allergens) s.allergens = r.allergens;
  return s;
}
/** ร้านตัวอย่างตามลำดับในข้อมูลตัวอย่าง (ตารางไม่มีคอลัมน์ลำดับ · วันที่เข้าระบบของร้านตัวอย่างเท่ากันหมด) */
const STORE_ORDER = ["st-padaeng", "st-boat", "st-cha", "st-salad", "st-sweet", "st-ploy-cookie", "st-ping"];
/** ร้านที่เปิดอยู่ขึ้นก่อน (เหมือน mock) แล้วเรียงตามวันที่เข้าระบบ */
export function sortStores(list: Store[]): Store[] {
  const rank = (id: string) => {
    const i = STORE_ORDER.indexOf(id);
    return i < 0 ? STORE_ORDER.length : i;
  };
  return [...list].sort(
    (a, b) =>
      Number(b.isOpen) - Number(a.isOpen) ||
      (a.createdAt ?? "").localeCompare(b.createdAt ?? "") ||
      rank(a.id) - rank(b.id) ||
      a.id.localeCompare(b.id, "en", { numeric: true }),
  );
}

export type MenuItemRow = {
  id: string;
  store_id: string;
  name: string;
  description: string;
  price: number;
  section: string;
  art: MenuItem["art"];
  popular: boolean;
  sold_out: boolean;
  option_groups: MenuOptionGroup[] | null;
  stock: number | null;
  allergens: string | null;
  sold_count: number;
  created_at: string;
};
export function mapMenuItem(r: MenuItemRow): MenuItem {
  const m: MenuItem = {
    id: r.id,
    storeId: r.store_id,
    name: r.name,
    description: r.description,
    price: r.price,
    section: r.section,
    art: r.art,
    optionGroups: Array.isArray(r.option_groups) ? r.option_groups : [],
    soldCount: r.sold_count,
    createdAt: toIso(r.created_at),
  };
  if (r.popular) m.popular = true;
  // หมดแล้ว = ปิดขายเอง หรือสต็อกเหลือ 0 (เหมือน listMenu ใน mock)
  if (r.sold_out || r.stock === 0) m.soldOut = true;
  if (r.stock !== null && r.stock !== undefined) m.stock = r.stock;
  if (r.allergens) m.allergens = r.allergens;
  return m;
}
/** ลำดับเมนูตามที่ร้านลงไว้ (วันที่ แล้ว id แบบตัวเลข m-2 < m-10) */
export function sortMenu(list: MenuItem[]): MenuItem[] {
  return [...list].sort(
    (a, b) => (a.createdAt ?? "").localeCompare(b.createdAt ?? "") || a.id.localeCompare(b.id, "en", { numeric: true }),
  );
}

export type OrderRoundRow = {
  id: string;
  store_id: string;
  ant_id: string;
  depart_at: string;
  slots_left: number;
  pickup_point_id: string | null;
  fee_share: number;
};
export function mapRound(r: OrderRoundRow): OrderRound {
  return {
    id: r.id,
    storeId: r.store_id,
    antId: r.ant_id,
    departAt: toIso(r.depart_at),
    slotsLeft: r.slots_left,
    pickupPointId: r.pickup_point_id ?? "",
    feeShare: r.fee_share,
  };
}

/* ---------------- ตลาด ---------------- */
export type ListingRow = {
  id: string;
  seller_id: string;
  title: string;
  price: number;
  condition: Listing["condition"];
  category: Listing["category"];
  description: string;
  pickup_point_id: string | null;
  tone: Tone;
  created_at: string;
  status: Listing["status"];
  sold_count: number;
  art: Listing["art"] | null;
};
export function mapListing(r: ListingRow): Listing {
  const l: Listing = {
    id: r.id,
    sellerId: r.seller_id,
    title: r.title,
    price: r.price,
    condition: r.condition,
    category: r.category,
    description: r.description,
    pickupPointId: r.pickup_point_id ?? "",
    tone: r.tone,
    createdAt: toIso(r.created_at),
    status: r.status,
    soldCount: r.sold_count,
    isExample: true,
  };
  if (r.art) l.art = r.art;
  return l;
}
/** ขายแล้วไว้ท้าย แล้วใหม่สุดก่อน (เหมือน listListings ใน mock) */
export function sortListings(list: Listing[]): Listing[] {
  return [...list].sort((a, b) => Number(a.status === "sold") - Number(b.status === "sold") || b.createdAt.localeCompare(a.createdAt));
}

/* ---------------- หน้าร้าน ---------------- */
export type StorefrontRow = {
  user_id: string;
  theme: BannerTheme;
  banner_image: string | null;
  headline: string;
  pinned_ids: string[] | null;
  sections: Record<string, string> | null;
  base_followers: number;
  updated_at: string | null;
};
export const THEME_BY_TONE: Record<Tone, BannerTheme> = { orange: "orange", sky: "sky", grass: "mint", sun: "sun", red: "pink", ink: "grape" };

/** bannerUrl: แปลง path ใน bucket banners เป็น URL (ส่งมาจาก social.ts) */
export function mapStorefront(r: StorefrontRow, followerIds: string[], bannerUrl: (v: string) => string = (v) => v): Storefront {
  const sf: Storefront = {
    userId: r.user_id,
    theme: r.theme,
    headline: r.headline,
    pinnedIds: r.pinned_ids ?? [],
    followerIds,
    baseFollowers: r.base_followers,
  };
  if (r.banner_image) sf.bannerImage = bannerUrl(r.banner_image);
  if (r.sections && Object.keys(r.sections).length) sf.sections = r.sections;
  if (r.updated_at) sf.updatedAt = toIso(r.updated_at);
  return sf;
}
/** หน้าร้านตั้งต้นของคนที่ยังไม่เคยจัด (เหมือน storefrontOf ใน mock) */
export function defaultStorefront(userId: string, tone: Tone | undefined, followerIds: string[]): Storefront {
  return { userId, theme: THEME_BY_TONE[tone ?? "orange"], headline: "", pinnedIds: [], followerIds, baseFollowers: 0 };
}

/* ---------------- กิจกรรม + ของหาย ---------------- */
export type ActivityRow = {
  id: string;
  host_id: string;
  title: string;
  category: Activity["category"];
  start_at: string;
  place: string;
  capacity: number;
  description: string;
};
export function mapActivity(r: ActivityRow, participantIds: string[]): Activity {
  return {
    id: r.id,
    hostId: r.host_id,
    title: r.title,
    category: r.category,
    startAt: toIso(r.start_at),
    place: r.place,
    capacity: r.capacity,
    participantIds,
    description: r.description,
    isExample: true,
  };
}

export type LostFoundRow = {
  id: string;
  type: LostFoundPost["type"];
  title: string;
  description: string;
  place: string;
  at: string;
  poster_id: string;
  valuable: boolean;
  category: LostFoundPost["category"];
  status: LostFoundPost["status"];
};
export function mapLostFound(r: LostFoundRow): LostFoundPost {
  return {
    id: r.id,
    type: r.type,
    title: r.title,
    description: r.description,
    place: r.place,
    at: toIso(r.at),
    posterId: r.poster_id,
    valuable: r.valuable,
    category: r.category,
    status: r.status,
    isExample: true,
  };
}
/** ยังไม่เจอขึ้นก่อน แล้วใหม่สุดก่อน (เหมือน listLostFound ใน mock) */
export function sortLostFound(list: LostFoundPost[]): LostFoundPost[] {
  return [...list].sort((a, b) => Number(a.status === "resolved") - Number(b.status === "resolved") || b.at.localeCompare(a.at));
}

/* ---------------- แชท (แจ้งเตือนใช้ mapNotification ของ ./mappers) ---------------- */
export type ThreadRow = {
  id: string;
  task_id: string | null;
  listing_id: string | null;
  request_id: string | null;
  title: string;
  last_message: string;
  last_at: string;
  participant_ids: string[] | null;
  unread: number | null;
};
export function mapThread(r: ThreadRow, pinnedIds: string[]): ChatThread {
  const t: ChatThread = {
    id: r.id,
    title: r.title,
    participantIds: r.participant_ids ?? [],
    lastMessage: r.last_message,
    lastAt: toIso(r.last_at),
    unread: r.unread ?? 0,
    pinned: pinnedIds.includes(r.id),
  };
  const taskId = opt(r.task_id);
  const listingId = opt(r.listing_id);
  const requestId = opt(r.request_id);
  if (taskId) t.taskId = taskId;
  if (listingId) t.listingId = listingId;
  if (requestId) t.requestId = requestId;
  return t;
}
/** ปักหมุดขึ้นก่อน แล้วข้อความล่าสุดก่อน (เหมือน listThreads ใน mock) */
export function sortThreads(list: ChatThread[]): ChatThread[] {
  return [...list].sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)) || b.lastAt.localeCompare(a.lastAt));
}

export type MessageRow = {
  id: string;
  thread_id: string;
  sender_id: string | null;
  text: string;
  at: string;
  offer_id: string | null;
  voice_path: string | null;
  voice_duration: number | null;
};
/** voiceSrc: URL ชั่วคราวของไฟล์เสียง (หาได้จาก signedUrl ใน uploads.ts) */
export function mapMessage(r: MessageRow, voiceSrc?: string): ChatMessage {
  const m: ChatMessage = { id: r.id, threadId: r.thread_id, senderId: r.sender_id ?? "system", text: r.text, at: toIso(r.at) };
  if (r.offer_id) m.offerId = r.offer_id;
  if (r.voice_duration) m.voice = voiceSrc ? { durationSec: r.voice_duration, src: voiceSrc } : { durationSec: r.voice_duration };
  return m;
}
