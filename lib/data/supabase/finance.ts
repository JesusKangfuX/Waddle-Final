/**
 * การเงินบนฐานจริง (migration 20261210002100) — ใช้เมื่อเปิด NEXT_PUBLIC_FREELANCE_DB (ไปพร้อมฟรีแลนซ์)
 * กระเป๋า Waddle ฝั่งผู้จ่าย: credit_entries (ยอด = ผลรวม) · เติมเงินผ่าน rpc top_up
 * ถอนรายได้: payouts · rpc withdraw_earnings (ฐานตรวจยอดที่ถอนได้)
 * จ่ายงานจากกระเป๋า = payTask(id, "credit") ใน tasks.ts · งานที่ถูกยกเลิก/คืนเงิน ฐานคืนเข้ากระเป๋าให้เอง
 */
import type { DataSource } from "@/lib/data/source";
import type { CreditEntry, Payout } from "@/lib/data/types";
import { currentUserId, sb } from "@/lib/data/supabase/session";
import { rpc } from "@/lib/data/supabase/rpc";
import type { Row } from "@/lib/data/supabase/mappers";

const mapCredit = (r: Row): CreditEntry => ({
  id: String(r.id),
  label: String(r.label),
  amount: Number(r.amount),
  at: String(r.at),
  ...(r.bank ? { bank: String(r.bank) } : {}),
  // withdraw_earnings ไม่ผูกงาน ไม่มีธนาคาร · เงินคืนผูกงานเสมอ
  ...(!r.bank && !r.task_id && Number(r.amount) > 0 ? { earnings: true as const } : {}),
});

const mapPayout = (r: Row): Payout => ({
  id: String(r.id),
  scope: r.scope === "shop" ? "shop" : "rider",
  amount: Number(r.amount),
  at: String(r.at),
  bank: String(r.bank),
  ...(r.store_id || r.storeId ? { storeId: String(r.store_id ?? r.storeId) } : {}),
});

async function creditRows(): Promise<Row[]> {
  const uid = await currentUserId();
  if (!uid) return [];
  const { data, error } = await sb().from("credit_entries").select("id, label, amount, bank, at, task_id").eq("user_id", uid).order("at", { ascending: false });
  if (error) throw new Error("โหลดกระเป๋าเงินไม่สำเร็จ ลองอีกครั้ง");
  return (data ?? []) as Row[];
}

export const financePart: Pick<DataSource, "getCredit" | "listCreditLog" | "topUp" | "listPayouts" | "withdraw"> = {
  async getCredit() {
    const rows = await creditRows();
    return rows.reduce((n, r) => n + Number(r.amount), 0);
  },

  async listCreditLog() {
    return (await creditRows()).map(mapCredit);
  },

  async topUp(amount, bank) {
    return rpc<number>("top_up", { p_amount: Math.round(amount), p_bank: bank });
  },

  async listPayouts() {
    const uid = await currentUserId();
    if (!uid) return [];
    const { data, error } = await sb().from("payouts").select("id, scope, amount, bank, store_id, at").eq("user_id", uid).order("at", { ascending: false });
    if (error) throw new Error("โหลดประวัติถอนเงินไม่สำเร็จ ลองอีกครั้ง");
    return ((data ?? []) as Row[]).map(mapPayout);
  },

  async withdraw(scope, amount, bank) {
    const p = await rpc<Row>("withdraw_earnings", { p_scope: scope, p_amount: Math.round(amount), p_bank: bank });
    return mapPayout(p);
  },
};
