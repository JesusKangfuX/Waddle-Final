/**
 * Mock data source (เฟส 0–5): เก็บสถานะในหน่วยความจำ + localStorage ของเครื่อง
 * ไม่มีเงินจริง ไม่มีเซิร์ฟเวอร์ — เฟส 6 สลับเป็น lib/data/supabase ผ่าน lib/data/index.ts
 */
import { openHoursProblem, storeOpenNow, withLiveHours } from "@/lib/store-hours";
import { walletSummary } from "@/features/provider/earnings";
import type { DataSource, NewJobPostInput } from "@/lib/data/source";
import type {
  StoreCategory,
  Gig,
  JobPost,
  Listing,
  ModerationVerdict,
  Offer,
  Proposal,
  Quote,
  QuoteRequest,
  RequestCategory,
  RequestUrgency,
  ServiceRequest,
  Task,
  TaskStatus,
  UserSummary,
  WithdrawReason,
} from "@/lib/data/types";
import { blockMessage, moderateRequest, moderateText, PRICE_CAP, reservedNameProblem } from "@/lib/moderation";
import { AUTO_RELEASE_HOURS, autoReleaseHours, canConfirmReceived, canWithdraw, reviewable, WAIT_MINUTES } from "@/lib/status";
import { MAX_PINNED, MAX_VOICE_SEC, voiceLength } from "@/lib/chat";
import { stageFor } from "@/components/goose/evolution";
import { budgetOf, CUSTOM_TYPE_MAX, MILESTONE_FROM, MILESTONE_PRESETS, parseTags, PORTFOLIO_MAX, SKILL_EMOJI, toMilestones } from "@/lib/skills";
import { taskEmoji } from "@/lib/campus";
import type { Account, AdminChatLine, MilestonePlan } from "@/lib/data/types";
import { isPassportValid, passwordProblem } from "@/lib/auth-rules";
import { heldAmount, releasedMilestones } from "@/lib/money";
import { KMUTT_FACULTIES, OUTSIDER_PREFIX, outsiderNote } from "@/lib/faculties";
import { capabilitiesOf, isThaiIdValid, KMUTT_EMAIL, KMUTT_STUDENT_EMAIL, type Capability, CAPABILITY_TEXT } from "@/lib/identity";
import type { Activity, BannerTheme, MarketItem, MarketQuery, MenuItem, PickupPoint, ProfileReview, Store, Storefront, Tone } from "@/lib/data/types";
import { categoryForArt, marketCategoryOf, NEW_SELLER_DAYS, NEW_SHOP_DAYS, resolveFulfil, sellerStoreId } from "@/lib/market";
import { AVATAR_PRESETS } from "@/components/ui/avatar";
import { gigSearchText, matchesQuery } from "@/lib/search";
import { avgRating } from "@/lib/rating";
import { storeGroup, GROUP_LABEL } from "@/lib/store-group";
import { PRICING } from "@/lib/pricing";
import { AD_DAILY_MAX, AD_REWARD, CHECKIN_REWARDS, COUPON_DAYS, couponValue, QUESTS, REWARD_SHOP } from "@/lib/rewards";
import type { Coupon, QuestId, RewardsView } from "@/lib/data/types";
import { createSeed, DB_VERSION, ME_ID, type DB } from "@/lib/data/mock/seed";
import { toast } from "@/lib/toast";

const STORAGE_KEY = "modhiw-demo";
/** เดโม: แต่ละอีเมล มจธ. มีข้อมูลของตัวเอง · ไม่มีค่า = บัญชีตัวอย่าง "ฟ้า" (D-050) */
const ACCOUNT_KEY = "modhiw-demo:account";
const DEMO_EMAIL = "fah.example@mail.kmutt.ac.th";

let db: DB | null = null;
const listeners = new Set<() => void>();

/** ดาวบริการคิดจากรีวิวจริง (P-02) — ข้อมูลตัวอย่างตั้ง rating ไว้ล่วงหน้า */
const withGigRating = (g: Gig): Gig => ({ ...g, rating: avgRating(g.reviews) });

function activeAccount(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(ACCOUNT_KEY);
  } catch {
    return null;
  }
}
const storageKey = (account: string | null) => (account ? `${STORAGE_KEY}:${account}` : STORAGE_KEY);

function load(): DB {
  if (db) return db;
  const account = activeAccount();
  if (typeof window !== "undefined") {
    try {
      const raw = window.localStorage.getItem(storageKey(account));
      if (raw) {
        const parsed = JSON.parse(raw) as DB;
        if (parsed.version === DB_VERSION) {
          db = parsed;
          return db;
        }
      }
    } catch {
      /* ข้อมูลเสีย → เริ่มใหม่ */
    }
  }
  db = account ? freshAccountSeed(account) : createSeed();
  return db;
}

function commit() {
  if (typeof window !== "undefined" && db) {
    try {
      window.localStorage.setItem(storageKey(activeAccount()), JSON.stringify(db));
    } catch {
      // เต็มหรือโหมดส่วนตัว — ใช้ในหน่วยความจำต่อ แต่ต้องบอกผู้ใช้ (เดิมเงียบ รีเฟรชแล้วข้อมูลหาย · B-66)
      if (!storageWarned) {
        storageWarned = true;
        toast("ที่เก็บข้อมูลเดโมในเบราว์เซอร์เต็มแล้ว · สิ่งที่ทำต่อจากนี้จะหายเมื่อรีเฟรช ลองลบรูปที่ไม่ใช้ หรือล้างข้อมูลเว็บไซต์ในเบราว์เซอร์", "error", 8000);
      }
    }
  }
  listeners.forEach((l) => l());
}
let storageWarned = false;

/** สลับไปใช้ข้อมูลของอีกบัญชี (บันทึกของบัญชีเดิมไว้ก่อน) */
function switchAccount(account: string | null) {
  if (typeof window === "undefined" || activeAccount() === account) return;
  if (db) {
    try {
      window.localStorage.setItem(storageKey(activeAccount()), JSON.stringify(db));
    } catch {
      /* ใช้ในหน่วยความจำต่อ */
    }
  }
  try {
    if (account) window.localStorage.setItem(ACCOUNT_KEY, account);
    else window.localStorage.removeItem(ACCOUNT_KEY);
  } catch {
    /* โหมดส่วนตัว */
  }
  db = null;
}

/**
 * บัญชีใหม่ (อีเมล มจธ. อื่นที่ไม่ใช่บัญชีตัวอย่าง): ร้าน ตลาด ฟรีแลนซ์ของคนอื่นเหมือนเดิม
 * แต่ "ฉัน" ยังไม่มีงาน เงิน แชท แจ้งเตือน รีวิว ร้าน หรือผู้ติดตาม (D-050)
 */
function freshAccountSeed(account: string): DB {
  const d = createSeed();
  const external = account.startsWith("external:");
  const mine = (id?: string) => id === ME_ID;
  d.tasks = d.tasks.filter((t) => !mine(t.requesterId) && !mine(t.antId));
  const tasks = new Set(d.tasks.map((t) => t.id));
  d.requests = d.requests.filter((r) => !mine(r.requesterId));
  const requests = new Set(d.requests.map((r) => r.id));
  d.offers = d.offers.filter((o) => !mine(o.antId) && requests.has(o.requestId));
  d.threads = d.threads.filter((th) => !th.participantIds.includes(ME_ID));
  const threads = new Set(d.threads.map((th) => th.id));
  d.messages = d.messages.filter((m) => threads.has(m.threadId));
  d.notifications = [];
  d.wallet = [];
  d.credit = 0;
  d.creditLog = [];
  d.rewards = { coins: 0, log: [], coupons: [], streak: 0, lastCheckin: null, day: "", ads: 0, claimed: [] };
  d.payouts = [];
  d.favoriteStoreIds = [];
  d.favoriteItemIds = [];
  d.moderationLog = [];
  d.reports = d.reports.filter((r) => !mine(r.reporterId));
  d.reviews = d.reviews.filter((r) => tasks.has(r.taskId) && !mine(r.fromId) && !mine(r.toId));
  d.gigs = d.gigs.filter((g) => !mine(g.ownerId)).map((g) => ({ ...g, reviews: g.reviews.filter((r) => !mine(r.fromId)) }));
  d.quotes = d.quotes.filter((q) => !mine(q.sellerId) && !mine(q.buyerId));
  d.jobPosts = d.jobPosts.filter((j) => !mine(j.requesterId));
  const posts = new Set(d.jobPosts.map((j) => j.id));
  d.proposals = d.proposals.filter((p) => !mine(p.freelancerId) && posts.has(p.jobId));
  d.listings = d.listings.filter((l) => !mine(l.sellerId));
  const myStores = new Set(d.stores.filter((s) => mine(s.ownerId)).map((s) => s.id));
  d.stores = d.stores.filter((s) => !myStores.has(s.id));
  d.stores.forEach((s) => (s.staffIds = s.staffIds?.filter((id) => !mine(id))));
  d.menu = d.menu.filter((m) => !myStores.has(m.storeId));
  d.rounds = d.rounds.filter((r) => !mine(r.antId) && !myStores.has(r.storeId));
  d.storefronts = d.storefronts.filter((s) => !mine(s.userId)).map((s) => ({ ...s, followerIds: s.followerIds.filter((x) => !mine(x)) }));
  d.profileReviews = d.profileReviews.filter((r) => !mine(r.toId) && !mine(r.fromId));
  d.activities = d.activities.filter((a) => !mine(a.hostId)).map((a) => ({ ...a, participantIds: a.participantIds.filter((x) => !mine(x)) }));
  d.lostFound = d.lostFound.filter((p) => !mine(p.posterId));
  d.session = { ...d.session, loggedIn: true, role: "user", antOnline: false, pinnedThreadIds: [], nicknames: {}, blockedUserIds: [], evolution: null };
  d.cart = { storeId: null, lines: [], pickupPointId: "pp-lecture", roundId: null, fulfil: "runner" };
  const local = account.split("@")[0].split(/[._-]/)[0];
  const via = external ? account.slice("external:".length) : "";
  const profile = {
    name: external ? "บี" : local ? local.charAt(0).toUpperCase() + local.slice(1) : "นักศึกษาใหม่",
    faculty: external ? "บุคคลทั่วไป" : "นักศึกษา มจธ.",
    year: undefined,
    avatar: undefined,
    bio: undefined,
    rating: 0,
    reviewCount: 0,
    antJobsDone: 0,
    verified: false,
    joinedAt: new Date().toISOString(),
  };
  d.me = {
    ...d.me,
    ...profile,
    email: external ? "bee.example@gmail.com" : account,
    requestsDone: 0,
    account: external
      ? {
          type: "external",
          emailVerified: false,
          studentCard: "none",
          idCard: "none",
          linked: { google: via === "google", facebook: via === "facebook", phone: via === "phone" ? "0812345678" : undefined },
        }
      : { type: "kmutt", email: account, emailVerified: true, studentCard: "none", idCard: "none", linked: { google: false, facebook: false } },
  };
  d.users = d.users.map((u) => (u.id === ME_ID ? { ...u, ...profile } : u));
  return d;
}

/** เดโม (ไม่มีฐานจริง): บุคคลทั่วไปที่สมัครด้วยอีเมล + รหัสผ่าน — แต่ละอีเมลเป็นบัญชีของตัวเอง (D-122) */
function signInExternalEmail(email: string, name?: string) {
  switchAccount(`external:email:${email}`);
  const d = load();
  d.session.loggedIn = true;
  d.session.role = "user";
  d.me.email = email;
  d.me.account = { ...d.me.account, type: "external", email, linked: { google: false, facebook: false } };
  if (name) {
    d.me.name = name;
    const u = d.users.find((x) => x.id === ME_ID);
    if (u) u.name = name;
  }
  commit();
}

/** ออเดอร์ร้านนักศึกษาแบบรับเอง: เจ้าของร้านเป็นคนรับงานเอง (ไม่ใช่งานหิ้ว) */
function shopOrderStore(t: Task) {
  if (t.kind !== "food" || !t.storeId || !t.antId) return undefined;
  const s = load().stores.find((x) => x.id === t.storeId);
  return s?.ownerId && s.ownerId === t.antId ? s : undefined;
}

/** ฉันทำงานแทนคนรับงานได้ไหม: คนรับงานเอง หรือผู้ช่วยของร้านที่ออเดอร์ผูกกับเจ้าของร้าน (B-99) */
function actsAsAnt(t: Task) {
  return t.antId === ME_ID || Boolean(shopOrderStore(t)?.staffIds?.includes(ME_ID));
}

/** ตลาด "ให้คนรับงานส่ง": ค่าของจ่ายผู้ขาย ค่าหิ้วจ่ายคนรับงาน */
function marketListingOf(t: Task) {
  return t.kind === "market" && t.listingId ? load().listings.find((l) => l.id === t.listingId) : undefined;
}

/** คืนสถานะประกาศเป็น "ว่าง" เมื่องานส่งของจากตลาดถูกยกเลิก/หมดเวลา */
function releaseListing(t: Task) {
  const l = marketListingOf(t);
  if (l && l.status === "reserved") l.status = "available";
}

/** คืนสำเนา (กันหน้าจอแก้ข้อมูลตรง ๆ โดยไม่ผ่าน mutation) */
const clone = <T>(v: T): T => (v === undefined ? v : (JSON.parse(JSON.stringify(v)) as T));
const ok = <T>(v: T) => Promise.resolve(clone(v));
const nowIso = () => new Date().toISOString();
const uid = (p: string) => `${p}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;

function task(id: string): Task {
  const t = load().tasks.find((x) => x.id === id);
  if (!t) throw new Error("ไม่พบงานนี้");
  return t;
}

function setStatus(t: Task, status: TaskStatus) {
  const prev = t.status;
  t.status = status;
  if ((status === "cancelled" || status === "expired") && ["open", "awaiting_payment", "paid", "in_progress"].includes(prev)) onTaskClosedEarly(t, prev);
  t.timeline.push({ status, at: nowIso() });
  // ส่งของ/ส่งงานแล้ว → เริ่มนับเวลาโอนอัตโนมัติ · ออกจากสถานะนี้ (ยืนยัน ขอแก้ แจ้งปัญหา) → หยุดนับ (D-101)
  if (status === "delivered") t.autoReleaseAt = new Date(Date.now() + autoReleaseHours(t.kind) * 3_600_000).toISOString();
  else if (t.autoReleaseAt) t.autoReleaseAt = undefined;
}

/**
 * งานจบก่อนส่งของ (ยกเลิก/หมดเวลา/ไม่จ่าย/ร้านยกเลิก) → คืนสต็อกร้านนักศึกษา (B-09)
 * · งานฟรีแลนซ์จากโพสต์หาฟรีแลนซ์ → เปิดโพสต์กลับ คืนข้อเสนออื่น (B-125) — ฐานจริงทำใน trigger แบบเดียวกัน
 */
function onTaskClosedEarly(t: Task, prev: TaskStatus) {
  const d = load();
  const shop = shopOrderStore(t);
  if (shop) {
    for (const it of t.items) {
      const m = d.menu.find((x) => x.storeId === shop.id && x.name === it.name);
      if (m && m.stock !== undefined) m.stock += it.qty;
    }
  }
  if (t.kind === "freelance") {
    const post = d.jobPosts.find((j) => j.taskId === t.id && j.status === "hired");
    if (post) {
      post.status = "open";
      post.taskId = undefined;
      d.proposals.forEach((x) => {
        if (x.jobId !== post.id) return;
        if (x.status === "closed") x.status = "active";
        else if (x.status === "accepted") x.status = prev === "awaiting_payment" ? "active" : "closed";
      });
      if (post.requesterId === ME_ID) notify("โพสต์หาฟรีแลนซ์เปิดรับอีกครั้ง", `“${post.title}” · เลือกข้อเสนออื่นได้เลย`, `/freelance/jobs/${post.id}`);
    }
  }
}

/** เลยเวลาโอนอัตโนมัติ: อีกฝ่ายไม่ยืนยัน/ขอแก้/แจ้งปัญหา → โอนให้คนรับงาน/ฟรีแลนซ์ (D-101) */
function autoRelease(t: Task) {
  const hours = autoReleaseHours(t.kind);
  const span = hours >= 24 ? `${hours / 24} วัน` : `${hours} ชม.`;
  const freelance = t.kind === "freelance";
  systemMessage(t.threadId, `${freelance ? "ผู้จ้าง" : "คนฝาก"}ไม่ได้ยืนยันหรือแจ้งปัญหาภายใน ${span} · ระบบโอนเงินให้อัตโนมัติ (DEMO)`);
  t.autoReleased = true;
  if (freelance) approveFreelance(t, "auto");
  else releaseFunds(t, "auto");
  if (t.requesterId === ME_ID) notify("ระบบโอนเงินอัตโนมัติแล้ว", `"${t.title}" — ไม่ได้ยืนยันหรือแจ้งปัญหาภายใน ${span}`, `/tasks/${t.id}`);
  if (t.antId === ME_ID) notify("ได้รับเงินแล้ว (โอนอัตโนมัติ)", `"${t.title}" — อีกฝ่ายไม่ได้ตอบภายใน ${span}`, `/ant/jobs/${t.id}`);
}

/** แชทกลุ่ม (กิจกรรม / ออเดอร์ตลาด 3 คน) */
function isGroupThread(t: { activityId?: string; participantIds: string[] }) {
  return Boolean(t.activityId) || t.participantIds.length > 2;
}

function notify(title: string, body: string, href: string, kind: DB["notifications"][number]["kind"] = "task") {
  load().notifications.unshift({ id: uid("n"), kind, title, body, at: nowIso(), read: false, href });
}

function systemMessage(threadId: string | undefined, text: string) {
  if (!threadId) return;
  const d = load();
  d.messages.push({ id: uid("msg"), threadId, senderId: "system", text, at: nowIso() });
  const th = d.threads.find((x) => x.id === threadId);
  if (th) {
    th.lastMessage = text;
    th.lastAt = nowIso();
  }
}

function ensureTaskThread(t: Task) {
  const d = load();
  if (t.threadId) return t.threadId;
  const id = uid("th");
  d.threads.unshift({ id, taskId: t.id, title: t.title, participantIds: [t.requesterId, t.antId ?? ""], lastMessage: "", lastAt: nowIso(), unread: 0 });
  t.threadId = id;
  return id;
}

function userName(id?: string) {
  return load().users.find((u) => u.id === id)?.name ?? "คนรับงาน";
}

function visible<T extends { id: string }>(list: T[], ownerOf: (x: T) => string | undefined) {
  const blocked = new Set(load().session.blockedUserIds);
  return list.filter((x) => !blocked.has(ownerOf(x) ?? ""));
}

const byNewest = <T extends { createdAt: string }>(a: T, b: T) => b.createdAt.localeCompare(a.createdAt);

/* ---------------- คัดกรองอัตโนมัติ (ไม่มีคิวแอดมิน) ---------------- */

/** ไม่ผ่าน → บันทึกลง log ให้แอดมินดูย้อนหลัง แล้วแจ้งเหตุผลทันที */
function guard(where: string, texts: (string | undefined)[], opts: { allowContact?: boolean; what?: string } = {}) {
  const v = moderateText(texts, { allowContact: opts.allowContact });
  if (v.level === "ok") return;
  logBlocked(where, texts, v);
  throw new Error(blockMessage(v, opts.what));
}

function logBlocked(where: string, texts: (string | undefined)[], v: ModerationVerdict) {
  const d = load();
  d.moderationLog.unshift({
    id: uid("ml"),
    at: nowIso(),
    userId: ME_ID,
    where,
    excerpt: texts.filter(Boolean).join(" · ").slice(0, 140),
    reasons: v.reasons,
    categories: v.categories,
  });
  d.moderationLog = d.moderationLog.slice(0, 200);
  commit();
}

/** หมวดย่อยในหน้าร้าน: ที่ผู้ขายตั้งเอง ไม่งั้นใช้ค่าเริ่มต้น */
function sectionOf(sellerId: string, itemId: string, fallback: string) {
  return load().storefronts.find((s) => s.userId === sellerId)?.sections?.[itemId] || fallback;
}

function buildMarketItems(opts: MarketQuery = {}): MarketItem[] {
  const d = load();
  const now = Date.now();
  const within = (iso: string | undefined, days: number) => Boolean(iso && now - new Date(iso).getTime() <= days * 86_400_000);
  const isNew = (userId: string, shopCreated?: string) => within(d.users.find((u) => u.id === userId)?.joinedAt, NEW_SELLER_DAYS) || within(shopCreated, NEW_SHOP_DAYS);
  const listings: MarketItem[] = visible(d.listings, (l) => l.sellerId)
    .filter((l) => l.status !== "sold")
    .map((l) => ({
      id: l.id,
      source: "listing",
      title: l.title,
      price: l.price,
      category: l.category,
      sellerId: l.sellerId,
      href: `/market/${l.id}`,
      tone: l.tone,
      art: l.art,
      pic: l.pic,
      photo: l.photo,
      soldCount: l.soldCount ?? 0,
      createdAt: l.createdAt,
      newSeller: isNew(l.sellerId),
      section: sectionOf(l.sellerId, l.id, marketCategoryOf(l.category).label),
      status: "available",
      pickupPointId: l.pickupPointId,
    }));
  const shops = visible(
    d.stores.filter((s) => s.ownerId),
    (s) => s.ownerId,
  );
  const products: MarketItem[] = d.menu.flatMap((m) => {
    const st = shops.find((s) => s.id === m.storeId);
    if (!st?.ownerId) return [];
    return [
      {
        id: m.id,
        source: "shop" as const,
        title: m.name,
        price: m.price,
        category: categoryForArt(m.art),
        sellerId: st.ownerId,
        shopName: st.name,
        href: `/food/${st.id}/${m.id}`,
        tone: st.tone,
        art: m.art,
        pic: m.pic,
        photo: m.photo,
        soldCount: m.soldCount ?? 0,
        createdAt: m.createdAt ?? st.createdAt ?? "2000-01-01T00:00:00.000Z",
        newSeller: isNew(st.ownerId, st.createdAt),
        section: sectionOf(st.ownerId, m.id, m.section && m.section !== "สินค้า" ? m.section : marketCategoryOf(categoryForArt(m.art)).label),
        status: m.soldOut || m.stock === 0 || !st.isOpen ? ("soldout" as const) : ("available" as const),
        pickupPointId: st.pickupPointId,
        preorder: st.preorder,
      },
    ];
  });
  const q = (opts.query ?? "").trim().toLowerCase();
  let items = [...listings, ...products]
    .filter((i) => !opts.category || opts.category === "all" || i.category === opts.category)
    .filter((i) => !opts.newSellers || i.newSeller)
    .filter((i) => !opts.sellerId || i.sellerId === opts.sellerId)
    .filter((i) => !q || i.title.toLowerCase().includes(q) || (i.shopName ?? "").toLowerCase().includes(q));
  const byNew = (a: MarketItem, b: MarketItem) => b.createdAt.localeCompare(a.createdAt);
  items = items.sort((a, b) => Number(a.status === "soldout") - Number(b.status === "soldout") || (opts.sort === "new" ? byNew(a, b) : b.soldCount - a.soldCount || byNew(a, b)));
  return opts.limit ? items.slice(0, opts.limit) : items;
}

/* ---------------- หน้าโปรไฟล์ร้าน ---------------- */
const THEME_BY_TONE: Record<Tone, BannerTheme> = { orange: "orange", sky: "sky", grass: "mint", sun: "sun", red: "pink", ink: "grape" };
const MAX_PINNED_ITEMS = 3;

function storefrontOf(userId: string): Storefront {
  const d = load();
  const found = d.storefronts.find((s) => s.userId === userId);
  if (found) return found;
  const tone = d.users.find((u) => u.id === userId)?.tone ?? "orange";
  return { userId, theme: THEME_BY_TONE[tone], headline: "", pinnedIds: [], followerIds: [], baseFollowers: 0 };
}

function ensureStorefront(userId: string): Storefront {
  const d = load();
  const found = d.storefronts.find((s) => s.userId === userId);
  if (found) return found;
  const sf = storefrontOf(userId);
  d.storefronts.push(sf);
  return sf;
}

/** เคยทำงานด้วยกัน/คุยซื้อขายกันจริง */
function workedTogether(a: string, b: string) {
  const d = load();
  return (
    d.tasks.some((t) => (t.requesterId === a && t.antId === b) || (t.requesterId === b && t.antId === a)) ||
    // B-64: ซื้อของตลาดแล้วคนอื่นไปรับให้ → ยังนับว่าซื้อขายกัน (รีวิวผู้ขายได้)
    d.tasks.some((t) => t.requesterId === a && (t.storeId === `seller:${b}` || t.items.some((i) => i.storeId === `seller:${b}`) || (t.listingId ? d.listings.find((l) => l.id === t.listingId)?.sellerId === b : false))) ||
    d.threads.some((th) => Boolean(th.listingId) && th.participantIds.includes(a) && th.participantIds.includes(b))
  );
}

/** รีวิวทั้งหมดบนหน้าโปรไฟล์: ชมบนโปรไฟล์ + หลังจบงาน + รีวิวบริการฟรีแลนซ์ (ซ่อนคนที่บล็อก) */
function profileReviewsOf(userId: string): ProfileReview[] {
  const d = load();
  const fromTasks: ProfileReview[] = d.reviews
    .filter((r) => r.toId === userId)
    .map((r) => ({ id: r.id, toId: r.toId, fromId: r.fromId, rating: r.rating, comment: r.comment, tags: [], at: r.at, source: "task", verified: true }));
  const fromGigs: ProfileReview[] = d.gigs
    .filter((g) => g.ownerId === userId)
    .flatMap((g) => g.reviews.map((r) => ({ id: r.id, toId: userId, fromId: r.fromId, rating: r.rating, comment: r.comment, tags: [g.title], at: r.at, source: "task" as const, verified: true })));
  const all = [...d.profileReviews.filter((r) => r.toId === userId), ...fromTasks, ...fromGigs];
  return clone(visible(all, (r) => r.fromId).sort((a, b) => b.at.localeCompare(a.at)));
}

/** ดาวผู้ใช้คิดจากรีวิวชุดเดียวกับแท็บรีวิวบนโปรไฟล์ (P-01) — ข้อมูลตัวอย่างตั้ง rating ไว้ล่วงหน้า */
function withUserRating(u: UserSummary): UserSummary {
  const reviews = profileReviewsOf(u.id);
  return { ...u, rating: avgRating(reviews), reviewCount: reviews.length };
}

/** ยืนยันตัวตนผ่าน (ตรวจอัตโนมัติ · D-091) */
function approveIdentity() {
  const d = load();
  d.me.verified = true;
  notify("ยืนยันตัวตนสำเร็จ", "ระบบตรวจข้อมูลแล้ว ใช้งานได้เต็มที่", "/settings", "system");
}

function followersOf(userId: string) {
  const sf = storefrontOf(userId);
  return sf.baseFollowers + sf.followerIds.length;
}

/** แจ้งเตือนผู้ติดตามว่ามีของใหม่ (เดโม: มีแค่ "ฉัน" ที่เห็นแจ้งเตือนจริง) */
function notifyFollowers(sellerId: string, title: string, href: string) {
  const sf = storefrontOf(sellerId);
  if (sf.followerIds.includes(ME_ID)) notify(`ของใหม่จาก ${userName(sellerId)}`, title, href, "market");
}

const DEMO_NEW_ITEMS: Record<string, { title: string; price: number; category: Listing["category"]; art?: Listing["art"]; tone: Tone }[]> = {
  food: [{ title: "ข้าวผัดกะเพรากล่องใหม่ (สั่งล่วงหน้า)", price: 45, category: "food", art: "rice", tone: "orange" }],
  snack: [{ title: "คุกกี้ช็อกชิปรสใหม่ ถุงเล็ก", price: 35, category: "snack", art: "dessert", tone: "sun" }],
  drink: [{ title: "ชาเขียวมะลิขวด รสใหม่", price: 35, category: "drink", art: "drink", tone: "grass" }],
  other: [{ title: "สติกเกอร์ลายใหม่ ชุดพิเศษ", price: 29, category: "craft", tone: "red" }],
};

/* ---------------- วงจรงาน: รับงานก่อน → จ่าย → ทำ → ได้รับของ → โอน ---------------- */

/** รับงานแล้วผู้ฝากต้องจ่ายภายในกี่นาที ไม่งั้นงานกลับขึ้นบอร์ด */
const PAY_WINDOW_MIN = 15;

/** ปิดงาน/คำขอที่เลยเวลารอคนรับ */
/** งานที่คนรับงานคนหนึ่งกดรับไว้แล้วรอคนฝากจ่าย ได้สูงสุดกี่งาน (B-113) */
const MAX_UNPAID_JOBS = 3;
/** ร้านเตือนลูกค้าออเดอร์เดิมซ้ำได้ทุกกี่นาที (B-122) */
const REMIND_GAP_MIN = 30;

function sweep(): boolean {
  const d = load();
  const now = Date.now();
  let changed = false;
  for (const t of d.tasks) {
    if (t.status === "delivered" && t.autoReleaseAt && new Date(t.autoReleaseAt).getTime() <= now) {
      autoRelease(t);
      changed = true;
      continue;
    }
    // รับงานแล้วแต่ผู้ฝากไม่จ่ายภายในเวลาที่กำหนด → ปล่อยงานกลับขึ้นบอร์ด (ไม่ให้คนรับงานรอไม่มีกำหนด)
    // งานตัวอย่างใน seed (t-1234) ไม่โดนกฎนี้ — ตัวอย่าง "รอจ่าย" ต้องอยู่ถึงตอนนำเสนอ (B-33)
    if (t.status === "awaiting_payment" && t.antId && t.kind !== "freelance" && !t.requestId && !shopOrderStore(t) && !marketListingOf(t) && !/^t-\d{4}$/.test(t.id)) {
      const since = t.timeline?.filter((x) => x.status === "awaiting_payment").at(-1)?.at;
      if (since && now - new Date(since).getTime() > PAY_WINDOW_MIN * 60000) {
        const runner = t.antId;
        runnerLeft(t, "requester", "unpaid");
        if (runner === ME_ID) notify("งานกลับขึ้นบอร์ดแล้ว", `"${t.title}" — ผู้ฝากไม่ได้จ่ายภายใน ${PAY_WINDOW_MIN} นาที`, "/ant");
        changed = true;
        continue;
      }
    }
    // R-11: ออเดอร์ร้านนักศึกษาที่กดสั่งแล้วไม่จ่ายใน 15 นาที → ยกเลิกอัตโนมัติ + คืนสต็อก (ไม่ให้กันของไว้ฟรี)
    if (t.status === "awaiting_payment" && shopOrderStore(t) && !/^t-\d{4}$/.test(t.id)) {
      const since = t.timeline?.filter((x) => x.status === "awaiting_payment").at(-1)?.at;
      if (since && now - new Date(since).getTime() > PAY_WINDOW_MIN * 60000) {
        setStatus(t, "cancelled");
        t.closedReason = `ไม่ได้ชำระเงินภายใน ${PAY_WINDOW_MIN} นาที ออเดอร์ยกเลิกอัตโนมัติ`;
        systemMessage(t.threadId, t.closedReason);
        if (t.requesterId === ME_ID) notify("ออเดอร์ถูกยกเลิก", `"${t.title}" — ${t.closedReason} · สั่งใหม่ได้เลย`, `/tasks/${t.id}`);
        changed = true;
        continue;
      }
    }
    // ไม่มีงานปิดเองตามเวลาแล้ว (ค้างไว้จนมีคนรับหรือผู้ฝากยกเลิก)
    if (t.status === "open" && t.expiresAt && AUTO_EXPIRE && new Date(t.expiresAt).getTime() <= now) {
      setStatus(t, "expired");
      t.closedReason = "ไม่มีคนรับงานภายในเวลาที่กำหนด งานปิดอัตโนมัติ";
      releaseListing(t);
      if (t.requesterId === ME_ID) notify("ไม่มีคนรับงาน", `"${t.title}" ถูกนำออกจากบอร์ดแล้ว โพสต์ใหม่ได้จากประวัติ`, `/tasks/${t.id}`);
      changed = true;
    }
  }
  for (const r of d.requests) {
    if (expireIfNeeded(r)) {
      if (r.requesterId === ME_ID) notify("หมดเวลา ไม่มีใครเสนอราคาที่ถูกเลือก", `"${r.title}" ถูกนำออกจากบอร์ดแล้ว`, `/request/${r.id}`);
      changed = true;
    }
  }
  return changed;
}

function sweepAndCommit() {
  const changed = sweep();
  if (changed) commit();
  return changed;
}

/** คนกดรับงาน → งานหายจากบอร์ด เข้ากระบวนการของคนรับงานคนนี้ (รอคนฝากจ่าย) */
function assignRunner(t: Task, antId: string) {
  // มีคนได้งานแล้ว → ข้อเสนอค่าหิ้วอื่นปิดหมด (D-054)
  for (const b of t.bids ?? []) if (b.status === "active") b.status = b.antId === antId ? "accepted" : "closed";
  t.antId = antId;
  t.expiresAt = undefined;
  setStatus(t, "awaiting_payment");
  ensureTaskThread(t);
  const th = load().threads.find((x) => x.id === t.threadId);
  if (th) th.participantIds = [t.requesterId, antId];
  systemMessage(t.threadId, `${userName(antId)} รับงานแล้ว · คนฝากชำระเงิน (DEMO) แล้วคนรับงานจึงเริ่มงาน`);
  ensureOrderGroup(t, antId);
}

/** ออเดอร์ตลาดที่มีไรเดอร์: ห้องกลุ่ม ลูกค้า + ผู้ขาย + ไรเดอร์ รวมไว้ที่เดียว (D-114) · คุยส่วนตัวลูกค้า↔ไรเดอร์ใช้ห้องงานเดิม */
function ensureOrderGroup(t: Task, antId: string) {
  const d = load();
  const sellerId = marketListingOf(t)?.sellerId;
  if (!sellerId || sellerId === antId || sellerId === t.requesterId) return;
  if (d.threads.some((x) => x.group && x.taskId === t.id)) return;
  const id = uid("th");
  d.threads.unshift({ id, taskId: t.id, title: `ห้องออเดอร์ · ${t.title}`, participantIds: [t.requesterId, sellerId, antId], group: true, lastMessage: "", lastAt: nowIso(), unread: 0 });
  systemMessage(id, `ห้องออเดอร์ “${t.title}” · ${userName(t.requesterId)} (ผู้ซื้อ) · ${userName(sellerId)} (ผู้ขาย) · ${userName(antId)} (คนรับงาน) — ไว้ตามเรื่องออเดอร์ร่วมกัน ถ้าต้องคุยส่วนตัวใช้ห้องแชทงานของแต่ละฝ่าย`);
}

/** ห้องแชทกลุ่มของกิจกรรม: สร้างครั้งแรกเมื่อมีคนเข้าร่วม · สมาชิกในห้อง = ผู้ชวน + คนที่เข้าร่วม (ซิงก์ทุกครั้งที่เข้า/ออก) */
function ensureActivityGroup(a: Activity): string {
  const d = load();
  const members = [...new Set([a.hostId, ...a.participantIds])];
  let th = d.threads.find((x) => x.activityId === a.id);
  if (!th) {
    th = { id: uid("th"), activityId: a.id, title: `กลุ่ม · ${a.title}`, participantIds: members, group: true, lastMessage: "", lastAt: nowIso(), unread: 0 };
    d.threads.unshift(th);
    systemMessage(th.id, `สร้างกลุ่ม “${a.title}” แล้ว · ผู้ชวน ${userName(a.hostId)} · นัดเวลา สถานที่ และของที่ต้องเตรียมกันในกลุ่มนี้ได้เลย`);
  } else {
    th.participantIds = members;
  }
  return th.id;
}

/* ---------------- เหรียญ Waddle (DEMO) ---------------- */
const localDay = (iso?: string) => new Date(iso ?? Date.now()).toLocaleDateString("en-CA");
const yesterdayKey = () => localDay(new Date(Date.now() - 86_400_000).toISOString());

/** ข้ามวัน → ล้างตัวนับโฆษณา/ภารกิจของวันก่อน · พลาดเช็กอิน 1 วัน → เริ่มนับติดกันใหม่ */
function rewardsState() {
  const d = load();
  const r = d.rewards;
  const today = localDay();
  if (r.day !== today) {
    r.day = today;
    r.ads = 0;
    r.claimed = [];
  }
  if (r.lastCheckin && r.lastCheckin !== today && r.lastCheckin !== yesterdayKey()) r.streak = 0;
  return r;
}

function addCoins(amount: number, label: string) {
  const r = rewardsState();
  r.coins += amount;
  r.log.unshift({ id: uid("co"), label, amount, at: nowIso() });
  if (r.log.length > 60) r.log.length = 60;
}

function questProgress(id: QuestId) {
  const d = load();
  const today = localDay();
  // B-64/B-100: ไม่นับงานตัวอย่าง (id ตัวเลขจาก seed) และงานที่ยกเลิก/หมดเวลา → โพสต์แล้วยกเลิกเพื่อปั๊มเหรียญไม่ได้
  if (id === "order")
    return d.tasks.filter((t) => t.requesterId === ME_ID && t.kind !== "freelance" && !/^t-\d+$/.test(t.id) && t.status !== "cancelled" && t.status !== "expired" && localDay(t.createdAt) === today)
      .length;
  if (id === "review") return d.reviews.filter((x) => x.fromId === ME_ID && localDay(x.at) === today).length;
  return d.listings.filter((l) => l.sellerId === ME_ID && !l.isExample && localDay(l.createdAt) === today).length;
}

function liveCoupons() {
  const r = rewardsState();
  return r.coupons.filter((c) => !c.usedAt && new Date(c.expiresAt).getTime() > Date.now());
}

/** คนฝากจ่าย → เงินที่ระบบถือไว้ */
function markPaid(t: Task) {
  const d = load();
  setStatus(t, "paid");
  const shop = shopOrderStore(t);
  const market = marketListingOf(t);
  const payer = t.kind === "freelance" ? "ผู้จ้าง" : shop ? "ลูกค้า" : "คนฝาก";
  systemMessage(
    t.threadId,
    `${payer}ชำระ ฿${t.total} (DEMO) แล้ว · ระบบถือเงินไว้ ${shop ? (t.antId === ME_ID ? "ร้านเตรียมของได้เลย" : "ร้านกำลังเตรียมของ") : t.antId === ME_ID ? "คุณเริ่มงานได้เลย" : "รอผู้รับงานเริ่มงาน"}`,
  );
  if (t.antId === ME_ID) {
    // ตลาด: ค่าของระบบจ่ายผู้ขายเอง คนรับงานได้เฉพาะค่าหิ้ว · งานหิ้ว: ค่าของที่สำรองจ่าย = เงินคืน ไม่ใช่รายได้
    const amount = market ? t.fee : t.total;
    const parts = shop ? { sale: true as const } : !market && t.kind !== "freelance" && t.itemsTotal ? { reimburse: t.itemsTotal } : {};
    d.wallet.unshift({ id: uid("w"), taskId: t.id, label: `${t.title} · เงินที่ระบบถือไว้`, amount, kind: "hold", at: nowIso(), ...parts });
    notify(`${payer}จ่ายเงินแล้ว`, shop ? `"${t.title}" เตรียมของแล้วนัดลูกค้ารับได้เลย` : `"${t.title}" เริ่มงานได้เลย`, `/ant/jobs/${t.id}`);
  }
  if (t.requesterId === ME_ID)
    notify("ชำระเงิน (DEMO) แล้ว", `${t.title} #${t.id.replace(/^t-/, "").slice(-6).toUpperCase()} — ระบบถือเงินไว้จน${t.kind === "freelance" ? "คุณอนุมัติงาน" : "คุณกด “ได้รับของแล้ว”"}`, `/tasks/${t.id}`);
}

