/**
 * ฟังก์ชันตะกร้า/สั่งอาหาร/ร้านนักศึกษา/ตลาด (supabase/migrations/20261207000650_cart_shops_market.sql)
 * main agent รวมเข้า RPC ใน lib/server/rpc-registry.ts
 * ชื่อพารามิเตอร์ใน texts ต้องตรงกับ SQL (p_…) — ข้อความไม่ผ่านการคัดกรอง = ไม่เรียกฟังก์ชันเลย (D-023)
 */
import type { RpcArgs, RpcSpec } from "@/lib/server/rpc-registry";

const str = (v: unknown): string | undefined => (typeof v === "string" ? v : undefined);
const obj = (v: unknown): RpcArgs => (v && typeof v === "object" && !Array.isArray(v) ? (v as RpcArgs) : {});
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);

export const MARKET_RPC: Record<string, RpcSpec> = {
  /* ---------- ตะกร้า + สั่งอาหาร ---------- */
  cart_add: { where: "หมายเหตุเมนู", texts: (a) => [str(a.p_note)] },
  cart_update_qty: { where: "แก้จำนวนในตะกร้า" },
  cart_set_pickup: { where: "เลือกจุดรับ" },
  cart_set_round: { where: "เลือกรอบสั่งรวม" },
  cart_set_fulfil: { where: "เลือกวิธีรับของ" },
  cart_add_listing: { where: "ใส่ของจากตลาดลงตะกร้า" },
  cart_clear: { where: "ล้างตะกร้า" },
  checkout_cart: { where: "หมายเหตุถึงมด", texts: (a) => [str(a.p_note)] },

  /* ---------- ร้านของนักศึกษา (FR-31..34) ---------- */
  create_shop: {
    where: "เปิดร้าน",
    what: "เปิดร้าน",
    texts: (a) => [str(a.p_name), str(a.p_tagline), str(a.p_allergens), str(a.p_open_hours)],
  },
  update_shop: {
    where: "แก้ร้าน",
    what: "แก้ร้าน",
    texts: (a) => [str(obj(a.p_patch).tagline), str(obj(a.p_patch).openHours)],
  },
  add_product: {
    where: "สินค้าในร้าน",
    what: "ลงสินค้า",
    texts: (a) => [str(a.p_name), str(a.p_description), str(a.p_allergens), str(a.p_section), str(a.p_option_group), ...list(a.p_options).map(str)],
  },
  update_product: {
    where: "สินค้าในร้าน",
    what: "แก้สินค้า",
    texts: (a) => [str(obj(a.p_patch).name), str(obj(a.p_patch).description)],
  },
  remove_product: { where: "ลบสินค้า" },

  /* ---------- ตลาด ---------- */
  create_listing: { where: "ตลาด", texts: (a) => [str(a.p_title), str(a.p_description)] },
};
