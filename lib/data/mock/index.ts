/**
 * Mock data source (เฟส 0–5): เก็บสถานะในหน่วยความจำ + localStorage ของเครื่อง
 * ไม่มีเงินจริง ไม่มีเซิร์ฟเวอร์ — เฟส 6 สลับเป็น lib/data/supabase ผ่าน lib/data/index.ts
 */
import type { DataSource } from "@/lib/data/source";
import type { Listing, ModerationVerdict, Offer, RequestCategory, RequestUrgency, ServiceRequest, Task, TaskStatus, WithdrawReason } from "@/lib/data/types";
import { blockMessage, moderateRequest, moderateText, PRICE_CAP } from "@/lib/moderation";
import { canConfirmReceived, canWithdraw, WAIT_MINUTES } from "@/lib/status";
import { MAX_PINNED, MAX_VOICE_SEC, voiceLength } from "@/lib/chat";
import { stageFor } from "@/components/goose/evolution";
import { capabilitiesOf, isThaiIdValid, KMUTT_EMAIL, type Capability, CAPABILITY_TEXT } from "@/lib/identity";
import type { BannerTheme, MarketItem, MarketQuery, MenuItem, ProfileReview, Store, Storefront, Tone } from "@/lib/data/types";
import { categoryForArt, marketCategoryOf, NEW_SELLER_DAYS, NEW_SHOP_DAYS } from "@/lib/market";
import { AVATAR_PRESETS } from "@/components/ui/avatar";
import { createSeed, DB_VERSION, ME_ID, type DB } from "@/lib/data/mock/seed";

const STORAGE_KEY = "modhiw-demo";

let db: DB | null = null;
const listeners = new Set<() => void>();

function load(): DB {
  if (db) return db;
  if (typeof window !== "undefined") {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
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
  db = createSeed();
  return db;
}

function commit() {
  if (typeof window !== "undefined" && db) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
    } catch {
      /* เต็มหรือโหมดส่วนตัว — ใช้ในหน่วยความจำต่อ */
    }
  }
  listeners.forEach((l) => l());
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
  t.status = status;
  t.timeline.push({ status, at: nowIso() });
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
  return load().users.find((u) => u.id === id)?.name ?? "มด";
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
  const isNew = (userId: string, shopCreated?: string) =>
    within(d.users.find((u) => u.id === userId)?.joinedAt, NEW_SELLER_DAYS) || within(shopCreated, NEW_SHOP_DAYS);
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
      soldCount: l.soldCount ?? 0,
      createdAt: l.createdAt,
      newSeller: isNew(l.sellerId),
      section: sectionOf(l.sellerId, l.id, marketCategoryOf(l.category).label),
      status: l.status === "reserved" ? "reserved" : "available",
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
  items = items.sort(
    (a, b) =>
      Number(a.status === "soldout") - Number(b.status === "soldout") ||
      (opts.sort === "new" ? byNew(a, b) : b.soldCount - a.soldCount || byNew(a, b)),
  );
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
    d.threads.some((th) => Boolean(th.listingId) && th.participantIds.includes(a) && th.participantIds.includes(b))
  );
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
  other: [{ title: "สติกเกอร์ลายใหม่ ชุดพิเศษ", price: 29, category: "sticker", tone: "red" }],
};

/* ---------------- วงจรงาน: รับงานก่อน → จ่าย → ทำ → ได้รับของ → โอน ---------------- */

