/**
 * คูปองส่วนลด (migration 20261210002500 · D-120) — อ่าน/เขียนผ่าน RPC ทั้งหมด (ตารางไม่เปิดให้ client อ่านตรง)
 * ใช้คูปองตอนจ่าย = payTask(id, method, code) ใน tasks.ts
 */
import type { DataSource } from "@/lib/data/source";
import type {
  ServiceKind,
  Voucher,
  VoucherQuote,
  VoucherState,
} from "@/lib/data/types";
import { rpc } from "@/lib/data/supabase/rpc";
import type { Row } from "@/lib/data/supabase/mappers";

const STATES: VoucherState[] = [
  "ready",
  "claimable",
  "upcoming",
  "used",
  "sold_out",
  "expired",
];
const optNum = (v: unknown) =>
  v === null || v === undefined ? undefined : Number(v);

export function mapVoucher(r: Row): Voucher {
  const v: Voucher = {
    id: String(r.id),
    code: String(r.code),
    title: String(r.title),
    discountType: r.discountType === "percent" ? "percent" : "fixed",
    amount: Number(r.amount),
    minSpend: Number(r.minSpend ?? 0),
    startsAt: String(r.startsAt),
    perUserLimit: Number(r.perUserLimit ?? 1),
    claimed: Boolean(r.claimed),
    usedCount: Number(r.usedCount ?? 0),
    state: STATES.includes(r.state as VoucherState)
      ? (r.state as VoucherState)
      : "expired",
  };
  if (r.description) v.description = String(r.description);
  if (r.maxDiscount != null) v.maxDiscount = Number(r.maxDiscount);
  if (Array.isArray(r.kinds)) v.kinds = r.kinds as ServiceKind[];
  if (r.endsAt) v.endsAt = String(r.endsAt);
  if (r.remaining != null) v.remaining = Number(r.remaining);
  if (r.discount != null) v.discount = optNum(r.discount);
  if (r.usable != null) v.usable = Boolean(r.usable);
  if (r.reason) v.reason = String(r.reason);
  return v;
}

export const voucherPart: Pick<
  DataSource,
  "listVouchers" | "claimVoucher" | "quoteVoucher"
> = {
  async listVouchers(taskId) {
    const rows = await rpc<Row[]>(
      "list_vouchers",
      taskId ? { p_task: taskId } : {},
    );
    return (rows ?? []).map(mapVoucher);
  },
  async claimVoucher(code) {
    return mapVoucher(await rpc<Row>("claim_voucher", { p_code: code }));
  },
  async quoteVoucher(taskId, code) {
    const q = await rpc<Row>("quote_voucher", { p_task: taskId, p_code: code });
    return {
      voucherId: String(q.voucherId),
      code: String(q.code),
      title: String(q.title),
      discount: Number(q.discount),
      total: Number(q.total),
      payable: Number(q.payable),
    } satisfies VoucherQuote;
  },
};
