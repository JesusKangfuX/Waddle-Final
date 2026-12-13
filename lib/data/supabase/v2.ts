/**
 * ส่วนที่ frontend เพิ่ม (Modhiw-main 7 ธ.ค.) บนฐานจริง — งานในมอ ร้าน ตลาด บัญชี
 * เขียนผ่าน /api/rpc (migration 20261209000300) · อ่านตรงจากตาราง/วิวตาม RLS
 * (ฟรีแลนซ์และการเงินยังอยู่ใน bridge.ts)
 */
import type { DataSource } from "@/lib/data/source";
import type { MenuItem, PickupPoint } from "@/lib/data/types";
import { rpc } from "@/lib/data/supabase/rpc";
import { emitChange } from "@/lib/data/supabase/bus";
import { currentUserId, requireUserId, resetUserCache, sb } from "@/lib/data/supabase/session";
import { mapMenuItem, mapPickupPoint, mapStore, type MenuItemRow, type PickupPointRow, type StoreRow } from "@/lib/data/supabase/market-mappers";
import { KMUTT_STUDENT_EMAIL } from "@/lib/identity";

type V2Keys =
  | "addPickupPoint"
  | "deletePickupPoint"
  | "updateTask"
  | "deleteTask"
  | "bidJob"
  | "withdrawBid"
  | "acceptBid"
  | "declineBid"
  | "demoTaskBid"
  | "demoAcceptMyBid"
  | "demoAutoRelease"
  | "addShopStaff"
  | "removeShopStaff"
  | "leaveShopStaff"
  | "listMyShopInvites"
  | "respondShopInvite"
  | "seedShopDemo"
  | "remindShopCustomer"
  | "getFavoriteStoreIds"
  | "getFavoriteItemIds"
  | "listFavoriteMenu"
  | "toggleFavoriteItem"
  | "toggleFavoriteStore"
  | "updateRequest"
  | "requestLoginCode"
  | "confirmLoginCode"
  | "setMyName"
  | "setMyUsername"
  | "setMyFaculty"
  | "setMyPhone"
  | "updateListing"
  | "setListingStatus"
  | "deleteListing"
  | "getActivityChat";

async function myFavorites(): Promise<{ stores: string[]; items: string[] }> {
  const uid = await currentUserId();
  if (!uid) return { stores: [], items: [] };
  const { data } = await sb().from("user_prefs").select("favorite_store_ids, favorite_item_ids").eq("user_id", uid).maybeSingle();
  const row = (data ?? {}) as { favorite_store_ids?: string[] | null; favorite_item_ids?: string[] | null };
  return { stores: row.favorite_store_ids ?? [], items: row.favorite_item_ids ?? [] };
}

/** อีเมลที่ขอรหัสล่าสุด + ชนิดการยืนยัน (demo = รหัสจากเซิร์ฟเวอร์ ไม่ได้ส่งอีเมล) */
let pendingLogin: { email: string } | null = null;