/** ปิดงาน/คำขอที่เลยเวลารอคนรับ */
function sweep(): boolean {
  const d = load();
  const now = Date.now();
  let changed = false;
  for (const t of d.tasks) {
    if (t.status === "open" && t.expiresAt && new Date(t.expiresAt).getTime() <= now) {
      setStatus(t, "expired");
      t.closedReason = "ไม่มีคนรับงานภายในเวลาที่กำหนด งานปิดอัตโนมัติ";
      if (t.requesterId === ME_ID) notify("หมดเวลา ไม่มีคนรับงาน", `"${t.title}" ถูกนำออกจากบอร์ดแล้ว โพสต์ใหม่ได้จากประวัติ`, `/tasks/${t.id}`);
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

/** มดกดรับงาน → งานหายจากบอร์ด เข้ากระบวนการของมดคนนี้ (รอผู้ฝากจ่าย) */
function assignRunner(t: Task, antId: string) {
  t.antId = antId;
  t.expiresAt = undefined;
  setStatus(t, "awaiting_payment");
  ensureTaskThread(t);
  const th = load().threads.find((x) => x.id === t.threadId);
  if (th) th.participantIds = [t.requesterId, antId];
  systemMessage(t.threadId, `${userName(antId)} รับงานแล้ว · ผู้ฝากชำระเงิน (DEMO) แล้วมดจึงเริ่มงาน`);
}

/** ผู้ฝากจ่าย → เงินพักกลาง */
function markPaid(t: Task) {
  const d = load();
  setStatus(t, "paid");
  systemMessage(t.threadId, `ผู้ฝากชำระ ฿${t.total} (DEMO) แล้ว · เงินพักกลางไว้ เริ่มงานได้เลย`);
  if (t.antId === ME_ID) {
    d.wallet.unshift({ id: uid("w"), taskId: t.id, label: `${t.title} · เงินพักกลาง`, amount: t.total, kind: "hold", at: nowIso() });
    notify("ผู้ฝากจ่ายเงินแล้ว", `"${t.title}" เริ่มงานได้เลย`, `/ant/jobs/${t.id}`);
  }
  if (t.requesterId === ME_ID) notify("ชำระเงิน (DEMO) แล้ว", `${t.title} — เงินพักกลางไว้จนคุณกด “ได้รับของแล้ว”`, `/tasks/${t.id}`);
}

/** ผู้ฝากได้รับของ → โอนเงินให้มดทันที */
function releaseFunds(t: Task) {
  const d = load();
  setStatus(t, "released");
  t.expiresAt = undefined;
  if (t.requesterId === ME_ID) bumpCount("user");
  if (t.antId === ME_ID) {
    const hold = d.wallet.find((w) => w.taskId === t.id && w.kind === "hold");
    if (hold) {
      hold.kind = "release";
      hold.label = `${t.title} · โอนเข้ากระเป๋าแล้ว`;
      hold.at = nowIso();
    } else {
      d.wallet.unshift({ id: uid("w"), taskId: t.id, label: `${t.title} · โอนเข้ากระเป๋าแล้ว`, amount: t.total, kind: "release", at: nowIso() });
    }
    bumpCount("ant");
    notify("ได้รับเงินแล้ว", `ผู้ฝากกดได้รับของ "${t.title}" · ฿${t.total} เข้ากระเป๋า (DEMO)`, `/ant/wallet`);
  }
  systemMessage(t.threadId, `ผู้ฝากกด “ได้รับของแล้ว” · ระบบโอน ฿${t.total} ให้${userName(t.antId)}แล้ว (DEMO)`);
}

/** คืนเงินพักกลาง (DEMO) */
function refundHolds(t: Task) {
  const d = load();
  d.wallet.forEach((w) => {
    if (w.taskId === t.id && w.kind === "hold") w.kind = "refund";
  });
  if (t.requesterId === ME_ID) notify("คืนเงินแล้ว (DEMO)", `฿${t.total} จาก "${t.title}" คืนเข้ากระเป๋าของคุณ`, `/tasks/${t.id}`);
}

/**
 * มดถอนตัว/มีเหตุฉุกเฉิน หรือผู้ฝากขอเปลี่ยนคน → ออกจากกระบวนการของมดคนนั้น
 * แล้วงานกลับขึ้นบอร์ดให้คนอื่นรับต่อ (ถ้าจ่ายแล้วคืนเงินก่อน จ่ายใหม่เมื่อมีคนรับ)
 */
function runnerLeft(t: Task, by: "ant" | "requester", reason: WithdrawReason | "replaced", note?: string) {
  const d = load();
  const antId = t.antId ?? "";
  const wasPaid = ["paid", "in_progress"].includes(t.status);
  t.runnerHistory = [...(t.runnerHistory ?? []), { antId, at: nowIso(), by, reason, ...(note ? { note } : {}) }];
  if (wasPaid) refundHolds(t);
  systemMessage(
    t.threadId,
    by === "ant" ? `${userName(antId)} ถอนตัวจากงานนี้ · งานกลับขึ้นบอร์ดให้คนอื่นรับต่อแล้ว` : "ผู้ฝากขอเปลี่ยนคนรับงาน · ห้องแชทนี้ปิดแล้ว",
  );
  if (t.requestId) {
    // งานจากคำขอ "ฝากอื่น ๆ": ปิดงานนี้ แล้วเปิดคำขอกลับขึ้นบอร์ดรับข้อเสนอใหม่
    setStatus(t, "cancelled");
    t.closedReason = by === "ant" ? "มดถอนตัว — คำขอกลับขึ้นบอร์ดแล้ว" : "เปลี่ยนคนรับงาน — คำขอกลับขึ้นบอร์ดแล้ว";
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
    setStatus(t, "open");
    t.expiresAt = minutesFromNow(WAIT_MINUTES[t.kind]);
  }
  if (t.requesterId === ME_ID) {
    notify(
      by === "ant" ? "มดถอนตัว งานกลับขึ้นบอร์ดแล้ว" : "เปลี่ยนคนรับงานแล้ว",
      `"${t.title}" รอคนใหม่รับงาน${wasPaid ? " · คืนเงินแล้ว จ่ายใหม่เมื่อมีคนรับ" : ""}`,
      t.requestId ? `/request/${t.requestId}` : `/tasks/${t.id}`,
    );
  }
}

/** DEMO: เลือกมดจำลองที่ยังไม่เคยถอนตัวจากงานนี้และไม่ถูกบล็อก */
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
const waitText = (m: number) => (m < 60 ? `${m} นาที` : m < 60 * 24 ? `${Math.round(m / 60)} ชม.` : `${Math.round(m / 1440)} วัน`);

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

/** เปิด/หาห้องแชทของคำขอระหว่างผู้ฝากกับมดคนหนึ่ง */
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

/** ข้อเสนอจำลองจากมด (DEMO) — เข้ามาตามเวลาหลังโพสต์ขึ้นบอร์ด */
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
      pushMessage(x.threadId, "system", "ผู้ฝากเลือกข้อเสนออื่นแล้ว ข้อเสนอนี้ปิดอัตโนมัติ ขอบคุณที่เสนอราคา");
    }
  });
  pushMessage(o.threadId, "system", `ยอมรับข้อเสนอ ฿${o.price} แล้ว · ผู้ฝากชำระ (DEMO) แล้วมดจึงเริ่มงาน เงินพักกลางจนผู้ฝากกด “ได้รับของแล้ว”`);
  return t;
}

