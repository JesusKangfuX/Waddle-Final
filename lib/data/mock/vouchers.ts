/**
 * คูปองส่วนลดใน mock — กติกาเดียวกับ _voucher_quote / _voucher_json ใน migration 20261210002500 (D-120)
 */
import type { Task, Voucher, VoucherDef, VoucherState } from "@/lib/data/types";
import { KIND_LABEL } from "@/lib/services";

export type VoucherUse = {
  id: string;
  voucherId: string;
  taskId: string;
  discount: number;
  status: "used" | "returned";
  at: string;
};
export type VoucherClaim = { voucherId: string; claimedAt: string };

const normalize = (code: string) => code.replace(/\s/g, "").toUpperCase();

export function findVoucher(defs: VoucherDef[], code: string): VoucherDef {
  const c = normalize(code);
  if (!c) throw new Error("กรอกโค้ดคูปองก่อน");
  const v = defs.find((d) => d.code === c);
  if (!v) throw new Error(`ไม่พบโค้ด ${c} — ตรวจตัวสะกดอีกครั้ง`);
  return v;
}

const bkk = (iso: string) =>
  new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Bangkok",
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  })
    .format(new Date(iso))
    .replace(",", "");

/** ส่วนลดของคูปองสำหรับงานนี้ (ไม่ส่งงาน = เช็กแค่ว่ายังใช้ได้) · ใช้ไม่ได้ → discount 0 + reason */
export function quoteVoucher(
  v: VoucherDef,
  uses: VoucherUse[],
  t?: Pick<Task, "id" | "kind" | "total">,
): { discount: number; reason?: string } {
  const now = Date.now();
  const live = uses.filter(
    (u) => u.voucherId === v.id && u.status === "used" && u.taskId !== t?.id,
  );
  if (now < Date.parse(v.startsAt))
    return { discount: 0, reason: `คูปองนี้ใช้ได้ตั้งแต่ ${bkk(v.startsAt)} น.` };
  if (v.endsAt && now >= Date.parse(v.endsAt))
    return { discount: 0, reason: "คูปองนี้หมดอายุแล้ว" };
  if (live.length >= v.perUserLimit)
    return { discount: 0, reason: "คุณใช้คูปองนี้ครบสิทธิ์แล้ว" };
  // mock มีผู้ใช้คนเดียว: นับเฉพาะของฉันกับจำนวนจำกัดทั้งหมด
  if (v.totalLimit !== undefined && live.length >= v.totalLimit)
    return { discount: 0, reason: "คูปองนี้ถูกใช้ครบจำนวนแล้ว" };
  if (!t) return { discount: 0 };
  if (v.kinds && !v.kinds.includes(t.kind))
    return {
      discount: 0,
      reason: `คูปองนี้ใช้กับ ${v.kinds.map((k) => KIND_LABEL[k]).join(" · ")} เท่านั้น`,
    };
  if (t.total < v.minSpend)
    return { discount: 0, reason: `ยอดขั้นต่ำ ฿${v.minSpend} (ยอดนี้ ฿${t.total})` };
  let d =
    v.discountType === "fixed"
      ? v.amount
      : Math.floor((t.total * v.amount) / 100);
  if (v.maxDiscount !== undefined) d = Math.min(d, v.maxDiscount);
  d = Math.min(d, t.total);
  return d > 0 ? { discount: d } : { discount: 0, reason: "ยอดนี้ใช้คูปองไม่ได้" };
}

export function toVoucher(
  v: VoucherDef,
  claims: VoucherClaim[],
  uses: VoucherUse[],
  t?: Pick<Task, "id" | "kind" | "total">,
): Voucher {
  const now = Date.now();
  const used = uses.filter(
    (u) => u.voucherId === v.id && u.status === "used",
  ).length;
  const claimed = claims.some((c) => c.voucherId === v.id);
  const state: VoucherState =
    v.endsAt && now >= Date.parse(v.endsAt)
      ? "expired"
      : used >= v.perUserLimit
        ? "used"
        : v.totalLimit !== undefined && used >= v.totalLimit
          ? "sold_out"
          : now < Date.parse(v.startsAt)
            ? "upcoming"
            : claimed
              ? "ready"
              : "claimable";
  const { listed: _listed, totalLimit, ...rest } = v;
  void _listed;
  const out: Voucher = { ...rest, claimed, usedCount: used, state };
  if (totalLimit !== undefined) out.remaining = Math.max(totalLimit - used, 0);
  if (t) {
    const q = quoteVoucher(v, uses, t);
    out.discount = q.discount;
    out.usable = !q.reason;
    if (q.reason) out.reason = q.reason;
  }
  return out;
}

