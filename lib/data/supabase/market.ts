/**
 * ส่วนอาหาร ตะกร้า ร้านของนักศึกษา ตลาด และค้นหา ของ DataSource (โหมด supabase) — fork D2
 *
 * marketPart มี: listPickupPoints, listStores, getStore, listMenu, getMenuItem, listRounds,
 *   getCart, addToCart, updateCartQty, setCartPickup, setCartRound, setCartFulfil, clearCart, checkoutCart,
 *   getMyShop, createShop, updateShop, addProduct, updateProduct, removeProduct, listShopOrders, simulateShopOrder,
 *   listListings, getListing, createListing, listMarketItems, search
 * ตัวโหลดที่ social.ts ใช้ร่วม: loadMarketSource, loadActivities
 *
 * อ่านตรงจากตาราง (RLS: ร้าน/เมนู/ตลาด/กิจกรรมอ่านได้ทุกคน · ตะกร้าเห็นเฉพาะของตัวเอง)
 * เขียนผ่าน rpc() (migration 650) — ราคา/ค่าส่งคิดที่เซิร์ฟเวอร์ ค่าที่ส่งไปเป็นแค่ตัวเลือก
 */
import type { DataSource } from "@/lib/data/source";
import type { Activity, Cart, CartLine, Listing, MarketItem, MarketQuery, MenuItem, PickupPoint, SearchResults, Store, Task } from "@/lib/data/types";
import { createClient } from "@/lib/supabase/client";
import { rpc } from "@/lib/data/supabase/rpc";
import { matchesQuery } from "@/lib/search";
import { mapTask, type Row } from "@/lib/data/supabase/mappers";
import { currentUserId, myBlockedIds, requireUserId } from "@/lib/data/supabase/session";
import { publicImage } from "@/lib/data/supabase/uploads";
import { buildMarketItems, type MarketSource } from "@/lib/data/supabase/market-items";
import {
  mapActivity,
  mapListing,
  mapMenuItem,
  mapPickupPoint,
  mapRound,
  mapStore,
  sortListings,
  sortMenu,
  sortPickupPointRows,
  sortRowsBySeed,
  sortStores,
  type ActivityRow,
  type ListingRow,
  type MenuItemRow,
  type OrderRoundRow,
  type PickupPointRow,
  type StoreRow,
} from "@/lib/data/supabase/market-mappers";

const sb = () => createClient();

/** จุดนัดรับเริ่มต้นของตะกร้าใหม่ (เหมือน mock) */
const DEFAULT_CART_POINT = "pp-lecture";

function fail(what: string): never {
  throw new Error(`โหลด${what}ไม่สำเร็จ ลองอีกครั้ง`);
}

async function fetchTask(id: string): Promise<Task> {
  const { data } = await sb().from("task_view").select("*").eq("id", id).maybeSingle();
  if (!data) throw new Error("ไม่พบงานนี้");
  return mapTask(data as Row);
}

async function fetchStore(id: string): Promise<Store | null> {
  const { data } = await sb().from("stores").select("*").eq("id", id).maybeSingle();
  return data ? mapStore(data as StoreRow) : null;
}

async function fetchListing(id: string): Promise<Listing | null> {
  const { data } = await sb().from("listings").select("*").eq("id", id).maybeSingle();
  return data ? mapListing(data as ListingRow) : null;
}

/* ---------------- ตัวโหลดที่ใช้ร่วม ---------------- */

