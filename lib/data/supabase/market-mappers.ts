/**
 * แปลงแถวจากฐานข้อมูล (snake_case) → type ของหน้าจอ (lib/data/types.ts) — ส่วนของ fork D2
 * ตลาด ร้าน เมนู กิจกรรม ของหาย หน้าร้าน แชท · ฟังก์ชันล้วน ไม่แตะ Supabase (ทดสอบได้ใน Node)
 * (ผู้ใช้/งาน อยู่ใน ./mappers ของ D1)
 */
import type { Activity, BannerTheme, ChatMessage, ChatThread, Listing, LostFoundPost, MenuItem, MenuOptionGroup, OrderRound, PickupPoint, Store, Storefront, Tone } from "@/lib/data/types";

import { SEED_LISTING_PHOTOS } from "@/lib/data/listing-photos";
import { withLiveHours } from "@/lib/store-hours";

/** เวลาจาก PostgREST ("…+00:00", ไมโครวินาที) → ISO แบบเดียวกับ mock ("…Z") */
export function toIso(v: string | null | undefined): string {
  if (!v) return "";
  const t = Date.parse(v);
  return Number.isNaN(t) ? v : new Date(t).toISOString();
}
const opt = <T>(v: T | null | undefined): T | undefined => (v === null || v === undefined ? undefined : v);
const num = (v: unknown): number => (typeof v === "number" ? v : Number(v ?? 0));