/**
 * โอนเงินให้คนรับงาน · by = ใครทำให้โอน (คนฝากกด / ระบบโอนอัตโนมัติ / แอดมินตัดสิน) — ข้อความต้องไม่บอกว่าคนฝากกดถ้าไม่ได้กด (B-41)
 * sellerAmount = ค่าของที่โอนให้ผู้ขาย (ตลาด · แอดมินแบ่งเงินหักจากค่าของก่อน B-48)
 */
type ReleaseBy = "requester" | "auto" | "admin";
function releaseFunds(t: Task, by: ReleaseBy = "requester", opts?: { sellerAmount?: number }) {
  const d = load();
  setStatus(t, "released");
  t.expiresAt = undefined;
  if (t.requesterId === ME_ID) bumpCount("user");
  if (t.kind === "freelance" && t.freelance?.gigId) {
    const g = d.gigs.find((x) => x.id === t.freelance?.gigId);
    if (g) {
      g.ordersDone += 1;
      // ประวัติราคางานที่จบจริง (ลูกค้าเห็นเป็นช่วง "งานที่รับจริง" · D-094)
      g.recentPrices = [...(g.recentPrices ?? []), t.total].slice(-20);
    }
  }
  const shop = shopOrderStore(t);
  const market = marketListingOf(t);
  if (t.antId === ME_ID) {
    const hold = d.wallet.find((w) => w.taskId === t.id && w.kind === "hold");
    const now = hold ? hold.amount : market ? t.fee : t.total;
    if (hold) {
      hold.kind = "release";
      hold.label = `${t.title} · โอนเข้ากระเป๋าแล้ว`;
      hold.at = nowIso();
    } else {
      d.wallet.unshift({ id: uid("w"), taskId: t.id, label: `${t.title} · โอนเข้ากระเป๋าแล้ว`, amount: now, kind: "release", at: nowIso(), ...(shop ? { sale: true as const } : {}) });
    }
    bumpCount("ant");
    // แจ้งยอดที่โอน "ครั้งนี้" จริง ๆ (งวดสุดท้ายไม่ใช่ทั้งงาน)
    if (by === "admin") notify("แอดมินตัดสินแล้ว", `"${t.title}" · ฿${now} เข้ากระเป๋า (DEMO)`, `/ant/wallet`);
    else if (by === "auto") {
      // autoRelease แจ้ง "ได้รับเงินแล้ว (โอนอัตโนมัติ)" เอง
    } else if (t.kind === "freelance")
      notify(t.freelance?.milestones ? "ลูกค้าอนุมัติงวดสุดท้ายแล้ว" : "ลูกค้าอนุมัติงานแล้ว", `"${t.title}" · ฿${now} เข้ากระเป๋า (DEMO)${t.freelance?.milestones ? ` · รวมทั้งงาน ฿${t.total}` : ""}`, `/ant/wallet`);
    else if (shop) notify("ลูกค้ารับของแล้ว", `"${t.title}" · ยอดขาย ฿${now} เข้ากระเป๋า (DEMO)`, `/ant/wallet`);
    else
      notify(
        "ได้รับเงินแล้ว",
        market
          ? `ผู้ซื้อได้รับ "${t.title}" · ค่าหิ้ว ฿${now} เข้ากระเป๋า (DEMO) · ค่าของระบบโอนให้ผู้ขายแล้ว`
          : `คนฝากกดได้รับของ "${t.title}" · ฿${now} เข้ากระเป๋า (ค่าหิ้ว ฿${t.fee}${t.itemsTotal ? ` + ค่าของคืน ฿${t.itemsTotal}` : ""}) (DEMO)`,
        `/ant/wallet`,
      );
  }
  const sellerAmount = opts?.sellerAmount ?? t.itemsTotal;
  if (market) {
    market.status = "sold";
    market.soldCount = (market.soldCount ?? 0) + 1;
    if (market.sellerId === ME_ID && sellerAmount > 0) {
      d.wallet.unshift({ id: uid("w"), taskId: t.id, label: `ขาย ${market.title}`, amount: sellerAmount, kind: "release", at: nowIso(), sale: true });
      notify("ขายของแล้ว", `"${market.title}" · ฿${sellerAmount} เข้ากระเป๋า (DEMO)`, `/ant/wallet`, "market");
    }
  }
  if (by !== "requester") return; // autoRelease / resolveDispute ส่งข้อความในแชทเอง
  systemMessage(
    t.threadId,
    t.kind === "freelance"
      ? t.freelance?.milestones
        ? `ผู้จ้างอนุมัติงวดสุดท้ายแล้ว · ระบบโอนส่วนที่เหลือให้${userName(t.antId)} รวมทั้งงาน ฿${t.total} (DEMO)`
        : `ผู้จ้างกด “อนุมัติงาน” · ระบบโอน ฿${t.total} ให้${userName(t.antId)}แล้ว (DEMO)`
      : shop
        ? `ลูกค้ากด “ได้รับของแล้ว” · ระบบโอนยอดขาย ฿${t.total} ให้${shop.name}แล้ว (DEMO)`
        : market
          ? `ผู้ซื้อกด “ได้รับของแล้ว” · ระบบโอนค่าของ ฿${t.itemsTotal} ให้ผู้ขาย และค่าหิ้ว ฿${t.fee} ให้${userName(t.antId)}แล้ว (DEMO)`
          : `คนฝากกด “ได้รับของแล้ว” · ระบบโอน ฿${t.total} ให้${userName(t.antId)}แล้ว (DEMO)`,
  );
}

/** งานที่คนรับงานสำรองจ่ายค่าของ → ต้องส่งใบเสร็จก่อนปิดงาน (ไม่รวมออเดอร์ร้าน/ตลาด/ฟรีแลนซ์) */
function needsReceipt(t: Task) {
  if (t.receipt || t.itemsTotal <= 0 || shopOrderStore(t) || marketListingOf(t)) return false;
  // เมนู "อื่น ๆ (เขียนเอง)" ในร้านอาหาร จ่ายตามจริงไม่เกินงบ → ต้องส่งใบเสร็จ คืนส่วนต่าง (B-57)
  return ["custom", "parcel", "gift"].includes(t.kind) || (t.kind === "food" && t.items.some((i) => i.name.startsWith("เมนูอื่น ๆ")));
}

/** คืนเงินที่ระบบถือไว้ (DEMO) */
function refundHolds(t: Task) {
  const d = load();
  d.wallet.forEach((w) => {
    if (w.taskId === t.id && w.kind === "hold") w.kind = "refund";
  });
  // คืนเฉพาะที่จ่ายจริง (ยอดหักคูปองแล้ว) · จ่ายด้วยกระเป๋า Waddle → เงินกลับเข้ากระเป๋าจริง (B-55)
  const back = Math.max(heldAmount(t) - (t.coupon?.amount ?? 0), 0);
  const toWallet = d.payments?.[t.id]?.method === "credit";
  const couponId = d.payments?.[t.id]?.couponId;
  if (d.payments) delete d.payments[t.id];
  // คืนคูปองทุกครั้งที่หักส่วนลดกลับไปแล้ว (ฐานจริงคืนใน trigger) · คืนบางส่วนก็คืนคูปอง (B-100) · จ่ายใหม่ต้องเลือกคูปองใหม่ (B-56)
  if (t.coupon) {
    const c = couponId ? rewardsState().coupons.find((x) => x.id === couponId) : undefined;
    if (c) c.usedAt = undefined;
    t.coupon = undefined;
  }
  if (t.requesterId !== ME_ID) return;
  if (toWallet && back > 0) {
    d.credit += back;
    d.creditLog.unshift({ id: uid("cr"), label: `คืนเงิน “${t.title}” (DEMO)`, amount: back, at: nowIso() });
  }
  notify("คืนเงินแล้ว (DEMO)", `฿${back} จาก "${t.title}" ${toWallet ? "คืนเข้ากระเป๋า Waddle ของคุณ" : "คืนไปยังช่องทางที่จ่าย"}`, `/tasks/${t.id}`);
}

/**
 * คนรับงานถอนตัว/มีเหตุฉุกเฉิน หรือคนฝากขอเปลี่ยนคน → ออกจากกระบวนการของคนรับงานคนนั้น
 * แล้วงานกลับขึ้นบอร์ดให้คนอื่นรับต่อ (ถ้าจ่ายแล้วคืนเงินก่อน จ่ายใหม่เมื่อมีคนรับ)
 */
/**
 * งานกลับไปให้คนใหม่รับ: ล้างใบเสร็จ/รูปส่งของของคนเก่า และคืนงบค่าของเดิม (R-30 · แบบเดียวกับฝากซ้ำ B-10)
 * — ส่งใบเสร็จแล้วงบถูกลดเหลือยอดใบเสร็จ ถ้าไม่คืน คนใหม่จะได้งบน้อยลงและส่งใบเสร็จของตัวเองไม่ได้
 */
function clearRunnerWork(t: Task) {
  if (t.receipt) {
    t.itemsTotal = t.receipt.budget;
    t.total = t.itemsTotal + t.fee;
  }
  t.receipt = undefined;
  t.handoffPhoto = undefined;
  t.handoff = undefined;
}

function runnerLeft(t: Task, by: "ant" | "requester", reason: WithdrawReason | "replaced" | "unpaid", note?: string) {
  const d = load();
  const antId = t.antId ?? "";
  const wasPaid = ["paid", "in_progress"].includes(t.status);
  t.runnerHistory = [...(t.runnerHistory ?? []), { antId, at: nowIso(), by, reason, ...(note ? { note } : {}) }];
  if (wasPaid) refundHolds(t);
  // R-34: ออเดอร์ตลาดแบบนัดรับเอง ผู้ขายเป็นคนส่งเอง → ผู้ขายถอนตัว = ยกเลิกออเดอร์ (ไม่กลับขึ้นบอร์ดเป็นงานหิ้วค่าหิ้ว ฿0) · ประกาศกลับมาเปิดขาย
  const listing = marketListingOf(t);
  if (listing && antId && listing.sellerId === antId) {
    setStatus(t, "cancelled");
    t.expiresAt = undefined;
    t.closedReason = `ผู้ขายยกเลิกออเดอร์${wasPaid ? " · คืนเงินเต็มจำนวนแล้ว" : ""}`;
    releaseListing(t);
    systemMessage(t.threadId, `${userName(antId)} ยกเลิกออเดอร์นี้${wasPaid ? " · ระบบคืนเงินให้ผู้ซื้อเต็มจำนวนแล้ว" : ""}`);
    if (t.requesterId === ME_ID) notify("ผู้ขายยกเลิกออเดอร์", `"${t.title}"${wasPaid ? " · คืนเงินเต็มจำนวนแล้ว" : ""}`, `/tasks/${t.id}`);
    return;
  }
  if (t.roundId) {
    // รอบสั่งรวม: คนหิ้วรอบหลุด/ไม่จ่ายใน 15 นาที → ยกเลิกออเดอร์ (ไม่กลับขึ้นบอร์ดเป็นงานค่าหิ้ว ฿4–5 · B-54)
    const round = d.rounds.find((r) => r.id === t.roundId);
    if (round) round.slotsLeft += 1; // คืนที่นั่งในรอบ (ตรงกับ trigger ฝั่งฐานจริง)
    setStatus(t, "cancelled");
    t.expiresAt = undefined;
    t.closedReason = `${reason === "unpaid" ? `ไม่ได้ชำระเงินภายใน ${PAY_WINDOW_MIN} นาที` : "คนหิ้วรอบถอนตัว"} · ออเดอร์ในรอบสั่งรวมถูกยกเลิก${wasPaid ? " · คืนเงินแล้ว" : ""}`;
    systemMessage(
      t.threadId,
      reason === "unpaid" ? `ไม่ได้ชำระเงินภายใน ${PAY_WINDOW_MIN} นาที · ออเดอร์นี้ถูกยกเลิก สั่งใหม่ได้จากหน้าร้าน` : `${userName(antId)} ถอนตัวจากรอบนี้ · ออเดอร์ถูกยกเลิก${wasPaid ? " และคืนเงินแล้ว" : ""}`,
    );
    if (t.requesterId === ME_ID) notify("ออเดอร์ถูกยกเลิก", `"${t.title}"${reason === "unpaid" ? " — ไม่ได้ชำระเงินภายใน 15 นาที" : " — คนหิ้วรอบถอนตัว"}${wasPaid ? " · คืนเงินแล้ว" : ""}`, `/tasks/${t.id}`);
    return;
  }
  systemMessage(
    t.threadId,
    reason === "unpaid"
      ? `ผู้ฝากยังไม่ได้ชำระเงินภายใน ${PAY_WINDOW_MIN} นาที · งานกลับขึ้นบอร์ดให้คนอื่นรับต่อแล้ว`
      : by === "ant"
        ? `${userName(antId)} ถอนตัวจากงานนี้ · งานกลับขึ้นบอร์ดให้คนอื่นรับต่อแล้ว`
        : "คนฝากขอเปลี่ยนคนรับงาน · ห้องแชทนี้ปิดแล้ว",
  );
  if (t.requestId) {
    // งานจากคำขอ "ฝากอื่น ๆ": ปิดงานนี้ แล้วเปิดคำขอกลับขึ้นบอร์ดรับข้อเสนอใหม่
    setStatus(t, "cancelled");
    t.closedReason = by === "ant" ? "คนรับงานถอนตัว — คำขอกลับขึ้นบอร์ดแล้ว" : "เปลี่ยนคนรับงาน — คำขอกลับขึ้นบอร์ดแล้ว";
    const r = d.requests.find((x) => x.id === t.requestId);
    if (r) {
      r.status = "open";
      r.acceptedOfferId = undefined;
      r.taskId = undefined;
      r.openedAt = nowIso();
      r.expiresAt = minutesFromNow(URGENCY_MIN[r.urgency]);
    }
    const o = d.offers.find((x) => x.id === t.offerId);
    if (o) o.status = "withdrawn";
  } else {
    t.antId = undefined;
    t.threadId = undefined;
    t.roundId = undefined;
    t.bids = t.bids?.map((x) => (x.status === "active" || x.status === "accepted" ? { ...x, status: "closed" as const } : x));
    clearRunnerWork(t);
    setStatus(t, "open");
    t.expiresAt = undefined;
  }
  if (t.requesterId === ME_ID) {
    notify(
      by === "ant" ? "คนรับงานถอนตัว งานกลับขึ้นบอร์ดแล้ว" : "เปลี่ยนคนรับงานแล้ว",
      `"${t.title}" รอคนใหม่รับงาน${wasPaid ? " · คืนเงินแล้ว จ่ายใหม่เมื่อมีคนรับ" : ""}`,
      t.requestId ? `/request/${t.requestId}` : `/tasks/${t.id}`,
    );
  }
}

/** DEMO: เลือกคนรับงานจำลองที่ยังไม่เคยถอนตัวจากงานนี้และไม่ถูกบล็อก */
function pickSimAnt(t: Task) {
  const d = load();
  const used = new Set((t.runnerHistory ?? []).map((h) => h.antId));
  const pool = ["u-ton", "u-bank", "u-nut"].filter((u) => u !== t.requesterId && !d.session.blockedUserIds.includes(u));
  return pool.find((u) => !used.has(u)) ?? pool[0] ?? "u-ton";
}

/* ---------------- คำขอ "ฝากอื่น ๆ" ---------------- */

const URGENCY_MIN: Record<RequestUrgency, number> = { "30m": 30, today: 60 * 8, week: 60 * 24 * 7 };
const CATEGORY_NAME: Record<RequestCategory, string> = {
  buy: "ฝากซื้อของ",
  deliver: "ฝากส่งของ",
  carry: "ช่วยยกของ",
  queue: "ต่อคิวแทน",
  print: "ฝากปริ้นงาน",
  borrow: "ขอยืมของ",
  other: "อื่น ๆ",
};
const minutesFromNow = (m: number) => new Date(Date.now() + m * 60_000).toISOString();
/** งานที่ยังไม่มีคนรับปิดเองตามเวลาหรือไม่ (ตอนนี้: ไม่ปิด) */
const AUTO_EXPIRE: boolean = false;
// eslint-disable-next-line @typescript-eslint/no-unused-vars
const waitText = (m: number) => (m < 60 ? `${m} นาที` : m < 60 * 24 ? `${Math.round(m / 60)} ชม.` : `${Math.round(m / 1440)} วัน`);

/** ตรวจ + จัดรูปข้อมูลโพสต์หาฟรีแลนซ์ (ใช้ทั้งตอนสร้างและแก้ไข) */
/** ราคาเดียวของโพสต์ (D-093): ฿100–100,000 จำนวนเต็มบาท · ไม่ตั้ง = undefined (ให้ฟรีแลนซ์เสนอราคา) */
function fixedPriceOf(input: NewJobPostInput) {
  if (input.fixedPrice === undefined) return undefined;
  const p = Math.round(input.fixedPrice);
  if (!(p >= 100 && p <= 100000)) throw new Error("ราคาที่ตั้ง ฿100–100,000");
  return p;
}

/** ข้อความของคำขอรับงานแบบกดปุ่มเดียว (D-093) */
const QUICK_SCOPE = "ทำงานตามรายละเอียดในโพสต์";
const quickMessage = (days: number) => `ขอรับงานนี้ตามราคาที่ตั้ง ทำตามรายละเอียดในโพสต์ ส่งได้ภายใน ${days} วัน`;

function jobPostFields(input: NewJobPostInput) {
  const title = input.title.trim();
  const detail = input.detail.trim();
  if (title.length < 6) throw new Error("ตั้งหัวข้องานให้ชัด อย่างน้อย 6 ตัวอักษร");
  const answers = (input.answers ?? []).filter((x) => x.a);
  if (answers.length < 2 && detail.length < 10) throw new Error("ตอบคำถามด้านบนอย่างน้อย 2 ข้อ หรือเล่ารายละเอียดสั้น ๆ ฟรีแลนซ์จะได้ประเมินราคาได้");
  if (!(input.dueDays >= 1 && input.dueDays <= 60)) throw new Error("ระยะเวลา 1–60 วัน");
  if (input.mode === "onsite" && !input.place?.trim()) throw new Error("งานนัดเจอ: บอกสถานที่");
  const meetAt = input.mode === "onsite" && input.meetAt ? new Date(input.meetAt) : null;
  if (meetAt && (Number.isNaN(meetAt.getTime()) || meetAt.getTime() < Date.now())) throw new Error("วันเวลานัดต้องเป็นเวลาข้างหน้า");
  const customType = input.category === "other" ? (input.customType ?? "").trim().replace(/\s+/g, " ") : "";
  if (input.category === "other" && (customType.length < 2 || customType.length > CUSTOM_TYPE_MAX)) throw new Error("หมวดอื่น ๆ: บอกว่าเป็นงานประเภทไหน เช่น “แต่งหน้ารับปริญญา”");
  const references = input.references?.trim() || undefined;
  guard("โพสต์หาฟรีแลนซ์", [title, customType, detail, input.place, references], { allowContact: true, what: "โพสต์งาน" });
  return { title, detail, answers, meetAt, customType, references };
}

function request(id: string): ServiceRequest {
  const r = load().requests.find((x) => x.id === id);
  if (!r) throw new Error("ไม่พบคำขอนี้");
  return r;
}
function offer(id: string): Offer {
  const o = load().offers.find((x) => x.id === id);
  if (!o) throw new Error("ไม่พบข้อเสนอนี้");
  return o;
}

function expireIfNeeded(r: ServiceRequest) {
  if (r.status === "open" && new Date(r.expiresAt).getTime() < Date.now()) {
    r.status = "expired";
    load().offers.forEach((o) => {
      if (o.requestId === r.id && o.status === "active") o.status = "closed";
    });
    return true;
  }
  return false;
}

/** ผู้ส่งข้อความล่าสุด (ไม่นับข้อความระบบ) ของทุกห้อง */
function lastSenders() {
  const m = new Map<string, string>();
  for (const msg of load().messages) if (msg.senderId !== "system") m.set(msg.threadId, msg.senderId);
  return m;
}

function pushMessage(threadId: string, senderId: string, text: string, offerId?: string, unread = false) {
  const d = load();
  d.messages.push({ id: uid("msg"), threadId, senderId, text, at: nowIso(), ...(offerId ? { offerId } : {}) });
  const th = d.threads.find((x) => x.id === threadId);
  if (th) {
    th.lastMessage = offerId ? text || "ส่งข้อเสนอราคา" : text;
    th.lastAt = nowIso();
    if (unread) th.unread += 1;
  }
}

/** เปิด/หาห้องแชทของคำขอระหว่างคนฝากกับคนรับงานคนหนึ่ง */
function requestThread(r: ServiceRequest, antId: string, unread: boolean) {
  const d = load();
  const existing = d.threads.find((t) => t.requestId === r.id && t.participantIds.includes(antId));
  if (existing) return existing.id;
  const id = uid("th");
  d.threads.unshift({ id, requestId: r.id, title: r.title, participantIds: [r.requesterId, antId], lastMessage: "", lastAt: nowIso(), unread: unread ? 1 : 0 });
  pushMessage(id, "system", "ห้องนี้เปิดจากข้อเสนอราคา · ตกลงราคาผ่านการ์ดข้อเสนอเท่านั้น ห้ามโอนเงินนอกแอป");
  return id;
}

function addOffer(r: ServiceRequest, antId: string, price: number, etaMin: number, message: string, unread: boolean) {
  const d = load();
  d.offers.forEach((o) => {
    if (o.requestId === r.id && o.antId === antId && o.status === "active") o.status = "superseded";
  });
  const threadId = requestThread(r, antId, unread);
  const o: Offer = { id: uid("of"), requestId: r.id, antId, price, etaMin, message, status: "active", createdAt: nowIso(), threadId };
  d.offers.push(o);
  pushMessage(threadId, antId, `ข้อเสนอ ฿${price} · ถึงใน ${etaMin} นาที`, o.id, unread);
  return o;
}

/** ข้อเสนอจำลองจากคนรับงาน (DEMO) — เข้ามาตามเวลาหลังโพสต์ขึ้นบอร์ด */
const SIM_OFFERS = [
  { antId: "u-ton", afterSec: 5, delta: 0, eta: 15, message: "ว่างอยู่พอดี เดินผ่านแถวนั้นครับ" },
  { antId: "u-nut", afterSec: 11, delta: -5, eta: 25, message: "รับได้ครับ ขอเวลาเดินไปนิดนึง" },
  { antId: "u-bank", afterSec: 19, delta: 10, eta: 10, message: "อยู่ใกล้มาก ไปถึงใน 10 นาที" },
];

function createTaskFromOffer(r: ServiceRequest, o: Offer, requesterId: string): Task {
  const d = load();
  const t: Task = {
    id: uid("t"),
    kind: "custom",
    title: r.title,
    status: "awaiting_payment",
    createdAt: nowIso(),
    requesterId,
    antId: o.antId,
    pickup: { label: r.place.label, pointId: r.place.pointId },
    dropoff: { label: r.place.label, pointId: r.place.pointId },
    items: [{ name: r.title, qty: 1, price: 0, detail: CATEGORY_NAME[r.category] }],
    itemsTotal: 0,
    fee: o.price,
    total: o.price,
    contactPhone: requesterId === ME_ID ? d.me.phone : "09x-xxx-0000 (ตัวอย่าง)",
    note: r.detail,
    etaMin: o.etaMin,
    timeline: [
      { status: "open", at: r.createdAt },
      { status: "awaiting_payment", at: nowIso() },
    ],
    threadId: o.threadId,
    requestId: r.id,
    offerId: o.id,
    requestCategory: r.category,
  };
  d.tasks.unshift(t);
  o.status = "accepted";
  r.status = "matched";
  r.acceptedOfferId = o.id;
  r.taskId = t.id;
  const th = d.threads.find((x) => x.id === o.threadId);
  if (th) th.taskId = t.id;
  d.offers.forEach((x) => {
    if (x.requestId === r.id && x.id !== o.id && x.status === "active") {
      x.status = "closed";
      pushMessage(x.threadId, "system", "คนฝากเลือกข้อเสนออื่นแล้ว ข้อเสนอนี้ปิดอัตโนมัติ ขอบคุณที่เสนอราคา");
    }
  });
  pushMessage(o.threadId, "system", `ยอมรับข้อเสนอ ฿${o.price} แล้ว · คนฝากชำระ (DEMO) แล้วคนรับงานจึงเริ่มงาน ระบบถือเงินไว้จนคนฝากกด “ได้รับของแล้ว”`);
  return t;
}

/* ---------------- จ้างฟรีแลนซ์ (ทำออนไลน์หรือนัดเจอ) ---------------- */

const ONLINE_PLACE = "ออนไลน์ · ส่งงานเป็นไฟล์/ลิงก์";

function gig(id: string): Gig {
  const g = load().gigs.find((x) => x.id === id);
  if (!g) throw new Error("ไม่พบบริการนี้");
  return g;
}

/** ข้อความระบบตอนเปิดห้องคุยบริการฟรีแลนซ์ (D-094) */
const GIG_ROOM_NOTE = "ห้องคุยรายละเอียด · ยังไม่มีการเก็บเงิน · ฟรีแลนซ์ส่งใบเสนอราคา (ไม่ต่ำกว่าราคาเริ่มต้น) แล้วผู้จ้างกดยอมรับหรือปฏิเสธ";

