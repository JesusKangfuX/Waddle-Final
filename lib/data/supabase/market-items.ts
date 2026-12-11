/**
 * ฟีดตลาด (MarketItem) แบบฟังก์ชันล้วน — พอร์ตจาก buildMarketItems ใน lib/data/mock/index.ts ให้ผลลำดับเดียวกัน
 * ไม่แตะ Supabase จึงทดสอบเทียบกับ mock ได้ (scripts/supabase-market-mapper-test.ts)
 */
import type { Listing, MarketItem, MarketQuery, MenuItem, Store } from "@/lib/data/types";
import { categoryForArt, marketCategoryOf, NEW_SELLER_DAYS, NEW_SHOP_DAYS } from "@/lib/market";

export type MarketSource = {
  listings: Listing[];
  /** ร้านทั้งหมด (จะใช้เฉพาะร้านที่มี ownerId = ร้านของนักศึกษา) */
  stores: Store[];
  /** เมนู/สินค้าของร้าน */
  menu: MenuItem[];
  /** วันที่เข้าแอปของผู้ขาย (ใช้ตัดสิน "มือใหม่") */
  joinedAt: Record<string, string | undefined>;
  /** หมวดย่อยในหน้าร้านที่ผู้ขายตั้งเอง: sellerId → (itemId → ชื่อหมวด) */
  sections: Record<string, Record<string, string> | undefined>;
  /** คนที่ฉันบล็อก — ซ่อนของจากคนเหล่านี้ */
  blockedUserIds: string[];
};

const DAY_MS = 86_400_000;

export function buildMarketItems(src: MarketSource, opts: MarketQuery = {}, now: number = Date.now()): MarketItem[] {
  const blocked = new Set(src.blockedUserIds);
  const within = (iso: string | undefined, days: number) => Boolean(iso && now - new Date(iso).getTime() <= days * DAY_MS);
  const isNew = (userId: string, shopCreated?: string) => within(src.joinedAt[userId], NEW_SELLER_DAYS) || within(shopCreated, NEW_SHOP_DAYS);
  const sectionOf = (sellerId: string, itemId: string, fallback: string) => src.sections[sellerId]?.[itemId] || fallback;

  const listings: MarketItem[] = src.listings
    .filter((l) => !blocked.has(l.sellerId))
    .filter((l) => l.status !== "sold")
    .map((l) => ({
      id: l.id,
      source: "listing" as const,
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
      status: l.status === "reserved" ? ("reserved" as const) : ("available" as const),
      pickupPointId: l.pickupPointId,
    }));

  const shops = src.stores.filter((s) => s.ownerId && !blocked.has(s.ownerId));
  const products: MarketItem[] = src.menu.flatMap((m) => {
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