/** ข้อมูลทั้งหมดที่ buildMarketItems ต้องใช้ (sellerId = เฉพาะของผู้ขายคนนี้) */
export async function loadMarketSource(sellerId?: string): Promise<MarketSource> {
  const uid = await currentUserId();
  let listingQ = sb().from("listings").select("*").neq("status", "sold");
  let storeQ = sb().from("stores").select("*").not("owner_id", "is", null);
  if (sellerId) {
    listingQ = listingQ.eq("seller_id", sellerId);
    storeQ = storeQ.eq("owner_id", sellerId);
  }
  const [listingsRes, storesRes, blocked] = await Promise.all([listingQ, storeQ, myBlockedIds(uid)]);
  if (listingsRes.error || storesRes.error) fail("ตลาด");
  const listings = ((listingsRes.data ?? []) as ListingRow[]).map(mapListing);
  const stores = sortRowsBySeed((storesRes.data ?? []) as StoreRow[]).map(mapStore);
  const storeIds = stores.map((s) => s.id);
  const sellerIds = [...new Set([...listings.map((l) => l.sellerId), ...stores.map((s) => s.ownerId ?? "")].filter(Boolean))];
  const [menuRes, profilesRes, frontsRes] = await Promise.all([
    storeIds.length ? sb().from("menu_items").select("*").in("store_id", storeIds) : Promise.resolve({ data: [], error: null }),
    sellerIds.length ? sb().from("profiles").select("id, joined_at").in("id", sellerIds) : Promise.resolve({ data: [], error: null }),
    sellerIds.length ? sb().from("storefronts").select("user_id, sections").in("user_id", sellerIds) : Promise.resolve({ data: [], error: null }),
  ]);
  if (menuRes.error) fail("สินค้า");
  const joinedAt: MarketSource["joinedAt"] = {};
  for (const p of (profilesRes.data ?? []) as { id: string; joined_at: string }[]) joinedAt[p.id] = p.joined_at;
  const sections: MarketSource["sections"] = {};
  for (const f of (frontsRes.data ?? []) as { user_id: string; sections: Record<string, string> | null }[]) {
    if (f.sections && Object.keys(f.sections).length) sections[f.user_id] = f.sections;
  }
  return {
    listings,
    stores,
    menu: sortMenu(sortRowsBySeed((menuRes.data ?? []) as MenuItemRow[]).map(mapMenuItem)),
    joinedAt,
    sections,
    blockedUserIds: [...blocked],
  };
}

/** กิจกรรม + รายชื่อผู้เข้าร่วม (ใช้ทั้งหน้ากิจกรรมและค้นหา) */
export async function loadActivities(filter?: { id?: string; category?: Activity["category"] }): Promise<Activity[]> {
  let q = sb().from("activities").select("*");
  if (filter?.id) q = q.eq("id", filter.id);
  if (filter?.category) q = q.eq("category", filter.category);
  const { data, error } = await q;
  if (error) fail("กิจกรรม");
  const rows = (data ?? []) as ActivityRow[];
  if (!rows.length) return [];
  const { data: parts } = await sb()
    .from("activity_participants")
    .select("activity_id, user_id, joined_at")
    .in(
      "activity_id",
      rows.map((r) => r.id),
    )
    .order("joined_at", { ascending: true });
  const byActivity = new Map<string, string[]>();
  for (const p of (parts ?? []) as { activity_id: string; user_id: string }[]) {
    const list = byActivity.get(p.activity_id) ?? [];
    list.push(p.user_id);
    byActivity.set(p.activity_id, list);
  }
  return rows.map((r) => mapActivity(r, byActivity.get(r.id) ?? []));
}

const emptyCart = (pickupPointId = DEFAULT_CART_POINT): Cart => ({ storeId: null, lines: [], pickupPointId, roundId: null, fulfil: "runner" });

export const marketPart: Pick<
  DataSource,
  | "listPickupPoints"
  | "listStores"
  | "getStore"
  | "listMenu"
  | "listMenus"
  | "getMenuItem"
  | "listRounds"
  | "getCart"
  | "addToCart"
  | "updateCartQty"
  | "setCartPickup"
  | "setCartRound"
  | "setCartFulfil"
  | "clearCart"
  | "checkoutCart"
  | "getMyShop"
  | "createShop"
  | "updateShop"
  | "addProduct"
  | "updateProduct"
  | "removeProduct"
  | "listShopOrders"
  | "simulateShopOrder"
  | "listListings"
  | "getListing"
  | "createListing"
  | "listMarketItems"
  | "search"