const thb = (n: number) => `฿${n.toLocaleString("en-US")}`;

/** รายละเอียดงานจ้างจากใบเสนอราคา = สิ่งที่ลูกค้าขอ (คำขอล่าสุดในห้อง) + ขอบเขตตามใบเสนอราคา */
function briefWithRequest(q: Quote) {
  const r = load()
    .quoteRequests.filter((x) => x.threadId === q.threadId)
    .at(-1);
  const asked = r ? [...(r.answers ?? []).map((a) => `${a.q}: ${a.a}`), r.detail].filter(Boolean).join(" · ") : "";
  return asked ? `สิ่งที่ขอ: ${asked} — ขอบเขตตามใบเสนอราคา: ${q.scope}` : q.scope;
}

/** การ์ดคำขอใบเสนอราคาในแชท (D-094) */
function pushQuoteRequestMessage(r: QuoteRequest, unread: boolean) {
  const d = load();
  const text = `ขอใบเสนอราคา · อยากได้ภายใน ${r.dueDays} วัน${r.budget ? ` · งบ ${thb(r.budget)}` : ""}`;
  d.messages.push({ id: uid("msg"), threadId: r.threadId, senderId: r.buyerId, text, at: nowIso(), quoteRequestId: r.id });
  const th = d.threads.find((x) => x.id === r.threadId);
  if (th) {
    th.lastMessage = text;
    th.lastAt = nowIso();
    if (unread) th.unread += 1;
  }
}

function pushQuoteMessage(q: Quote, unread: boolean) {
  const d = load();
  const text = `ใบเสนอราคา ฿${q.price.toLocaleString("en-US")} · ส่งใน ${q.days} วัน`;
  d.messages.push({ id: uid("msg"), threadId: q.threadId, senderId: q.sellerId, text, at: nowIso(), quoteId: q.id });
  const th = d.threads.find((x) => x.id === q.threadId);
  if (th) {
    th.lastMessage = text;
    th.lastAt = nowIso();
    if (unread) th.unread += 1;
  }
}

/** สร้างงานจ้างฟรีแลนซ์ (รอชำระ) จากแพ็กเกจหรือใบเสนอราคา — คนรับงานคือฟรีแลนซ์เจ้าของบริการ */
function createOnlineTask(input: {
  title: string;
  brief: string;
  price: number;
  days: number;
  revisions: number;
  sellerId: string;
  buyerId: string;
  itemName: string;
  gigId?: string;
  quoteId?: string;
  packageName?: string;
  threadId?: string;
  mode?: "online" | "onsite";
  place?: string;
  when?: string;
  milestones?: MilestonePlan[];
}): Task {
  const d = load();
  const mode = input.mode ?? "online";
  const placeLabel = mode === "onsite" ? `นัดเจอ · ${input.place || "ตกลงกันในแชท"}` : ONLINE_PLACE;
  const t: Task = {
    id: uid("t"),
    kind: "freelance",
    title: input.title,
    status: "awaiting_payment",
    createdAt: nowIso(),
    requesterId: input.buyerId,
    antId: input.sellerId,
    pickup: { label: placeLabel },
    dropoff: { label: placeLabel },
    items: [{ name: input.itemName, qty: 1, price: input.price, detail: `ส่งงานใน ${input.days} วัน · ขอแก้ได้ไม่จำกัด` }],
    itemsTotal: input.price,
    fee: 0,
    total: input.price,
    contactPhone: input.buyerId === ME_ID ? d.me.phone : "09x-xxx-0000 (ตัวอย่าง)",
    note: input.brief || undefined,
    timeline: [{ status: "awaiting_payment", at: nowIso() }],
    freelance: {
      gigId: input.gigId,
      mode,
      ...(mode === "onsite" ? { place: input.place, when: input.when } : {}),
      quoteId: input.quoteId,
      packageName: input.packageName,
      brief: input.brief,
      days: input.days,
      revisionsTotal: input.revisions,
      revisionsLeft: input.revisions,
      deliveries: [],
      revisionNotes: [],
      milestones: toMilestones(input.price, input.milestones),
    },
  };
  if (input.threadId) {
    t.threadId = input.threadId;
    const th = d.threads.find((x) => x.id === input.threadId);
    if (th) th.taskId = t.id;
  } else {
    const id = uid("th");
    d.threads.unshift({ id, taskId: t.id, gigId: input.gigId, title: t.title, participantIds: [input.buyerId, input.sellerId], lastMessage: "", lastAt: nowIso(), unread: 0 });
    t.threadId = id;
  }
  d.tasks.unshift(t);
  return t;
}

/** งวดที่กำลังทำ (งวดแรกที่ยังไม่โอน) */
function currentMilestone(t: Task) {
  const ms = t.freelance?.milestones;
  if (!ms) return undefined;
  const i = ms.findIndex((m) => m.status !== "released");
  return i < 0 ? undefined : { i, m: ms[i], last: i === ms.length - 1 };
}

/** ผู้จ้างอนุมัติ: มีหลายงวดและยังไม่ใช่งวดสุดท้าย → โอนเฉพาะงวดนี้ แล้วกลับไปทำงวดถัดไป · งวดสุดท้าย/งวดเดียว → โอนที่เหลือทั้งหมด */
function approveFreelance(t: Task, by: ReleaseBy = "requester") {
  const d = load();
  const cur = currentMilestone(t);
  if (cur && !cur.last) {
    cur.m.status = "released";
    if (t.antId === ME_ID) {
      const hold = d.wallet.find((w) => w.taskId === t.id && w.kind === "hold");
      if (hold) hold.amount -= cur.m.amount;
      d.wallet.unshift({ id: uid("w"), taskId: t.id, label: `${t.title} · งวดที่ ${cur.i + 1} ${cur.m.title}`, amount: cur.m.amount, kind: "release", at: nowIso() });
      notify("ลูกค้าอนุมัติงวดแล้ว", `งวดที่ ${cur.i + 1} “${cur.m.title}” ฿${cur.m.amount} เข้ากระเป๋า (DEMO) · ทำงวดถัดไปต่อได้เลย`, `/ant/jobs/${t.id}`);
    }
    setStatus(t, "in_progress");
    systemMessage(t.threadId, `ผู้จ้างอนุมัติงวดที่ ${cur.i + 1} “${cur.m.title}” · ระบบโอน ฿${cur.m.amount} ให้${userName(t.antId)}แล้ว (DEMO) · เริ่มงวดถัดไป`);
    return;
  }
  if (cur) cur.m.status = "released";
  releaseFunds(t, by);
}

/** ข้อความส่งงานจำลองของฟรีแลนซ์ (DEMO) */
function demoDeliver(t: Task) {
  if (!t.freelance) return;
  const cur = currentMilestone(t);
  if (cur) cur.m.status = "delivered";
  const round = t.freelance.deliveries.length + 1;
  t.freelance.deliveries.push({
    note: cur
      ? `ส่งงานงวดที่ ${cur.i + 1} “${cur.m.title}” แล้ว ลองดูในลิงก์ได้เลย`
      : round === 1
        ? "ส่งงานรอบแรกแล้ว ลองดูไฟล์ในลิงก์ได้เลย ถ้าอยากปรับตรงไหนกด “ขอแก้” ได้"
        : `ส่งงานแก้รอบที่ ${round - 1} แล้ว ปรับตามที่ขอครบ`,
    link: "https://example.com/waddle-delivery (ตัวอย่าง)",
    at: nowIso(),
  });
  setStatus(t, "delivered");
  systemMessage(t.threadId, `${userName(t.antId)} ส่งงานแล้ว · ผู้จ้างดูงานแล้วกด “อนุมัติงาน” หรือ “ขอแก้”`);
  if (t.requesterId === ME_ID) notify("ส่งมอบแล้ว", `${t.title} — อนุมัติหรือขอแก้ได้`, `/tasks/${t.id}`);
}

/** วันเวลานัดของงาน (ฝากของแบบนัดเวลา / จองที่นั่งห้องสมุดแบบระบุเวลา) */
function scheduledAt(t: Pick<Task, "gift" | "library">): Date | null {
  if (t.gift?.deliverAt) return new Date(t.gift.deliverAt);
  if (t.library && t.library.startTime !== "asap") {
    const at = new Date(t.library.date);
    const [h, m] = t.library.startTime.split(":").map(Number);
    at.setHours(h, m, 0, 0);
    return at;
  }
  return null;
}

/** งานนัดล่วงหน้า: เปิดรับคนรับงานได้จนก่อนเวลานัดเล็กน้อย (ไม่ใช่ 30–60 นาทีแบบงานด่วน) */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
function scheduledWait(t: Pick<Task, "gift" | "library" | "kind">): number | undefined {
  const at = scheduledAt(t);
  if (!at) return undefined;
  const minutes = Math.floor((at.getTime() - Date.now()) / 60_000) - (t.gift ? 30 : 15);
  return minutes > (WAIT_MINUTES[t.kind] ?? 30) ? minutes : undefined;
}

/** ลงขายในตลาดนักศึกษา = เฉพาะบัญชี มจธ. (บุคคลทั่วไปฝากงาน สั่งอาหาร ซื้อของ และจ้างฟรีแลนซ์ได้ · D-133) */
function assertCampus() {
  if (load().me.account.type !== "kmutt") throw new Error("ลงขายในตลาดนักศึกษาได้เฉพาะคน มจธ.");
}

/** DEMO: วันนัดตัวอย่าง = อีก 3 วัน 09:00 น. */
function demoMeetAt() {
  const at = new Date();
  at.setDate(at.getDate() + 3);
  at.setHours(9, 0, 0, 0);
  return at.toISOString();
}

/** วันเวลานัด (ISO) → ข้อความไทยสั้น ๆ เช่น "ส. 20 ธ.ค. 09:00 น." */
function whenText(iso: string) {
  return `${new Date(iso).toLocaleString("th-TH", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })} น.`;
}

/** ข้อมูลนัดเจอจากใบเสนอราคา → งาน (ไม่มีนัดและบริการทำออนไลน์ = ทำออนไลน์) */
function meetFields(q: Quote, g?: Gig) {
  const onsite = Boolean(q.meetAt) || g?.mode === "onsite";
  return onsite ? { mode: "onsite" as const, place: q.meetPlace ?? g?.area, when: q.meetAt ? whenText(q.meetAt) : "นัดวันเวลาในแชท" } : { mode: "online" as const };
}

/** ประกาศขายของของฉัน */
function myListing(id: string) {
  const l = load().listings.find((x) => x.id === id);
  if (!l) throw new Error("ไม่พบสินค้านี้");
  if (l.sellerId !== ME_ID) throw new Error("แก้ได้เฉพาะสินค้าของคุณ");
  return l;
}

/** มีงาน "ให้คนรับงานส่ง" ของสินค้านี้ที่ยังไม่จบไหม */
function openMarketTask(listingId: string) {
  return load().tasks.some((t) => t.kind === "market" && t.listingId === listingId && !["released", "cancelled", "expired"].includes(t.status));
}

/**
 * DEMO: บัญชีเดียวเล่นได้ 2 บทบาท — เปลี่ยนเป็นบุคคลทั่วไป ("บี") ให้ซ่อนงานในมอ/คำขอของ "ฟ้า" ไว้ก่อน
 * กลับมาเข้าแบบ มจธ. แล้วคืนให้ครบ (งานฟรีแลนซ์ที่จ้างไว้ยังอยู่กับบัญชีเดิม)
 */
const STASH_ID = "u-me-kmutt";
function stashPersonaWork(persona: "kmutt" | "external") {
  const d = load();
  const [from, to] = persona === "external" ? [ME_ID, STASH_ID] : [STASH_ID, ME_ID];
  d.tasks.forEach((t) => {
    if (t.requesterId === from && t.kind !== "freelance") t.requesterId = to;
  });
  d.requests.forEach((r) => {
    if (r.requesterId === from) r.requesterId = to;
  });
}

/* ---------------- ฝั่งฟรีแลนซ์ + โพสต์หางาน ---------------- */

const EMOJI_OK = /^\p{Extended_Pictographic}/u;

function validGig(input: import("@/lib/data/source").NewGigInput) {
  const title = input.title.trim();
  if (title.length < 8) throw new Error("ตั้งชื่อบริการให้ชัด อย่างน้อย 8 ตัวอักษร เช่น “ทำเว็บไซต์ร้านค้า”");
  if (input.summary.trim().length < 8) throw new Error("เขียนสรุปสั้น ๆ ว่าลูกค้าจะได้อะไร");
  if ((input.mode === "onsite" || input.mode === "both") && !input.area?.trim()) throw new Error("บริการนัดเจอ: บอกพื้นที่ที่รับนัด เช่น ในมอ บางมด");
  // หมวด "อื่น ๆ" = ฟรีแลนซ์ตั้งชื่อประเภทงานเอง (D-049) · คำค้นช่วยให้ลูกค้าค้นเจอทุกหมวด
  const customType = input.category === "other" ? (input.customType ?? "").trim().replace(/\s+/g, " ") : "";
  if (input.category === "other" && (customType.length < 2 || customType.length > CUSTOM_TYPE_MAX)) throw new Error(`หมวดอื่น ๆ: ตั้งชื่อประเภทงาน 2–${CUSTOM_TYPE_MAX} ตัวอักษร เช่น “แต่งหน้า/ทำผม”`);
  const tags = parseTags((input.tags ?? []).join(","));
  // ราคาเริ่มต้น = ขั้นต่ำที่รับงาน ไม่มีเพดาน (D-094)
  const minPrice = Math.round(input.minPrice);
  if (!(minPrice >= 50 && minPrice <= 100000)) throw new Error("ราคาเริ่มต้นต้องอยู่ระหว่าง ฿50–100,000");
  if (!(input.days >= 1 && input.days <= 60)) throw new Error("ระยะเวลาโดยทั่วไป 1–60 วัน");
  const includes = input.includes.map((x) => x.trim()).filter(Boolean);
  if (!includes.length) throw new Error("บอกว่าบริการนี้ทำอะไรได้บ้าง อย่างน้อย 1 ข้อ");
  if (input.portfolio.length > PORTFOLIO_MAX) throw new Error(`ใส่ผลงานได้สูงสุด ${PORTFOLIO_MAX} ชิ้น`);
  const portfolio = input.portfolio
    .filter((x) => x.title.trim() || x.photo)
    .map((x) => ({
      ...x,
      title: x.title.trim().slice(0, 60),
      caption: x.caption.trim().slice(0, 200),
      client: x.client?.trim().slice(0, 60) || undefined,
      price: x.price && x.price >= 1 && x.price <= 100000 ? Math.round(x.price) : undefined,
    }));
  guard("บริการฟรีแลนซ์", [title, customType, ...tags, input.summary, input.description, input.area, ...includes, ...portfolio.flatMap((x) => [x.title, x.caption, x.client])], {
    what: "บันทึกบริการ",
  });
  return {
    category: input.category,
    customType: customType || undefined,
    tags: tags.length ? tags : undefined,
    mode: input.mode,
    area: input.mode === "online" ? undefined : input.area?.trim(),
    title,
    summary: input.summary.trim(),
    description: input.description.trim(),
    emoji: EMOJI_OK.test(input.emoji) ? input.emoji : "✨",
    tone: input.tone,
    minPrice,
    days: Math.round(input.days),
    includes,
    portfolio,
  };
}

function myGig(id: string) {
  const g = gig(id);
  if (g.ownerId !== ME_ID) throw new Error("แก้ได้เฉพาะบริการของคุณ");
  return g;
}

/** งานจากข้อเสนอที่ถูกเลือก → งานจ้างฟรีแลนซ์ (รอชำระ) */
function hireFromProposal(post: JobPost, pr: Proposal): Task {
  const d = load();
  const th = d.threads.find((x) => x.participantIds.includes(post.requesterId) && x.participantIds.includes(pr.freelancerId) && x.title === post.title);
  const t = createOnlineTask({
    title: post.title,
    brief: [...(post.answers ?? []).map((x) => `${x.q}: ${x.a}`), post.detail, post.references ? `ข้อมูลเพิ่มเติม: ${post.references}` : ""].filter(Boolean).join("\n"),
    price: pr.price,
    days: pr.days,
    revisions: pr.revisions,
    sellerId: pr.freelancerId,
    buyerId: post.requesterId,
    itemName: `${post.title} · ตามข้อเสนอ`,
    gigId: pr.gigId,
    threadId: th && !th.taskId ? th.id : undefined,
    mode: post.mode,
    place: post.place,
    when: post.mode === "onsite" ? (post.meetAt ? whenText(post.meetAt) : `ภายใน ${pr.days} วัน (นัดวันเวลาในแชท)`) : undefined,
    milestones: pr.milestones,
  });
  pr.status = "accepted";
  post.status = "hired";
  post.taskId = t.id;
  d.proposals.forEach((x) => {
    if (x.jobId === post.id && x.id !== pr.id && x.status === "active") x.status = "closed";
  });
  systemMessage(t.threadId, `เลือกข้อเสนอ ฿${pr.price} แล้ว · ชำระ (DEMO) เพื่อให้ฟรีแลนซ์เริ่มงาน ระบบถือเงินไว้จนผู้จ้างกด “อนุมัติงาน”`);
  return t;
}

const PROPOSAL_LINES = ["สนใจงานนี้ครับ ดูผลงานที่ผ่านมาในโปรไฟล์ได้เลย ส่งแบบร่างแรกให้ภายใน 2 วัน", "ทำงานแนวนี้ประจำค่ะ คุยรายละเอียดเพิ่มในแชทได้ ขอแก้ได้จนพอใจ", "รับได้ครับ ราคานี้รวมไฟล์ต้นฉบับ ส่งก่อนกำหนดได้"];

/* ---------------- สิทธิ์ ---------------- */

function assertCan(cap: Capability) {
  const c = capabilitiesOf(load().me);
  const ok = cap === "request" ? c.canRequest : cap === "run" ? c.canRun : c.canSell;
  if (!ok) throw new Error(CAPABILITY_TEXT[cap].title);
}

const otp6 = () => String(Math.floor(100000 + Math.random() * 900000));

/** ร้านที่ฉันดูแล: เป็น Host ก่อน ไม่งั้นร้านที่ถูกชวนเป็นผู้ช่วย */
function myShop(): Store | undefined {
  const all = load().stores;
  return all.find((st) => st.ownerId === ME_ID) ?? all.find((st) => st.staffIds?.includes(ME_ID));
}

/* ---------------- ห่านประจำตัว ---------------- */

function bumpCount(track: "user" | "ant", by = 1) {
  const d = load();
  const me = d.me;
  const before = track === "user" ? me.requestsDone : me.antJobsDone;
  const after = Math.max(0, before + by);
  if (track === "user") me.requestsDone = after;
  else {
    me.antJobsDone = after;
    const u = d.users.find((x) => x.id === ME_ID);
    if (u) u.antJobsDone = after;
  }
  const a = stageFor(track, before).stage.level;
  const b = stageFor(track, after).stage.level;
  if (b > a) d.session.evolution = { track, fromLevel: a, toLevel: b };
}

/**
 * [สะพาน Supabase] คัดสถานะการยืนยันตัวตนจากฐานจริงมาใส่บัญชี mock ที่ใช้อยู่
 * (ส่วนฟรีแลนซ์/การเงินยังทำงานบน mock · ไม่งั้นคนที่ยืนยันแล้วบนฐานจริงจะถูก mock กันสิทธิ์)
 */
export function mirrorAccountStatus(s: { emailVerified?: boolean; studentCard?: Account["studentCard"]; idCard?: Account["idCard"] }) {
  const d = load();
  const a = d.me.account;
  const next = { ...a, ...Object.fromEntries(Object.entries(s).filter(([, v]) => v !== undefined)) } as Account;
  if (next.emailVerified === a.emailVerified && next.studentCard === a.studentCard && next.idCard === a.idCard) return;
  d.me.account = next;
  d.me.verified = capabilitiesOf(d.me).level === "verified";
  commit();
}

/**
 * ตะกร้าที่เป็นสินค้าจากตลาด → งาน "market" แบบสั่งจองล่วงหน้า (D-130)
 * นัดรับเอง = ผู้ขายรับออเดอร์ทันที (รอจ่าย ไม่มีค่าหิ้ว) · ให้คนหิ้ว = ขึ้นบอร์ดให้คนรับงาน ค่าหิ้วผู้ซื้อตั้งเอง · ประกาศติดจองทันที
 */
async function checkoutListingCart(note?: string, feeInput?: number): Promise<Task> {
  const d = load();
  const cart = d.cart;
  const line = cart.lines.find((l) => l.listingId);
  const listing = d.listings.find((l) => l.id === line?.listingId);
  if (!line || !listing) throw new Error("ประกาศนี้ถูกลบแล้ว — เอาออกจากตะกร้าก่อน");
  if (listing.sellerId === ME_ID) throw new Error("สั่งซื้อสินค้าของตัวเองไม่ได้");
  if (listing.status !== "available") throw new Error(`“${listing.title}” ติดจองหรือขายไปแล้ว — เอาออกจากตะกร้าก่อน`);
  guard("หมายเหตุถึงผู้ขาย", [note]);
  const pickup = (cart.fulfil ?? "pickup") === "pickup";
  const sellerPoint = d.pickupPoints.find((pp) => pp.id === listing.pickupPointId);
  const point = d.pickupPoints.find((p) => p.id === cart.pickupPointId);
  let fee = 0;
  // ค่าหิ้ว: ผู้ซื้อตั้งเอง (0 = ให้คนรับงานเสนอราคา) · นัดรับเอง = 0
  const openPrice = !pickup && feeInput === 0;
  if (!pickup) {
    if (cart.pickupPointId === listing.pickupPointId) throw new Error("เลือกจุดส่งที่ต่างจากจุดนัดรับของผู้ขาย หรือเปลี่ยนเป็น “นัดรับเอง”");
    if (!openPrice) {
      fee = Math.round(feeInput ?? 15);
      if (!(fee >= 10 && fee <= PRICE_CAP)) throw new Error("ค่าหิ้วขั้นต่ำ ฿10");
    }
  }
  const sellerPointName = sellerPoint?.name ?? "จุดนัดรับของผู้ขาย";
  const t: Task = {
    id: uid("t"),
    kind: "market",
    title: listing.title,
    status: pickup ? "awaiting_payment" : "open",
    createdAt: nowIso(),
    requesterId: ME_ID,
    listingId: listing.id,
    antId: pickup ? listing.sellerId : undefined,
    pickup: { label: sellerPointName, pointId: listing.pickupPointId },
    dropoff: pickup ? { label: `รับเองที่ ${sellerPointName}`, pointId: sellerPoint?.id } : { label: point?.name ?? "จุดนัดรับ", pointId: point?.id },
    items: [{ name: listing.title, qty: 1, price: listing.price }],
    itemsTotal: listing.price,
    fee,
    total: listing.price + fee,
    ...(openPrice ? { openPrice: true, suggestedFee: PRICING.marketDeliveryFee } : {}),
    contactPhone: d.me.phone,
    note: note?.trim() || undefined,
    timeline: pickup
      ? [
          { status: "open", at: nowIso() },
          { status: "awaiting_payment", at: nowIso() },
        ]
      : [{ status: "open", at: nowIso() }],
    expiresAt: undefined,
  };
  d.tasks.unshift(t);
  listing.status = "reserved";
  if (pickup) {
    ensureTaskThread(t);
    systemMessage(t.threadId, `${userName(listing.sellerId)} รับออเดอร์แล้ว · ชำระ (DEMO) แล้วนัดเวลารับที่ ${sellerPointName} ในแชท`);
  } else {
    notify(openPrice ? "สั่งแล้ว รอคนเสนอราคา" : "สั่งแล้ว รอคนหิ้วรับงาน", `"${t.title}" ${openPrice ? "คนรับงานจะเสนอค่าหิ้วมาให้เลือก" : "ใครว่างก็กดรับได้"} งานจะค้างไว้จนกว่าจะมีคนรับ หรือคุณยกเลิกเอง`, `/tasks/${t.id}`);
  }
  d.cart = { storeId: null, lines: [], pickupPointId: cart.pickupPointId, roundId: null, fulfil: "runner" };
  commit();
  return clone(t);
}