/* ---------------- สิทธิ์ ---------------- */

function assertCan(cap: Capability) {
  const c = capabilitiesOf(load().me);
  const ok = cap === "request" ? c.canRequest : cap === "run" ? c.canRun : c.canSell;
  if (!ok) throw new Error(CAPABILITY_TEXT[cap].title);
}

const otp6 = () => String(Math.floor(100000 + Math.random() * 900000));

function myShop(): Store | undefined {
  return load().stores.find((st) => st.ownerId === ME_ID);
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

export const data: DataSource = {
  subscribe(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },

  /* ---------------- session / users ---------------- */
  getSession: () => ok(load().session),
  getMe: () => ok(load().me),
  getUser: (id) => ok(load().users.find((u) => u.id === id) ?? null),
  listUsers: () => ok(load().users),
  listReviewsFor: (userId) => ok(load().reviews.filter((r) => r.toId === userId).sort((a, b) => b.at.localeCompare(a.at))),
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
    commit();
  },
  async unblockUser(userId) {
    const s = load().session;
    s.blockedUserIds = s.blockedUserIds.filter((x) => x !== userId);
    commit();
  },
  async resetDemo() {
    db = createSeed();
    commit();
  },

  /* ---------------- places ---------------- */
  listPickupPoints: () => ok(load().pickupPoints),

  /* ---------------- food ---------------- */
  listStores: (category = "all") =>
    ok(
      load()
        .stores.filter((s) => category === "all" || s.category === category)
        .sort((a, b) => Number(b.isOpen) - Number(a.isOpen)),
    ),
  getStore: (id) => ok(load().stores.find((s) => s.id === id) ?? null),
  listMenu: (storeId) => ok(load().menu.filter((m) => m.storeId === storeId).map((m) => ({ ...m, soldOut: m.soldOut || m.stock === 0 }))),
  getMenuItem: (itemId) => {
    const m = load().menu.find((x) => x.id === itemId);
    return ok(m ? { ...m, soldOut: m.soldOut || m.stock === 0 } : null);
  },
  listRounds: () => ok(load().rounds),
  getCart: () => ok(load().cart),
  async addToCart(storeId, line) {
    guard("หมายเหตุเมนู", [line.note]);
    const cart = load().cart;
    const replacedStore = Boolean(cart.storeId && cart.storeId !== storeId && cart.lines.length > 0);
    if (replacedStore || cart.storeId !== storeId) {
      cart.lines = [];
      cart.roundId = null;
    }
    cart.storeId = storeId;
    cart.lines.push({ ...line, lineId: uid("cl") });
    commit();
    return { replacedStore };
  },
  async updateCartQty(lineId, qty) {
    const cart = load().cart;
    cart.lines = qty <= 0 ? cart.lines.filter((l) => l.lineId !== lineId) : cart.lines.map((l) => (l.lineId === lineId ? { ...l, qty } : l));
    if (cart.lines.length === 0) {
      cart.storeId = null;
      cart.roundId = null;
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
  async clearCart() {
    const d = load();
    d.cart = { storeId: null, lines: [], pickupPointId: d.cart.pickupPointId, roundId: null };
    commit();
  },
  async checkoutCart(note) {
    assertCan("request");
    const d = load();
    const cart = d.cart;
    const store = d.stores.find((s) => s.id === cart.storeId);
    if (!store || cart.lines.length === 0) throw new Error("ตะกร้าว่าง");
    if (store.ownerId === ME_ID) throw new Error("สั่งซื้อจากร้านของตัวเองไม่ได้");
    for (const l of cart.lines) {
      const item = d.menu.find((m) => m.id === l.itemId);
      if (item?.stock !== undefined && item.stock < l.qty) throw new Error(`${item.name} เหลือ ${item.stock} ชิ้น`);
    }
    for (const l of cart.lines) {
      const item = d.menu.find((m) => m.id === l.itemId);
      if (item?.stock !== undefined) item.stock -= l.qty;
    }
    const shopPickup = store.ownerId && store.delivery === "pickup";
    const shopPoint = d.pickupPoints.find((pp) => pp.id === store.pickupPointId);
    const point = d.pickupPoints.find((p) => p.id === cart.pickupPointId);
    const round = d.rounds.find((r) => r.id === cart.roundId);
    const items = cart.lines.map((l) => ({
      name: l.name,
      qty: l.qty,
      price: l.basePrice + l.options.reduce((s, o) => s + o.price, 0),
      detail: [...l.options.map((o) => o.name), l.note].filter(Boolean).join(" · ") || undefined,
    }));
    const itemsTotal = items.reduce((s, i) => s + i.price * i.qty, 0);
    const fee = shopPickup ? 0 : round ? round.feeShare : store.fee;
    guard("หมายเหตุถึงมด", [note]);
    // สั่งรวมรอบ/ร้านนักศึกษาแบบรับเอง = มีคนรับงานอยู่แล้ว → ไปขั้นรอจ่ายทันที
    const preAssigned = Boolean(shopPickup || round);
    const t: Task = {
      id: uid("t"),
      kind: "food",
      title: store.name,
      status: preAssigned ? "awaiting_payment" : "open",
      createdAt: nowIso(),
      requesterId: ME_ID,
      storeId: store.id,
      roundId: round?.id,
      antId: shopPickup ? store.ownerId : round?.antId,
      pickup: { label: `${store.name} · ${store.location}` },
      dropoff: shopPickup
        ? { label: `รับเองที่ ${shopPoint?.name ?? "จุดนัดรับของร้าน"}`, pointId: shopPoint?.id }
        : { label: point?.name ?? "จุดนัดรับ", pointId: point?.id },
      items,
      itemsTotal,
      fee,
      total: itemsTotal + fee,
      contactPhone: d.me.phone,
      note,
      etaMin: store.etaMin,
      timeline: preAssigned
        ? [
            { status: "open", at: nowIso() },
            { status: "awaiting_payment", at: nowIso() },
          ]
        : [{ status: "open", at: nowIso() }],
      expiresAt: preAssigned ? undefined : minutesFromNow(WAIT_MINUTES.food),
    };
    d.tasks.unshift(t);
    if (preAssigned) {
      ensureTaskThread(t);
      systemMessage(t.threadId, shopPickup ? `${store.name} รับออเดอร์แล้ว · ชำระ (DEMO) แล้วนัดรับที่จุดนัดรับของร้าน` : `${userName(t.antId)} รับงานแล้ว (สั่งรวมรอบ) · ชำระ (DEMO) เพื่อเริ่มงาน`);
    }
    d.cart = { storeId: null, lines: [], pickupPointId: cart.pickupPointId, roundId: null };
    commit();
    return clone(t);
  },

  /* ---------------- tasks ---------------- */
  listMyTasks: () => {
    sweepAndCommit();
    return ok(visible(load().tasks.filter((t) => t.requesterId === ME_ID), (t) => t.antId).sort(byNewest));
  },
  getTask: (id) => {
    sweepAndCommit();
    return ok(load().tasks.find((t) => t.id === id) ?? null);
  },
  async createTask(input) {
    assertCan("request");
    const d = load();
    guard("ฝากงานบริการ", [
      input.title,
      input.note,
      ...input.items.flatMap((i) => [i.name, i.detail]),
      input.gift?.recipientName,
      input.gift?.message,
    ]);
    const { waitMinutes, ...rest } = input;
    const wait = waitMinutes ?? WAIT_MINUTES[input.kind];
    const itemsTotal = input.items.reduce((s, i) => s + i.price * i.qty, 0);
    const t: Task = {
      id: uid("t"),
      status: "open",
      createdAt: nowIso(),
      requesterId: ME_ID,
      contactPhone: d.me.phone,
      timeline: [{ status: "open", at: nowIso() }],
      expiresAt: minutesFromNow(wait),
      itemsTotal,
      total: itemsTotal + input.fee,
      ...rest,
    };
    d.tasks.unshift(t);
    notify("โพสต์งานแล้ว รอคนรับ", `"${t.title}" ใครว่างก็กดรับได้ ถ้าไม่มีใครรับภายใน ${waitText(wait)} งานจะปิดเอง`, `/tasks/${t.id}`);
    commit();
    return clone(t);
  },
  async payTask(id) {
    const t = task(id);
    if (t.status !== "awaiting_payment" || !t.antId) throw new Error("ชำระได้หลังมีคนรับงานแล้วเท่านั้น");
    markPaid(t);
    commit();
  },
  async cancelTask(id) {
    const d = load();
    const t = task(id);
    if (t.requesterId !== ME_ID) throw new Error("ยกเลิกได้เฉพาะงานของคุณ");
    if (!["open", "awaiting_payment", "paid"].includes(t.status)) throw new Error("มดเริ่มงานแล้ว ยกเลิกไม่ได้ — ใช้ “มีปัญหากับงานนี้” หรือ SOS");
    const wasPaid = t.status === "paid";
    setStatus(t, "cancelled");
    t.closedReason = wasPaid ? "ผู้ฝากยกเลิก · คืนเงินเต็มจำนวน (DEMO)" : "ผู้ฝากยกเลิก";
    t.expiresAt = undefined;
    if (wasPaid) refundHolds(t);
    if (t.requestId) {
      const r = d.requests.find((x) => x.id === t.requestId);
      if (r) r.status = "removed";
    }
    systemMessage(t.threadId, "ผู้ฝากยกเลิกงานนี้แล้ว");
    commit();
  },
  /** ผู้ฝากกด "ได้รับของแล้ว" → โอนเงินให้มดทันที (ไม่มีรหัสยืนยัน) */
  async releaseTask(id) {
    const t = task(id);
    if (!canConfirmReceived(t.status)) throw new Error("กดได้รับของได้หลังมดเริ่มงานแล้ว");
    releaseFunds(t);
    commit();
  },
  async openDispute(id, reason, detail) {
    const t = task(id);
    if (!["paid", "in_progress", "delivered"].includes(t.status)) throw new Error("เปิดข้อพิพาทได้หลังจ่ายเงินและก่อนโอนเงินให้มด");
    setStatus(t, "disputed");
    t.dispute = { reason, detail, openedAt: nowIso(), openedBy: ME_ID };
    systemMessage(t.threadId, "เปิดข้อพิพาทแล้ว แอดมินจะตรวจสอบ เงินยังพักกลาง");
    commit();
  },
  async submitReview(id, rating, comment) {
    const d = load();
    const t = task(id);
    guard("รีวิว", [comment], { what: "ส่งรีวิว" });
    const review = { id: uid("rv"), taskId: t.id, fromId: ME_ID, toId: t.antId ?? "", rating, comment, at: nowIso() };
    t.review = review;
    d.reviews.unshift(review);
    commit();
  },
  async replaceRunner(id) {
    const t = task(id);
    if (t.requesterId !== ME_ID) throw new Error("เปลี่ยนคนรับงานได้เฉพาะงานของคุณ");
    if (!t.antId || !["awaiting_payment", "paid"].includes(t.status)) throw new Error("เปลี่ยนคนรับงานได้ก่อนมดเริ่มงานเท่านั้น");
    runnerLeft(t, "requester", "replaced");
    commit();
  },
  async repostTask(id) {
    const t = task(id);
    if (t.requesterId !== ME_ID) throw new Error("โพสต์ซ้ำได้เฉพาะงานของคุณ");
    if (t.status !== "expired") throw new Error("โพสต์ซ้ำได้เฉพาะงานที่หมดเวลา");
    setStatus(t, "open");
    t.expiresAt = minutesFromNow(WAIT_MINUTES[t.kind]);
    t.closedReason = undefined;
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
    if (!t.antId || !canWithdraw(t.status)) throw new Error("ยังไม่มีมดรับงานนี้ หรือส่งของไปแล้ว");
    runnerLeft(t, "ant", "emergency", "จำลองเหตุฉุกเฉิน");
    commit();
  },
  async simulateNext(id) {
    const t = task(id);
    // ฉันเป็นมด → จำลองฝั่งผู้ฝาก
    if (t.antId === ME_ID) {
      if (t.status === "awaiting_payment") markPaid(t);
      else if (canConfirmReceived(t.status)) releaseFunds(t);
      else return;
      commit();
      return;
    }
    // ฉันเป็นผู้ฝาก → จำลองฝั่งมด
    switch (t.status) {
      case "open": {
        const antId = pickSimAnt(t);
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
        t.handoffPhoto = "demo-photo";
        setStatus(t, "delivered");
        systemMessage(t.threadId, `${userName(t.antId)} แจ้งว่าส่งของแล้ว · ได้ของครบแล้วกด “ได้รับของแล้ว”`);
        notify("มดแจ้งว่าส่งของแล้ว", `ได้ของครบแล้วกด “ได้รับของแล้ว” เพื่อโอนเงินให้มด — ${t.title}`, `/tasks/${t.id}`);
        break;
      default:
        return;
    }
    commit();
  },

  /* ---------------- ant ---------------- */
  listOpenJobs: () => {
    sweepAndCommit();
    return ok(visible(load().tasks.filter((t) => t.status === "open" && !t.antId && t.requesterId !== ME_ID), (t) => t.requesterId).sort(byNewest));
  },
  listMyJobs: () => {
    sweepAndCommit();
    return ok(load().tasks.filter((t) => t.antId === ME_ID).sort(byNewest));
  },
  async acceptJob(id) {
    assertCan("run");
    sweepAndCommit();
    const t = task(id);
    if (t.status === "expired") throw new Error("งานนี้หมดเวลาแล้ว");
    if (t.status !== "open" || t.antId) throw new Error("งานนี้มีคนรับไปแล้ว");
    if (t.requesterId === ME_ID) throw new Error("รับงานของตัวเองไม่ได้");
    assignRunner(t, ME_ID);
    commit();
  },
  async startJob(id) {
    const t = task(id);
    if (t.antId !== ME_ID) throw new Error("ไม่ใช่งานของคุณ");
    if (t.status === "awaiting_payment") throw new Error("รอผู้ฝากชำระเงินก่อน แล้วค่อยเริ่มงาน");
    if (t.status !== "paid") return;
    setStatus(t, "in_progress");
    systemMessage(t.threadId, "มดเริ่มทำงานแล้ว");
    commit();
  },
  async deliverJob(id, photo) {
    const t = task(id);
    if (t.antId !== ME_ID) throw new Error("ไม่ใช่งานของคุณ");
    if (t.status !== "in_progress") throw new Error("เริ่มทำงานก่อนจึงแจ้งส่งของได้");
    if (photo) t.handoffPhoto = photo;
    setStatus(t, "delivered");
    systemMessage(t.threadId, "มดแจ้งว่าส่งของแล้ว · ผู้ฝากได้ของครบแล้วกด “ได้รับของแล้ว” เงินจะโอนให้มดทันที");
    commit();
  },
  async withdrawJob(id, reason, note) {
    const d = load();
    const t = task(id);
    if (t.antId !== ME_ID) throw new Error("ถอนตัวได้เฉพาะงานที่คุณรับไว้");
    if (!canWithdraw(t.status)) throw new Error("ส่งของไปแล้ว ถอนตัวไม่ได้ — ใช้ SOS หรือแชทกับผู้ฝาก");
    if (reason === "emergency" || reason === "unsafe") {
      d.reports.unshift({
        id: uid("rp"),
        reporterId: ME_ID,
        target: { type: "task", id: t.id },
        reason: "unsafe",
        detail: `มดถอนตัวกลางงาน: ${reason === "emergency" ? "เหตุฉุกเฉิน" : "รู้สึกไม่ปลอดภัย"}${note ? ` — ${note}` : ""}`,
        at: nowIso(),
        status: "open",
      });
    }
    runnerLeft(t, "ant", reason, note);
    commit();
  },
  listWallet: () => ok(load().wallet),

  /* ---------------- คำขอ "ฝากอื่น ๆ" ---------------- */
  listMyRequests: () => {
    const d = load();
    if (d.requests.map(expireIfNeeded).some(Boolean)) commit();
    return ok(d.requests.filter((r) => r.requesterId === ME_ID).sort(byNewest));
  },
  listRequestBoard: () => {
    const d = load();
    if (d.requests.map(expireIfNeeded).some(Boolean)) commit();
    return ok(visible(d.requests.filter((r) => r.status === "open" && r.category === "borrow" && r.requesterId !== ME_ID), (r) => r.requesterId).sort(byNewest));
  },
  getRequest: (id) => ok(load().requests.find((r) => r.id === id) ?? null),
  listOffers: (requestId) => ok(load().offers.filter((o) => o.requestId === requestId).sort((a, b) => a.createdAt.localeCompare(b.createdAt))),
  getOffer: (id) => ok(load().offers.find((o) => o.id === id) ?? null),
  async createRequest(input) {
    assertCan("request");
    // เสนอราคาใช้กับ "ขอยืมของ" เท่านั้น งานอื่นผู้ฝากตั้งค่าจ้างเอง ใครว่างก็กดรับ (createTask kind custom)
    if (input.category !== "borrow") throw new Error("ประกาศแบบเสนอราคาใช้กับการขอยืมของเท่านั้น งานอื่นตั้งค่าจ้างแล้วโพสต์ให้ใครก็รับได้");
    const d = load();
    const title = input.title.trim();
    if (title.length < 4) throw new Error("เขียนหัวข้อให้ชัดขึ้นอีกนิด (อย่างน้อย 4 ตัวอักษร)");
    const verdict = moderateRequest(input);
    if (verdict.level === "block") {
      logBlocked("โพสต์คำขอ", [input.title, input.detail], verdict);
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
    notify("โพสต์คำขอแล้ว", `"${r.title}" ผ่านการคัดกรองอัตโนมัติ ขึ้นบอร์ดแล้ว รอข้อเสนอจากมด`, `/request/${r.id}`);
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
        pushMessage(o.threadId, "system", "ผู้ฝากลบคำขอนี้แล้ว ข้อเสนอปิดอัตโนมัติ");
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
    pushMessage(o.threadId, "system", "ผู้ฝากปฏิเสธข้อเสนอนี้");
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
    notify("ข้อเสนอได้รับการยอมรับ", `"${r.title}" · ฿${o.price} — รอผู้ฝากชำระเงิน`, `/ant/jobs/${t.id}`);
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
    a.studentCard = "pending";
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
  async submitIdCard(idNumber, cardPhoto, selfie, consent) {
    const a = load().me.account;
    if (!consent) throw new Error("ต้องยินยอมให้ตรวจข้อมูลบัตรก่อน");
    if (!isThaiIdValid(idNumber)) throw new Error("เลขบัตรประชาชนไม่ถูกต้อง");
    if (!cardPhoto || !selfie) throw new Error("แนบรูปบัตรและรูปถ่ายคู่บัตร");
    a.idCard = "pending";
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
  async demoSignInAs(persona, via = "google") {
    const d = load();
    d.session.loggedIn = true;
    d.session.role = "user";
    if (persona === "kmutt") {
      Object.assign(d.me, { name: "ฟ้า", faculty: "คณะวิศวกรรมศาสตร์", year: 2, verified: true, email: "fah.example@mail.kmutt.ac.th" });
      d.me.account = {
        type: "kmutt",
        email: "fah.example@mail.kmutt.ac.th",
        emailVerified: true,
        studentId: "66070500001",
        studentCard: "approved",
        idCard: "none",
        linked: { google: false, facebook: false },
      };
    } else {
      Object.assign(d.me, { name: "บี", faculty: "บุคคลทั่วไป", year: undefined, verified: false, email: "bee.example@gmail.com" });
      d.me.account = {
        type: "external",
        emailVerified: false,
        studentCard: "none",
        idCard: "none",
        linked: { google: via === "google", facebook: via === "facebook", phone: via === "phone" ? "0812345678" : undefined },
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
    if (myShop()) throw new Error("บัญชีนี้มีร้านแล้ว");
    const name = input.name.trim();
    if (name.length < 3) throw new Error("ตั้งชื่อร้านอย่างน้อย 3 ตัวอักษร");
    guard("เปิดร้าน", [name, input.tagline, input.allergens], { what: "เปิดร้าน" });
    if (input.homemade && !(input.allergens ?? "").trim()) throw new Error("ของกินทำเองต้องระบุส่วนผสมที่อาจแพ้");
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
    Object.assign(st, patch);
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
      section: "สินค้า",
      art: st.category,
      optionGroups: [],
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
    return ok(st ? load().tasks.filter((t) => t.storeId === st.id).sort(byNewest) : []);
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
      dropoff: { label: `รับเองที่ ${point?.name ?? "จุดนัดรับของร้าน"}`, pointId: point?.id },
      items: [{ name: item.name, qty, price: item.price }],
      itemsTotal: item.price * qty,
      fee: 0,
      total: item.price * qty,
      contactPhone: "09x-xxx-5555 (ตัวอย่าง)",
      timeline: [
        { status: "open", at: nowIso() },
        { status: "awaiting_payment", at: nowIso() },
      ],
    };
    d.tasks.unshift(t);
    ensureTaskThread(t);
    systemMessage(t.threadId, `${userName("u-may")} สั่ง ${item.name} × ${qty} · นัดรับที่จุดนัดรับของร้าน ผู้ซื้อกด “ได้รับของแล้ว” เงินเข้าร้านทันที`);
    markPaid(t);
    notify("ออเดอร์ใหม่เข้าร้าน", `${userName("u-may")} สั่ง ${item.name} × ${qty}`, "/shop/manage", "task");
    commit();
    return t.id;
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
        .filter((l) => !q || l.title.toLowerCase().includes(q) || l.description.toLowerCase().includes(q))
        .sort((a, b) => Number(a.status === "sold") - Number(b.status === "sold") || byNewest(a, b)),
    );
  },
  listMarketItems: (opts = {}) => ok(buildMarketItems(opts)),
  getListing: (id) => ok(load().listings.find((l) => l.id === id) ?? null),
  async createListing(input) {
    assertCan("request");
    guard("ตลาด", [input.title, input.description]);
    const l = { id: uid("l"), sellerId: ME_ID, tone: "orange" as const, createdAt: nowIso(), status: "available" as const, isExample: true as const, soldCount: 0, ...input };
    load().listings.unshift(l);
    const fans = followersOf(ME_ID);
    if (fans) notify("แจ้งผู้ติดตามแล้ว", `บอกผู้ติดตาม ${fans} คนว่าคุณลง "${l.title}"`, `/users/${ME_ID}`, "market");
    commit();
    return clone(l);
  },

  /* ---------------- หน้าโปรไฟล์ร้าน ---------------- */
  getStorefront: (userId) => {
    const d = load();
    const user = d.users.find((u) => u.id === userId);
    if (!user) return ok(null);
    const sf = storefrontOf(userId);
    const items = buildMarketItems({ sellerId: userId });
    const profileReviews = d.profileReviews.filter((r) => r.toId === userId);
    const base = user.reviewCount;
    const reviewCount = base + profileReviews.length;
    const rating = reviewCount ? (user.rating * base + profileReviews.reduce((s, r) => s + r.rating, 0)) / reviewCount : 0;
    const shop = d.stores.find((st) => st.ownerId === userId);
    return ok({
      ...sf,
      pinnedIds: sf.pinnedIds.filter((id) => items.some((i) => i.id === id)),
      followers: followersOf(userId),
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
    return ok(d.users.filter((u) => ids.includes(u.id)));
  },
  listFollowing: () => {
    const d = load();
    const ids = d.storefronts.filter((s) => s.followerIds.includes(ME_ID)).map((s) => s.userId);
    return ok(visible(d.users.filter((u) => ids.includes(u.id)), (u) => u.id));
  },
  listProfileReviews: (userId) => {
    const d = load();
    const fromTasks: ProfileReview[] = d.reviews
      .filter((r) => r.toId === userId)
      .map((r) => ({ id: r.id, toId: r.toId, fromId: r.fromId, rating: r.rating, comment: r.comment, tags: [], at: r.at, source: "task", verified: true }));
    const all = [...d.profileReviews.filter((r) => r.toId === userId), ...fromTasks];
    return ok(visible(all, (r) => r.fromId).sort((a, b) => b.at.localeCompare(a.at)));
  },
  async submitProfileReview(userId, input) {
    assertCan("request");
    const d = load();
    if (userId === ME_ID) throw new Error("รีวิวตัวเองไม่ได้");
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
    guard("กิจกรรม", [input.title, input.description, input.place]);
    const a = { id: uid("a"), hostId: ME_ID, participantIds: [ME_ID], isExample: true as const, ...input };
    load().activities.unshift(a);
    commit();
    return clone(a);
  },
  async joinActivity(id) {
    const a = load().activities.find((x) => x.id === id);
    if (!a) throw new Error("ไม่พบกิจกรรม");
    if (a.participantIds.length >= a.capacity) throw new Error("กิจกรรมนี้เต็มแล้ว");
    if (!a.participantIds.includes(ME_ID)) a.participantIds.push(ME_ID);
    commit();
  },
  async leaveActivity(id) {
    const a = load().activities.find((x) => x.id === id);
    if (a) a.participantIds = a.participantIds.filter((p) => p !== ME_ID);
    commit();
  },

  /* ---------------- lost & found ---------------- */
  listLostFound: (type) =>
    ok(
      visible(load().lostFound, (p) => p.posterId)
        .filter((p) => !type || p.type === type)
        .sort((a, b) => Number(a.status === "resolved") - Number(b.status === "resolved") || b.at.localeCompare(a.at)),
    ),
  getLostFound: (id) => ok(load().lostFound.find((p) => p.id === id) ?? null),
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

  /* ---------------- chat ---------------- */
  listThreads: () => {
    const d = load();
    const blocked = new Set(d.session.blockedUserIds);
    const pinned = d.session.pinnedThreadIds;
    return ok(
      d.threads
        .filter((t) => !t.participantIds.some((p) => blocked.has(p)))
        .map((t) => ({ ...t, pinned: pinned.includes(t.id) }))
        .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.lastAt.localeCompare(a.lastAt)),
    );
  },
  getThread: (id) => {
    const d = load();
    const t = d.threads.find((x) => x.id === id);
    return ok(t ? { ...t, pinned: d.session.pinnedThreadIds.includes(t.id) } : null);
  },
  listMessages: (threadId) => ok(load().messages.filter((m) => m.threadId === threadId)),
  async sendMessage(threadId, text) {
    const d = load();
    const body = text.trim();
    if (!body) return;
    guard("แชท", [body], { allowContact: true, what: "ส่งข้อความ" });
    d.messages.push({ id: uid("msg"), threadId, senderId: ME_ID, text: body, at: nowIso() });
    const th = d.threads.find((t) => t.id === threadId);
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
  async openThread({ listingId, lostFoundId, userId, title }) {
    const d = load();
    const existing = d.threads.find((t) => (listingId ? t.listingId === listingId : t.title === title) && t.participantIds.includes(userId));
    if (existing) return existing.id;
    const id = uid("th");
    d.threads.unshift({ id, listingId, title, participantIds: [ME_ID, userId], lastMessage: "เริ่มคุยกันได้เลย", lastAt: nowIso(), unread: 0 });
    d.messages.push({
      id: uid("msg"),
      threadId: id,
      senderId: "system",
      text: lostFoundId ? "ห้ามโอนเงินหรือส่งของมีค่าผ่านมด นัดคืนที่จุดนัดรับเท่านั้น" : "นัดรับที่จุดนัดรับ · ห้ามซื้อขายสินค้าต้องห้าม",
      at: nowIso(),
    });
    commit();
    return id;
  },

  /* ---------------- notifications ---------------- */
  listNotifications: () => ok([...load().notifications].sort((a, b) => b.at.localeCompare(a.at))),
  async markAllNotificationsRead() {
    load().notifications.forEach((n) => (n.read = true));
    commit();
  },

  /* ---------------- safety ---------------- */
  async createReport(target, reason, detail) {
    load().reports.unshift({ id: uid("rp"), reporterId: ME_ID, target, reason, detail, at: nowIso(), status: "open" });
    commit();
  },

  /* ---------------- search ---------------- */
  search(query) {
    const d = load();
    const q = query.trim().toLowerCase();
    if (!q) return ok({ stores: [], menuItems: [], listings: [], activities: [] });
    const has = (...s: string[]) => s.some((x) => x.toLowerCase().includes(q));
    return ok({
      stores: d.stores.filter((s) => has(s.name, s.tagline, s.location)),
      menuItems: d.menu
        .filter((m) => has(m.name, m.description))
        .map((m) => ({ ...m, storeName: d.stores.find((s) => s.id === m.storeId)?.name ?? "" })),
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
  listDisputes: () => ok(load().tasks.filter((t) => t.dispute).sort((a, b) => (b.dispute?.openedAt ?? "").localeCompare(a.dispute?.openedAt ?? ""))),
  listReports: () => ok(load().reports),
  async resolveDispute(taskId, resolution) {
    const t = task(taskId);
    if (!t.dispute) return;
    t.dispute.resolution = resolution;
    t.dispute.resolvedAt = nowIso();
    if (resolution === "release_ant") releaseFunds(t);
    else {
      setStatus(t, "cancelled");
      t.closedReason = "แอดมินตัดสินคืนเงินผู้ฝาก (DEMO)";
      refundHolds(t);
    }
    systemMessage(t.threadId, resolution === "release_ant" ? "แอดมินตัดสิน: โอนเงินให้มด (DEMO)" : "แอดมินตัดสิน: คืนเงินผู้ฝาก (DEMO)");
    commit();
  },
  async setReportStatus(id, status) {
    const r = load().reports.find((x) => x.id === id);
    if (r) r.status = status;
    commit();
  },
};