export const v2Part = {
  /* ---------------- จุดนัดรับของฉัน (D-082) ---------------- */
  async addPickupPoint(input) {
    const id = await rpc<string>("add_pickup_point", { p_name: input.name, p_hint: input.hint ?? null });
    const { data, error } = await sb().from("pickup_points").select("id, name, area, hint, map_x, map_y, is_example, owner_id, seed_order").eq("id", id).maybeSingle();
    if (error || !data) throw new Error("เพิ่มสถานที่แล้ว แต่โหลดข้อมูลไม่สำเร็จ ลองรีเฟรช");
    return mapPickupPoint(data as PickupPointRow) as PickupPoint;
  },
  async deletePickupPoint(id) {
    await rpc("delete_pickup_point", { p_point: id });
  },

  /* ---------------- งานในมอ: แก้ ลบ ข้อเสนอค่าหิ้ว ---------------- */
  async updateTask(id, input) {
    await rpc("update_task", { p_task: id, p_note: input.note, p_fee: Math.round(input.fee), p_dropoff_point: input.dropoffPointId ?? null });
  },
  async deleteTask(id) {
    await rpc("delete_task", { p_task: id });
  },
  async bidJob(id, input) {
    await rpc("bid_job", { p_task: id, p_fee: Number(input.fee), p_message: input.message ?? null });
  },
  async withdrawBid(id) {
    await rpc("withdraw_bid", { p_task: id });
  },
  async acceptBid(taskId, bidId) {
    await rpc("accept_bid", { p_task: taskId, p_bid: bidId });
  },
  async declineBid(taskId, bidId) {
    await rpc("decline_bid", { p_task: taskId, p_bid: bidId });
  },
  async demoTaskBid(id) {
    await rpc("demo_task_bid", { p_task: id });
  },
  async demoAcceptMyBid(id) {
    await rpc("demo_accept_my_bid", { p_task: id });
  },
  async demoAutoRelease(id) {
    await rpc("demo_auto_release", { p_task: id });
  },

  /* ---------------- ร้าน: ผู้ช่วย · ข้อมูลตัวอย่าง · ทวงลูกค้า (D-115) ---------------- */
  async addShopStaff(userId) {
    await rpc("set_shop_staff", { p_user: userId, p_add: true });
  },
  async removeShopStaff(userId) {
    await rpc("set_shop_staff", { p_user: userId, p_add: false });
  },
  async leaveShopStaff() {
    await rpc("leave_shop_staff", {});
  },
  async listMyShopInvites() {
    const uid = await currentUserId();
    if (!uid) return [];
    const { data } = await sb().from("stores").select("*").contains("invited_ids", [uid]);
    return ((data ?? []) as StoreRow[]).map(mapStore);
  },
  async respondShopInvite(storeId, accept) {
    await rpc("respond_shop_invite", { p_store: storeId, p_accept: accept });
  },
  async seedShopDemo() {
    return (await rpc<number>("seed_shop_demo")) ?? 0;
  },
  async remindShopCustomer(taskId) {
    await rpc("remind_shop_customer", { p_task: taskId });
  },

  /* ---------------- ร้าน/เมนูโปรด ---------------- */
  async getFavoriteStoreIds() {
    return (await myFavorites()).stores;
  },
  async getFavoriteItemIds() {
    return (await myFavorites()).items;
  },
  async listFavoriteMenu() {
    const ids = (await myFavorites()).items;
    if (ids.length === 0) return [];
    const { data } = await sb().from("menu_items").select("*, stores(name)").in("id", ids);
    const rows = (data ?? []) as (MenuItemRow & { stores?: { name?: string } | null })[];
    const byId = new Map(rows.map((r) => [r.id, r]));
    // ลำดับเดียวกับที่กดโปรด (ล่าสุดอยู่ท้าย array → แสดงก่อน เหมือน mock ที่ใส่ไว้หน้าสุด)
    return [...ids]
      .reverse()
      .map((id) => byId.get(id))
      .filter((r): r is NonNullable<typeof r> => Boolean(r))
      .map((r): MenuItem & { storeName: string } => ({ ...mapMenuItem(r), storeName: r.stores?.name ?? "" }));
  },
  async toggleFavoriteItem(itemId) {
    return Boolean(await rpc<boolean>("toggle_favorite", { p_kind: "item", p_id: itemId }));
  },
  async toggleFavoriteStore(storeId) {
    return Boolean(await rpc<boolean>("toggle_favorite", { p_kind: "store", p_id: storeId }));
  },

  /* ---------------- ประกาศขอยืม · ตลาด ---------------- */
  async updateRequest(id, input) {
    const budget = input.budget ? Math.round(input.budget) : null;
    await rpc("update_request", { p_request: id, p_title: input.title.trim(), p_detail: input.detail.trim(), p_budget: budget });
  },
  async updateListing(id, input) {
    await rpc("update_listing", { p_listing: id, p_title: input.title.trim(), p_price: Math.round(input.price), p_description: input.description.trim() });
  },
  async setListingStatus(id, status) {
    await rpc("set_listing_status", { p_listing: id, p_status: status });
  },
  async deleteListing(id) {
    await rpc("delete_listing", { p_listing: id });
  },

  /* ---------------- ล็อกอินด้วยรหัสทางอีเมล มจธ. ---------------- */
  /**
   * บัญชีตัวอย่าง (ข้อมูลเดโม) → เซิร์ฟเวอร์ออกรหัสให้เลย ไม่ส่งอีเมล (เปิดเมื่อ ALLOW_DEMO_RPC=true) — คืนรหัสให้หน้าจอแสดง
   * อีเมลจริง → ส่งรหัส 6 หลักทางอีเมล (Supabase Auth) — คืน "" (หน้าจอไม่แสดงรหัส)
   */
  async requestLoginCode(email) {
    const e = email.trim().toLowerCase();
    if (!KMUTT_STUDENT_EMAIL.test(e)) throw new Error("ใช้อีเมลมหาวิทยาลัยที่ลงท้ายด้วย @mail.kmutt.ac.th เท่านั้น");
    let res: Response | null = null;
    try {
      res = await fetch("/api/auth/login-code", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: e }),
      });
    } catch {
      res = null;
    }
    if (res?.status === 429) throw new Error("ขอรหัสถี่เกินไป รอสักครู่แล้วลองใหม่");
    if (res?.ok) {
      const body = (await res.json().catch(() => ({}))) as { code?: string };
      if (body.code && /^\d{6}$/.test(body.code)) {
        pendingLogin = { email: e };
        return body.code;
      }
    }
    const { error } = await sb().auth.signInWithOtp({ email: e, options: { shouldCreateUser: true } });
    if (error) {
      const msg = error.message.toLowerCase();
      if (error.status === 429 || msg.includes("rate limit") || msg.includes("security purposes")) {
        throw new Error("ขอรหัสถี่เกินไป รอสักครู่แล้วลองใหม่");
      }
      throw new Error("ส่งรหัสไม่สำเร็จ ลองอีกครั้ง");
    }
    pendingLogin = { email: e };
    return "";
  },
  async confirmLoginCode(email, code) {
    const e = email.trim().toLowerCase();
    if (!pendingLogin || pendingLogin.email !== e) throw new Error("ขอรหัสใหม่อีกครั้ง");
    const token = code.trim();
    if (!/^\d{6}$/.test(token)) throw new Error("รหัสไม่ถูกต้อง ลองใหม่อีกครั้ง");
    const { error } = await sb().auth.verifyOtp({ email: e, token, type: "email" });
    if (error) throw new Error("รหัสไม่ถูกต้อง ลองใหม่อีกครั้ง");
    pendingLogin = null;
    resetUserCache();
    // เข้าแล้วอยู่โหมดผู้ใช้ (เหมือน mock) · ไม่ทำให้ล็อกอินล้มถ้าตั้งโหมดไม่ได้
    await rpc("set_role", { p_role: "user" }, { silent: true }).catch(() => undefined);
    emitChange();
  },

  /* ---------------- บัญชี ---------------- */
  async setMyName(name) {
    await rpc("set_my_name", { p_name: name });
  },
  async setMyFaculty(faculty, year) {
    await rpc("set_my_faculty", { p_faculty: faculty, p_year: year });
  },
  async setMyPhone(phone) {
    await rpc("set_my_phone", { p_phone: phone });
  },
  async setMyUsername(username) {
    await requireUserId();
    await rpc("set_my_username", { p_username: username });
  },

  /* ---------------- กิจกรรม ---------------- */
  async getActivityChat(id) {
    if (!(await currentUserId())) return null;
    return (await rpc<string | null>("activity_chat", { p_activity: id }, { silent: true })) ?? null;
  },
} satisfies Pick<DataSource, V2Keys>;