/* ---------------- จุดนัดรับ ---------------- */
export type PickupPointRow = {
  id: string;
  name: string;
  area: string;
  hint: string;
  map_x: number | string | null;
  map_y: number | string | null;
  is_example?: boolean | null;
  owner_id?: string | null;
  seed_order?: number | null;
};
export function mapPickupPoint(r: PickupPointRow): PickupPoint {
  const p: PickupPoint = { id: r.id, name: r.name, area: r.area, hint: r.hint };
  // จุดที่ผู้ใช้กรอกเองไม่มีพิกัดบนแผนที่ตัวอย่าง (D-082)
  if (r.map_x !== null && r.map_x !== undefined) p.mapX = num(r.map_x);
  if (r.map_y !== null && r.map_y !== undefined) p.mapY = num(r.map_y);
  if (r.is_example ?? !r.owner_id) p.isExample = true;
  if (r.owner_id) p.ownerId = r.owner_id;
  return p;
}
/** ลำดับเดียวกับข้อมูลตัวอย่าง (seed_order) แล้วจุดที่ผู้ใช้เพิ่มเองตามชื่อ */
export function sortPickupPointRows<T extends PickupPointRow>(rows: T[]): T[] {
  return [...rows].sort((a, b) => (a.seed_order ?? 1e9) - (b.seed_order ?? 1e9) || a.name.localeCompare(b.name, "th"));
}
export function sortPickupPoints(list: PickupPoint[]): PickupPoint[] {
  return list;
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
  delivery: "pickup" | "runner" | "both" | null;
  pickup_point_id: string | null;
  allergens: string | null;
  created_at: string;
  photo?: string | null;
  canteen?: Store["canteen"] | null;
  counter_emoji?: string | null;
  staff_ids?: string[] | null;
  invited_ids?: string[] | null;
  host_id?: string | null;
  logo?: string | null;
  banner?: string | null;
  seed_order?: number | null;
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
  if (r.photo) s.photo = r.photo;
  if (r.canteen) s.canteen = r.canteen;
  if (r.counter_emoji) s.counterEmoji = r.counter_emoji;
  if (r.staff_ids?.length) s.staffIds = r.staff_ids;
  if (r.invited_ids?.length) s.invitedIds = r.invited_ids;
  if (r.host_id) s.hostId = r.host_id;
  if (r.logo) s.logo = r.logo;
  if (r.banner) s.banner = r.banner;
  // ร้านในโรงอาหาร/แบรนด์เปิด-ปิดตามเวลาจริง (lib/store-hours.ts)
  return withLiveHours(s);
}
/** ลำดับแถวเหมือนอาร์เรย์ใน mock: ข้อมูลตัวอย่างตาม seed_order แล้วร้าน/เมนูที่เพิ่มทีหลังตามเวลา */
export function sortRowsBySeed<T extends { seed_order?: number | null; created_at: string; id: string }>(rows: T[]): T[] {
  return [...rows].sort((a, b) => (a.seed_order ?? 1e9) - (b.seed_order ?? 1e9) || (a.created_at ?? "").localeCompare(b.created_at ?? "") || a.id.localeCompare(b.id, "en", { numeric: true }));
}
/** ร้านที่เปิดอยู่ขึ้นก่อน (เหมือน mock) — sort ของ JS เสถียร จึงคงลำดับเดิมภายในกลุ่ม (เรียงแถวด้วย sortRowsBySeed ก่อน) */
export function sortStores(list: Store[]): Store[] {
  return [...list].sort((a, b) => Number(b.isOpen) - Number(a.isOpen));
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
  pic?: MenuItem["pic"] | null;
  custom?: boolean | null;
  photo?: string | null;
  seed_order?: number | null;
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
  if (r.pic) m.pic = r.pic;
  if (r.custom) m.custom = true;
  if (r.photo) m.photo = fixStockPhoto(r.photo, r.name, r.id);
  return m;
}
/** omelet.webp เป็นรูปข้าวกะเพราไข่ข้น → เมนูไข่เจียวที่ไม่ใช่กะเพราใช้รูปไข่เจียวใบอื่นแทน (ตรงกับ seed-stock-photos ใน mock) */
function fixStockPhoto(photo: string, name: string, id: string): string {
  // rice-egg.jpg เป็นรูปบิบิมบับเกาหลี ไม่ใช่ข้าวไข่ → เมนูในฐาน (m-4 ข้าวไข่เจียวหมูสับ) ใช้รูปไข่เจียวแทน (D-125)
  if (photo === "/products/rice-egg.jpg") return /กะเพรา/.test(name) ? "/food/stock/kapraw_egg.webp" : "/food/stock/omelet_4.webp";
  if (photo !== "/food/stock/omelet.webp" || /กะเพรา/.test(name)) return photo;
  let h = 0;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return `/food/stock/omelet_${2 + (h % 8)}.webp`;
}
/** เมนูเรียงตามแถว (เรียงแถวด้วย sortRowsBySeed ก่อน map) */
export function sortMenu(list: MenuItem[]): MenuItem[] {
  return list;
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
  photo?: string | null;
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
  // ตาราง listings ยังไม่มีคอลัมน์ photo → ใช้รูปสินค้าตัวอย่างตาม id
  const photo = r.photo ?? SEED_LISTING_PHOTOS[r.id];
  if (photo) l.photo = photo;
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
  // frontend2 (migration 20261210002600)
  poster?: string | null;
  deadline?: string | null;
  team_size?: number | null;
  prize?: string | null;
  days?: number | null;
  link?: string | null;
  level?: Activity["level"] | null;
  subject?: string | null;
  bring?: string | null;
};
export function mapActivity(r: ActivityRow, participantIds: string[]): Activity {
  return {
    ...(r.poster ? { poster: r.poster } : {}),
    ...(r.deadline ? { deadline: toIso(r.deadline) } : {}),
    ...(r.team_size ? { teamSize: r.team_size } : {}),
    ...(r.prize ? { prize: r.prize } : {}),
    ...(r.days ? { days: r.days } : {}),
    ...(r.link ? { link: r.link } : {}),
    ...(r.level ? { level: r.level } : {}),
    ...(r.subject ? { subject: r.subject } : {}),
    ...(r.bring ? { bring: r.bring } : {}),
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
  activity_id?: string | null;
  is_group?: boolean | null;
  gig_id?: string | null;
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
  // ห้องกลุ่มของกิจกรรม (สมาชิก = ผู้ชวน + คนที่เข้าร่วม)
  const activityId = opt(r.activity_id);
  if (activityId) {
    t.activityId = activityId;
    t.group = true;
  }
  // ห้องออเดอร์ตลาด (ผู้ซื้อ + ผู้ขาย + ไรเดอร์ · D-114)
  if (r.is_group) t.group = true;
  // ห้องสอบถามบริการฟรีแลนซ์ (migration 20261210001100)
  const gigId = opt(r.gig_id);
  if (gigId) t.gigId = gigId;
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
  quote_request_id?: string | null;
  quote_id?: string | null;
};
/** voiceSrc: URL ชั่วคราวของไฟล์เสียง (หาได้จาก signedUrl ใน uploads.ts) */
export function mapMessage(r: MessageRow, voiceSrc?: string): ChatMessage {
  const m: ChatMessage = { id: r.id, threadId: r.thread_id, senderId: r.sender_id ?? "system", text: r.text, at: toIso(r.at) };
  if (r.offer_id) m.offerId = r.offer_id;
  if (r.quote_request_id) m.quoteRequestId = r.quote_request_id;
  if (r.quote_id) m.quoteId = r.quote_id;
  if (r.voice_duration) m.voice = voiceSrc ? { durationSec: r.voice_duration, src: voiceSrc } : { durationSec: r.voice_duration };
  return m;
}