> = {
  /* ---------------- สถานที่ ---------------- */
  async listPickupPoints(): Promise<PickupPoint[]> {
    const { data, error } = await sb().from("pickup_points").select("id, name, area, hint, map_x, map_y, is_example, owner_id, seed_order");
    if (error) fail("จุดนัดรับ");
    return sortPickupPointRows((data ?? []) as PickupPointRow[]).map(mapPickupPoint);
  },

  /* ---------------- ร้านอาหาร ---------------- */
  async listStores(category = "all"): Promise<Store[]> {
    let q = sb().from("stores").select("*");
    if (category !== "all") q = q.eq("category", category);
    const { data, error } = await q;
    if (error) fail("ร้าน");
    return sortStores(sortRowsBySeed((data ?? []) as StoreRow[]).map(mapStore));
  },
  getStore: (id) => fetchStore(id),
  async listMenu(storeId): Promise<MenuItem[]> {
    const { data, error } = await sb().from("menu_items").select("*").eq("store_id", storeId);
    if (error) fail("เมนู");
    return sortMenu(sortRowsBySeed((data ?? []) as MenuItemRow[]).map(mapMenuItem));
  },
  async listMenus(storeIds): Promise<MenuItem[]> {
    if (!storeIds.length) return [];
    // PostgREST คืนได้ครั้งละไม่เกิน 1000 แถว (ตอนนี้มี ~1,019) → ดึงทีละหน้า · เดิมหน้าค้นหายิง listMenu ทีละร้าน 37 คำขอ (~10 วิ)
    const PAGE = 1000;
    const rows: MenuItemRow[] = [];
    for (let from = 0; ; from += PAGE) {
      const { data, error } = await sb()
        .from("menu_items")
        .select("*")
        .in("store_id", storeIds)
        .order("id")
        .range(from, from + PAGE - 1);
      if (error) fail("เมนู");
      rows.push(...((data ?? []) as MenuItemRow[]));
      if (!data || data.length < PAGE) break;
    }
    const byStore = new Map<string, MenuItemRow[]>();
    for (const r of rows) byStore.set(r.store_id, [...(byStore.get(r.store_id) ?? []), r]);
    return storeIds.flatMap((id) => sortMenu(sortRowsBySeed(byStore.get(id) ?? []).map(mapMenuItem)));
  },
  async getMenuItem(itemId): Promise<MenuItem | null> {
    const { data } = await sb().from("menu_items").select("*").eq("id", itemId).maybeSingle();
    return data ? mapMenuItem(data as MenuItemRow) : null;
  },
  async listRounds() {
    // เฉพาะรอบที่ยังไม่ออก (เหมือน mock) — เดิมรอบเมื่อคืนยังขึ้น "กำลังจะออก" และกดเข้าไปสั่งได้
    const { data, error } = await sb().from("order_rounds").select("*").gt("depart_at", new Date().toISOString()).order("depart_at", { ascending: true });
    if (error) fail("รอบสั่งรวม");
    return ((data ?? []) as OrderRoundRow[]).map(mapRound);
  },

  /* ---------------- ตะกร้า ---------------- */
  async getCart(): Promise<Cart> {
    const uid = await currentUserId();
    if (!uid) return emptyCart();
    const { data } = await sb().from("carts").select("store_id, lines, pickup_point_id, round_id, fulfil").eq("user_id", uid).maybeSingle();
    if (!data) return emptyCart();
    const r = data as { store_id: string | null; lines: CartLine[] | null; pickup_point_id: string | null; round_id: string | null; fulfil: string | null };
    const lines = Array.isArray(r.lines) ? r.lines : [];
    // ตะกร้าของตลาดไม่มีร้านจริง (carts.store_id อ้างตาราง stores) → ใช้รหัสร้านเสมือน "seller:<id>" จากรายการในตะกร้า
    return {
      storeId: r.store_id ?? (lines.some((l) => l.listingId) ? (lines[0]?.storeId ?? null) : null),
      lines,
      pickupPointId: r.pickup_point_id ?? DEFAULT_CART_POINT,
      roundId: r.round_id,
      fulfil: r.fulfil === "pickup" ? "pickup" : "runner",
    };
  },
  async addToCart(storeId, line, opts) {
    // สินค้าจากตลาด (ประกาศนักศึกษา): ใส่ผ่าน cart_add_listing (1 ชิ้น/ประกาศ · ผสมกับตะกร้าอื่นต้องเริ่มใหม่)
    if (line.listingId) {
      const uid = await requireUserId();
      const listing = await fetchListing(line.listingId);
      if (!listing) throw new Error("ไม่พบสินค้านี้");
      if (listing.sellerId === uid) throw new Error("สั่งซื้อสินค้าของตัวเองไม่ได้");
      const res = await rpc<{ replacedStore?: boolean; split?: boolean } | null>("cart_add_listing", { p_listing: line.listingId, p_replace: Boolean(opts?.replace) });
      return { replacedStore: Boolean(res?.replacedStore), split: Boolean(res?.split) };
    }
    // เช็กฝั่งหน้าจอไว้ก่อน (ฐานข้อมูลก็กันซ้ำที่ checkout_cart) — ซื้อของร้านตัวเองไม่ได้
    const [uid, store, before] = await Promise.all([currentUserId(), fetchStore(storeId), marketPart.getCart()]);
    if (store?.ownerId && store.ownerId === uid) throw new Error("สั่งซื้อสินค้าของตัวเองไม่ได้");
    // ตะกร้าของตลาด + เมนูร้าน = ผสมกันไม่ได้ (cart_add ไม่รู้จักรายการของตลาด) → ถามก่อนล้าง
    if (before.lines.some((l) => l.listingId)) {
      if (!opts?.replace) return { replacedStore: false, split: true };
      await rpc("cart_clear");
    }
    const fresh = before.lines.length === 0 || before.lines.some((l) => l.listingId);
    const res = await rpc<{ replacedStore?: boolean; split?: boolean } | null>("cart_add", {
      p_store: storeId,
      p_item: line.itemId,
      p_options: line.options.map((o) => ({ groupId: o.groupId, optionId: o.optionId })),
      p_qty: line.qty,
      p_note: line.note ?? "",
      p_replace: Boolean(opts?.replace),
    });
    // ตะกร้าใหม่ของร้านนักศึกษา: เริ่มที่นัดรับเอง (ร้านโรงอาหารเป็นคนหิ้ว = ค่าเริ่มต้นของคอลัมน์)
    if ((fresh || res?.replacedStore) && store?.ownerId) await rpc("cart_set_fulfil", { p_mode: "pickup" });
    return { replacedStore: Boolean(res?.replacedStore), split: Boolean(res?.split) };
  },
  async updateCartQty(lineId, qty) {
    await rpc("cart_update_qty", { p_line: lineId, p_qty: qty });
  },
  async setCartPickup(pointId) {
    await rpc("cart_set_pickup", { p_point: pointId });
  },
  async setCartRound(roundId) {
    await rpc("cart_set_round", { p_round: roundId });
  },
  async setCartFulfil(mode) {
    await rpc("cart_set_fulfil", { p_mode: mode });
  },
  async clearCart() {
    await rpc("cart_clear");
  },
  async checkoutCart(note, fee, mode) {
    // หลายสถานที่: together = งานเดียว ค่าหิ้ว × จำนวนสถานที่ · split = แยกงานละสถานที่ (คืนงานแรก)
    const id = await rpc<string>("checkout_cart", { p_note: note ?? null, p_fee: fee ?? null, p_mode: mode ?? "together" });
    return fetchTask(id);
  },

  /* ---------------- ร้านของนักศึกษา ---------------- */
  async getMyShop(): Promise<Store | null> {
    const uid = await currentUserId();
    if (!uid) return null;
    // เจ้าของก่อน · ไม่มีร้านของตัวเอง → ร้านที่เป็นผู้ช่วย (staff) · เหมือน mock (B-28)
    const { data } = await sb().from("stores").select("*").eq("owner_id", uid).maybeSingle();
    if (data) return mapStore(data as StoreRow);
    const { data: staffOf } = await sb().from("stores").select("*").contains("staff_ids", [uid]).limit(1).maybeSingle();
    return staffOf ? mapStore(staffOf as StoreRow) : null;
  },
  async createShop(input) {
    const id = await rpc<string>("create_shop", {
      p_name: input.name,
      p_tagline: input.tagline,
      p_category: input.category,
      p_delivery: input.delivery,
      p_pickup_point: input.pickupPointId,
      p_homemade: input.homemade,
      p_preorder: input.preorder,
      p_open_hours: input.openHours,
      p_allergens: input.allergens ?? null,
    });
    const st = await fetchStore(id);
    if (!st) throw new Error("เปิดร้านแล้ว แต่โหลดข้อมูลร้านไม่สำเร็จ ลองรีเฟรช");
    return st;
  },
  async updateShop(patch) {
    await rpc("update_shop", { p_patch: patch });
  },
  async addProduct(input) {
    const uid = await requireUserId();
    await rpc("add_product", {
      p_name: input.name,
      p_description: input.description,
      p_price: input.price,
      p_stock: input.stock,
      p_allergens: input.allergens ?? null,
      // frontend2: รูป · หมวด · ตัวเลือกให้ลูกค้าเลือก 1 อย่าง
      p_photo: (await publicImage(uid, input.photo)) ?? null,
      p_section: input.section ?? null,
      p_option_group: input.optionGroupName ?? null,
      p_options: input.optionNames?.length ? input.optionNames : null,
    });
  },
  async updateProduct(id, patch) {
    await rpc("update_product", { p_product: id, p_patch: patch });
  },
  async removeProduct(id) {
    await rpc("remove_product", { p_product: id });
  },
  async listShopOrders(): Promise<Task[]> {
    const shop = await marketPart.getMyShop();
    if (!shop) return [];
    const { data, error } = await sb().from("task_view").select("*").eq("store_id", shop.id).order("created_at", { ascending: false });
    if (error) fail("ออเดอร์");
    return ((data ?? []) as Row[]).map(mapTask);
  },
  async simulateShopOrder() {
    return rpc<string>("demo_simulate_shop_order");
  },

  /* ---------------- ตลาด ---------------- */
  async listListings(opts = {}): Promise<Listing[]> {
    const uid = await currentUserId();
    let q = sb().from("listings").select("*");
    if (opts.category && opts.category !== "all") q = q.eq("category", opts.category);
    const [res, blocked] = await Promise.all([q, myBlockedIds(uid)]);
    if (res.error) fail("ตลาด");
    const query = (opts.query ?? "").trim().toLowerCase();
    const list = ((res.data ?? []) as ListingRow[])
      .map(mapListing)
      .filter((l) => !blocked.has(l.sellerId))
      // B-123: ค้นแบบแยกคำ + คำพ้อง เหมือนโหมดเดโม (เดิมเจอแค่คำที่ติดกันตรงตัว)
      .filter((l) => !query || matchesQuery([l.title, l.description], query));
    return sortListings(list);
  },
  getListing: (id) => fetchListing(id),
  async createListing(input) {
    const id = await rpc<string>("create_listing", {
      p_title: input.title,
      p_price: input.price,
      p_condition: input.condition,
      p_category: input.category,
      p_description: input.description,
      p_pickup_point: input.pickupPointId,
    });
    const l = await fetchListing(id);
    if (!l) throw new Error("ลงขายแล้ว แต่โหลดประกาศไม่สำเร็จ ลองรีเฟรช");
    return l;
  },
  async listMarketItems(opts: MarketQuery = {}): Promise<MarketItem[]> {
    const src = await loadMarketSource(opts.sellerId);
    return buildMarketItems(src, opts);
  },

  /* ---------------- ค้นหา (ข้อมูลระดับมหาลัย จึงกรองในเครื่องให้ตรงกับ mock) ---------------- */
  async search(query): Promise<SearchResults> {
    const q = query.trim().toLowerCase();
    if (!q) return { stores: [], menuItems: [], listings: [], activities: [] };
    // แยกคำ + คำพ้อง + คำที่สะกดผิดบ่อย (lib/search.ts) — "กระเพรา" เจอ "กะเพรา"
    const has = (...s: (string | undefined)[]) => matchesQuery(s, q);
    const uid = await currentUserId();
    const [storesRes, menuRes, listingsRes, activities, blocked] = await Promise.all([
      sb().from("stores").select("*"),
      sb().from("menu_items").select("*"),
      sb().from("listings").select("*"),
      loadActivities(),
      myBlockedIds(uid),
    ]);
    const stores = sortStores(sortRowsBySeed((storesRes.data ?? []) as StoreRow[]).map(mapStore));
    const storeName = new Map(stores.map((s) => [s.id, s.name]));
    return {
      stores: stores.filter((s) => has(s.name, s.tagline, s.location)),
      menuItems: sortMenu(sortRowsBySeed((menuRes.data ?? []) as MenuItemRow[]).map(mapMenuItem))
        .filter((m) => has(m.name, m.description))
        .map((m) => ({ ...m, storeName: storeName.get(m.storeId) ?? "" })),
      listings: sortListings(((listingsRes.data ?? []) as ListingRow[]).map(mapListing))
        .filter((l) => !blocked.has(l.sellerId))
        .filter((l) => has(l.title, l.description)),
      activities: activities.filter((a) => has(a.title, a.description, a.place)),
    };
  },
};