const RANK: Record<VoucherState, number> = {
  ready: 0,
  claimable: 1,
  upcoming: 2,
  used: 3,
  sold_out: 3,
  expired: 3,
};

/** รายการคูปองแบบเดียวกับ list_vouchers */
export function listVouchers(
  defs: VoucherDef[],
  claims: VoucherClaim[],
  uses: VoucherUse[],
  t?: Pick<Task, "id" | "kind" | "total">,
): Voucher[] {
  const now = Date.now();
  return defs
    .filter((v) => {
      if (claims.some((c) => c.voucherId === v.id)) return true;
      if (!v.listed || (v.endsAt && Date.parse(v.endsAt) <= now)) return false;
      const used = uses.filter(
        (u) => u.voucherId === v.id && u.status === "used",
      ).length;
      return v.totalLimit === undefined || used < v.totalLimit;
    })
    .map((v) => toVoucher(v, claims, uses, t))
    .filter((v) => !t || ["ready", "claimable", "upcoming"].includes(v.state))
    .sort(
      (a, b) =>
        RANK[a.state] - RANK[b.state] ||
        (a.endsAt ?? "9999").localeCompare(b.endsAt ?? "9999"),
    );
}

/** คูปองตัวอย่าง (seed) — ใช้ทั้ง mock และ supabase/seed (generate-seed.ts) */
export function createVoucherSeed(now: number): {
  vouchers: VoucherDef[];
  claims: VoucherClaim[];
} {
  const at = (minutes: number) =>
    new Date(now + minutes * 60_000).toISOString();
  const DAY = 24 * 60;
  const vouchers: VoucherDef[] = [
    {
      id: "vc-welcome",
      code: "WELCOME20",
      title: "ลด ฿20 ทุกบริการ",
      description: "สำหรับเพื่อนใหม่ใน Waddle · ยอดขั้นต่ำ ฿50",
      discountType: "fixed",
      amount: 20,
      minSpend: 50,
      listed: true,
      startsAt: at(-7 * DAY),
      endsAt: at(30 * DAY),
      perUserLimit: 1,
    },
    {
      id: "vc-food15",
      code: "FOOD15",
      title: "สั่งอาหารลด 15%",
      description: "ลดสูงสุด ฿30 · ใช้กับสั่งอาหารเท่านั้น",
      discountType: "percent",
      amount: 15,
      maxDiscount: 30,
      minSpend: 0,
      kinds: ["food"],
      listed: true,
      startsAt: at(-DAY),
      endsAt: at(7 * DAY),
      totalLimit: 200,
      perUserLimit: 3,
    },
    {
      id: "vc-freelance",
      code: "HIRE100",
      title: "จ้างฟรีแลนซ์ลด ฿100",
      description: "ยอดจ้างขั้นต่ำ ฿1,000",
      discountType: "fixed",
      amount: 100,
      minSpend: 1000,
      kinds: ["freelance"],
      listed: true,
      startsAt: at(-DAY),
      endsAt: at(30 * DAY),
      perUserLimit: 1,
    },
    {
      id: "vc-exam",
      code: "EXAMWEEK",
      title: "ช่วงสอบ ลด 10%",
      description: "ฝากซื้อของ ปริ้นงาน จองที่นั่งห้องสมุด · ลดสูงสุด ฿25",
      discountType: "percent",
      amount: 10,
      maxDiscount: 25,
      minSpend: 0,
      kinds: ["custom", "library", "parcel"],
      listed: true,
      startsAt: at(5 * DAY),
      endsAt: at(19 * DAY),
      perUserLimit: 2,
    },
    {
      id: "vc-kmutt",
      code: "KMUTT50",
      title: "โค้ดลับ มจธ. ลด ฿50",
      description: "กรอกโค้ดเพื่อเก็บ · ยอดขั้นต่ำ ฿150",
      discountType: "fixed",
      amount: 50,
      minSpend: 150,
      listed: false,
      startsAt: at(-DAY),
      endsAt: at(14 * DAY),
      totalLimit: 50,
      perUserLimit: 1,
    },
    {
      id: "vc-loy",
      code: "LOYKRATHONG",
      title: "ลอยกระทง ลด ฿15",
      description: "หมดอายุแล้ว (ตัวอย่างคูปองที่ใช้ไม่ได้)",
      discountType: "fixed",
      amount: 15,
      minSpend: 0,
      listed: true,
      startsAt: at(-40 * DAY),
      endsAt: at(-10 * DAY),
      perUserLimit: 1,
    },
  ];
  return {
    vouchers,
    claims: [
      { voucherId: "vc-welcome", claimedAt: at(-2 * DAY) },
      { voucherId: "vc-loy", claimedAt: at(-30 * DAY) },
    ],
  };
}