export const data: DataSource = {
  subscribe(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },

  /* ---------------- session / users ---------------- */
  getSession: () => ok(load().session),
  getMe: () => ok(load().me),
  getUser: (id) => {
    const u = load().users.find((x) => x.id === id);
    return ok(u ? withUserRating(u) : null);
  },
  listUsers: () => ok(load().users.map(withUserRating)),
  listReviewsFor: (userId) =>
    ok(
      load()
        .reviews.filter((r) => r.toId === userId)
        .sort((a, b) => b.at.localeCompare(a.at)),
    ),
  async setRole(role) {
    load().session.role = role;
    commit();
  },
  async setAntOnline(online) {
    load().session.antOnline = online;
    commit();
  },
  async login() {
    const d = load();
    d.session.loggedIn = true;
    d.session.role = "user";
    commit();
  },
  async logout() {
    load().session.loggedIn = false;
    commit();
  },
  async blockUser(userId) {
    const s = load().session;
    if (!s.blockedUserIds.includes(userId)) s.blockedUserIds.push(userId);
    // B-126: คนที่ถูกบล็อกไม่ใช่ผู้ติดตามเราอีกต่อไป
    const mySf = storefrontOf(ME_ID);
    mySf.followerIds = mySf.followerIds.filter((x) => x !== userId);
    commit();
  },
  async unblockUser(userId) {
    const s = load().session;
    s.blockedUserIds = s.blockedUserIds.filter((x) => x !== userId);
    commit();
  },
  async resetDemo(mode) {
    db = createSeed();
    const d = load();
    if (mode) d.session.role = mode;
    if (mode === "shop") {
      // โหมดร้านค้า: เปิดร้านตัวอย่างพร้อมสินค้าและออเดอร์ย้อนหลัง ให้เห็นงานจริงทันที
      d.stores.push({
        id: uid("shop"),
        name: "คุกกี้บ้านฟ้า",
        category: "dessert",
        tagline: "คุกกี้โฮมเมด อบสดทุกเช้า",
        location: "ร้านนักศึกษา · รับที่หน้าหอสมุด",
        rating: 4.9,
        ratingCount: 12,
        etaMin: 10,
        fee: 0,
        distanceM: 320,
        isOpen: true,
        openHours: "09:00–20:00 น.",
        tone: "grass",
        photo: "/products/cookie.jpg",
        ownerId: ME_ID,
        createdAt: nowIso(),
        homemade: true,
        preorder: true,
        delivery: "pickup",
        pickupPointId: "pp-library",
        allergens: "แป้งสาลี นม ไข่ ถั่ว",
      });
      commit();
      await data.seedShopDemo();
      return;
    }
    commit();
  },

  /* ---------------- places ---------------- */
  // จุดกลาง + จุดที่ฉันกรอกเอง (ไม่เห็นของคนอื่น)
  listPickupPoints: () => ok(load().pickupPoints.filter((p) => !p.ownerId || p.ownerId === ME_ID)),
  async addPickupPoint(input) {
    const d = load();
    const name = input.name.trim().replace(/\s+/g, " ");
    const hint = (input.hint ?? "").trim().replace(/\s+/g, " ");
    if (name.length < 3) throw new Error("บอกชื่อสถานที่ให้ชัดขึ้นอีกนิด (อย่างน้อย 3 ตัวอักษร)");
    if (name.length > 60 || hint.length > 60) throw new Error("ชื่อสถานที่และจุดสังเกตยาวได้ไม่เกิน 60 ตัวอักษร");
    guard("สถานที่นัดรับ", [name, hint], { what: "เพิ่มสถานที่" });
    const same = d.pickupPoints.find((p) => p.ownerId === ME_ID && p.name === name);
    if (same) {
      same.hint = hint || same.hint;
      commit();
      return clone(same);
    }
    const point: PickupPoint = { id: uid("pt"), name, area: "จุดของฉัน", hint: hint || "กรอกเอง", ownerId: ME_ID };
    d.pickupPoints.push(point);
    commit();
    return clone(point);
  },
  async deletePickupPoint(id) {
    const d = load();
    const p = d.pickupPoints.find((x) => x.id === id);
    if (!p || p.ownerId !== ME_ID) throw new Error("ลบได้เฉพาะสถานที่ที่คุณเพิ่มเอง");
    d.pickupPoints = d.pickupPoints.filter((x) => x.id !== id);
    if (d.cart.pickupPointId === id) d.cart.pickupPointId = "pp-lecture";
    commit();
  },

  /* ---------------- food ---------------- */
  listStores: (category = "all") =>
    ok(
      load()
        .stores.filter((s) => category === "all" || s.category === category)
        .map((s) => withLiveHours(s))
        .sort((a, b) => Number(b.isOpen) - Number(a.isOpen)),
    ),
  getStore: (id) => {
    const st = load().stores.find((s) => s.id === id);
    return ok(st ? withLiveHours(st) : null);
  },
  listMenu: (storeId) =>
    ok(
      load()
        .menu.filter((m) => m.storeId === storeId)
        .map((m) => ({ ...m, soldOut: m.soldOut || m.stock === 0 })),
    ),
  listMenus: (storeIds) => {
    const ids = new Set(storeIds);
    return ok(
      load()
        .menu.filter((m) => ids.has(m.storeId))
        .map((m) => ({ ...m, soldOut: m.soldOut || m.stock === 0 })),
    );
  },
  getMenuItem: (itemId) => {
    const m = load().menu.find((x) => x.id === itemId);
    return ok(m ? { ...m, soldOut: m.soldOut || m.stock === 0 } : null);
  },
  listRounds: () =>
    ok(
      load()
        .rounds.filter((r) => new Date(r.departAt).getTime() > Date.now() && r.slotsLeft > 0)
        .sort((a, b) => new Date(a.departAt).getTime() - new Date(b.departAt).getTime()),
    ),
  getCart: () => {
    const d = load();
    const c = d.cart;
    // ตะกร้าเก่าที่ยังไม่มีวิธีรับของ: ร้านนักศึกษา/ของในตลาดเริ่มที่นัดรับเอง · ร้านโรงอาหารคนหิ้ว
    const fulfil = c.fulfil ?? (c.lines.some((l) => l.listingId) || d.stores.find((st) => st.id === c.storeId)?.ownerId ? "pickup" : "runner");
    return ok({ ...c, fulfil });
  },
  async addToCart(storeId, line, opts) {
    guard("หมายเหตุเมนู", [line.note]);
    const d = load();
    const cart = d.cart;
    // สินค้าจากตลาด (ประกาศของนักศึกษา): ตะกร้า "seller:<id>" · 1 ชิ้นต่อ 1 ประกาศ · ผสมกับตะกร้าอื่นไม่ได้ (D-130)
    if (line.listingId) {
      const listing = d.listings.find((l) => l.id === line.listingId);
      if (!listing) throw new Error("ไม่พบสินค้านี้");
      if (listing.sellerId === ME_ID) throw new Error("สั่งซื้อสินค้าของตัวเองไม่ได้");
      if (listing.status !== "available") throw new Error("สินค้านี้ติดจองหรือขายไปแล้ว");
      if (cart.lines.some((l) => l.listingId === listing.id)) return { replacedStore: false, split: false };
      if (cart.lines.length > 0 && !opts?.replace) return { replacedStore: false, split: true };
      const replaced = cart.lines.length > 0;
      const virtualId = sellerStoreId(listing.sellerId);
      cart.lines = [{ ...line, storeId: virtualId, storeName: `ร้านของ ${userName(listing.sellerId)}`, sellerId: listing.sellerId, options: [], qty: 1, lineId: uid("cl") }];
      cart.storeId = virtualId;
      cart.roundId = null;
      cart.fulfil = "pickup";
      commit();
      return { replacedStore: replaced, split: false };
    }
    const store = d.stores.find((s) => s.id === storeId);
    if (!store) throw new Error("ไม่พบร้านนี้");
    if (store.ownerId === ME_ID) throw new Error("สั่งซื้อสินค้าของตัวเองไม่ได้");
    if (!storeOpenNow(store)) throw new Error("ร้านปิดอยู่ตอนนี้ สั่งได้เมื่อร้านเปิด");
    const cartStore = cart.lines.length ? d.stores.find((s) => s.id === cart.storeId) : undefined;
    // สั่งทีละสถานที่: ร้านในที่เดียวกัน (ศูนย์อาหารเดียวกัน) ใส่ตะกร้าเดียวกันได้ · คนละที่ = ต้องเริ่มตะกร้าใหม่ · ตะกร้าของตลาดผสมกับเมนูร้านไม่ได้
    const split = cart.lines.some((l) => l.listingId) || Boolean(cartStore && storeGroup(cartStore) !== storeGroup(store));
    if (split && !opts?.replace) return { replacedStore: false, split: true };
    if (split || cart.lines.length === 0) {
      cart.lines = [];
      cart.roundId = null;
      cart.storeId = storeId;
      cart.fulfil = store.ownerId ? "pickup" : "runner";
    }
    cart.lines.push({ ...line, storeId, storeName: store.name, lineId: uid("cl") });
    commit();
    return { replacedStore: split, split: false };
  },
  async updateCartQty(lineId, qty) {
    const cart = load().cart;
    // ของจากตลาดมีชิ้นเดียว: เพิ่มจำนวนไม่ได้ (ลดเป็น 0 = เอาออก)
    cart.lines = qty <= 0 ? cart.lines.filter((l) => l.lineId !== lineId) : cart.lines.map((l) => (l.lineId === lineId ? { ...l, qty: l.listingId ? 1 : qty } : l));
    if (cart.lines.length === 0) {
      cart.storeId = null;
      cart.roundId = null;
    } else if (!cart.lines.some((l) => (l.storeId ?? cart.storeId) === cart.storeId)) {
      cart.storeId = cart.lines[0].storeId ?? cart.storeId;
    }
    commit();
  },
  async setCartPickup(pointId) {
    load().cart.pickupPointId = pointId;
    commit();
  },
  async setCartRound(roundId) {
    const d = load();
    d.cart.roundId = roundId;
    const round = d.rounds.find((r) => r.id === roundId);
    if (round) d.cart.pickupPointId = round.pickupPointId;
    commit();
  },
  async setCartFulfil(mode) {
    if (mode !== "runner" && mode !== "pickup") throw new Error("เลือกวิธีรับของ");
    const d = load();
    d.cart.fulfil = mode;
    // นัดรับเอง = ไม่มีคนหิ้ว จึงไม่ใช้รอบสั่งรวม
    if (mode === "pickup") d.cart.roundId = null;
    commit();
  },
  async clearCart() {
    const d = load();
    d.cart = { storeId: null, lines: [], pickupPointId: d.cart.pickupPointId, roundId: null, fulfil: "runner" };
    commit();
  },
  async checkoutCart(note, feeInput, mode) {
    assertCan("request");
    const d = load();
    const cart = d.cart;
    if (cart.lines.some((l) => l.listingId)) return checkoutListingCart(note, feeInput);
    // หลายสถานที่ (คนละศูนย์อาหาร): split = แยกเป็นงานละสถานที่ (ไรเดอร์คนละคน ค่าหิ้วแยก) · together = งานเดียว ค่าหิ้วคูณจำนวนสถานที่
    const lineStore = (l: { storeId?: string }) => d.stores.find((st) => st.id === (l.storeId ?? cart.storeId));
    const groupsOf = new Map<string, typeof cart.lines>();
    for (const l of cart.lines) {
      const ls = lineStore(l);
      if (!ls) continue;
      const g = storeGroup(ls);
      groupsOf.set(g, [...(groupsOf.get(g) ?? []), l]);
    }
    const placeCount = Math.max(1, groupsOf.size);
    if (mode === "split" && groupsOf.size > 1) {
      const parts = [...groupsOf.values()];
      const baseCart = { ...cart };
      let first: Task | undefined;
      for (const [i, lines] of parts.entries()) {
        d.cart = { ...baseCart, storeId: lines[0].storeId ?? baseCart.storeId, lines, roundId: null };
        try {
          const t = await data.checkoutCart(note, feeInput, "together");
          first ??= t;
        } catch (e) {
          // งานส่วนที่สั่งไปแล้วหายจากตะกร้า · ส่วนที่ยังไม่ได้สั่งต้องอยู่ในตะกร้าครบ (ไม่ให้ตะกร้าหายเงียบ ๆ)
          d.cart = { ...baseCart, storeId: lines[0].storeId ?? baseCart.storeId, lines: parts.slice(i).flat(), roundId: null };
          commit();
          throw e;
        }
      }
      return first as Task;
    }
    const store = d.stores.find((s) => s.id === cart.storeId);
    if (!store || cart.lines.length === 0) throw new Error("ตะกร้าว่าง");
    if (store.ownerId === ME_ID) throw new Error("สั่งซื้อจากร้านของตัวเองไม่ได้");
    for (const l of cart.lines) {
      const ls = d.stores.find((s) => s.id === (l.storeId ?? cart.storeId));
      if (ls && !storeOpenNow(ls)) throw new Error(`${ls.name} ปิดอยู่ตอนนี้ — กลับมาสั่งตอนร้านเปิด`);
    }
    // ร้านนักศึกษา: รับเอง/คนหิ้วตามที่ร้านตั้ง ("both" = ตามที่ผู้ซื้อเลือกในตะกร้า)
    const shopPickup = Boolean(store.ownerId) && resolveFulfil(cart.fulfil, store) === "pickup";
    const round = d.rounds.find((r) => r.id === cart.roundId);
    if (round && new Date(round.departAt).getTime() <= Date.now()) {
      cart.roundId = null;
      commit();
      throw new Error("รอบนี้ออกไปแล้ว — สั่งแบบปกติ หรือรอรอบถัดไป");
    }
    if (round && round.slotsLeft <= 0) throw new Error("รอบนี้เต็มแล้ว — สั่งแบบปกติ หรือรอรอบถัดไป");
    if (round && cart.lines.some((l) => (l.storeId ?? cart.storeId) !== round.storeId)) {
      const roundStoreName = d.stores.find((s) => s.id === round.storeId)?.name ?? "ร้านของรอบนี้";
      throw new Error(`สั่งรวมรอบได้เฉพาะเมนูของ ${roundStoreName} — เอาเมนูร้านอื่นออก หรือสั่งแบบปกติ`);
    }
    // ออเดอร์ปกติ = ผู้สั่งตั้งค่าหิ้วเอง (D-048) · สั่งรวมรอบ = ส่วนแบ่งที่คนรับงานตั้งไว้ · รับเองที่ร้านนักศึกษา = 0
    // ไม่มีระบบเสนอค่าหิ้วแล้ว (B-44) → ไม่ตั้งค่าหิ้ว (0) = ใช้ค่าหิ้วแนะนำของร้าน (ไม่ต่ำกว่าขั้นต่ำ)
    if (!shopPickup && !round && feeInput === 0) {
      const n = cart.lines.reduce((c, l) => c + l.qty, 0);
      feeInput = Math.max(store.fee, n >= 6 ? 20 : n >= 4 ? 15 : 10);
    }
    const openPrice = false;
    if (!shopPickup && !round && !openPrice) {
      const n = cart.lines.reduce((c, l) => c + l.qty, 0);
      const minFee = n >= 6 ? 20 : n >= 4 ? 15 : 10;
      if (Math.round(feeInput ?? store.fee) < minFee) throw new Error(`ค่าหิ้วขั้นต่ำ ฿${minFee} (ของ ${n} ชิ้น)`);
    }
    const fee = shopPickup || openPrice ? 0 : round ? round.feeShare : Math.max(Math.round(feeInput ?? store.fee) * placeCount, placeCount > 1 ? 20 : 0);
    if (!shopPickup && !round && !openPrice && !(Math.round(feeInput ?? store.fee) >= 10 && Math.round(feeInput ?? store.fee) <= PRICE_CAP)) throw new Error("ค่าหิ้วขั้นต่ำ ฿10");
    for (const l of cart.lines) {
      const item = d.menu.find((m) => m.id === l.itemId);
      if (item?.stock !== undefined && item.stock < l.qty) throw new Error(`${item.name} เหลือ ${item.stock} ชิ้น`);
    }
    for (const l of cart.lines) {
      const item = d.menu.find((m) => m.id === l.itemId);
      if (item?.stock !== undefined) item.stock -= l.qty;
    }
    const shopPoint = d.pickupPoints.find((pp) => pp.id === store.pickupPointId);
    const point = d.pickupPoints.find((p) => p.id === cart.pickupPointId);
    const storeNames = [...new Set(cart.lines.map((l) => l.storeName ?? store.name))];
    const multi = storeNames.length > 1;
    const items = cart.lines.map((l) => ({
      name: l.name,
      qty: l.qty,
      price: l.basePrice + l.options.reduce((s, o) => s + o.price, 0),
      detail: [multi ? `(${l.storeName ?? store.name})` : "", ...l.options.map((o) => o.name), l.note].filter(Boolean).join(" · ") || undefined,
      storeId: l.storeId ?? store.id,
      storeName: l.storeName ?? store.name,
      options: l.options.map((o) => ({ name: o.name, price: o.price })),
      note: l.note || undefined,
    }));
    const itemsTotal = items.reduce((s, i) => s + i.price * i.qty, 0);
    guard("หมายเหตุถึงคนรับงาน", [note]);
    // สั่งรวมรอบ/ร้านนักศึกษาแบบรับเอง = มีคนรับงานอยู่แล้ว → ไปขั้นรอจ่ายทันที
    const preAssigned = Boolean(shopPickup || round);
    const t: Task = {
      id: uid("t"),
      kind: "food",
      title: multi ? (placeCount > 1 ? `${storeNames.length} ร้าน · ${placeCount} สถานที่` : `${storeNames.length} ร้าน · ${GROUP_LABEL[storeGroup(store)] ?? store.location}`) : store.name,
      status: preAssigned ? "awaiting_payment" : "open",
      createdAt: nowIso(),
      requesterId: ME_ID,
      storeId: store.id,
      roundId: round?.id,
      roundDepartAt: round?.departAt,
      antId: shopPickup ? store.ownerId : round?.antId,
      pickup: { label: multi ? `${storeNames.join(" + ")} · ${store.location}` : `${store.name} · ${store.location}` },
      dropoff: shopPickup ? { label: `รับเองที่ ${shopPoint?.name ?? "จุดนัดรับของร้าน"}`, pointId: shopPoint?.id } : { label: point?.name ?? "จุดนัดรับ", pointId: point?.id },
      items,
      itemsTotal,
      fee,
      total: itemsTotal + fee,
      ...(openPrice ? { openPrice: true, suggestedFee: store.fee } : {}),
      contactPhone: d.me.phone,
      note,
      etaMin: store.etaMin,
      timeline: preAssigned
        ? [
            { status: "open", at: nowIso() },
            { status: "awaiting_payment", at: nowIso() },
          ]
        : [{ status: "open", at: nowIso() }],
      // ออเดอร์อาหารค้างไว้จนกว่าจะมีคนรับ หรือผู้สั่งยกเลิกเอง (ไม่หมดเวลาอัตโนมัติ)
      expiresAt: undefined,
    };
    d.tasks.unshift(t);
    if (round) round.slotsLeft = Math.max(0, round.slotsLeft - 1);
    if (preAssigned) {
      ensureTaskThread(t);
      systemMessage(t.threadId, shopPickup ? `${store.name} รับออเดอร์แล้ว · ชำระ (DEMO) แล้วนัดรับที่จุดนัดรับของร้าน` : `${userName(t.antId)} รับงานแล้ว (สั่งรวมรอบ) · ชำระ (DEMO) เพื่อเริ่มงาน`);
    }
    d.cart = { storeId: null, lines: [], pickupPointId: cart.pickupPointId, roundId: null, fulfil: "runner" };
    commit();
    return clone(t);
  },

  /* ---------------- tasks ---------------- */
  listMyTasks: () => {
    sweepAndCommit();
    return ok(
      visible(
        load().tasks.filter((t) => t.requesterId === ME_ID),
        (t) => t.antId,
      ).sort(byNewest),
    );
  },
  getTask: (id) => {
    sweepAndCommit();
    return ok(load().tasks.find((t) => t.id === id) ?? null);
  },
  async createTask(input) {
    assertCan("request");
    // ไม่มีระบบเสนอค่าหิ้วแล้ว (B-44) → ค่าหิ้ว 0 = ใช้ค่าหิ้วที่แนะนำ
    if (input.fee === 0) input = { ...input, fee: Math.max(input.suggestedFee ?? 20, 10) };
    const d = load();
    guard("ฝากงานบริการ", [
      input.title,
      input.note,
      ...input.items.flatMap((i) => [i.name, i.detail]),
      input.gift?.recipientName,
      input.gift?.message,
      // B-21: ช่องที่คนอื่นเห็นในงาน (ชื่อร้าน/จุดรับส่ง ข้อมูลพัสดุ ขนาดงานปริ้น โซนห้องสมุด)
      input.pickup?.label,
      input.dropoff?.label,
      input.parcel?.labelName,
      input.parcel?.tracking?.replace(/\d/g, " "), // R-18: เลขพัสดุมีตัวเลขยาวคล้ายเบอร์โทร → ตรวจเฉพาะตัวอักษร
      input.parcel?.carrier,
      input.parcel?.receiverName,
      input.print?.size,
      input.library?.zone,
    ]);
    // ค่าหิ้วงานในมอ คนฝากตั้งเองทุกฟอร์ม แต่ต้องอยู่ในช่วงที่ระบบรับ (D-048)
    // fee 0 = ให้คนรับงานเสนอราคา (D-057) · ตั้งราคาเอง = ฿5–PRICE_CAP
    const openPrice = input.fee === 0;
    if (!openPrice && !(Number.isInteger(input.fee) && input.fee >= 10 && input.fee <= PRICE_CAP)) throw new Error("ค่าหิ้วขั้นต่ำ ฿10");
    const at = scheduledAt(input);
    if (at && at.getTime() < Date.now()) throw new Error("วันเวลาที่เลือกผ่านไปแล้ว เลือกใหม่อีกครั้ง");
    const listing = input.kind === "market" && input.listingId ? d.listings.find((l) => l.id === input.listingId) : undefined;
    if (listing) {
      if (listing.sellerId === ME_ID) throw new Error("นี่คือสินค้าของคุณเอง");
      if (listing.status !== "available") throw new Error("สินค้านี้ติดจองหรือขายไปแล้ว");
    }
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { waitMinutes, ...rest } = input;
    // งานนัดวันเวลา (ฝากของแบบนัดเวลา · จองที่นั่งวันอื่น) เปิดรับคนรับงานได้จนใกล้เวลานัด
    const itemsTotal = input.items.reduce((s, i) => s + i.price * i.qty, 0);
    const t: Task = {
      id: uid("t"),
      status: "open",
      createdAt: nowIso(),
      requesterId: ME_ID,
      contactPhone: d.me.phone,
      timeline: [{ status: "open", at: nowIso() }],
      expiresAt: undefined,
      itemsTotal,
      total: itemsTotal + input.fee,
      ...(openPrice ? { openPrice: true, suggestedFee: input.suggestedFee } : {}),
      ...rest,
    };
    d.tasks.unshift(t);
    notify(
      openPrice ? "โพสต์งานแล้ว รอคนเสนอราคา" : "โพสต์งานแล้ว รอคนรับ",
      `"${t.title}" ${openPrice ? "คนรับงานจะเสนอค่าหิ้วมาให้เลือก" : "ใครว่างก็กดรับได้"} งานจะค้างไว้จนกว่าจะมีคนรับ หรือคุณยกเลิกเอง`,
      `/tasks/${t.id}`,
    );
    commit();
    return clone(t);
  },
  async payTask(id, method, couponId) {
    const t = task(id);
    if (t.status !== "awaiting_payment" || !t.antId) throw new Error("ชำระได้หลังมีคนรับงานแล้วเท่านั้น");
    let pay = t.total;
    t.coupon = undefined; // คูปองจากการจ่ายรอบก่อน (คืนเงินแล้ว) ไม่ติดมา (B-56)
    if (couponId) {
      const c = liveCoupons().find((x) => x.id === couponId);
      const off = c ? couponValue(c, t) : 0;
      if (!c || off <= 0) throw new Error("ใช้คูปองนี้กับงานนี้ไม่ได้");
      c.usedAt = nowIso();
      t.coupon = { label: c.label, amount: off };
      pay = t.total - off;
    }
    const d = load();
    if (method === "credit") {
      if (d.credit < pay) throw new Error("เงินในกระเป๋า Waddle ไม่พอ — เติมเงินที่หน้าแรก");
      d.credit -= pay;
      d.creditLog.unshift({ id: uid("cr"), label: `จ่าย “${t.title}” #${t.id.replace(/^t-/, "").slice(-6).toUpperCase()} (DEMO)`, amount: -pay, at: nowIso() });
    }
    (d.payments ??= {})[t.id] = { method: method ?? "demo", ...(couponId ? { couponId } : {}) };
    markPaid(t);
    commit();
  },
  async updateTask(id, input) {
    const d = load();
    const t = task(id);
    if (t.requesterId !== ME_ID) throw new Error("แก้ไขได้เฉพาะงานของคุณ");
    if (t.status !== "open") throw new Error("มีคนรับงานแล้ว แก้ไขไม่ได้ — ยกเลิกแล้วฝากใหม่ หรือคุยกับคนรับงานในแชท");
    const fee = Math.round(input.fee) || Math.max(t.suggestedFee ?? 20, 10);
    const openPrice = false;
    if (!openPrice && !(fee >= 10 && fee <= PRICE_CAP)) throw new Error("ค่าหิ้วขั้นต่ำ ฿10");
    // B-35: ออเดอร์อาหารใช้ขั้นต่ำตามจำนวนชิ้นเหมือนตอนสั่ง (เดิมแก้ลงเหลือ ฿10 ได้)
    if (t.kind === "food") {
      const n = t.items.reduce((s, i) => s + i.qty, 0);
      const min = n >= 6 ? 20 : n >= 4 ? 15 : 10; // = cartMinFee() ใน features/food/cart-math.ts
      if (fee < min) throw new Error(`ออเดอร์นี้ค่าหิ้วขั้นต่ำ ฿${min} (ตามจำนวนชิ้น)`);
    }
    const note = input.note.trim();
    guard("แก้ไขงานฝาก", [note], { what: "บันทึกการแก้ไข" });
    if (input.dropoffPointId && input.dropoffPointId !== t.dropoff.pointId) {
      const point = d.pickupPoints.find((p) => p.id === input.dropoffPointId);
      if (!point) throw new Error("ไม่พบจุดนัดรับนี้");
      const same = t.pickup.label === t.dropoff.label;
      t.dropoff = { ...t.dropoff, label: point.name, pointId: point.id };
      if (same) t.pickup = { label: point.name, pointId: point.id };
    }
    t.note = note || undefined;
    t.fee = fee;
    t.total = t.itemsTotal + fee;
    t.openPrice = openPrice || undefined;
    if (openPrice) t.suggestedFee ??= 20;
    // แก้แล้วข้อเสนอค่าหิ้วเดิมใช้ไม่ได้ (คนเสนอเห็นข้อมูลเก่า) → ปิดทั้งหมด ให้เสนอใหม่ตามข้อมูลล่าสุด (D-071)
    t.bids?.forEach((b) => {
      if (b.status !== "active") return;
      b.status = "closed"; // ฐานจริงแจ้งเตือนคนที่เสนอไว้ (B-100) · mock มีผู้ใช้คนเดียว
    });
    t.editedAt = nowIso();
    commit();
  },
  async cancelTask(id) {
    const d = load();
    const t = task(id);
    if (t.requesterId !== ME_ID) throw new Error("ยกเลิกได้เฉพาะงานของคุณ");
    if (t.status !== "open" && t.status !== "awaiting_payment") throw new Error("จ่ายเงินแล้ว ยกเลิกเองไม่ได้ — ทักแชทบอกคนรับงานให้กดยกเลิกให้ · ถ้าจ่ายเงินแล้วระบบคืนเงินให้ทันทีที่ยกเลิก");
    const wasPaid = false;
    setStatus(t, "cancelled");
    t.closedReason = wasPaid ? "คนฝากยกเลิก · คืนเงินเต็มจำนวน (DEMO)" : "คนฝากยกเลิก";
    t.expiresAt = undefined;
    if (wasPaid) refundHolds(t);
    releaseListing(t);
    const round = t.roundId ? d.rounds.find((r) => r.id === t.roundId) : undefined;
    if (round) round.slotsLeft += 1; // คืนที่นั่งในรอบสั่งรวม (B-54)
    if (t.requestId) {
      const r = d.requests.find((x) => x.id === t.requestId);
      if (r) r.status = "removed";
    }
    systemMessage(t.threadId, "คนฝากยกเลิกงานนี้แล้ว (ยังไม่ได้จ่ายเงิน ไม่มีการตัดเงิน)");
    if (t.antId) notify("งานถูกยกเลิก", `${t.title} — ผู้ฝากยกเลิกก่อนชำระเงิน`, "/ant/jobs", "task");
    commit();
  },
  /** คนฝากกด "ได้รับของแล้ว" → โอนเงินให้คนรับงานทันที (ไม่มีรหัสยืนยัน) */
  async releaseTask(id) {
    const t = task(id);
    if (t.kind === "freelance" && t.status !== "delivered") throw new Error("อนุมัติได้หลังฟรีแลนซ์ส่งงานแล้ว");
    if (!canConfirmReceived(t.status)) throw new Error("กดได้รับของได้หลังคนรับงานกด “ส่งของแล้ว”");
    if (t.kind === "freelance") approveFreelance(t);
    else releaseFunds(t);
    commit();
  },
  async openDispute(id, reason, detail, photos) {
    const t = task(id);
    if (!["paid", "in_progress", "delivered"].includes(t.status)) throw new Error("แจ้งปัญหาได้หลังจ่ายเงินและก่อนโอนเงินให้คนรับงาน");
    setStatus(t, "disputed");
    const kept = (photos ?? []).filter((p) => p.startsWith("data:image/")).slice(0, 4);
    t.dispute = { reason, detail, openedAt: nowIso(), openedBy: ME_ID, ...(kept.length ? { photos: kept } : {}) };
    systemMessage(t.threadId, "แจ้งปัญหาแล้ว แอดมินจะตรวจสอบ ระบบยังถือเงินไว้");
    commit();
  },
  async submitReview(id, rating, comment) {
    const d = load();
    const t = task(id);
    // B-116: เช็กแบบเดียวกับฐานจริง — งานจบแล้ว (หรือแอดมินตัดสินคืนเงินคนฝาก) · รีวิวได้ครั้งเดียว
    if (t.requesterId !== ME_ID) throw new Error("รีวิวได้เฉพาะงานของคุณ");
    if (!t.antId || !reviewable(t)) throw new Error("รีวิวได้หลังจบงานแล้ว");
    if (t.review || d.reviews.some((r) => r.taskId === t.id && r.fromId === ME_ID && r.toId === t.antId)) throw new Error("คุณรีวิวงานนี้ไปแล้ว");
    if (!(rating >= 1 && rating <= 5)) throw new Error("ให้คะแนน 1–5 ดาว");
    guard("รีวิว", [comment], { what: "ส่งรีวิว" });
    const review = { id: uid("rv"), taskId: t.id, fromId: ME_ID, toId: t.antId ?? "", rating, comment, at: nowIso() };
    t.review = review;
    d.reviews.unshift(review);
    if (t.kind === "freelance" && t.freelance?.gigId) {
      const g = d.gigs.find((x) => x.id === t.freelance?.gigId);
      if (g) {
        g.reviews.unshift({ id: review.id, fromId: ME_ID, rating, comment, at: review.at });
        g.rating = Math.round((g.reviews.reduce((sum, r) => sum + r.rating, 0) / g.reviews.length) * 10) / 10;
      }
    }
    commit();
  },
  async submitStoreReview(id, rating, comment, storeId) {
    const d = load();
    const t = task(id);
    if (t.requesterId !== ME_ID) throw new Error("รีวิวได้เฉพาะออเดอร์ของคุณ");
    if (t.status !== "released" || !t.storeId) throw new Error("รีวิวร้านได้หลังได้รับของแล้ว");
    const targetId = storeId ?? t.storeId;
    if (targetId !== t.storeId && !t.items.some((i) => i.storeId === targetId)) throw new Error("ร้านนี้ไม่ได้อยู่ในออเดอร์");
    if (d.reviews.some((r) => r.taskId === t.id && r.toId === targetId) || (targetId === t.storeId && t.storeReview)) throw new Error("รีวิวร้านนี้ไปแล้ว");
    if (!(rating >= 1 && rating <= 5)) throw new Error("ให้คะแนน 1–5 ดาว");
    guard("รีวิว", [comment], { what: "ส่งรีวิว" });
    const st = d.stores.find((s) => s.id === targetId);
    if (!st) throw new Error("ไม่พบร้านนี้");
    const review = { id: uid("rv"), taskId: t.id, fromId: ME_ID, toId: st.id, rating, comment, at: nowIso() };
    if (targetId === t.storeId) t.storeReview = review;
    t.storeReviews = [...(t.storeReviews ?? []), review];
    d.reviews.unshift(review);
    const n = st.ratingCount ?? 0;
    st.rating = Math.round((((st.rating ?? 0) * n + rating) / (n + 1)) * 10) / 10;
    st.ratingCount = n + 1;
    commit();
  },
  listStoreReviews: (storeId) => ok(load().reviews.filter((r) => r.toId === storeId)),
  async replaceRunner(id) {
    const t = task(id);
    if (t.requesterId !== ME_ID) throw new Error("เปลี่ยนคนรับงานได้เฉพาะงานของคุณ");
    if (t.kind === "freelance") {
      if (t.status !== "awaiting_payment") throw new Error("จ่ายเงินแล้ว — ทักแชทให้ฟรีแลนซ์กดยกเลิกงาน ระบบคืนเงินส่วนที่ยังไม่โอน");
      return this.cancelTask(id);
    }
    if (t.roundId || shopOrderStore(t)) throw new Error("ออเดอร์ร้าน/รอบสั่งรวมเปลี่ยนคนรับงานไม่ได้ — ยกเลิกแล้วสั่งใหม่");
    if (!t.antId || t.status !== "awaiting_payment") throw new Error("จ่ายเงินแล้วเปลี่ยนคนรับงานเองไม่ได้ — ทักแชทให้คนรับงานกดยกเลิกให้ ระบบคืนเงินเต็มจำนวน");
    runnerLeft(t, "requester", "replaced");
    commit();
  },
  async repostTask(id) {
    const t = task(id);
    if (t.requesterId !== ME_ID) throw new Error("โพสต์ซ้ำได้เฉพาะงานของคุณ");
    if (t.status !== "expired" && t.status !== "cancelled") throw new Error("ฝากซ้ำได้เฉพาะงานที่หมดเวลาหรือยกเลิกแล้ว");
    if (t.kind === "freelance") throw new Error("งานฟรีแลนซ์ต้องคุยกับฟรีแลนซ์ใหม่ — กด “จ้างอีกครั้ง” จากหน้าบริการ");
    if (t.requestId || t.roundId || shopOrderStore(t)) throw new Error("งานแบบนี้ฝากซ้ำไม่ได้ — สร้างใหม่จากหน้าบริการ/ร้านค้า");
    const at = scheduledAt(t);
    if (at && at.getTime() < Date.now() + 30 * 60_000) throw new Error("วันเวลาที่นัดไว้ผ่านไปแล้ว — ฝากใหม่แล้วเลือกเวลาใหม่");
    const listing = marketListingOf(t);
    if (listing && listing.status !== "available") throw new Error("สินค้านี้ติดจองหรือขายไปแล้ว");
    // เริ่มใหม่หมด: ห้องแชทใหม่ ไม่มีใบเสร็จ/รูปส่งของ/คูปองเก่า (B-10)
    t.antId = undefined;
    t.threadId = undefined;
    clearRunnerWork(t); // คืนงบค่าของเดิมด้วย (ฐานจริงทำแล้วใน repost_task)
    t.coupon = undefined;
    setStatus(t, "open");
    t.expiresAt = undefined;
    t.closedReason = undefined;
    commit();
  },
  async deleteTask(id) {
    const d = load();
    const t = task(id);
    if (t.requesterId !== ME_ID) throw new Error("ลบได้เฉพาะงานของคุณ");
    if (t.status !== "expired" && t.status !== "cancelled") throw new Error("ลบได้เฉพาะงานที่หมดเวลาหรือยกเลิกแล้ว");
    // งวดที่โอนแล้ว / ข้อพิพาท = ประวัติเงิน ลบแล้วเงินของอีกฝ่ายจะหาย (D-130 · B-08)
    if (d.wallet.some((w) => w.taskId === t.id && w.kind === "release") || releasedMilestones(t) > 0 || t.dispute) throw new Error("งานนี้มีประวัติการเงินหรือข้อพิพาท ลบไม่ได้");
    d.tasks = d.tasks.filter((x) => x.id !== id);
    commit();
  },
  async sweepExpired() {
    return sweepAndCommit();
  },
  async demoExpire(target) {
    const d = load();
    const past = new Date(Date.now() - 1000).toISOString();
    if (target.type === "task") {
      const t = task(target.id);
      if (t.status === "open") t.expiresAt = past;
    } else {
      const r = d.requests.find((x) => x.id === target.id);
      if (r && r.status === "open") r.expiresAt = past;
    }
    sweepAndCommit();
    commit();
  },
  async demoRunnerWithdraw(id) {
    const t = task(id);
    if (!t.antId || !canWithdraw(t.status)) throw new Error("ยังไม่มีคนรับงานนี้ หรือส่งของไปแล้ว");
    if (t.kind === "freelance") {
      const ant = t.antId;
      const wasPaid = ["paid", "in_progress"].includes(t.status);
      setStatus(t, "cancelled");
      t.closedReason = `ฟรีแลนซ์ถอนตัว (จำลองเหตุฉุกเฉิน)${wasPaid ? " · คืนส่วนที่ยังไม่โอน (DEMO)" : ""}`;
      if (wasPaid) refundHolds(t);
      systemMessage(t.threadId, `${userName(ant)} ถอนตัวจากงานนี้ · งานถูกยกเลิก${wasPaid ? " ระบบคืนส่วนที่ยังไม่โอนให้ผู้จ้างแล้ว" : ""}`);
      commit();
      return;
    }
    runnerLeft(t, "ant", "emergency", "จำลองเหตุฉุกเฉิน");
    commit();
  },
  async simulateNext(id) {
    const t = task(id);
    // ฉันเป็นคนรับงาน → จำลองฝั่งคนฝาก
    if (t.antId === ME_ID) {
      if (t.kind === "freelance" && t.status === "in_progress") return;
      if (t.status === "awaiting_payment") markPaid(t);
      else if (t.kind === "freelance" && t.status === "delivered") approveFreelance(t);
      // B-70: ระหว่างทำงาน คนรับงานต้องส่งใบเสร็จ/ส่งของเองก่อน — จำลองคนฝากกดได้รับของได้หลัง "ส่งแล้ว" เท่านั้น
      else if (t.status === "delivered") releaseFunds(t);
      else return;
      commit();
      return;
    }
    // ฉันเป็นคนฝาก → จำลองฝั่งคนรับงาน
    switch (t.status) {
      case "open": {
        const antId = pickSimAnt(t);
        if (t.openPrice) {
          t.fee = t.suggestedFee ?? 20;
          t.total = t.itemsTotal + t.fee;
          t.openPrice = undefined;
        }
        assignRunner(t, antId);
        notify("มีคนรับงานแล้ว", `${userName(antId)} รับงาน "${t.title}" · ชำระเงินเพื่อให้เริ่มงาน`, `/tasks/${t.id}`);
        break;
      }
      case "awaiting_payment":
        markPaid(t);
        break;
      case "paid":
        setStatus(t, "in_progress");
        systemMessage(t.threadId, `${userName(t.antId)} เริ่มทำงานแล้ว`);
        break;
      case "in_progress":
        if (t.kind === "freelance") {
          demoDeliver(t);
          break;
        }
        // B-58: งานที่ต้องมีใบเสร็จ → จำลองใบเสร็จ (ยอดเท่างบ) ก่อนส่งของ แบบเดียวกับฐานจริง
        if (needsReceipt(t)) t.receipt = { photo: "demo-photo", amount: t.itemsTotal, budget: t.itemsTotal, refund: 0, at: nowIso() };
        t.handoffPhoto = "demo-photo";
        setStatus(t, "delivered");
        systemMessage(t.threadId, `${userName(t.antId)} กด “ส่งของแล้ว” · ได้ของครบแล้วกด “ได้รับของแล้ว” เพื่ออนุมัติ`);
        notify("คนรับงานแจ้งว่าส่งของแล้ว", `ได้ของครบแล้วกด “ได้รับของแล้ว” เพื่อโอนเงินให้คนรับงาน — ${t.title}`, `/tasks/${t.id}`);
        break;
      default:
        return;
    }
    commit();
  },

  /* ---------------- ant ---------------- */
  listOpenJobs: () => {
    sweepAndCommit();
    return ok(
      visible(
        load().tasks.filter((t) => t.status === "open" && !t.antId && t.requesterId !== ME_ID),
        (t) => t.requesterId,
      ).sort(byNewest),
    );
  },
  listMyJobs: () => {
    sweepAndCommit();
    return ok(
      load()
        .tasks.filter((t) => t.antId === ME_ID)
        .sort(byNewest),
    );
  },
  async acceptJob(id) {
    assertCan("run");
    sweepAndCommit();
    const t = task(id);
    if (t.status === "expired") throw new Error("งานนี้หมดเวลาแล้ว");
    if (t.status !== "open" || t.antId) throw new Error("งานนี้มีคนรับไปแล้ว");
    if (t.requesterId === ME_ID) throw new Error("รับงานของตัวเองไม่ได้");
    if (t.openPrice) throw new Error("งานนี้คนฝากรอข้อเสนอ — กด “เสนอราคา” แทน");
    // B-113: รับงานที่ยังรอคนฝากจ่ายค้างไว้ได้ไม่เกิน 3 งาน (กันกวาดงานทั้งบอร์ด)
    if (load().tasks.filter((x) => x.antId === ME_ID && x.status === "awaiting_payment").length >= MAX_UNPAID_JOBS)
      throw new Error(`รับงานที่รอคนฝากจ่ายค้างไว้ได้ไม่เกิน ${MAX_UNPAID_JOBS} งาน · รอให้จ่ายหรือถอนตัวจากงานเดิมก่อน`);
    assignRunner(t, ME_ID);
    commit();
  },
  async bidJob(id, input) {
    assertCan("run");
    sweepAndCommit();
    const t = task(id);
    if (t.status === "expired") throw new Error("งานนี้หมดเวลาแล้ว");
    if (t.status !== "open" || t.antId) throw new Error("งานนี้มีคนรับไปแล้ว");
    if (t.requesterId === ME_ID) throw new Error("เสนอราคางานของตัวเองไม่ได้");
    if (t.kind === "freelance" || shopOrderStore(t)) throw new Error("งานนี้เสนอค่าหิ้วไม่ได้");
    const fee = Number(input.fee);
    if (!Number.isInteger(fee) || fee < 10 || fee > PRICE_CAP) throw new Error(`ค่าหิ้ว ฿10–${PRICE_CAP} (จำนวนเต็มบาท)`);
    if (!t.openPrice && fee === t.fee) throw new Error("ราคาเท่ากับที่คนฝากตั้งไว้ — กดรับงานได้เลย");
    const message = (input.message ?? "").trim().slice(0, 120);
    if (message) {
      const v = moderateText(message);
      if (v.level === "block") throw new Error(blockMessage(v, "ข้อความ"));
    }
    t.bids = (t.bids ?? []).map((b) => (b.antId === ME_ID && b.status === "active" ? { ...b, status: "withdrawn" as const } : b));
    t.bids.push({ id: uid("bid"), antId: ME_ID, fee, message: message || undefined, at: nowIso(), status: "active" });
    commit();
  },
  async withdrawBid(id) {
    const t = task(id);
    const b = t.bids?.find((x) => x.antId === ME_ID && x.status === "active");
    if (!b) throw new Error("ไม่มีข้อเสนอที่ยังรอคนฝากตอบ");
    b.status = "withdrawn";
    commit();
  },
  async acceptBid(taskId, bidId) {
    const t = task(taskId);
    if (t.requesterId !== ME_ID) throw new Error("เลือกข้อเสนอได้เฉพาะงานของคุณ");
    if (t.status !== "open" || t.antId) throw new Error("งานนี้มีคนรับแล้ว");
    const b = t.bids?.find((x) => x.id === bidId && x.status === "active");
    if (!b) throw new Error("ข้อเสนอนี้ปิดไปแล้ว");
    if (t.openPrice) t.wasOpenPrice = true;
    t.fee = b.fee;
    t.total = t.itemsTotal + b.fee;
    t.openPrice = undefined;
    assignRunner(t, b.antId);
    systemMessage(t.threadId, `คนฝากเลือกข้อเสนอค่าหิ้ว ฿${b.fee} ของ${userName(b.antId)}`);
    commit();
  },
  async declineBid(taskId, bidId) {
    const t = task(taskId);
    if (t.requesterId !== ME_ID) throw new Error("ปฏิเสธได้เฉพาะงานของคุณ");
    const b = t.bids?.find((x) => x.id === bidId && x.status === "active");
    if (!b) return;
    b.status = "declined";
    commit();
  },
  async demoTaskBid(id) {
    const d = load();
    const t = task(id);
    if (t.requesterId !== ME_ID || t.status !== "open" || t.antId) throw new Error("งานนี้ไม่ได้รอคนรับแล้ว");
    const taken = new Set((t.bids ?? []).filter((b) => b.status === "active").map((b) => b.antId));
    const who = ["u-ton", "u-pun", "u-ploy", "u-nut"].find((u) => !taken.has(u) && !d.session.blockedUserIds.includes(u));
    if (!who) throw new Error("มีข้อเสนอจากคนรับงานตัวอย่างครบแล้ว");
    const base = t.openPrice ? (t.suggestedFee ?? 20) : t.fee;
    const fee = Math.min(PRICE_CAP, t.openPrice ? base + 5 * taken.size : base + 5 * (taken.size + 1) + 5);
    const lines = ["ของหนักหน่อย ขอเพิ่มนิดนึงนะครับ ไปได้ใน 15 นาที", "ตอนนี้อยู่ใกล้ ๆ เลย รับได้ทันทีถ้าโอเคราคานี้", "ขอบวกค่าเดินอีกนิด ส่งถึงหน้าห้องให้เลย"];
    t.bids = [...(t.bids ?? []), { id: uid("bid"), antId: who, fee, message: lines[taken.size % lines.length], at: nowIso(), status: "active" }];
    notify(`${userName(who)} เสนอค่าหิ้ว ฿${fee}`, t.openPrice ? `"${t.title}" — เลือกข้อเสนอที่ชอบได้เลย` : `"${t.title}" — เลือกข้อเสนอ หรือรอคนรับในราคาเดิม ฿${t.fee} ก็ได้`, `/tasks/${t.id}`);
    commit();
  },
  async demoAcceptMyBid(id) {
    const t = task(id);
    const b = t.bids?.find((x) => x.antId === ME_ID && x.status === "active");
    if (!b || t.status !== "open" || t.antId) throw new Error("ไม่มีข้อเสนอของคุณที่รอคนฝากตอบ");
    t.fee = b.fee;
    t.total = t.itemsTotal + b.fee;
    t.openPrice = undefined;
    assignRunner(t, ME_ID);
    systemMessage(t.threadId, `คนฝากเลือกข้อเสนอค่าหิ้ว ฿${b.fee} ของ${userName(ME_ID)}`);
    notify("คนฝากเลือกข้อเสนอของคุณ", `"${t.title}" ค่าหิ้ว ฿${b.fee} · รอคนฝากชำระเงินแล้วเริ่มงานได้`, `/ant/jobs/${t.id}`);
    commit();
  },
  async extendFreelanceDeadline(id, days, reason) {
    const t = task(id);
    if (t.antId !== ME_ID || t.kind !== "freelance" || !t.freelance) throw new Error("ขอเลื่อนได้เฉพาะงานฟรีแลนซ์ที่คุณรับ");
    if (!["paid", "in_progress"].includes(t.status)) throw new Error("ขอเลื่อนได้ก่อนส่งงาน");
    if (!(days >= 1 && days <= 14)) throw new Error("เลื่อนได้ครั้งละ 1–14 วัน");
    if (reason.trim().length < 4) throw new Error("บอกเหตุผลสั้น ๆ ที่ขอเลื่อน");
    guard("แชท", [reason], { what: "ขอเลื่อน" });
    // B-86: เลื่อนได้ไม่เกิน 2 ครั้ง รวมไม่เกิน 14 วันต่องาน · บอกผู้จ้างตรง ๆ ว่าเลื่อนแล้ว และไม่ตกลงก็เปิดข้อพิพาทได้
    const used = t.freelance.extendedDays ?? 0;
    if ((t.freelance.extensions ?? 0) >= 2) throw new Error("เลื่อนกำหนดส่งครบ 2 ครั้งแล้ว · คุยกับผู้จ้างในแชท หรือถอนตัวจากงาน");
    if (used + days > 14) throw new Error(`เลื่อนรวมได้ไม่เกิน 14 วันต่องาน (เหลืออีก ${14 - used} วัน)`);
    t.freelance.days += days;
    t.freelance.extensions = (t.freelance.extensions ?? 0) + 1;
    t.freelance.extendedDays = used + days;
    systemMessage(t.threadId, `${userName(ME_ID)} เลื่อนกำหนดส่ง +${days} วัน (ครั้งที่ ${t.freelance.extensions}/2) · เหตุผล: ${reason.trim()} · ผู้จ้างไม่ตกลง เปิด “แจ้งปัญหา” ได้`);
    if (t.requesterId === ME_ID) notify("ฟรีแลนซ์เลื่อนกำหนดส่ง", `"${t.title}" +${days} วัน · ไม่ตกลงเปิดแจ้งปัญหาได้`, `/tasks/${t.id}`, "task");
    commit();
  },
  async markOrderReady(id) {
    const t = task(id);
    if (!shopOrderStore(t) || !actsAsAnt(t)) throw new Error("แจ้งพร้อมให้รับได้เฉพาะออเดอร์ของร้านคุณ");
    if (t.status !== "in_progress") throw new Error("เริ่มเตรียมของก่อน แล้วค่อยแจ้งพร้อมให้รับ");
    t.readyAt = nowIso();
    systemMessage(t.threadId, `ร้านเตรียมของเสร็จแล้ว พร้อมให้รับที่ ${t.dropoff?.label ?? "จุดนัดรับของร้าน"}`);
    if (t.requesterId === ME_ID) notify("ของพร้อมให้รับแล้ว", `"${t.title}" รับได้ที่ ${t.dropoff?.label ?? "จุดนัดรับของร้าน"}`, `/tasks/${t.id}`, "task");
    commit();
  },
  async startJob(id) {
    const t = task(id);
    if (!actsAsAnt(t)) throw new Error("ไม่ใช่งานของคุณ");
    if (t.status === "awaiting_payment") throw new Error("รอคนฝากชำระเงินก่อน แล้วค่อยเริ่มงาน");
    if (t.status !== "paid") return;
    setStatus(t, "in_progress");
    systemMessage(t.threadId, "คนรับงานเริ่มทำงานแล้ว");
    commit();
  },
  async submitReceipt(id, photo, amount) {
    const d = load();
    const t = task(id);
    if (t.antId !== ME_ID) throw new Error("ไม่ใช่งานของคุณ");
    if (t.status !== "in_progress") throw new Error("ส่งใบเสร็จได้ระหว่างทำงานเท่านั้น (หลังกดเริ่มงาน)");
    if (!needsReceipt(t)) throw new Error("งานนี้ไม่มีค่าของที่ต้องส่งใบเสร็จ");
    if (!photo.startsWith("data:image/")) throw new Error("แนบรูปใบเสร็จก่อน");
    const a = Math.round(amount);
    if (!(a >= 1)) throw new Error("ใส่ยอดตามใบเสร็จ (จำนวนเต็มบาท)");
    if (a > t.itemsTotal) throw new Error(`ยอดเกินงบค่าของ ฿${t.itemsTotal} — ทักแชทตกลงกับคนฝากก่อน`);
    const budget = t.itemsTotal;
    const refund = budget - a;
    t.receipt = { photo, amount: a, budget, refund, at: nowIso() };
    t.itemsTotal = a;
    t.total = a + t.fee;
    const hold = d.wallet.find((w) => w.taskId === t.id && w.kind === "hold");
    if (hold) {
      hold.amount = t.total;
      if (hold.reimburse) hold.reimburse = a;
    }
    if (refund > 0 && t.requesterId === ME_ID) {
      d.credit += refund;
      d.creditLog.unshift({ id: uid("cr"), label: `คืนส่วนต่างค่าของ “${t.title}” (DEMO)`, amount: refund, at: nowIso() });
      notify("คืนส่วนต่างค่าของแล้ว (DEMO)", `฿${refund} จาก “${t.title}” คืนเข้ากระเป๋า Waddle ของคุณ`, `/tasks/${t.id}`);
    }
    systemMessage(t.threadId, `คนรับงานส่งใบเสร็จแล้ว · ค่าของจริง ฿${a} (งบ ฿${budget})${refund > 0 ? ` · ระบบคืนส่วนต่าง ฿${refund} ให้คนฝาก` : ""} · ยอดที่จ่ายจริงรวมค่าหิ้ว ฿${t.total}`);
    commit();
  },
  async runnerCancelJob(id, note) {
    const d = load();
    const t = task(id);
    if (t.antId !== ME_ID) throw new Error("ยกเลิกได้เฉพาะงานที่คุณรับไว้");
    if (!["awaiting_payment", "paid", "in_progress"].includes(t.status)) throw new Error("ส่งของไปแล้ว ยกเลิกไม่ได้ — ใช้ SOS หรือแชทกับคนฝาก");
    const wasPaid = ["paid", "in_progress"].includes(t.status);
    const freelance = t.kind === "freelance";
    // ฟรีแลนซ์ที่โอนงวดไปแล้ว คืนเฉพาะส่วนที่ยังไม่โอน (D-127 · B-49)
    const partial = freelance && releasedMilestones(t) > 0;
    const back = wasPaid ? Math.max(heldAmount(t) - (t.coupon?.amount ?? 0), 0) : 0;
    const couponNote = t.coupon ? " (หักส่วนลดคูปองที่ Waddle ออกให้ · คืนคูปองให้ใช้ใหม่)" : "";
    const who = freelance ? "ผู้จ้าง" : "คนฝาก";
    setStatus(t, "cancelled");
    t.closedReason = `${freelance ? "ฟรีแลนซ์" : "คนรับงาน"}ยกเลิกตามที่${who}ขอ${note ? `: ${note}` : ""}${wasPaid ? (partial ? ` · คืนส่วนที่ยังไม่โอน ฿${back} (DEMO)` : " · คืนเงินเต็มจำนวน (DEMO)") : ""}`;
    t.expiresAt = undefined;
    if (wasPaid) refundHolds(t); // คืนเข้ากระเป๋าเฉพาะงานที่จ่ายด้วยกระเป๋า (B-55) · ยอด = ส่วนที่ยังไม่โอน
    releaseListing(t);
    if (t.requestId) {
      const r = d.requests.find((x) => x.id === t.requestId);
      if (r) r.status = "removed";
    }
    systemMessage(t.threadId, `${userName(t.antId)} กดยกเลิกงานนี้ตามที่${who}ขอ${wasPaid ? (partial ? ` · ระบบคืนส่วนที่ยังไม่โอน ฿${back}${couponNote} ให้${who}` : ` · ระบบคืนเงินเต็มจำนวนให้${who}`) : ""}`);
    commit();
  },
  async deliverJob(id, photo, handoff = "hand") {
    const t = task(id);
    if (actsAsAnt(t) && t.status === "in_progress" && needsReceipt(t)) throw new Error("ส่งรูปใบเสร็จค่าของก่อนแจ้งส่งของ");
    if (!actsAsAnt(t)) throw new Error("ไม่ใช่งานของคุณ");
    if (t.status !== "in_progress") throw new Error("เริ่มทำงานก่อนจึงแจ้งส่งของได้");
    // วางไว้ให้ (ไม่ได้ส่งถึงมือ) ต้องมีรูปเป็นหลักฐาน — แทนรหัส 4 หลัก (D-101)
    if (handoff === "drop" && !photo) throw new Error("วางของไว้ให้: ถ่ายรูปตอนวางของไว้เป็นหลักฐานก่อน");
    if (photo) t.handoffPhoto = photo;
    t.handoff = handoff;
    setStatus(t, "delivered");
    systemMessage(
      t.threadId,
      `คนรับงานแจ้งว่า${handoff === "drop" ? "วางของไว้ให้แล้ว (มีรูป)" : "ส่งของถึงมือแล้ว"} · คนฝากได้ของครบแล้วกด “ได้รับของแล้ว” · ไม่ตอบใน ${AUTO_RELEASE_HOURS.campus} ชม. ระบบโอนให้อัตโนมัติ`,
    );
    commit();
  },
  async demoAutoRelease(id) {
    const t = task(id);
    if (t.status !== "delivered") throw new Error("ใช้ได้หลังส่งของ/ส่งงานแล้วและรอยืนยัน");
    t.autoReleaseAt = new Date(Date.now() - 1000).toISOString();
    sweepAndCommit();
  },
  async withdrawJob(id, reason, note) {
    const d = load();
    const t = task(id);
    if (t.antId !== ME_ID) throw new Error("ถอนตัวได้เฉพาะงานที่คุณรับไว้");
    if (!canWithdraw(t.status)) throw new Error("ส่งของไปแล้ว ถอนตัวไม่ได้ — ใช้ SOS หรือแชทกับคนฝาก");
    guard("ถอนตัวจากงาน", [note ?? ""], { what: "บันทึกเหตุผล" });
    // ฟรีแลนซ์ถอนตัว = ยกเลิกงาน คืนเงินส่วนที่ยังไม่โอน (ไม่ขึ้นบอร์ดงานในมอ · B-11)
    if (t.kind === "freelance") return this.runnerCancelJob(id, note?.trim() || "ฟรีแลนซ์ถอนตัว");
    const shop = shopOrderStore(t);
    if (shop) {
      // ร้านยกเลิกออเดอร์ของตัวเอง: คืนเงินลูกค้า คืนสต็อก ไม่ขึ้นบอร์ดงานหิ้ว (D-050)
      const wasPaid = ["paid", "in_progress"].includes(t.status);
      if (wasPaid) refundHolds(t);
      setStatus(t, "cancelled"); // คืนสต็อกใน setStatus
      t.closedReason = `ร้านยกเลิกออเดอร์${note ? `: ${note}` : ""}${wasPaid ? " · คืนเงินลูกค้าเต็มจำนวนแล้ว" : ""}`;
      systemMessage(t.threadId, `${shop.name} ยกเลิกออเดอร์นี้${note ? ` (${note})` : ""}${wasPaid ? " · ระบบคืนเงินให้ลูกค้าเต็มจำนวนแล้ว (DEMO)" : ""}`);
      if (t.requesterId === ME_ID) notify("ร้านยกเลิกออเดอร์", `"${t.title}"${wasPaid ? " · คืนเงินเต็มจำนวนแล้ว" : ""}`, `/tasks/${t.id}`);
      commit();
      return;
    }
    if (reason === "emergency" || reason === "unsafe") {
      d.reports.unshift({
        id: uid("rp"),
        reporterId: ME_ID,
        target: { type: "task", id: t.id },
        reason: "unsafe",
        detail: `คนรับงานถอนตัวกลางงาน: ${reason === "emergency" ? "เหตุฉุกเฉิน" : "รู้สึกไม่ปลอดภัย"}${note ? ` — ${note}` : ""}`,
        at: nowIso(),
        status: "open",
      });
    }
    runnerLeft(t, "ant", reason, note);
    commit();
  },
  listWallet: () => ok(load().wallet),
  async getRewards() {
    const r = rewardsState();
    const today = localDay();
    const checkedInToday = r.lastCheckin === today;
    const view: RewardsView = {
      coins: r.coins,
      streak: r.streak,
      checkedInToday,
      cycleDone: r.streak === 0 ? 0 : checkedInToday ? ((r.streak - 1) % 7) + 1 : r.streak % 7,
      adsWatched: r.ads,
      quests: QUESTS.map((q) => ({
        id: q.id,
        title: q.title,
        hint: q.hint,
        reward: q.reward,
        goal: q.goal,
        href: q.href,
        progress: Math.min(q.goal, questProgress(q.id)),
        claimed: r.claimed.includes(q.id),
      })),
      coupons: r.coupons.filter((c) => !c.usedAt && new Date(c.expiresAt).getTime() > Date.now()),
      log: r.log,
    };
    return clone(view);
  },
  async checkIn() {
    const r = rewardsState();
    if (r.lastCheckin === localDay()) throw new Error("วันนี้เช็กอินแล้ว กลับมาใหม่พรุ่งนี้นะ");
    r.streak += 1;
    r.lastCheckin = localDay();
    const reward = CHECKIN_REWARDS[(r.streak - 1) % CHECKIN_REWARDS.length];
    addCoins(reward, `เช็กอินวันที่ ${((r.streak - 1) % CHECKIN_REWARDS.length) + 1}`);
    commit();
    return reward;
  },
  async watchAd() {
    const r = rewardsState();
    if (r.ads >= AD_DAILY_MAX) throw new Error("วันนี้ดูโฆษณาครบแล้ว พรุ่งนี้มาดูใหม่ได้");
    r.ads += 1;
    addCoins(AD_REWARD, `ดูโฆษณา (DEMO) ครั้งที่ ${r.ads}`);
    commit();
    return AD_REWARD;
  },
  async claimQuest(id) {
    const r = rewardsState();
    const q = QUESTS.find((x) => x.id === id);
    if (!q) throw new Error("ไม่พบภารกิจนี้");
    if (r.claimed.includes(id)) throw new Error("รับเหรียญภารกิจนี้ไปแล้ว");
    if (questProgress(id) < q.goal) throw new Error("ยังทำภารกิจไม่ครบ");
    r.claimed.push(id);
    addCoins(q.reward, `ภารกิจ: ${q.title}`);
    commit();
    return q.reward;
  },
  async redeemCoupon(offerId) {
    const r = rewardsState();
    const o = REWARD_SHOP.find((x) => x.id === offerId);
    if (!o) throw new Error("ไม่พบคูปองนี้");
    if (r.coins < o.cost) throw new Error("เหรียญไม่พอ ทำภารกิจเพิ่มได้เลย");
    r.coins -= o.cost;
    r.log.unshift({ id: uid("co"), label: `แลก${o.label}`, amount: -o.cost, at: nowIso() });
    const coupon: Coupon = { id: uid("cp"), kind: o.kind, amount: o.amount, label: o.label, cost: o.cost, at: nowIso(), expiresAt: new Date(Date.now() + COUPON_DAYS * 86_400_000).toISOString() };
    r.coupons.unshift(coupon);
    commit();
  },
  listMyCoupons: () => ok(liveCoupons()),
  getCredit: () => ok(load().credit),

  listCreditLog: () => ok(load().creditLog),
  async topUp(amount, bank) {
    const d = load();
    const a = Math.round(amount);
    if (!(a >= 20 && a <= 5000)) throw new Error("เติมเงินได้ครั้งละ ฿20–5,000");
    d.credit += a;
    d.creditLog.unshift({ id: uid("cr"), label: `เติมเงินผ่าน ${bank} (DEMO)`, amount: a, at: nowIso(), bank });
    commit();
    return d.credit;
  },
  listPayouts: () => ok(load().payouts),
  async withdraw(scope, amount, bank) {
    const d = load();
    const a = Math.round(amount);
    if (scope === "shop") {
      const st = d.stores.find((x) => x.ownerId === ME_ID);
      if (!st) throw new Error("ถอนเงินร้านได้เฉพาะ Host (เจ้าของร้าน) — ผู้ช่วยให้เคลียร์เงินกับ Host เอง");
    }
    if (!(a >= 20)) throw new Error("ถอนขั้นต่ำ ฿20");
    const sum = walletSummary(d.wallet, d.tasks);
    const paid = (sc: "rider" | "shop") => d.payouts.filter((p) => p.scope === sc).reduce((n, p) => n + p.amount, 0);
    const avail = scope === "shop" ? sum.sales - paid("shop") : sum.work + sum.reimbursed - paid("rider");
    if (a > avail) throw new Error("ยอดที่ถอนได้ไม่พอ");
    const p: import("@/lib/data/types").Payout = { id: uid("po"), scope, amount: a, at: nowIso(), bank, storeId: scope === "shop" ? d.stores.find((x) => x.ownerId === ME_ID)?.id : undefined };
    d.payouts.unshift(p);
    // โอนเข้ากระเป๋า Waddle = เอารายได้ไปใช้จ่ายในแอปต่อ (ไม่ผ่านธนาคาร)
    if (bank === "WADDLE_WALLET") {
      d.credit += a;
      d.creditLog.unshift({ id: uid("cr"), label: "โอนจากรายได้เข้ากระเป๋า Waddle", amount: a, at: nowIso(), earnings: true });
    }
    commit();
    return clone(p);
  },
  async addShopStaff(userId) {
    const d = load();
    const st = d.stores.find((x) => x.ownerId === ME_ID);
    if (!st) throw new Error("เฉพาะ Host (เจ้าของร้าน) เท่านั้นที่ชวนผู้ช่วยได้");
    if (userId === ME_ID) throw new Error("คุณเป็น Host อยู่แล้ว");
    if (!d.users.some((u) => u.id === userId)) throw new Error("ไม่พบผู้ใช้นี้");
    if (d.session.blockedUserIds.includes(userId)) throw new Error("ชวนไม่ได้ — คุณหรืออีกฝ่ายบล็อกกันอยู่"); // B-99
    if (st.staffIds?.includes(userId)) throw new Error("คนนี้เป็นผู้ช่วยร้านอยู่แล้ว");
    if ((st.staffIds?.length ?? 0) + (st.invitedIds?.length ?? 0) >= 5) throw new Error("มีผู้ช่วยได้สูงสุด 5 คน (รวมคำชวนที่รอตอบรับ)");
    // B-99: ฐานจริง = ส่งคำชวน รออีกฝ่ายกดตอบรับ · mock มีผู้ใช้คนเดียว → จำลองให้เพื่อนตัวอย่างตอบรับทันทีพร้อมแจ้งเตือน
    st.staffIds = Array.from(new Set([...(st.staffIds ?? []), userId]));
    notify("ผู้ช่วยร้านตอบรับแล้ว (จำลอง)", `${userName(userId)} ตอบรับคำชวนเป็นผู้ช่วยร้าน ${st.name}`, "/finance", "system");
    commit();
  },
  listMyShopInvites: () => ok(load().stores.filter((s) => s.invitedIds?.includes(ME_ID))),
  async respondShopInvite(storeId, accept) {
    const d = load();
    const st = d.stores.find((s) => s.id === storeId);
    if (!st || !st.invitedIds?.includes(ME_ID)) throw new Error("ไม่พบคำชวนนี้ (อาจถูกยกเลิกแล้ว)");
    st.invitedIds = st.invitedIds.filter((id) => id !== ME_ID);
    if (accept) {
      if (d.stores.some((s) => s.ownerId === ME_ID)) throw new Error("คุณมีร้านของตัวเองอยู่แล้ว — เป็นผู้ช่วยร้านอื่นไม่ได้");
      if (d.stores.some((s) => s.id !== st.id && s.staffIds?.includes(ME_ID))) throw new Error("คุณเป็นผู้ช่วยร้านอื่นอยู่ — ออกจากร้านเดิมก่อน");
      st.staffIds = [...(st.staffIds ?? []), ME_ID];
    }
    commit();
  },
  async leaveShopStaff() {
    const d = load();
    const st = d.stores.find((x) => x.staffIds?.includes(ME_ID));
    if (!st) throw new Error("คุณไม่ได้เป็นผู้ช่วยร้านไหน");
    st.staffIds = (st.staffIds ?? []).filter((id) => id !== ME_ID);
    commit();
  },
  async removeShopStaff(userId) {
    const st = load().stores.find((x) => x.ownerId === ME_ID);
    if (!st) throw new Error("เฉพาะ Host เท่านั้น");
    st.staffIds = (st.staffIds ?? []).filter((id) => id !== userId);
    st.invitedIds = (st.invitedIds ?? []).filter((id) => id !== userId);
    commit();
  },
  getFavoriteStoreIds: () => ok(load().favoriteStoreIds),
  getFavoriteItemIds: () => ok(load().favoriteItemIds),
  listFavoriteMenu: () => {
    const d = load();
    return ok(
      d.favoriteItemIds
        .map((id) => d.menu.find((m) => m.id === id))
        .filter((m): m is MenuItem => Boolean(m))
        .map((m) => ({ ...m, storeName: d.stores.find((s) => s.id === m.storeId)?.name ?? "" })),
    );
  },
  async toggleFavoriteItem(itemId) {
    const d = load();
    const on = !d.favoriteItemIds.includes(itemId);
    d.favoriteItemIds = on ? [itemId, ...d.favoriteItemIds] : d.favoriteItemIds.filter((x) => x !== itemId);
    commit();
    return on;
  },
  async toggleFavoriteStore(storeId) {
    const d = load();
    const on = !d.favoriteStoreIds.includes(storeId);
    d.favoriteStoreIds = on ? [storeId, ...d.favoriteStoreIds] : d.favoriteStoreIds.filter((x) => x !== storeId);
    commit();
    return on;
  },

  /* ---------------- คำขอ "ฝากอื่น ๆ" ---------------- */
  listMyRequests: () => {
    const d = load();
    if (d.requests.map(expireIfNeeded).some(Boolean)) commit();
    return ok(d.requests.filter((r) => r.requesterId === ME_ID).sort(byNewest));
  },
  listRequestBoard: () => {
    const d = load();
    if (d.requests.map(expireIfNeeded).some(Boolean)) commit();
    return ok(
      visible(
        d.requests.filter((r) => r.status === "open" && r.category === "borrow" && r.requesterId !== ME_ID),
        (r) => r.requesterId,
      ).sort(byNewest),
    );
  },
  getRequest: (id) => ok(load().requests.find((r) => r.id === id) ?? null),
  listOffers: (requestId) =>
    ok(
      load()
        .offers.filter((o) => o.requestId === requestId)
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
    ),
  getOffer: (id) => ok(load().offers.find((o) => o.id === id) ?? null),
  async createRequest(input) {
    assertCan("request");
    // เสนอราคาใช้กับ "ขอยืมของ" เท่านั้น งานอื่นคนฝากตั้งค่าจ้างเอง ใครว่างก็กดรับ (createTask kind custom)
    if (input.category !== "borrow") throw new Error("ประกาศแบบเสนอราคาใช้กับการขอยืมของเท่านั้น งานอื่นตั้งค่าจ้างแล้วโพสต์ให้ใครก็รับได้");
    const d = load();
    const title = input.title.trim();
    if (title.length < 4) throw new Error("เขียนหัวข้อให้ชัดขึ้นอีกนิด (อย่างน้อย 4 ตัวอักษร)");
    const placeLabel = input.place.label.trim();
    if (placeLabel.length > 80) throw new Error("ชื่อสถานที่ยาวเกิน 80 ตัวอักษร");
    const verdict = moderateRequest({ title: input.title, detail: input.detail, category: input.category, budget: input.budget, place: placeLabel });
    if (verdict.level === "block") {
      logBlocked("โพสต์คำขอ", [input.title, input.detail, placeLabel], verdict);
      throw new Error(blockMessage(verdict));
    }
    const r: ServiceRequest = {
      id: uid("rq"),
      requesterId: ME_ID,
      category: input.category,
      title,
      detail: input.detail.trim(),
      place: input.place,
      urgency: input.urgency,
      budget: input.budget,
      createdAt: nowIso(),
      openedAt: nowIso(),
      expiresAt: minutesFromNow(URGENCY_MIN[input.urgency]),
      status: "open",
      moderation: verdict,
    };
    d.requests.unshift(r);
    notify("โพสต์คำขอแล้ว", `"${r.title}" ผ่านการคัดกรองอัตโนมัติ ขึ้นบอร์ดแล้ว รอข้อเสนอจากคนรับงาน`, `/request/${r.id}`);
    commit();
    return clone(r);
  },
  async cancelRequest(id) {
    const r = request(id);
    if (!["open", "expired"].includes(r.status)) throw new Error("ลบได้เฉพาะคำขอที่ยังไม่ได้เลือกข้อเสนอ");
    r.status = "removed";
    load().offers.forEach((o) => {
      if (o.requestId === r.id && o.status === "active") {
        o.status = "closed";
        pushMessage(o.threadId, "system", "คนฝากลบคำขอนี้แล้ว ข้อเสนอปิดอัตโนมัติ");
      }
    });
    commit();
  },
  async updateRequest(id, input) {
    const r = request(id);
    if (r.requesterId !== ME_ID) throw new Error("แก้ไขได้เฉพาะประกาศของคุณ");
    if (r.status !== "open") throw new Error("แก้ไขได้เฉพาะประกาศที่ยังเปิดรับข้อเสนอ");
    const title = input.title.trim();
    if (title.length < 4) throw new Error("เขียนหัวข้อให้ชัดขึ้นอีกนิด (อย่างน้อย 4 ตัวอักษร)");
    const budget = input.budget ? Math.round(input.budget) : undefined;
    if (budget !== undefined && !(budget >= 1 && budget <= PRICE_CAP)) throw new Error(`งบต้องอยู่ระหว่าง ฿1–${PRICE_CAP}`);
    const verdict = moderateRequest({ title, detail: input.detail.trim(), category: r.category, budget, place: r.place.label });
    if (verdict.level === "block") {
      logBlocked("แก้ไขคำขอ", [title, input.detail], verdict);
      throw new Error(blockMessage(verdict));
    }
    r.title = title;
    r.detail = input.detail.trim();
    r.budget = budget;
    r.moderation = verdict;
    r.editedAt = nowIso();
    // ข้อเสนอเดิมอิงข้อมูลเก่า → ปิดทั้งหมด แจ้งในแชทให้ดูใหม่แล้วเสนออีกครั้ง (D-071)
    load().offers.forEach((o) => {
      if (o.requestId === r.id && o.status === "active") {
        o.status = "closed";
        pushMessage(o.threadId, "system", "คนฝากแก้ไขประกาศ ข้อเสนอเดิมปิดอัตโนมัติ — ดูรายละเอียดล่าสุดแล้วเสนอใหม่ได้");
      }
    });
    commit();
  },
  async extendRequest(id) {
    const r = request(id);
    if (!["open", "expired"].includes(r.status)) return;
    r.expiresAt = minutesFromNow(URGENCY_MIN[r.urgency]);
    r.status = "open";
    r.openedAt = r.openedAt ?? nowIso();
    commit();
  },
  async sendOffer(requestId, input) {
    assertCan("run");
    const r = request(requestId);
    if (r.requesterId === ME_ID) throw new Error("เสนอราคาให้คำขอของตัวเองไม่ได้");
    if (r.status !== "open") throw new Error("คำขอนี้ปิดรับข้อเสนอแล้ว");
    if (!(input.price >= 5 && input.price <= PRICE_CAP)) throw new Error(`ราคาต้องอยู่ระหว่าง ฿5–${PRICE_CAP}`);
    if (!(input.etaMin >= 5 && input.etaMin <= 24 * 60)) throw new Error("ระบุเวลาที่จะเสร็จให้สมจริง");
    guard("ข้อเสนอราคา", [input.message], { what: "ส่งข้อเสนอ" });
    const o = addOffer(r, ME_ID, Math.round(input.price), Math.round(input.etaMin), input.message.trim(), false);
    commit();
    return o.threadId;
  },
  async acceptOffer(offerId) {
    assertCan("request");
    const o = offer(offerId);
    const r = request(o.requestId);
    if (r.requesterId !== ME_ID) throw new Error("ยอมรับได้เฉพาะคำขอของคุณ");
    if (o.status !== "active" || r.status !== "open") throw new Error("ข้อเสนอนี้ใช้ไม่ได้แล้ว");
    const t = createTaskFromOffer(r, o, ME_ID);
    notify("เลือกข้อเสนอแล้ว", `${userName(o.antId)} · ฿${o.price} — ชำระ (DEMO) เพื่อเริ่มงาน`, `/checkout?task=${t.id}`);
    commit();
    return clone(t);
  },
  async declineOffer(offerId) {
    const o = offer(offerId);
    if (o.status !== "active") return;
    o.status = "declined";
    pushMessage(o.threadId, "system", "คนฝากปฏิเสธข้อเสนอนี้");
    commit();
  },
  async tickRequest(id) {
    const d = load();
    const r = d.requests.find((x) => x.id === id);
    if (!r) return;
    let changed = expireIfNeeded(r);
    if (r.status === "open" && r.requesterId === ME_ID && r.openedAt) {
      const elapsed = (Date.now() - new Date(r.openedAt).getTime()) / 1000;
      const base = r.budget ?? 40;
      for (const sim of SIM_OFFERS) {
        if (elapsed < sim.afterSec) continue;
        if (d.offers.some((o) => o.requestId === r.id && o.antId === sim.antId)) continue;
        if (d.session.blockedUserIds.includes(sim.antId)) continue;
        const price = Math.min(PRICE_CAP, Math.max(10, base + sim.delta));
        addOffer(r, sim.antId, price, sim.eta, sim.message, true);
        notify("มีข้อเสนอใหม่", `${userName(sim.antId)} เสนอ ฿${price} สำหรับ "${r.title}"`, `/request/${r.id}`);
        changed = true;
      }
    }
    if (changed) commit();
  },
  async simulateRequesterAccept(offerId) {
    const o = offer(offerId);
    const r = request(o.requestId);
    if (o.antId !== ME_ID) throw new Error("จำลองได้เฉพาะข้อเสนอของคุณ");
    if (o.status !== "active" || r.status !== "open") throw new Error("ข้อเสนอนี้ใช้ไม่ได้แล้ว");
    const t = createTaskFromOffer(r, o, r.requesterId);
    notify("ข้อเสนอได้รับการยอมรับ", `"${r.title}" · ฿${o.price} — รอคนฝากชำระเงิน`, `/ant/jobs/${t.id}`);
    commit();
    return t.id;
  },
  listModerationLog: () => ok(load().moderationLog),

  /* ---------------- บัญชีและการยืนยันตัวตน ---------------- */
  async startEmailOtp(email) {
    const a = load().me.account;
    const e = email.trim().toLowerCase();
    if (!KMUTT_EMAIL.test(e)) throw new Error("ใช้อีเมลที่ลงท้ายด้วย kmutt.ac.th เท่านั้น");
    a.pendingOtp = { channel: "email", target: e, code: otp6() };
    commit();
    return a.pendingOtp.code;
  },
  async confirmEmailOtp(code) {
    const d = load();
    const a = d.me.account;
    if (!a.pendingOtp || a.pendingOtp.channel !== "email") throw new Error("ขอรหัสใหม่อีกครั้ง");
    if (code.trim() !== a.pendingOtp.code) throw new Error("รหัสไม่ถูกต้อง");
    a.type = "kmutt";
    a.email = a.pendingOtp.target;
    a.emailVerified = true;
    a.pendingOtp = undefined;
    d.me.email = a.email;
    commit();
  },
  async submitStudentCard(studentId, photo) {
    const a = load().me.account;
    if (!a.emailVerified) throw new Error("ยืนยันอีเมล มจธ. ก่อน");
    if (!/^\d{11}$/.test(studentId.trim())) throw new Error("รหัสนักศึกษาต้องเป็นตัวเลข 11 หลัก");
    if (!photo) throw new Error("แนบรูปบัตรนักศึกษา");
    a.studentId = studentId.trim();
    // ระบบหลังบ้านตรวจอัตโนมัติ (รหัส 11 หลัก · อีเมล มจธ. ยืนยันแล้ว · รูปบัตร) → ผ่านทันที ไม่ต้องรอแอดมิน (D-091)
    a.studentCard = "approved";
    approveIdentity();
    commit();
  },
  async startPhoneOtp(phone) {
    const a = load().me.account;
    const p = phone.replace(/\D/g, "");
    if (!/^0\d{9}$/.test(p)) throw new Error("เบอร์โทรต้องเป็นตัวเลข 10 หลัก ขึ้นต้นด้วย 0");
    a.pendingOtp = { channel: "phone", target: p, code: otp6() };
    commit();
    return a.pendingOtp.code;
  },
  async confirmPhoneOtp(code) {
    const a = load().me.account;
    if (!a.pendingOtp || a.pendingOtp.channel !== "phone") throw new Error("ขอรหัสใหม่อีกครั้ง");
    if (code.trim() !== a.pendingOtp.code) throw new Error("รหัสไม่ถูกต้อง");
    a.linked.phone = a.pendingOtp.target;
    a.pendingOtp = undefined;
    commit();
  },
  async linkSocial(provider) {
    load().me.account.linked[provider] = true;
    commit();
  },
  async submitIdCard(idNumber, cardPhoto, selfie, consent, docType = "thai_id", country) {
    const a = load().me.account;
    if (a.type === "kmutt") throw new Error("บัญชี มจธ. ยืนยันตัวตนด้วยบัตรนักศึกษา");
    if (!consent) throw new Error("ต้องยินยอมให้ตรวจข้อมูลเอกสารก่อน");
    if (docType === "passport") {
      if (!isPassportValid(idNumber)) throw new Error("เลขพาสปอร์ตต้องเป็นตัวอักษรหรือตัวเลข 6–9 ตัว");
      if (!country?.trim()) throw new Error("ระบุประเทศที่ออกพาสปอร์ต");
    } else if (!isThaiIdValid(idNumber)) throw new Error("เลขบัตรประชาชนไม่ถูกต้อง");
    if (!cardPhoto || !selfie) throw new Error("แนบรูปเอกสารและรูปถ่ายคู่เอกสาร");
    // ระบบหลังบ้านตรวจอัตโนมัติ (เลขเอกสารถูกรูปแบบ · รูปเอกสาร + เซลฟี่) → ผ่านทันที (D-091 · D-122 ไม่บังคับเบอร์โทร)
    a.idCard = "approved";
    approveIdentity();
    commit();
  },
  async demoApproveVerification() {
    const d = load();
    const a = d.me.account;
    let changed = false;
    if (a.studentCard === "pending") {
      a.studentCard = "approved";
      changed = true;
    }
    if (a.idCard === "pending") {
      a.idCard = "approved";
      changed = true;
    }
    if (changed) {
      d.me.verified = true;
      notify("ยืนยันตัวตนสำเร็จ", "เอกสารผ่านการตรวจแล้ว ใช้งานได้เต็มที่", "/profile", "system");
      commit();
    }
  },
  async requestLoginCode(email) {
    const d = load();
    const e = email.trim().toLowerCase();
    if (!KMUTT_STUDENT_EMAIL.test(e)) throw new Error("ใช้อีเมลมหาวิทยาลัยที่ลงท้ายด้วย @mail.kmutt.ac.th เท่านั้น");
    d.me.account.pendingOtp = { channel: "email", target: e, code: otp6() };
    commit();
    return d.me.account.pendingOtp.code;
  },
  async confirmLoginCode(email, code) {
    const cur = load();
    const e = email.trim().toLowerCase();
    const pending = cur.me.account.pendingOtp;
    if (!pending || pending.channel !== "email" || pending.target !== e) throw new Error("ขอรหัสใหม่อีกครั้ง");
    if (code.trim() !== pending.code) throw new Error("รหัสไม่ถูกต้อง ลองใหม่อีกครั้ง");
    cur.me.account.pendingOtp = undefined;
    const demo = e === DEMO_EMAIL;
    // แต่ละอีเมลมีข้อมูลของตัวเอง: อีเมลใหม่ = บัญชีใหม่ว่าง ๆ · กลับมาอีเมลเดิม = ข้อมูลเดิม (D-050)
    switchAccount(demo ? null : e);
    const d = load();
    d.session.loggedIn = true;
    d.session.role = "user";
    if (demo) {
      stashPersonaWork("kmutt");
      d.me.email = e;
      d.me.verified = true;
      d.me.account = { ...d.me.account, type: "kmutt", email: e, emailVerified: true, studentId: "66070500001", studentCard: "approved", idCard: "none", pendingOtp: undefined };
      Object.assign(d.me, { name: "ฟ้า", faculty: "คณะวิศวกรรมศาสตร์", year: 2 });
      const u = d.users.find((x) => x.id === ME_ID);
      if (u) Object.assign(u, { name: d.me.name, faculty: d.me.faculty, year: d.me.year, verified: true });
    }
    commit();
  },
  async signUpWithPassword(email, password, name) {
    const e = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e)) throw new Error("อีเมลไม่ถูกต้อง");
    if (KMUTT_EMAIL.test(e)) throw new Error("อีเมล มจธ. ให้เลือก “นักศึกษา / บุคลากร มจธ.” แล้วเข้าด้วยรหัส 6 หลัก");
    const n = name.trim();
    if (!n || n.length > 40) throw new Error("ใส่ชื่อที่ใช้แสดง (ไม่เกิน 40 ตัวอักษร)");
    const problem = passwordProblem(password);
    if (problem) throw new Error(problem);
    signInExternalEmail(e, n);
  },
  async signInWithPassword(email, password) {
    const e = email.trim().toLowerCase();
    if (!e || !password) throw new Error("อีเมลหรือรหัสผ่านไม่ถูกต้อง");
    signInExternalEmail(e);
  },
  async signInWithGoogle() {
    // เดโม (ไม่มีฐานจริง): เข้าเป็นบุคคลทั่วไปที่ผูก Google
    await data.demoSignInAs("external", "google");
    return false;
  },
  async demoSignInAs(persona, via = "google") {
    // บัญชีตัวอย่าง มจธ. = ข้อมูลชุดตัวอย่าง · บุคคลทั่วไปแต่ละช่องทาง = บัญชีของตัวเอง เข้าใหม่ได้ข้อมูลเดิม (D-050)
    switchAccount(persona === "kmutt" ? null : `external:${via}`);
    const d = load();
    d.session.loggedIn = true;
    d.session.role = "user";
    if (persona === "kmutt") {
      stashPersonaWork("kmutt");
      Object.assign(d.me, { name: "ฟ้า", faculty: "คณะวิศวกรรมศาสตร์", year: 2, verified: true, email: DEMO_EMAIL });
      d.me.account = {
        type: "kmutt",
        email: DEMO_EMAIL,
        emailVerified: true,
        studentId: "66070500001",
        studentCard: "approved",
        idCard: "none",
        linked: { google: false, facebook: false },
      };
    }
    const u = d.users.find((x) => x.id === ME_ID);
    if (u) Object.assign(u, { name: d.me.name, faculty: d.me.faculty, year: d.me.year, verified: d.me.verified });
    commit();
  },

  /* ---------------- ร้านของนักศึกษา ---------------- */
  getMyShop: () => ok(myShop() ?? null),
  async createShop(input) {
    assertCan("sell");
    const d = load();
    if (d.stores.some((x) => x.ownerId === ME_ID)) throw new Error("บัญชีนี้มีร้านแล้ว");
    const name = input.name.trim();
    if (name.length < 3) throw new Error("ตั้งชื่อร้านอย่างน้อย 3 ตัวอักษร");
    guard("เปิดร้าน", [name, input.tagline, input.allergens], { what: "เปิดร้าน" });
    if (input.homemade && !(input.allergens ?? "").trim()) throw new Error("ของกินทำเองต้องระบุส่วนผสมที่อาจแพ้");
    const hoursErr = input.openHours.trim() ? openHoursProblem(input.openHours) : null; // R-02 (เว้นว่าง = เปิดตลอด เหมือนฐานจริง)
    if (hoursErr) throw new Error(hoursErr);
    const point = d.pickupPoints.find((pp) => pp.id === input.pickupPointId);
    const st: Store = {
      id: uid("shop"),
      name,
      category: input.category,
      tagline: input.tagline.trim() || "ร้านใหม่ในมอ",
      location: `ร้านนักศึกษา · รับที่${point?.name ?? "จุดนัดรับ"}`,
      rating: 5,
      ratingCount: 0,
      etaMin: 10,
      fee: input.delivery === "pickup" ? 0 : 10,
      distanceM: 300,
      isOpen: true,
      openHours: input.openHours.trim() || "ทุกวัน",
      tone: "grass",
      ownerId: ME_ID,
      createdAt: nowIso(),
      homemade: input.homemade,
      preorder: input.preorder,
      delivery: input.delivery,
      pickupPointId: input.pickupPointId,
      allergens: input.allergens?.trim() || undefined,
    };
    d.stores.push(st);
    notify("เปิดร้านแล้ว", `${st.name} พร้อมขาย เพิ่มสินค้าชิ้นแรกได้เลย`, "/shop/manage", "system");
    commit();
    return clone(st);
  },
  async updateShop(patch) {
    const st = myShop();
    if (!st) throw new Error("ยังไม่มีร้าน");
    if (patch.delivery !== undefined && !["pickup", "runner", "both"].includes(patch.delivery)) throw new Error("เลือกวิธีส่งของ");
    if (patch.openHours !== undefined) {
      const hoursErr = patch.openHours.trim() ? openHoursProblem(patch.openHours) : null; // R-02
      if (hoursErr) throw new Error(hoursErr);
      patch = { ...patch, openHours: patch.openHours.trim() };
    }
    if (patch.pickupPointId !== undefined) {
      const point = load().pickupPoints.find((pp) => pp.id === patch.pickupPointId);
      if (!point) throw new Error("ไม่พบจุดนัดรับที่เลือก");
      st.location = `ร้านนักศึกษา · รับที่${point.name}`;
    }
    Object.assign(st, patch);
    // รับเองอย่างเดียว = ไม่มีค่าหิ้ว · เปลี่ยนกลับมาให้คนหิ้วส่งได้ ใช้ค่าหิ้วแนะนำเริ่มต้น
    if (patch.delivery !== undefined) st.fee = patch.delivery === "pickup" ? 0 : st.fee || 10;
    commit();
  },
  async addProduct(input) {
    assertCan("sell");
    const d = load();
    const st = myShop();
    if (!st) throw new Error("เปิดร้านก่อน");
    const name = input.name.trim();
    if (name.length < 2) throw new Error("ใส่ชื่อสินค้า");
    if (!(input.price >= 5 && input.price <= PRICE_CAP)) throw new Error(`ราคาต้องอยู่ระหว่าง ฿5–${PRICE_CAP}`);
    if (!(input.stock >= 0 && input.stock <= 999)) throw new Error("จำนวนต้องอยู่ระหว่าง 0–999");
    guard("สินค้าในร้าน", [name, input.description, input.allergens], { what: "ลงสินค้า" });
    if (st.homemade && !(input.allergens ?? st.allergens ?? "").trim()) throw new Error("ระบุส่วนผสมที่อาจแพ้");
    const item: MenuItem = {
      id: uid("p"),
      storeId: st.id,
      name,
      description: input.description.trim(),
      price: Math.round(input.price),
      section: input.section?.trim() || "สินค้า",
      ...(input.photo ? { photo: input.photo } : {}),
      art: st.category,
      optionGroups: (() => {
        const names = (input.optionNames ?? [])
          .map((x) => x.trim())
          .filter(Boolean)
          .slice(0, 8);
        if (names.length < 2) return [];
        guard("สินค้าในร้าน", names, { what: "ลงสินค้า" });
        return [{ id: uid("og"), name: input.optionGroupName?.trim() || "ตัวเลือก", required: true, max: 1, options: names.map((n) => ({ id: uid("op"), name: n, price: 0 })) }];
      })(),
      stock: Math.round(input.stock),
      allergens: input.allergens?.trim() || st.allergens,
      soldCount: 0,
      createdAt: nowIso(),
    };
    d.menu.push(item);
    commit();
  },
  async updateProduct(id, patch) {
    const st = myShop();
    const item = load().menu.find((m) => m.id === id && m.storeId === st?.id);
    if (!item) throw new Error("ไม่พบสินค้า");
    guard("สินค้าในร้าน", [patch.name, patch.description], { what: "แก้สินค้า" });
    if (patch.name !== undefined && patch.name.trim().length < 2) throw new Error("ใส่ชื่อสินค้า");
    if (patch.price !== undefined && !(patch.price >= 5 && patch.price <= PRICE_CAP)) throw new Error(`ราคาต้องอยู่ระหว่าง ฿5–${PRICE_CAP}`);
    if (patch.stock !== undefined && !(patch.stock >= 0 && patch.stock <= 999)) throw new Error("จำนวนต้องอยู่ระหว่าง 0–999");
    Object.assign(item, patch);
    commit();
  },
  async removeProduct(id) {
    const d = load();
    const st = myShop();
    d.menu = d.menu.filter((m) => !(m.id === id && m.storeId === st?.id));
    commit();
  },
  listShopOrders: () => {
    const st = myShop();
    return ok(
      st
        ? load()
            .tasks.filter((t) => t.storeId === st.id)
            .sort(byNewest)
        : [],
    );
  },
  async simulateShopOrder() {
    const d = load();
    const st = myShop();
    if (!st) throw new Error("เปิดร้านก่อน");
    const items = d.menu.filter((m) => m.storeId === st.id && (m.stock ?? 1) > 0);
    if (!items.length) throw new Error("เพิ่มสินค้าที่ยังมีของก่อน");
    const item = items[0];
    const qty = Math.min(2, item.stock ?? 2);
    if (item.stock !== undefined) item.stock -= qty;
    const point = d.pickupPoints.find((pp) => pp.id === st.pickupPointId);
    // B-47: ร้านที่ตั้ง "ไรเดอร์ส่ง" → ออเดอร์ทดลองเป็นแบบมีคนหิ้ว (เดิมเป็น "รับเอง" เสมอ)
    const viaRunner = st.delivery === "runner";
    const dest = d.pickupPoints.find((pp) => pp.id !== st.pickupPointId) ?? point;
    const fee = viaRunner ? 15 : 0;
    const t: Task = {
      id: uid("t"),
      kind: "food",
      title: st.name,
      status: "awaiting_payment",
      createdAt: nowIso(),
      requesterId: "u-may",
      antId: ME_ID,
      storeId: st.id,
      pickup: { label: `${st.name} · ${st.location}` },
      dropoff: viaRunner ? { label: dest?.name ?? "จุดนัดรับ", pointId: dest?.id } : { label: `รับเองที่ ${point?.name ?? "จุดนัดรับของร้าน"}`, pointId: point?.id },
      items: [{ name: item.name, qty, price: item.price }],
      itemsTotal: item.price * qty,
      fee,
      total: item.price * qty + fee,
      contactPhone: "09x-xxx-5555 (ตัวอย่าง)",
      timeline: [
        { status: "open", at: nowIso() },
        { status: "awaiting_payment", at: nowIso() },
      ],
    };
    d.tasks.unshift(t);
    ensureTaskThread(t);
    systemMessage(
      t.threadId,
      viaRunner
        ? `${userName("u-may")} สั่ง ${item.name} × ${qty} · ร้านส่งให้ที่ ${dest?.name ?? "จุดนัดรับ"} (ค่าส่ง ${fee} บาท) ผู้ซื้อกด “ได้รับของแล้ว” เงินเข้าร้านทันที`
        : `${userName("u-may")} สั่ง ${item.name} × ${qty} · นัดรับที่จุดนัดรับของร้าน ผู้ซื้อกด “ได้รับของแล้ว” เงินเข้าร้านทันที`,
    );
    markPaid(t);
    notify("ออเดอร์ใหม่เข้าร้าน", `${userName("u-may")} สั่ง ${item.name} × ${qty}`, "/shop/manage", "task");
    commit();
    return t.id;
  },

  /** DEMO: เติมสินค้า + ออเดอร์ย้อนหลัง 30 วัน (หลายสถานะ/หลายลูกค้า) ให้หน้าภาพรวมร้านมีข้อมูลดู */
  async seedShopDemo() {
    const d = load();
    const st = myShop();
    if (!st) throw new Error("เปิดร้านก่อน");
    if (d.tasks.some((t) => t.storeId === st.id && t.id.startsWith("t-sd-"))) throw new Error("เติมข้อมูลตัวอย่างไปแล้ว");
    const catalog: { name: string; description: string; price: number; photo: string; art: StoreCategory; stock: number; section: string }[] = [
      { name: "คุกกี้ช็อกชิป (กล่อง 6 ชิ้น)", description: "ช็อกชิปเยอะ ขอบกรอบ กลางนุ่ม", price: 59, photo: "/products/cookie.jpg", art: "dessert", stock: 18, section: "คุกกี้" },
      { name: "บราวนี่หนึบ", description: "ช็อกโกแลตเข้มข้น ชิ้นใหญ่", price: 45, photo: "/products/brownie.jpg", art: "dessert", stock: 3, section: "บราวนี่" },
      { name: "คุกกี้เนยสด (กล่อง 6 ชิ้น)", description: "หอมเนย ละลายในปาก", price: 55, photo: "/products/butter-cookie.jpg", art: "dessert", stock: 0, section: "คุกกี้" },
      { name: "เค้กกล้วยหอม", description: "ชิ้นใหญ่ นุ่มชุ่ม", price: 35, photo: "/products/banana-cake.jpg", art: "dessert", stock: 22, section: "เค้ก" },
      { name: "ชาไทยขวด 250 มล.", description: "ชงสดทุกเช้า หวานน้อย", price: 30, photo: "/products/thai-tea.jpg", art: "drink", stock: 4, section: "เครื่องดื่ม" },
      { name: "แซนด์วิชทูน่า", description: "ขนมปังนุ่ม ทูน่าเต็มคำ", price: 40, photo: "/products/sandwich.jpg", art: "snack", stock: 15, section: "ของว่าง" },
      { name: "ขนมปังปิ้งนมสด", description: "กรอบนอกนุ่มใน ราดนมข้น", price: 25, photo: "/products/toast.jpg", art: "snack", stock: 30, section: "ของว่าง" },
    ];
    const mine = d.menu.filter((m) => m.storeId === st.id);
    for (const c of catalog) {
      if (mine.some((m) => m.name === c.name)) continue;
      const item: MenuItem = {
        id: uid("p"),
        storeId: st.id,
        name: c.name,
        description: c.description,
        price: c.price,
        section: c.section,
        art: c.art,
        photo: c.photo,
        optionGroups: [],
        stock: c.stock,
        soldCount: 0,
        createdAt: nowIso(),
        allergens: st.allergens,
      };
      d.menu.push(item);
      mine.push(item);
    }
    const products = mine.filter((m) => catalog.some((c) => c.name === m.name));
    const customers = ["u-may", "u-ton", "u-nut", "u-bank", "u-mew", "u-pun", "u-june", "u-ploy"];
    const point = d.pickupPoints.find((pp) => pp.id === st.pickupPointId);
    let seed = 20260;
    const rnd = () => {
      seed = (seed * 9301 + 49297) % 233280;
      return seed / 233280;
    };
    const recent: TaskStatus[] = ["awaiting_payment", "awaiting_payment", "paid", "paid", "in_progress", "in_progress", "delivered", "delivered", "released"];
    const TOTAL = 40;
    for (let i = 0; i < TOTAL; i++) {
      const daysAgo = i < recent.length ? 0 : Math.floor(((i - recent.length) / (TOTAL - recent.length)) * 28) + 1;
      const createdMs = Date.now() - daysAgo * 86_400_000 - Math.floor(rnd() * 8 * 3_600_000) - (i < recent.length ? i * 25 * 60_000 : 0);
      const at = (plus: number) => new Date(createdMs + plus * 60_000).toISOString();
      let status: TaskStatus = i < recent.length ? recent[i] : "released";
      if (i >= recent.length) {
        if (i % 11 === 0) status = "cancelled";
        else if (i % 13 === 0 && daysAgo <= 6) status = "delivered";
      }
      const lines = 1 + (rnd() < 0.35 ? 1 : 0);
      const picked: number[] = [];
      while (picked.length < lines) {
        const k = Math.floor(rnd() * rnd() * products.length);
        if (!picked.includes(k)) picked.push(k);
      }
      const items = picked.map((k) => ({ name: products[k].name, qty: 1 + Math.floor(rnd() * 3), price: products[k].price }));
      const itemsTotal = items.reduce((n, l) => n + l.price * l.qty, 0);
      const cust = customers[Math.floor(rnd() * rnd() * customers.length)];
      const order: Task = {
        id: `t-sd-${i + 1}`,
        kind: "food",
        title: st.name,
        status,
        createdAt: at(0),
        requesterId: cust,
        antId: ME_ID,
        storeId: st.id,
        pickup: { label: `${st.name} · ${st.location}` },
        dropoff: { label: `รับเองที่ ${point?.name ?? "จุดนัดรับของร้าน"}`, pointId: point?.id },
        items,
        itemsTotal,
        fee: 0,
        total: itemsTotal,
        contactPhone: "09x-xxx-5555 (ตัวอย่าง)",
        timeline: [{ status: "open", at: at(0) }],
      };
      const flow: TaskStatus[] = ["awaiting_payment", "paid", "in_progress", "delivered", "released"];
      const upto = status === "cancelled" ? 1 : flow.indexOf(status);
      for (let k = 0; k <= upto; k++) order.timeline.push({ status: flow[k], at: at(k * 12 + 2) });
      if (status === "cancelled") order.timeline.push({ status: "cancelled", at: at(30) });
      ensureTaskThread(order);
      d.tasks.push(order);
      const label = (suffix: string) => `${st.name} · ${suffix}`;
      if (status === "released") {
        d.wallet.push({ id: uid("w"), taskId: order.id, label: label("โอนเข้ากระเป๋าแล้ว"), amount: itemsTotal, kind: "release", at: at(60), sale: true });
        for (const l of items) {
          const m = products.find((x) => x.name === l.name);
          if (m) m.soldCount = (m.soldCount ?? 0) + l.qty;
        }
      } else if (status === "paid" || status === "in_progress" || status === "delivered") {
        d.wallet.push({ id: uid("w"), taskId: order.id, label: label("เงินที่ระบบถือไว้"), amount: itemsTotal, kind: "hold", at: at(14), sale: true });
      } else if (status === "cancelled") {
        d.wallet.push({ id: uid("w"), taskId: order.id, label: label("คืนเงินลูกค้า (ยกเลิก)"), amount: itemsTotal, kind: "refund", at: at(32), sale: true });
      }
    }
    d.tasks.sort((a, b) => byNewest(a, b));
    notify("เติมข้อมูลตัวอย่างร้านแล้ว", `เพิ่มสินค้าและออเดอร์ย้อนหลัง ${TOTAL} รายการ (DEMO)`, "/shop/manage", "system");
    commit();
    return TOTAL;
  },
  /** ทวงลูกค้าที่ยังไม่จ่าย/ยังไม่กดรับของ — ส่งข้อความในแชทออเดอร์ + แจ้งเตือน */
  async remindShopCustomer(taskId) {
    const st = myShop();
    const t = task(taskId);
    if (!st || t.storeId !== st.id) throw new Error("ไม่ใช่ออเดอร์ของร้านนี้");
    if (!["awaiting_payment", "delivered", "paid", "in_progress"].includes(t.status)) throw new Error("ออเดอร์นี้ปิดแล้ว");
    // B-122: เตือนออเดอร์เดิมได้ทุก 30 นาที (กันสแปมแชท/แจ้งเตือนลูกค้า)
    if (t.remindedAt && Date.now() - new Date(t.remindedAt).getTime() < REMIND_GAP_MIN * 60000) throw new Error(`เพิ่งเตือนออเดอร์นี้ไป · เตือนซ้ำได้อีกครั้งหลัง ${REMIND_GAP_MIN} นาที`);
    const shop = /^ร้าน/.test(st.name) ? st.name : `ร้าน ${st.name}`;
    const text =
      t.status === "awaiting_payment"
        ? `${shop} ขอเตือนว่าออเดอร์ ฿${t.total} ยังไม่ได้ชำระ · ชำระแล้วร้านเตรียมของให้ทันที`
        : t.status === "delivered"
          ? `${shop} ส่งของให้แล้ว · ถ้าได้รับของครบช่วยกด “ได้รับของแล้ว” ด้วยนะ`
          : `${shop} กำลังเตรียมของ · นัดรับที่จุดนัดรับของร้าน`;
    t.remindedAt = nowIso();
    systemMessage(ensureTaskThread(t), text);
    commit();
  },

  /* ---------------- ห่านประจำตัว ---------------- */
  async bumpGoose(track, by = 1) {
    bumpCount(track, by);
    commit();
  },
  async clearEvolution() {
    load().session.evolution = null;
    commit();
  },

  /* ---------------- market ---------------- */
  listListings: (opts = {}) => {
    const q = (opts.query ?? "").trim().toLowerCase();
    return ok(
      visible(load().listings, (l) => l.sellerId)
        .filter((l) => !opts.category || opts.category === "all" || l.category === opts.category)
        .filter((l) => !q || matchesQuery([l.title, l.description], q))
        .sort((a, b) => Number(a.status === "sold") - Number(b.status === "sold") || byNewest(a, b)),
    );
  },
  listMarketItems: (opts = {}) => ok(buildMarketItems(opts)),
  getListing: (id) => ok(load().listings.find((l) => l.id === id) ?? null),
  async createListing(input) {
    assertCan("sell"); // B-98: ตรงกับฐานจริง (_require sell)
    assertCampus();
    if (!(input.price >= 5 && input.price <= 5000)) throw new Error("ราคาต้องอยู่ระหว่าง ฿5–5,000");
    guard("ตลาด", [input.title, input.description]);
    const l = { id: uid("l"), sellerId: ME_ID, tone: "orange" as const, createdAt: nowIso(), status: "available" as const, isExample: true as const, soldCount: 0, ...input };
    load().listings.unshift(l);
    const fans = followersOf(ME_ID);
    if (fans) notify("แจ้งผู้ติดตามแล้ว", `บอกผู้ติดตาม ${fans} คนว่าคุณลง "${l.title}"`, `/users/${ME_ID}`, "market");
    commit();
    return clone(l);
  },

  async updateListing(id, input) {
    const l = myListing(id);
    const title = input.title.trim();
    const description = input.description.trim();
    const price = Math.round(input.price);
    if (title.length < 3) throw new Error("ตั้งชื่อสินค้าอย่างน้อย 3 ตัวอักษร");
    if (!(price >= 5 && price <= 5000)) throw new Error("ราคาต้องอยู่ระหว่าง ฿5–5,000");
    guard("ตลาด", [title, description], { what: "บันทึกการแก้ไข" });
    Object.assign(l, { title, description, price });
    commit();
  },
  async setListingStatus(id, status) {
    const l = myListing(id);
    if (status !== "sold" && openMarketTask(l.id)) throw new Error("มีคนรับงานส่งของชิ้นนี้อยู่ — รองานจบหรือให้ผู้ซื้อยกเลิกก่อน");
    // R-03: มีผู้ซื้อจ่ายเงินผ่านแอปแล้ว = การขายที่กำลังเกิด → ปิดประกาศไม่ได้ ต้องส่งของให้ผู้ซื้อก่อน
    if (status === "sold" && load().tasks.some((t) => t.kind === "market" && t.listingId === l.id && ["paid", "in_progress", "delivered", "disputed"].includes(t.status)))
      throw new Error("มีผู้ซื้อจ่ายเงินแล้ว — ส่งของให้ผู้ซื้อในแอปก่อน ผู้ซื้อได้ของแล้วประกาศจะปิดเอง");
    if (status === "sold" && l.status !== "sold") l.soldCount = (l.soldCount ?? 0) + 1;
    l.status = status;
    if (status === "sold") {
      // ของชิ้นเดียว: ออเดอร์ที่ยังไม่จ่ายเงิน ยกเลิกทั้งหมด (B-95)
      load()
        .tasks.filter((t) => t.kind === "market" && t.listingId === l.id && ["open", "awaiting_payment"].includes(t.status))
        .forEach((t) => {
          setStatus(t, "cancelled");
          t.expiresAt = undefined;
          t.closedReason = "ผู้ขายขายของชิ้นนี้ไปแล้ว";
          systemMessage(t.threadId, "ผู้ขายขายของชิ้นนี้ไปแล้ว · ออเดอร์นี้ถูกยกเลิก");
        });
    }
    commit();
  },
  async deleteListing(id) {
    const d = load();
    const l = myListing(id);
    if (openMarketTask(l.id)) throw new Error("มีงานส่งของชิ้นนี้ค้างอยู่ — ลบได้หลังงานจบ");
    d.listings = d.listings.filter((x) => x.id !== l.id);
    commit();
  },

  /* ---------------- หน้าโปรไฟล์ร้าน ---------------- */
  getStorefront: (userId) => {
    const d = load();
    const user = d.users.find((u) => u.id === userId);
    if (!user) return ok(null);
    const sf = storefrontOf(userId);
    const items = buildMarketItems({ sellerId: userId });
    // นับจากรีวิวชุดเดียวกับแท็บรีวิว → ตัวเลขบนหัวโปรไฟล์ตรงกับรายการเสมอ (D-075)
    const allReviews = profileReviewsOf(userId);
    const reviewCount = allReviews.length;
    const rating = avgRating(allReviews);
    const shop = d.stores.find((st) => st.ownerId === userId);
    return ok({
      ...sf,
      pinnedIds: sf.pinnedIds.filter((id) => items.some((i) => i.id === id)),
      followers: followersOf(userId),
      followingCount: d.storefronts.filter((s) => s.userId !== userId && s.followerIds.includes(userId)).length,
      following: sf.followerIds.includes(ME_ID),
      isMe: userId === ME_ID,
      itemsCount: items.length,
      soldTotal: items.reduce((s, i) => s + i.soldCount, 0),
      rating: Math.round(rating * 10) / 10,
      reviewCount,
      shopId: shop?.id,
      shopName: shop?.name,
    });
  },
  async updateStorefront(input) {
    assertCan("request");
    const d = load();
    const headline = input.headline.trim().replace(/\s+/g, " ");
    const bio = input.bio.trim();
    if (headline.length > 40) throw new Error("ข้อความบนแบนเนอร์ยาวได้ไม่เกิน 40 ตัวอักษร");
    if (bio.length > 160) throw new Error("แนะนำตัวยาวได้ไม่เกิน 160 ตัวอักษร");
    guard("หน้าร้าน", [headline, bio], { what: "บันทึกหน้าร้าน" });
    const mine = buildMarketItems({ sellerId: ME_ID }).map((i) => i.id);
    const pinned = [...new Set(input.pinnedIds)].filter((id) => mine.includes(id));
    if (pinned.length > MAX_PINNED_ITEMS) throw new Error(`ปักหมุดสินค้าแนะนำได้สูงสุด ${MAX_PINNED_ITEMS} ชิ้น`);
    const sf = ensureStorefront(ME_ID);
    if (input.bannerImage === null) delete sf.bannerImage;
    else if (input.bannerImage) {
      if (!input.bannerImage.startsWith("data:image/")) throw new Error("ไฟล์แบนเนอร์ต้องเป็นรูปภาพ");
      if (input.bannerImage.length > 900_000) throw new Error("รูปแบนเนอร์ใหญ่เกินไป ลองรูปที่เล็กลง");
      sf.bannerImage = input.bannerImage;
    }
    if (input.sections) {
      const next: Record<string, string> = {};
      for (const [id, raw] of Object.entries(input.sections)) {
        const name = raw.trim().replace(/\s+/g, " ");
        if (!name || !mine.includes(id)) continue;
        if (name.length > 20) throw new Error(`ชื่อหมวด "${name.slice(0, 12)}…" ยาวเกิน 20 ตัวอักษร`);
        next[id] = name;
      }
      const names = [...new Set(Object.values(next))];
      if (names.length > 8) throw new Error("ตั้งหมวดย่อยในร้านได้สูงสุด 8 หมวด");
      guard("หมวดในร้าน", names, { what: "ตั้งชื่อหมวด" });
      sf.sections = next;
    }
    sf.theme = input.theme;
    sf.headline = headline;
    sf.pinnedIds = pinned;
    sf.updatedAt = nowIso();
    d.me.bio = bio || undefined;
    const meRow = d.users.find((u) => u.id === ME_ID);
    if (meRow) meRow.bio = bio || undefined;
    commit();
  },
  async setMyName(name) {
    const d = load();
    const n = name.trim().replace(/\s+/g, " ");
    if (n.length < 2 || n.length > 30) throw new Error("ชื่อที่แสดง 2–30 ตัวอักษร (ชื่อเล่นก็ได้)");
    guard("ชื่อที่แสดง", [n], { what: "บันทึกชื่อ" });
    const reserved = d.me.isAdmin ? null : reservedNameProblem(n);
    if (reserved) throw new Error(reserved);
    d.me.name = n;
    const row = d.users.find((u) => u.id === ME_ID);
    if (row) row.name = n;
    commit();
  },
  async setMyPhone(phone) {
    const d = load();
    const v = phone.replace(/\D/g, "");
    if (v && !/^0[689]\d{8}$/.test(v)) throw new Error("เบอร์มือถือ 10 หลัก ขึ้นต้นด้วย 06 08 หรือ 09");
    d.me.phone = v;
    commit();
  },
  async setMyFaculty(faculty, year) {
    const d = load();
    const v = faculty.trim().replace(/\s+/g, " ");
    let next: string;
    let nextYear: number | undefined;
    if (d.me.account.type === "kmutt") {
      const base = v.replace(/\s*\((ป\.โท|ป\.เอก)\)$/, "");
      if (!(KMUTT_FACULTIES as readonly string[]).includes(base)) throw new Error("เลือกคณะจากรายการ");
      if (v !== base && year != null) throw new Error("ป.โท/ป.เอก ไม่ต้องระบุชั้นปี");
      if (year != null && (year < 1 || year > 6)) throw new Error("ชั้นปี 1–6 หรือไม่ระบุ");
      next = v;
      nextYear = year ?? undefined;
    } else {
      const note = outsiderNote(v).trim();
      if (note.length > 40) throw new Error("คำบอกสั้น ๆ ไม่เกิน 40 ตัวอักษร");
      if (note) guard("คณะ/คำบอกสั้น ๆ", [note], { what: "บันทึกคณะ" });
      next = note ? `${OUTSIDER_PREFIX} · ${note}` : OUTSIDER_PREFIX;
      nextYear = undefined;
    }
    d.me.faculty = next;
    d.me.year = nextYear;
    const row = d.users.find((u) => u.id === ME_ID);
    if (row) {
      row.faculty = next;
      row.year = nextYear;
    }
    commit();
  },
  async setMyUsername(username) {
    const d = load();
    const u = username.trim().replace(/^@/, "").toLowerCase();
    if (!u) {
      delete d.me.username;
      const row = d.users.find((x) => x.id === ME_ID);
      if (row) delete row.username;
      commit();
      return;
    }
    if (!/^[a-z][a-z0-9_.]{2,19}$/.test(u)) throw new Error("ชื่อผู้ใช้ 3–20 ตัว ใช้ a-z ตัวเลข _ . และขึ้นต้นด้วยตัวอักษร");
    if (["admin", "waddle", "support", "official", "moderator"].includes(u)) throw new Error("ชื่อผู้ใช้นี้ถูกสงวนไว้ ลองชื่ออื่น");
    guard("ชื่อผู้ใช้", [u], { what: "บันทึกชื่อผู้ใช้" });
    const reservedU = d.me.isAdmin ? null : reservedNameProblem(u, "username");
    if (reservedU) throw new Error(reservedU);
    if (d.users.some((x) => x.id !== ME_ID && x.username === u)) throw new Error("ชื่อผู้ใช้นี้มีคนใช้แล้ว ลองชื่ออื่น");
    d.me.username = u;
    const row = d.users.find((x) => x.id === ME_ID);
    if (row) row.username = u;
    commit();
  },
  async setMyAvatar(avatar) {
    const d = load();
    if (avatar !== null) {
      const preset = avatar.startsWith("preset:") && AVATAR_PRESETS.some((p) => `preset:${p.key}` === avatar);
      const photo = avatar.startsWith("data:image/") && avatar.length <= 300_000;
      if (!preset && !photo) throw new Error(avatar.startsWith("data:image/") ? "รูปโปรไฟล์ใหญ่เกินไป ลองรูปที่เล็กลง" : "รูปโปรไฟล์ไม่ถูกต้อง");
    }
    d.me.avatar = avatar ?? undefined;
    const row = d.users.find((u) => u.id === ME_ID);
    if (row) row.avatar = avatar ?? undefined;
    commit();
  },
  async setFollow(userId, follow) {
    const d = load();
    if (userId === ME_ID) throw new Error("ติดตามตัวเองไม่ได้");
    if (!d.users.some((u) => u.id === userId)) throw new Error("ไม่พบผู้ใช้นี้");
    if (follow && d.session.blockedUserIds.includes(userId)) throw new Error("ปลดบล็อกก่อนจึงติดตามได้");
    const sf = ensureStorefront(userId);
    sf.followerIds = sf.followerIds.filter((x) => x !== ME_ID);
    if (follow) sf.followerIds.push(ME_ID);
    commit();
  },
  listMyFollowers: () => {
    const d = load();
    const ids = storefrontOf(ME_ID).followerIds;
    return ok(
      visible(
        d.users.filter((u) => ids.includes(u.id)),
        (u) => u.id,
      ),
    );
  },
  listFollowing: () => {
    const d = load();
    const ids = d.storefronts.filter((s) => s.followerIds.includes(ME_ID)).map((s) => s.userId);
    return ok(
      visible(
        d.users.filter((u) => ids.includes(u.id)),
        (u) => u.id,
      ),
    );
  },
  listProfileReviews: (userId) => ok(profileReviewsOf(userId)),
  async submitProfileReview(userId, input) {
    assertCan("request");
    const d = load();
    if (userId === ME_ID) throw new Error("รีวิวตัวเองไม่ได้");
    // B-127: รีวิวโปรไฟล์ได้เฉพาะคนที่เคยมีงานหรือคุยซื้อขายกัน (เดิมใครก็ให้ดาวได้ แล้วนับรวมในดาวร้าน)
    if (!workedTogether(ME_ID, userId)) throw new Error("รีวิวได้เฉพาะคนที่เคยซื้อขายหรือทำงานด้วยกัน");
    const rating = Math.round(input.rating);
    if (!(rating >= 1 && rating <= 5)) throw new Error("เลือกดาว 1–5 ดวง");
    const comment = input.comment.trim();
    if (comment.length < 4) throw new Error("เขียนรีวิวอย่างน้อย 4 ตัวอักษร");
    if (comment.length > 300) throw new Error("รีวิวยาวได้ไม่เกิน 300 ตัวอักษร");
    guard("รีวิวโปรไฟล์", [comment], { what: "ส่งรีวิว" });
    const review: ProfileReview = {
      id: uid("pr"),
      toId: userId,
      fromId: ME_ID,
      rating,
      comment,
      tags: input.tags.slice(0, 4),
      at: nowIso(),
      source: "profile",
      verified: workedTogether(ME_ID, userId),
    };
    // คนละ 1 รีวิวต่อโปรไฟล์ เขียนใหม่ = แก้ของเดิม
    d.profileReviews = [review, ...d.profileReviews.filter((r) => !(r.toId === userId && r.fromId === ME_ID))];
    commit();
  },
  async demoSellerPostNew(userId) {
    const d = load();
    if (userId === ME_ID) throw new Error("ใช้กับร้านของคนอื่น");
    const items = buildMarketItems({ sellerId: userId });
    const main = items[0]?.category ?? "other";
    const pick = (DEMO_NEW_ITEMS[main] ?? DEMO_NEW_ITEMS.other)[0];
    const sf = storefrontOf(userId);
    const l: Listing = {
      id: uid("l"),
      sellerId: userId,
      title: pick.title,
      price: pick.price,
      condition: "new",
      category: pick.category,
      description: "ของใหม่ล่าสุดของร้านนี้ (ตัวอย่าง)",
      pickupPointId: d.users.find((u) => u.id === userId) ? "pp-library" : "pp-lecture",
      tone: pick.tone,
      createdAt: nowIso(),
      status: "available",
      soldCount: 0,
      art: pick.art,
      isExample: true,
    };
    d.listings.unshift(l);
    notifyFollowers(userId, l.title, `/market/${l.id}`);
    sf.updatedAt = nowIso();
    commit();
    return l.id;
  },

  /* ---------------- activities ---------------- */
  listActivities: (category = "all") =>
    ok(
      visible(load().activities, (a) => a.hostId)
        .filter((a) => category === "all" || a.category === category)
        .sort((a, b) => a.startAt.localeCompare(b.startAt)),
    ),
  getActivity: (id) => ok(load().activities.find((a) => a.id === id) ?? null),
  async createActivity(input) {
    assertCan("request");
    guard("กิจกรรม", [input.title, input.description, input.place, input.prize ?? "", input.subject ?? "", input.bring ?? ""]);
    if (input.link && !/^https?:\/\//i.test(input.link)) throw new Error("ลิงก์ต้องขึ้นต้นด้วย http:// หรือ https://");
    if (!(new Date(input.startAt).getTime() > Date.now())) throw new Error("วันเวลาเริ่มผ่านไปแล้ว เลือกใหม่");
    const a = { id: uid("a"), hostId: ME_ID, participantIds: [ME_ID], isExample: true as const, ...input };
    load().activities.unshift(a);
    ensureActivityGroup(a);
    commit();
    return clone(a);
  },
  async joinActivity(id) {
    const a = load().activities.find((x) => x.id === id);
    if (!a) throw new Error("ไม่พบกิจกรรม");
    const already = a.participantIds.includes(ME_ID);
    if (!already) {
      if (a.deadline && new Date(a.deadline).getTime() < Date.now()) throw new Error("ปิดรับสมัครกิจกรรมนี้แล้ว");
      if (new Date(a.startAt).getTime() < Date.now()) throw new Error("กิจกรรมนี้เริ่มไปแล้ว");
      if (a.participantIds.length >= a.capacity) throw new Error("กิจกรรมนี้เต็มแล้ว");
    }
    if (!already) a.participantIds.push(ME_ID);
    const threadId = ensureActivityGroup(a);
    if (!already) systemMessage(threadId, `${userName(ME_ID)} เข้าร่วมกลุ่มแล้ว · ตอนนี้มี ${new Set([a.hostId, ...a.participantIds]).size} คน`);
    commit();
    return threadId;
  },
  async leaveActivity(id) {
    const d = load();
    const a = d.activities.find((x) => x.id === id);
    if (a) {
      const was = a.participantIds.includes(ME_ID);
      a.participantIds = a.participantIds.filter((p) => p !== ME_ID);
      const th = d.threads.find((x) => x.activityId === a.id);
      if (th && was && a.hostId !== ME_ID) {
        systemMessage(th.id, `${userName(ME_ID)} ออกจากกลุ่มแล้ว`);
        th.participantIds = th.participantIds.filter((p) => p !== ME_ID);
      }
    }
    commit();
  },
  async cancelActivity(id) {
    const d = load();
    const a = d.activities.find((x) => x.id === id);
    if (!a) throw new Error("ไม่พบกิจกรรมนี้");
    if (a.hostId !== ME_ID) throw new Error("ยกเลิกได้เฉพาะคนจัดกิจกรรม");
    d.activities = d.activities.filter((x) => x.id !== id);
    d.threads = d.threads.filter((x) => x.activityId !== id);
    commit();
  },
  async updateActivity(id, input) {
    const a = load().activities.find((x) => x.id === id);
    if (!a) throw new Error("ไม่พบกิจกรรมนี้");
    if (a.hostId !== ME_ID) throw new Error("แก้ไขได้เฉพาะคนจัดกิจกรรม");
    if (new Date(a.startAt).getTime() < Date.now()) throw new Error("กิจกรรมเริ่มไปแล้ว แก้ไขไม่ได้");
    guard("กิจกรรม", [input.title, input.description, input.place, input.prize ?? "", input.subject ?? "", input.bring ?? ""]);
    if (input.link && !/^https?:\/\//i.test(input.link)) throw new Error("ลิงก์ต้องขึ้นต้นด้วย http:// หรือ https://");
    if (!(new Date(input.startAt).getTime() > Date.now())) throw new Error("วันเวลาเริ่มผ่านไปแล้ว เลือกใหม่");
    const joined = new Set([a.hostId, ...a.participantIds]).size;
    if (input.capacity < joined) throw new Error(`มีคนเข้าร่วมแล้ว ${joined} คน ตั้งจำนวนคนต่ำกว่านี้ไม่ได้`);
    const changed = a.startAt !== input.startAt || a.place !== input.place;
    Object.assign(a, { ...input, category: a.category });
    if (changed) {
      const t = load().threads.find((x) => x.activityId === a.id);
      if (t) systemMessage(t.id, `คนจัดเปลี่ยนวันเวลาหรือสถานที่ของ “${a.title}” · ตรวจรายละเอียดอีกครั้ง`);
    }
    commit();
  },
  async getActivityChat(id) {
    const a = load().activities.find((x) => x.id === id);
    if (!a || (a.hostId !== ME_ID && !a.participantIds.includes(ME_ID))) return null;
    const had = load().threads.some((x) => x.activityId === a.id);
    const threadId = ensureActivityGroup(a);
    if (!had) commit();
    return threadId;
  },

  /* ---------------- lost & found ---------------- */
  listLostFound: (type) =>
    ok(
      visible(load().lostFound, (p) => p.posterId)
        .filter((p) => !type || p.type === type)
        .sort((a, b) => Number(a.status === "resolved") - Number(b.status === "resolved") || b.at.localeCompare(a.at)),
    ),
  getLostFound: (id) => ok(visible(load().lostFound, (p) => p.posterId).find((p) => p.id === id) ?? null),
  async createLostFound(input) {
    assertCan("request");
    guard("Lost & Found", [input.title, input.description, input.place]);
    const p = { id: uid("lf"), at: nowIso(), posterId: ME_ID, status: "open" as const, isExample: true as const, ...input };
    load().lostFound.unshift(p);
    commit();
    return clone(p);
  },
  async resolveLostFound(id) {
    const p = load().lostFound.find((x) => x.id === id);
    if (p) p.status = "resolved";
    commit();
  },
  async deleteLostFound(id) {
    const d = load();
    const p = d.lostFound.find((x) => x.id === id);
    if (!p) throw new Error("ไม่พบประกาศนี้");
    if (p.posterId !== ME_ID) throw new Error("ลบได้เฉพาะประกาศของคุณ");
    d.lostFound = d.lostFound.filter((x) => x.id !== id);
    commit();
  },
  async updateLostFound(id, input) {
    const p = load().lostFound.find((x) => x.id === id);
    if (!p) throw new Error("ไม่พบประกาศนี้");
    if (p.posterId !== ME_ID) throw new Error("แก้ไขได้เฉพาะประกาศของคุณ");
    if (p.status !== "open") throw new Error("ประกาศนี้ปิดแล้ว แก้ไขไม่ได้");
    guard("Lost & Found", [input.title, input.description, input.place]);
    Object.assign(p, { ...input, type: p.type });
    commit();
  },

  /* ---------------- chat ---------------- */
  listThreads: () => {
    const d = load();
    const blocked = new Set(d.session.blockedUserIds);
    const pinned = d.session.pinnedThreadIds;
    const last = lastSenders();
    return ok(
      d.threads
        // แชทกลุ่ม: ออกจากกลุ่มแล้วไม่เห็น (B-75) · บล็อกสมาชิกคนเดียวไม่ทำให้ทั้งกลุ่มหาย (B-76)
        .filter((t) => (isGroupThread(t) ? t.participantIds.includes(ME_ID) : !t.participantIds.some((p) => blocked.has(p))))
        .map((t) => ({ ...t, pinned: pinned.includes(t.id), awaitingReply: Boolean(last.get(t.id) && last.get(t.id) !== ME_ID) }))
        .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.lastAt.localeCompare(a.lastAt)),
    );
  },
  getThread: (id) => {
    const d = load();
    const t = d.threads.find((x) => x.id === id);
    const last = t ? lastSenders().get(t.id) : undefined;
    return ok(t ? { ...t, pinned: d.session.pinnedThreadIds.includes(t.id), awaitingReply: Boolean(last && last !== ME_ID) } : null);
  },
  listMessages: (threadId) => ok(load().messages.filter((m) => m.threadId === threadId)),
  async sendMessage(threadId, text) {
    const d = load();
    const body = text.trim();
    if (!body) return;
    guard("แชท", [body], { allowContact: true, what: "ส่งข้อความ" });
    const th = d.threads.find((t) => t.id === threadId);
    if (th && isGroupThread(th) && !th.participantIds.includes(ME_ID)) throw new Error("คุณออกจากกลุ่มนี้แล้ว — เข้าร่วมใหม่เพื่อคุยต่อ");
    d.messages.push({ id: uid("msg"), threadId, senderId: ME_ID, text: body, at: nowIso() });
    if (th) {
      th.lastMessage = body;
      th.lastAt = nowIso();
    }
    commit();
  },
  async markThreadRead(threadId) {
    const th = load().threads.find((t) => t.id === threadId);
    if (th && th.unread) {
      th.unread = 0;
      commit();
    }
  },
  async setThreadPinned(threadId, pinned) {
    const s = load().session;
    const rest = s.pinnedThreadIds.filter((x) => x !== threadId);
    if (pinned && rest.length >= MAX_PINNED) throw new Error(`ปักหมุดได้สูงสุด ${MAX_PINNED} แชท — เลิกปักหมุดแชทอื่นก่อน`);
    s.pinnedThreadIds = pinned ? [threadId, ...rest] : rest;
    commit();
  },
  async setNickname(userId, nickname) {
    const s = load().session;
    const name = nickname.trim().replace(/\s+/g, " ");
    if (!name) {
      delete s.nicknames[userId];
      commit();
      return;
    }
    if (name.length > 20) throw new Error("ชื่อเล่นยาวได้ไม่เกิน 20 ตัวอักษร");
    guard("ชื่อเล่นในแชท", [name], { what: "ตั้งชื่อเล่น" });
    s.nicknames[userId] = name;
    commit();
  },
  async sendVoiceMessage(threadId, voice) {
    const d = load();
    const th = d.threads.find((t) => t.id === threadId);
    if (!th) throw new Error("ไม่พบห้องแชทนี้");
    const sec = Math.max(1, Math.min(MAX_VOICE_SEC, Math.round(voice.durationSec)));
    d.messages.push({ id: uid("msg"), threadId, senderId: ME_ID, text: "", at: nowIso(), voice: { durationSec: sec, src: voice.src } });
    th.lastMessage = `ข้อความเสียง ${voiceLength(sec)}`;
    th.lastAt = nowIso();
    commit();
  },
  async sendPhotoMessage(threadId, photo) {
    const d = load();
    const th = d.threads.find((t) => t.id === threadId);
    if (!th) throw new Error("ไม่พบห้องแชทนี้");
    if (!photo.startsWith("data:image/")) throw new Error("ไฟล์ไม่ถูกต้อง");
    d.messages.push({ id: uid("msg"), threadId, senderId: ME_ID, text: "", at: nowIso(), photo });
    th.lastMessage = "ส่งรูปภาพ";
    th.lastAt = nowIso();
    commit();
  },
  async openThread({ listingId, lostFoundId, userId, title }) {
    const d = load();
    if (d.session.blockedUserIds.includes(userId)) throw new Error("คุยกับผู้ใช้นี้ไม่ได้");
    const existing = d.threads.find((t) => (listingId ? t.listingId === listingId : t.title === title) && t.participantIds.includes(userId));
    if (existing) return existing.id;
    const id = uid("th");
    d.threads.unshift({ id, listingId, title, participantIds: [ME_ID, userId], lastMessage: "เริ่มคุยกันได้เลย", lastAt: nowIso(), unread: 0 });
    d.messages.push({
      id: uid("msg"),
      threadId: id,
      senderId: "system",
      text: lostFoundId ? "ห้ามโอนเงินหรือส่งของมีค่าผ่านคนรับงาน นัดคืนที่จุดนัดรับเท่านั้น" : listingId ? "นัดรับที่จุดนัดรับ · ห้ามซื้อขายสินค้าต้องห้าม" : "ตกลงงานและจ่ายเงินผ่านแอปเท่านั้น · ห้ามขอเบอร์หรือโอนเงินนอกแอป",
      at: nowIso(),
    });
    commit();
    return id;
  },

  /* ---------------- จ้างฟรีแลนซ์ ---------------- */
  listGigs: (opts = {}) => {
    const q = opts.query?.trim().toLowerCase();
    const list = visible(load().gigs, (g) => g.ownerId)
      .filter((g) => opts.includePaused || g.status !== "paused")
      .filter((g) => !opts.category || opts.category === "all" || g.category === opts.category)
      .filter((g) => !opts.ownerId || g.ownerId === opts.ownerId)
      .filter((g) => !q || matchesQuery(gigSearchText(g), q))
      .map(withGigRating)
      .sort((a, b) => b.ordersDone * b.rating - a.ordersDone * a.rating);
    return ok(list);
  },
  getGig: (id) => {
    const g = load().gigs.find((x) => x.id === id);
    return ok(g ? withGigRating(g) : null);
  },
  async openGigThread(gigId, opener) {
    assertCan("request");
    const d = load();
    const g = gig(gigId);
    if (g.ownerId === ME_ID) throw new Error("นี่คือบริการของคุณเอง");
    const existing = d.threads.find((t) => t.gigId === gigId && !t.taskId && t.participantIds.includes(ME_ID));
    if (existing) return existing.id;
    const id = uid("th");
    d.threads.unshift({ id, gigId, title: g.title, participantIds: [ME_ID, g.ownerId], lastMessage: "", lastAt: nowIso(), unread: 0 });
    pushMessage(id, "system", GIG_ROOM_NOTE);
    if (opener?.trim()) {
      guard("แชท", [opener], { allowContact: true, what: "ส่งข้อความ" });
      pushMessage(id, ME_ID, opener.trim());
    }
    pushMessage(id, g.ownerId, "สวัสดีครับ เล่ารายละเอียดงานที่อยากได้มาได้เลย เช่น อยากได้อะไร มีตัวอย่างไหม ใช้เมื่อไร เดี๋ยวประเมินแล้วส่งใบเสนอราคาให้ครับ", undefined, true);
    commit();
    return id;
  },
  async requestQuote(gigId, input) {
    assertCan("request");
    const d = load();
    const g = gig(gigId);
    if (g.ownerId === ME_ID) throw new Error("นี่คือบริการของคุณเอง");
    const answers = (input.answers ?? []).filter((x) => x.a.trim());
    const detail = input.detail.trim();
    if (detail.length < 10 && answers.length < 2) throw new Error("เล่ารายละเอียดงานอย่างน้อย 10 ตัวอักษร (หรือตอบคำถามด้านบน 2 ข้อ) ฟรีแลนซ์จะได้ประเมินราคาได้");
    if (!(input.dueDays >= 1 && input.dueDays <= 60)) throw new Error("อยากได้ภายใน 1–60 วัน");
    const budget = input.budget ? Math.round(input.budget) : undefined;
    if (budget !== undefined && !(budget >= 1 && budget <= 100000)) throw new Error("งบที่มี ฿1–100,000");
    const mode = g.mode === "both" ? input.mode : g.mode;
    const place = mode === "onsite" ? input.place?.trim() || undefined : undefined;
    guard("คำขอใบเสนอราคา", [detail, place, ...answers.map((x) => x.a)], { what: "ส่งคำขอ" });
    let th = d.threads.find((t) => t.gigId === gigId && !t.taskId && t.participantIds.includes(ME_ID));
    if (!th) {
      th = { id: uid("th"), gigId, title: g.title, participantIds: [ME_ID, g.ownerId], lastMessage: "", lastAt: nowIso(), unread: 0 };
      d.threads.unshift(th);
      pushMessage(th.id, "system", GIG_ROOM_NOTE);
    }
    const r: QuoteRequest = {
      id: uid("qr"),
      threadId: th.id,
      gigId,
      buyerId: ME_ID,
      sellerId: g.ownerId,
      answers: answers.length ? answers : undefined,
      detail,
      dueDays: Math.round(input.dueDays),
      budget,
      mode,
      place,
      createdAt: nowIso(),
    };
    d.quoteRequests.push(r);
    pushQuoteRequestMessage(r, false);
    // DEMO: ฟรีแลนซ์ตอบรับ แล้วจะส่งใบเสนอราคาตามมา (กดปุ่มจำลองในแชท)
    pushMessage(th.id, g.ownerId, `ได้รับรายละเอียดแล้วครับ ขอประเมินสักครู่ เดี๋ยวส่งใบเสนอราคาให้ภายใน ~${g.responseHours} ชม.`, undefined, true);
    commit();
    return th.id;
  },
  listQuoteRequests: (threadId) => ok(load().quoteRequests.filter((r) => r.threadId === threadId)),
  listQuotes: (threadId) => ok(load().quotes.filter((q) => q.threadId === threadId)),
  async sendQuote(threadId, input) {
    const d = load();
    const th = d.threads.find((t) => t.id === threadId);
    if (!th?.gigId) throw new Error("ส่งใบเสนอราคาได้เฉพาะห้องสอบถามบริการ");
    const g = gig(th.gigId);
    if (g.ownerId !== ME_ID) throw new Error("ส่งใบเสนอราคาได้เฉพาะเจ้าของบริการ");
    const price = Math.round(input.price);
    if (!(price >= 50 && price <= 100000)) throw new Error("ราคาต้องอยู่ระหว่าง ฿50–100,000");
    // ไม่ต่ำกว่าราคาเริ่มต้นที่ประกาศไว้ (D-094) — ไม่มีเพดาน
    if (price < g.minPrice) throw new Error(`ราคาต้องไม่ต่ำกว่าราคาเริ่มต้นของบริการ ${thb(g.minPrice)}`);
    if (!(input.days >= 1 && input.days <= 60)) throw new Error("ระยะเวลาส่งงาน 1–60 วัน");
    const meetAt = input.meetAt ? new Date(input.meetAt) : null;
    const meetPlace = input.meetPlace?.trim() || undefined;
    if (g.mode === "onsite" && (!meetAt || !meetPlace)) throw new Error("งานนัดเจอ: ใส่วันเวลาและสถานที่นัดในใบเสนอราคา");
    if (meetAt && (Number.isNaN(meetAt.getTime()) || meetAt.getTime() < Date.now())) throw new Error("วันเวลานัดต้องเป็นเวลาข้างหน้า");
    guard("ใบเสนอราคา", [input.title, input.scope, meetPlace], { what: "ส่งใบเสนอราคา" });
    d.quotes.forEach((q) => {
      if (q.threadId === threadId && q.status === "active") q.status = "superseded";
    });
    const buyerId = th.participantIds.find((x) => x !== ME_ID) ?? "";
    const q: Quote = {
      id: uid("q"),
      threadId,
      gigId: g.id,
      sellerId: ME_ID,
      buyerId,
      title: input.title.trim() || g.title,
      scope: input.scope.trim(),
      price,
      days: input.days,
      revisions: Math.max(0, Math.round(input.revisions)),
      milestones: input.milestones && input.milestones.length > 1 ? input.milestones : undefined,
      status: "active",
      createdAt: nowIso(),
      ...(meetAt ? { meetAt: meetAt.toISOString(), meetPlace } : {}),
    };
    d.quotes.push(q);
    pushQuoteMessage(q, false);
    commit();
    return q.id;
  },
  async demoSellerQuote(threadId) {
    const d = load();
    const th = d.threads.find((t) => t.id === threadId);
    if (!th?.gigId) throw new Error("ห้องนี้ไม่ใช่ห้องสอบถามบริการ");
    const g = gig(th.gigId);
    // ฟรีแลนซ์ประเมินจากคำขอล่าสุด: ไม่ต่ำกว่าราคาเริ่มต้น · ถ้าเพิ่งโดนปฏิเสธว่าแพง/เวลาไม่ได้ → ปรับให้ (D-094)
    const req = d.quoteRequests.filter((r) => r.threadId === threadId).at(-1);
    const last = d.quotes.filter((q) => q.threadId === threadId).at(-1);
    const round50 = (n: number) => Math.round(n / 50) * 50;
    let price = Math.max(g.minPrice, round50(req?.budget ? req.budget * 1.1 : g.minPrice * 1.4));
    let days = req?.dueDays ?? g.days;
    if (last?.status === "declined") {
      price = last.declineReason?.startsWith("แพงไป") ? Math.max(g.minPrice, round50(last.price * 0.85)) : last.price;
      days = last.declineReason?.startsWith("ระยะเวลาไม่ได้") ? Math.max(1, last.days - 2) : last.days;
    }
    d.quotes.forEach((q) => {
      if (q.threadId === threadId && q.status === "active") q.status = "superseded";
    });
    const onsite = g.mode === "onsite" || req?.mode === "onsite";
    const q: Quote = {
      id: uid("q"),
      threadId,
      gigId: g.id,
      sellerId: g.ownerId,
      buyerId: ME_ID,
      title: g.title,
      scope: g.includes.join(" · "),
      price,
      days,
      revisions: 0,
      milestones: price >= MILESTONE_FROM ? MILESTONE_PRESETS[2].plan : undefined,
      status: "active",
      createdAt: nowIso(),
      ...(onsite ? { meetAt: demoMeetAt(), meetPlace: req?.place ?? g.area?.split(" หรือ ")[0] ?? "จุดนัดรับในมอ" } : {}),
    };
    d.quotes.push(q);
    pushQuoteMessage(q, true);
    notify("ใบเสนอราคาใหม่", `${userName(g.ownerId)} เสนอ ${thb(q.price)} · ${g.title} — กดรับหรือปฏิเสธในแชท`, `/chat/${threadId}`);
    commit();
    return q.id;
  },
  async acceptQuote(quoteId) {
    assertCan("request");
    const d = load();
    const q = d.quotes.find((x) => x.id === quoteId);
    if (!q) throw new Error("ไม่พบใบเสนอราคานี้");
    if (q.buyerId !== ME_ID) throw new Error("ยอมรับได้เฉพาะใบเสนอราคาที่ส่งถึงคุณ");
    if (q.status !== "active") throw new Error("ใบเสนอราคานี้ใช้ไม่ได้แล้ว");
    const t = createOnlineTask({
      title: q.title,
      brief: briefWithRequest(q),
      price: q.price,
      days: q.days,
      revisions: q.revisions,
      sellerId: q.sellerId,
      buyerId: ME_ID,
      itemName: `${q.title} · ตามใบเสนอราคา`,
      gigId: q.gigId,
      quoteId: q.id,
      threadId: q.threadId,
      ...meetFields(
        q,
        load().gigs.find((g) => g.id === q.gigId),
      ),
      milestones: q.milestones,
    });
    q.status = "accepted";
    q.taskId = t.id;
    pushMessage(q.threadId, "system", `ยอมรับใบเสนอราคา ${thb(q.price)} แล้ว · ชำระ (DEMO) เพื่อให้ฟรีแลนซ์เริ่มงาน ระบบถือเงินไว้จนคุณกด “อนุมัติงาน”`);
    commit();
    return clone(t);
  },
  async declineQuote(quoteId, reason) {
    const d = load();
    const q = d.quotes.find((x) => x.id === quoteId);
    if (!q || q.status !== "active") return;
    const why = reason?.trim().slice(0, 120) || undefined;
    if (why) guard("เหตุผลที่ปฏิเสธ", [why], { what: "ปฏิเสธใบเสนอราคา" });
    q.status = "declined";
    q.declineReason = why;
    pushMessage(q.threadId, "system", `ผู้จ้างปฏิเสธใบเสนอราคา ${thb(q.price)}${why ? ` · เหตุผล: ${why}` : ""} · ฟรีแลนซ์ส่งใบใหม่ได้`);
    commit();
  },
  async deliverWork(taskId, input) {
    const t = task(taskId);
    if (t.antId !== ME_ID || t.kind !== "freelance" || !t.freelance) throw new Error("ส่งงานได้เฉพาะงานฟรีแลนซ์ที่คุณรับไว้");
    if (t.status === "paid") setStatus(t, "in_progress");
    if (t.status !== "in_progress") throw new Error("ส่งงานได้หลังผู้จ้างชำระเงินแล้ว");
    const note = input.note.trim();
    const link = input.link?.trim();
    if (!note) throw new Error("เขียนสรุปสิ่งที่ส่งสั้น ๆ ก่อน");
    guard("ส่งงานฟรีแลนซ์", [note, link], { allowContact: true, what: "ส่งงาน" });
    const cur = currentMilestone(t);
    if (cur) cur.m.status = "delivered";
    t.freelance.deliveries.push({ note: cur ? `งวดที่ ${cur.i + 1} “${cur.m.title}”: ${note}` : note, ...(link ? { link } : {}), at: nowIso() });
    setStatus(t, "delivered");
    systemMessage(t.threadId, "ฟรีแลนซ์ส่งงานแล้ว · ผู้จ้างดูงานแล้วกด “อนุมัติงาน” หรือ “ขอแก้”");
    commit();
  },
  async requestRevision(taskId, note) {
    const t = task(taskId);
    if (t.requesterId !== ME_ID || t.kind !== "freelance" || !t.freelance) throw new Error("ขอแก้ได้เฉพาะงานที่คุณจ้าง");
    if (t.status !== "delivered") throw new Error("ขอแก้ได้หลังฟรีแลนซ์ส่งงานแล้ว");
    const body = note.trim();
    if (body.length < 5) throw new Error("บอกสิ่งที่อยากให้แก้อย่างน้อย 5 ตัวอักษร");
    guard("ขอแก้งาน", [body], { what: "ขอแก้" });
    // ขอแก้ได้ไม่จำกัดครั้ง (D-086) — ไม่หักสิทธิ์
    t.freelance.revisionNotes.push({ note: body, at: nowIso() });
    const cur = currentMilestone(t);
    if (cur) cur.m.status = "todo";
    setStatus(t, "in_progress");
    systemMessage(t.threadId, `ผู้จ้างขอแก้ (ครั้งที่ ${t.freelance.revisionNotes.length}): ${body}`);
    commit();
  },

  /* ---------------- ฝั่งฟรีแลนซ์: บริการของฉัน ---------------- */
  async createGig(input) {
    assertCan("run");
    const v = validGig(input);
    const g: Gig = { id: uid("g"), ownerId: ME_ID, ...v, reviews: [], rating: 0, ordersDone: 0, responseHours: 2, createdAt: nowIso(), status: "active" };
    load().gigs.unshift(g);
    commit();
    return clone(g);
  },
  async updateGig(id, input) {
    const g = myGig(id);
    Object.assign(g, validGig(input));
    commit();
  },
  async setGigStatus(id, status) {
    myGig(id).status = status;
    commit();
  },
  listMyOutgoing: () => {
    const d = load();
    const quotes = d.quotes
      .filter((q) => q.sellerId === ME_ID && q.status === "active")
      .map((q) => {
        const gig = d.gigs.find((g) => g.id === q.gigId);
        return {
          kind: "quote" as const,
          id: q.id,
          title: q.title,
          price: q.price,
          days: q.days,
          at: q.createdAt,
          href: `/chat/${q.threadId}`,
          customerId: q.buyerId,
          emoji: gig ? SKILL_EMOJI[gig.category] : "💼",
        };
      });
    const proposals = d.proposals
      .filter((p) => p.freelancerId === ME_ID && p.status === "active")
      .flatMap((p) => {
        const job = d.jobPosts.find((j) => j.id === p.jobId);
        return job && job.status === "open"
          ? [
              {
                kind: "proposal" as const,
                id: p.id,
                title: job.title,
                price: p.price,
                days: p.days,
                at: p.createdAt,
                href: `/freelance/jobs/${job.id}`,
                jobId: job.id,
                customerId: job.requesterId,
                emoji: SKILL_EMOJI[job.category],
              },
            ]
          : [];
      });
    const bids = d.tasks.flatMap((t) =>
      t.status === "open" && !t.antId
        ? (t.bids ?? [])
            .filter((b) => b.antId === ME_ID && b.status === "active")
            .map((b) => ({ kind: "bid" as const, id: b.id, title: t.title, price: b.fee, days: 0, at: b.at, href: `/ant/jobs/${t.id}`, jobId: t.id, customerId: t.requesterId, emoji: taskEmoji(t) }))
        : [],
    );
    return ok([...quotes, ...proposals, ...bids].sort((a, b) => b.at.localeCompare(a.at)));
  },
  async withdrawProposal(id) {
    const p = load().proposals.find((x) => x.id === id);
    if (!p || p.freelancerId !== ME_ID) throw new Error("ไม่พบข้อเสนอของคุณ");
    if (p.status !== "active") throw new Error("ข้อเสนอนี้ปิดไปแล้ว");
    p.status = "closed";
    commit();
  },
  async demoCustomerInquiry(gigId) {
    const d = load();
    const g = myGig(gigId);
    const customer = d.session.blockedUserIds.includes("u-jane") ? "u-art" : "u-jane";
    const existing = d.threads.find((t) => t.gigId === gigId && !t.taskId && t.participantIds.includes(customer));
    if (existing) return existing.id;
    const id = uid("th");
    d.threads.unshift({ id, gigId, title: g.title, participantIds: [customer, ME_ID], lastMessage: "", lastAt: nowIso(), unread: 0 });
    pushMessage(id, "system", "ห้องสอบถามบริการ · ตกลงราคาด้วยใบเสนอราคาในแชทเท่านั้น ห้ามโอนเงินนอกแอป");
    // DEMO: ลูกค้าส่งคำขอใบเสนอราคาพร้อมรายละเอียด (D-094)
    const r: QuoteRequest = {
      id: uid("qr"),
      threadId: id,
      gigId,
      buyerId: customer,
      sellerId: ME_ID,
      detail: `อยากได้งานแบบ “${g.title}” สำหรับร้านค่ะ มีข้อมูลและรูปให้ครบแล้ว`,
      dueDays: g.days + 2,
      budget: Math.round((g.minPrice * 1.2) / 50) * 50,
      mode: g.mode === "onsite" ? "onsite" : "online",
      place: g.mode === "onsite" ? g.area?.split(" หรือ ")[0] : undefined,
      createdAt: nowIso(),
    };
    d.quoteRequests.push(r);
    pushQuoteRequestMessage(r, true);
    notify("มีลูกค้าทักถามบริการ", `${userName(customer)} สนใจ “${g.title}” — ตอบแล้วส่งใบเสนอราคาได้เลย`, `/chat/${id}`, "chat");
    commit();
    return id;
  },
  async demoBuyerAcceptQuote(quoteId) {
    const d = load();
    const q = d.quotes.find((x) => x.id === quoteId);
    if (!q || q.status !== "active") throw new Error("ใบเสนอราคานี้ใช้ไม่ได้แล้ว");
    if (q.sellerId !== ME_ID) throw new Error("ใช้กับใบเสนอราคาที่คุณส่งเท่านั้น");
    const g = q.gigId ? d.gigs.find((x) => x.id === q.gigId) : undefined;
    const t = createOnlineTask({
      title: q.title,
      brief: q.scope,
      price: q.price,
      days: q.days,
      revisions: q.revisions,
      sellerId: ME_ID,
      buyerId: q.buyerId,
      itemName: `${q.title} · ตามใบเสนอราคา`,
      gigId: q.gigId,
      quoteId: q.id,
      threadId: q.threadId,
      ...meetFields(q, g),
      milestones: q.milestones,
    });
    q.status = "accepted";
    q.taskId = t.id;
    pushMessage(q.threadId, "system", `${userName(q.buyerId)} ยอมรับใบเสนอราคา ${thb(q.price)} แล้ว`);
    markPaid(t);
    commit();
    return t.id;
  },

  /* ---------------- โพสต์งานหาฟรีแลนซ์ ---------------- */
  async createJobPost(input) {
    assertCan("request");
    const d = load();
    const { title, detail, answers, meetAt, customType, references } = jobPostFields(input);
    const fixedPrice = fixedPriceOf(input);
    const post: JobPost = {
      id: uid("jp"),
      requesterId: ME_ID,
      category: input.category,
      customType: customType || undefined,
      mode: input.mode,
      meetAt: meetAt?.toISOString(),
      place: input.mode === "onsite" ? input.place?.trim() : undefined,
      title,
      detail,
      references,
      answers: answers.length ? answers : undefined,
      budgetRange: fixedPrice ? "unsure" : input.budgetRange,
      fixedPrice,
      dueDays: Math.round(input.dueDays),
      status: "open",
      createdAt: nowIso(),
      expiresAt: minutesFromNow(60 * 24 * 7),
    };
    d.jobPosts.unshift(post);
    // DEMO: ฟรีแลนซ์ในหมวดเดียวกันส่งข้อเสนอเข้ามาทันที (สูงสุด 3 ราย) · โพสต์ตั้งราคาเดียว: 2 คนแรกขอรับงานตามราคา คนที่ 3 เสนอราคาเอง (D-093)
    const owners = [...new Set(d.gigs.filter((g) => g.category === post.category && g.ownerId !== ME_ID && g.status !== "paused").map((g) => g.ownerId))].slice(0, 3);
    owners.forEach((ownerId, i) => {
      const g = d.gigs.find((x) => x.ownerId === ownerId && x.category === post.category);
      // ฟรีแลนซ์ประเมินราคาเอง: อิงราคาเริ่มต้นของตัวเอง ถ้าผู้จ้างให้ช่วงงบมาก็ปรับให้อยู่ในช่วง
      const range = budgetOf(post.budgetRange);
      const quick = Boolean(post.fixedPrice) && i < 2;
      let base = g ? Math.max(g.minPrice, g.minPrice * 1.4) : 1000;
      if (post.fixedPrice) base = Math.max(base, post.fixedPrice * 1.1);
      else if (range.max) base = Math.min(Math.max(base, range.min), range.max);
      const price = quick && post.fixedPrice ? post.fixedPrice : Math.max(100, Math.round((base * [0.9, 1, 1.15][i]) / 50) * 50);
      d.proposals.push({
        id: uid("pp"),
        jobId: post.id,
        freelancerId: ownerId,
        price,
        days: quick ? post.dueDays : Math.max(1, post.dueDays - 1 + i),
        revisions: 0,
        scope: quick ? [QUICK_SCOPE] : g?.includes.length ? g.includes : ["ตามรายละเอียดในโพสต์"],
        milestones: !quick && price >= MILESTONE_FROM ? MILESTONE_PRESETS[2].plan : undefined,
        message: quick ? quickMessage(post.dueDays) : PROPOSAL_LINES[i % PROPOSAL_LINES.length],
        gigId: g?.id,
        quick: quick || undefined,
        status: "active",
        createdAt: nowIso(),
      });
    });
    notify(
      owners.length ? `มีข้อเสนอเข้ามา ${owners.length} ราย` : "โพสต์งานแล้ว",
      owners.length ? `“${title}” — เปรียบเทียบราคาและผลงานแล้วเลือกได้เลย` : `“${title}” รอฟรีแลนซ์ส่งข้อเสนอ`,
      `/freelance/jobs/${post.id}`,
    );
    commit();
    return clone(post);
  },
  async updateJobPost(id, input) {
    const d = load();
    const post = d.jobPosts.find((x) => x.id === id);
    if (!post || post.requesterId !== ME_ID) throw new Error("แก้ไขได้เฉพาะโพสต์ของคุณ");
    if (post.status !== "open") throw new Error("โพสต์นี้จ้างแล้วหรือปิดแล้ว แก้ไขไม่ได้");
    const { title, detail, answers, meetAt, customType, references } = jobPostFields(input);
    const fixedPrice = fixedPriceOf(input);
    Object.assign(post, {
      category: input.category,
      customType: customType || undefined,
      mode: input.mode,
      meetAt: meetAt?.toISOString(),
      place: input.mode === "onsite" ? input.place?.trim() : undefined,
      title,
      detail,
      references,
      answers: answers.length ? answers : undefined,
      budgetRange: fixedPrice ? "unsure" : input.budgetRange,
      fixedPrice,
      dueDays: Math.round(input.dueDays),
      editedAt: nowIso(),
    });
    // ข้อเสนอเดิมอิงรายละเอียดเก่า → ปิดทั้งหมด ฟรีแลนซ์ต้องเสนอใหม่ (กันคนที่เห็นแล้วกำลังรับงานโดนเปลี่ยนเงื่อนไข · D-071)
    d.proposals.forEach((x) => {
      if (x.jobId === id && x.status === "active") x.status = "closed";
    });
    commit();
  },
  async deleteJobPost(id) {
    const d = load();
    const post = d.jobPosts.find((x) => x.id === id);
    if (!post || post.requesterId !== ME_ID) throw new Error("ลบได้เฉพาะโพสต์ของคุณ");
    if (post.status === "hired") throw new Error("โพสต์นี้จ้างแล้ว ลบไม่ได้ — ดูงานได้ที่งานของฉัน");
    d.jobPosts = d.jobPosts.filter((x) => x.id !== id);
    d.proposals = d.proposals.filter((x) => x.jobId !== id);
    commit();
  },
  listMyJobPosts: () =>
    ok(
      load()
        .jobPosts.filter((p) => p.requesterId === ME_ID)
        .sort(byNewest),
    ),
  getJobPost: (id) => ok(load().jobPosts.find((p) => p.id === id) ?? null),
  listProposals: (jobId) =>
    ok(
      visible(
        load().proposals.filter((p) => p.jobId === jobId),
        (p) => p.freelancerId,
      ).sort((a, b) => a.price - b.price),
    ),
  async acceptProposal(proposalId) {
    assertCan("request");
    const d = load();
    const pr = d.proposals.find((x) => x.id === proposalId);
    if (!pr || pr.status !== "active") throw new Error("ข้อเสนอนี้ใช้ไม่ได้แล้ว");
    const post = d.jobPosts.find((x) => x.id === pr.jobId);
    if (!post || post.requesterId !== ME_ID) throw new Error("เลือกได้เฉพาะข้อเสนอในโพสต์ของคุณ");
    if (post.status !== "open") throw new Error("โพสต์นี้ปิดรับข้อเสนอแล้ว");
    const t = hireFromProposal(post, pr);
    commit();
    return clone(t);
  },
  async closeJobPost(id) {
    const d = load();
    const post = d.jobPosts.find((x) => x.id === id);
    if (!post || post.requesterId !== ME_ID) throw new Error("ปิดได้เฉพาะโพสต์ของคุณ");
    if (post.status === "open") post.status = "closed";
    d.proposals.forEach((x) => {
      if (x.jobId === id && x.status === "active") x.status = "closed";
    });
    commit();
  },
  listJobBoard: () =>
    ok(
      visible(
        load().jobPosts.filter((p) => p.status === "open" && p.requesterId !== ME_ID),
        (p) => p.requesterId,
      ).sort(byNewest),
    ),
  async sendProposal(jobId, input) {
    assertCan("run");
    const d = load();
    const post = d.jobPosts.find((x) => x.id === jobId);
    if (!post || post.status !== "open") throw new Error("โพสต์นี้ปิดรับข้อเสนอแล้ว");
    if (post.requesterId === ME_ID) throw new Error("ส่งข้อเสนอให้โพสต์ของตัวเองไม่ได้");
    // ขอรับงานแบบกดปุ่มเดียวได้เฉพาะโพสต์ที่ตั้งราคาเดียว และใช้ราคาของโพสต์เสมอ (D-093)
    if (input.quick && !post.fixedPrice) throw new Error("โพสต์นี้ให้ฟรีแลนซ์เสนอราคาเอง");
    const price = input.quick ? (post.fixedPrice ?? 0) : Math.round(input.price);
    if (!(price >= 100 && price <= 100000)) throw new Error("ราคา ฿100–100,000");
    if (!(input.days >= 1 && input.days <= 60)) throw new Error("ระยะเวลา 1–60 วัน");
    if (input.message.trim().length < 10) throw new Error("แนะนำตัวและบอกวิธีทำงานสั้น ๆ อย่างน้อย 10 ตัวอักษร");
    const scope = input.scope.map((x) => x.trim()).filter(Boolean);
    if (!scope.length) throw new Error("บอกว่าผู้จ้างจะได้อะไรบ้าง อย่างน้อย 1 ข้อ");
    guard("ข้อเสนองานฟรีแลนซ์", [input.message, ...scope], { what: "ส่งข้อเสนอ" });
    d.proposals.forEach((x) => {
      if (x.jobId === jobId && x.freelancerId === ME_ID && x.status === "active") x.status = "closed";
    });
    const pr: Proposal = {
      id: uid("pp"),
      jobId,
      freelancerId: ME_ID,
      price,
      days: Math.round(input.days),
      revisions: Math.max(0, Math.round(input.revisions)),
      scope,
      milestones: input.milestones && input.milestones.length > 1 ? input.milestones : undefined,
      message: input.message.trim(),
      gigId: input.gigId,
      quick: input.quick ? true : undefined,
      status: "active",
      createdAt: nowIso(),
    };
    d.proposals.push(pr);
    commit();
    return pr.id;
  },
  async demoClientAcceptProposal(proposalId) {
    const d = load();
    const pr = d.proposals.find((x) => x.id === proposalId);
    if (!pr || pr.status !== "active" || pr.freelancerId !== ME_ID) throw new Error("ข้อเสนอนี้ใช้ไม่ได้แล้ว");
    const post = d.jobPosts.find((x) => x.id === pr.jobId);
    if (!post || post.status !== "open") throw new Error("โพสต์นี้ปิดแล้ว");
    const t = hireFromProposal(post, pr);
    markPaid(t);
    notify("ลูกค้าเลือกข้อเสนอของคุณแล้ว", `“${post.title}” จ่ายเงินให้ระบบถือไว้แล้ว เริ่มงานได้เลย`, `/ant/jobs/${t.id}`);
    commit();
    return t.id;
  },

  /* ---------------- notifications ---------------- */
  // แชทมีแท็บ/เลขแจ้งเตือนของตัวเองแล้ว → ไม่ซ้ำในหน้าแจ้งเตือน
  listNotifications: () =>
    ok(
      load()
        .notifications.filter((n) => n.kind !== "chat")
        .sort((a, b) => b.at.localeCompare(a.at)),
    ),
  async markAllNotificationsRead() {
    load().notifications.forEach((n) => (n.read = true));
    commit();
  },

  /* ---------------- safety ---------------- */
  async createReport(target, reason, detail) {
    // SOS ที่ไม่ได้มาจากงาน ส่ง id "self" → เก็บเป็น id คนกด (ฐานจริงทำแบบเดียวกัน · B-102)
    const t = target.type === "user" && target.id === "self" ? { ...target, id: ME_ID } : target;
    load().reports.unshift({ id: uid("rp"), reporterId: ME_ID, target: t, reason, detail, at: nowIso(), status: "open" });
    commit();
  },

  /* ---------------- search ---------------- */
  search(query) {
    const d = load();
    const q = query.trim().toLowerCase();
    if (!q) return ok({ stores: [], menuItems: [], listings: [], activities: [] });
    const has = (...s: (string | undefined)[]) => matchesQuery(s, q);
    return ok({
      stores: d.stores.filter((s) => has(s.name, s.tagline, s.location)).map((s) => withLiveHours(s)),
      menuItems: d.menu.filter((m) => has(m.name, m.description)).map((m) => ({ ...m, storeName: d.stores.find((s) => s.id === m.storeId)?.name ?? "" })),
      listings: visible(d.listings, (l) => l.sellerId).filter((l) => has(l.title, l.description)),
      activities: d.activities.filter((a) => has(a.title, a.description, a.place)),
    });
  },

  /* ---------------- admin ---------------- */
  getAdminStats: () => {
    const d = load();
    return ok({
      activeTasks: d.tasks.filter((t) => ["open", "awaiting_payment", "paid", "in_progress", "delivered"].includes(t.status)).length,
      openDisputes: d.tasks.filter((t) => t.status === "disputed").length,
      openReports: d.reports.filter((r) => r.status !== "closed").length,
      users: d.users.length,
      listings: d.listings.filter((l) => l.status !== "sold").length,
      activities: d.activities.length,
      blockedPosts: d.moderationLog.length,
    });
  },
  listDisputes: () =>
    ok(
      load()
        .tasks.filter((t) => t.dispute)
        .sort((a, b) => (b.dispute?.openedAt ?? "").localeCompare(a.dispute?.openedAt ?? "")),
    ),
  listReports: () => ok(load().reports),
  async resolveDispute(taskId, resolution, opts) {
    const t = task(taskId);
    if (!t.dispute || t.dispute.resolution) throw new Error("งานนี้ไม่มีข้อพิพาทที่รอตัดสิน");
    const note = opts?.note?.trim() || undefined;
    if (note && note.length > 300) throw new Error("เหตุผลยาวเกิน 300 ตัวอักษร");
    const why = note ? ` · เหตุผล: ${note}` : "";
    if (resolution === "split") {
      const hold = heldAmount(t);
      const refund = Math.round(opts?.refund ?? 0);
      if (hold < 2) throw new Error("งานนี้แบ่งเงินไม่ได้ · เลือกคืนเต็มหรือโอนเต็มแทน");
      if (refund < 1 || refund >= hold) throw new Error(`ยอดคืนต้องอยู่ระหว่าง ฿1 ถึง ฿${hold - 1}`);
      // ตลาด: หักยอดคืนจากค่าของ (ผู้ขาย) ก่อน คนรับงานยังได้ค่าหิ้ว เว้นแต่ยอดคืนเกินค่าของ (B-48)
      const market = marketListingOf(t);
      const sellerAmt = market ? Math.max(t.itemsTotal - refund, 0) : 0;
      const toRunner = market ? Math.max(t.fee - Math.max(refund - t.itemsTotal, 0), 0) : hold - refund;
      Object.assign(t.dispute, { resolution, resolvedAt: nowIso(), refundAmount: refund, ...(note ? { note } : {}) });
      const w = load().wallet.find((x) => x.taskId === t.id && x.kind === "hold");
      if (w) w.amount = toRunner;
      const d = load();
      const paidWithCredit = d.payments?.[t.id]?.method === "credit";
      const back = Math.min(refund, Math.max(hold - (t.coupon?.amount ?? 0), 0));
      releaseFunds(t, "admin", { sellerAmount: sellerAmt });
      if (t.requesterId === ME_ID && paidWithCredit && back > 0) {
        d.credit += back;
        d.creditLog.unshift({ id: uid("cr"), label: `คืนเงินบางส่วน “${t.title}” (DEMO)`, amount: back, at: nowIso() });
      }
      t.closedReason = `แอดมินตัดสินแบ่งเงิน: คืนคนฝาก ฿${refund}${market ? ` · ผู้ขาย ฿${sellerAmt}` : ""} · คนรับงาน ฿${toRunner} (DEMO)`;
      if (t.requesterId === ME_ID) notify("แอดมินตัดสินแล้ว", `"${t.title}" · คืนเงินให้คุณ ฿${refund}${paidWithCredit ? " เข้ากระเป๋า Waddle" : " ไปยังช่องทางที่จ่าย"} (DEMO)`, `/tasks/${t.id}`);
      systemMessage(t.threadId, `แอดมินตัดสิน: คืนคนฝาก ฿${refund}${market ? ` · โอนค่าของให้ผู้ขาย ฿${sellerAmt}` : ""} · โอนให้คนรับงาน ฿${toRunner} (DEMO)${why}`);
      commit();
      return;
    }
    Object.assign(t.dispute, { resolution, resolvedAt: nowIso(), ...(note ? { note } : {}) });
    if (resolution === "release_ant") {
      releaseFunds(t, "admin");
      if (t.requesterId === ME_ID) notify("แอดมินตัดสินแล้ว", `"${t.title}" · โอนเงินให้คนรับงาน (DEMO)`, `/tasks/${t.id}`);
    } else {
      setStatus(t, "cancelled");
      t.closedReason = "แอดมินตัดสินคืนเงินคนฝาก (DEMO)";
      refundHolds(t);
    }
    systemMessage(t.threadId, (resolution === "release_ant" ? "แอดมินตัดสิน: โอนเงินให้คนรับงาน (DEMO)" : "แอดมินตัดสิน: คืนเงินคนฝาก (DEMO)") + why);
    commit();
  },
  async adminTaskMessages(taskId) {
    const t = task(taskId);
    if (!t.threadId) return [];
    return load()
      .messages.filter((m) => m.threadId === t.threadId)
      .map((m): AdminChatLine => ({
        id: m.id,
        role: m.senderId === "system" ? "system" : m.senderId === t.requesterId ? "requester" : m.senderId === t.antId ? "runner" : "other",
        ...(m.senderId === "system" ? {} : { senderName: userName(m.senderId) }),
        text: m.text,
        ...(m.voice ? { voice: true } : {}),
        at: m.at,
      }));
  },
  async adminRemoveContent(type, id, reason) {
    const d = load();
    if ((reason?.trim().length ?? 0) > 300) throw new Error("เหตุผลยาวเกิน 300 ตัวอักษร");
    if (type === "listing") {
      if (openMarketTask(id)) throw new Error("ประกาศนี้มีออเดอร์ค้างอยู่ — ตัดสิน/ยกเลิกออเดอร์ก่อน");
      d.listings = d.listings.filter((x) => x.id !== id);
    } else if (type === "gig") d.gigs = d.gigs.filter((x) => x.id !== id);
    else if (type === "job_post") {
      if (d.jobPosts.some((x) => x.id === id && x.status === "hired")) throw new Error("โพสต์นี้จ้างแล้ว — จัดการที่งานแทน");
      d.jobPosts = d.jobPosts.filter((x) => x.id !== id);
    } else if (type === "lostfound") d.lostFound = d.lostFound.filter((x) => x.id !== id);
    else d.activities = d.activities.filter((x) => x.id !== id);
    d.reports.forEach((r) => {
      if (r.target.id === id) r.status = "closed";
    });
    commit();
  },
  async adminSetSuspended(userId, suspended) {
    const u = load().users.find((x) => x.id === userId);
    if (!u) throw new Error("ไม่พบผู้ใช้นี้");
    if (userId === ME_ID) throw new Error("ระงับบัญชีตัวเองไม่ได้");
    u.suspended = suspended || undefined;
    commit();
  },
  async adminListSuspended() {
    return load().users.filter((u) => u.suspended).map((u) => u.id);
  },
  async setReportStatus(id, status) {
    const r = load().reports.find((x) => x.id === id);
    if (r) r.status = status;
    commit();
  },
};
