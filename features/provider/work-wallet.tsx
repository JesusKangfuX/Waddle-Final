"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowDownLeft, ArrowDownToLine, Wallet, ArrowUpRight, Bike, BriefcaseBusiness, Check, Hourglass, Landmark, ShieldCheck } from "lucide-react";
import { data, useMutation, useQuery } from "@/lib/data";
import { baht, timeAgo } from "@/lib/format";
import { sanitizeBaht } from "@/lib/money";
import { toast } from "@/lib/toast";
import { Button } from "@/components/ui/button";
import { ListSkeleton } from "@/components/ui/skeleton";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { TopBar } from "@/components/ui/top-bar";
import { BANKS } from "@/features/home/wallet-card";
import { entryParts, entryTitle, isWorkEntry, refundTo, walletSummary } from "@/features/provider/earnings";
import { cn } from "@/lib/utils";

/** ถอนขั้นต่ำต่อครั้ง (ตรงกับ data.withdraw) */
export const WITHDRAW_MIN = 20;

/**
 * ถอนเงิน (ใช้ร่วม: โหมดรับงาน / ร้านค้า) — ใส่ยอดหรือกดปุ่มลัด · เลือกบัญชี · สรุปก่อนยืนยัน
 * DEMO: ไม่โอนเงินจริง บันทึกเป็นประวัติการถอน
 */
export function WithdrawSheet({ scope, available, open, onOpenChange, target }: { scope: "rider" | "shop"; available: number; open: boolean; onOpenChange: (v: boolean) => void; target: string }) {
  const [amount, setAmount] = useState("");
  const [draft, setDraft] = useState<string | null>(null);
  const [bank, setBank] = useState(BANKS[0].id);
  const withdraw = useMutation(data.withdraw);
  const n = Number(amount);
  const ok = n >= WITHDRAW_MIN && n <= available;
  const quick = [100, 500].filter((x) => x < available);
  const submit = async () => {
    const res = await withdraw.mutate(scope, n, bank);
    if (!res.ok) return;
    toast(bank === "WADDLE_WALLET" ? `โอน ${baht(n)} เข้ากระเป๋า Waddle แล้ว` : `ถอน ${baht(n)} เข้า ${bank} แล้ว (DEMO)`, "success");
    setAmount("");
    onOpenChange(false);
  };
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent>
        <SheetTitle>ถอนเงิน</SheetTitle>
        <SheetDescription>{`ถอนได้สูงสุด ${baht(available)} · เข้าบัญชี ${target} · ขั้นต่ำ ${baht(WITHDRAW_MIN)} · จำลอง (DEMO) ไม่โอนเงินจริง`}</SheetDescription>
        <div className="flex flex-col gap-4 py-4">
          <label className="flex flex-col gap-1.5 text-sm font-semibold text-ink">
            จำนวนเงินที่ถอน
            <span className="relative">
              <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-lg font-bold text-ink-muted">฿</span>
              <input
                inputMode="numeric"
                value={draft ?? amount}
                onChange={(e) => {
                  const raw = e.target.value.replace(/[^\d.,]/g, "");
                  setDraft(raw);
                  setAmount(sanitizeBaht(raw, 7));
                }}
                onBlur={() => setDraft(null)}
                placeholder="0"
                aria-invalid={amount !== "" && !ok}
                className="h-14 w-full rounded-2xl border border-line bg-white pl-9 pr-3 text-2xl font-bold tabular-nums outline-none focus-visible:border-orange-500 focus-visible:ring-4 focus-visible:ring-orange-500/20"
              />
            </span>
            {amount !== "" && !ok ? <span className="text-xs font-normal text-red-700">{n < WITHDRAW_MIN ? `ถอนขั้นต่ำ ${baht(WITHDRAW_MIN)}` : `เกินยอดที่ถอนได้ (${baht(available)})`}</span> : null}
          </label>
          <div className="flex flex-wrap gap-2">
            {quick.map((x) => (
              <button key={x} type="button" onClick={() => setAmount(String(x))} className="press h-9 rounded-full bg-cream-deep px-3.5 text-sm font-semibold text-ink">
                {baht(x)}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setAmount(String(available))}
              disabled={available < WITHDRAW_MIN}
              className="press h-9 rounded-full bg-orange-100 px-3.5 text-sm font-semibold text-orange-700 disabled:opacity-50"
            >
              ถอนทั้งหมด
            </button>
          </div>
          <div role="radiogroup" aria-label="ถอนเข้าบัญชี" className="flex flex-col gap-2">
            <p className="text-sm font-semibold text-ink">ถอนเข้าบัญชี</p>
            {[
              { id: "WADDLE_WALLET", label: "ใช้จ่ายในแอป (กระเป๋า Waddle)", dot: "bg-orange-600", acct: "" },
              ...BANKS.slice(0, 3).map((x, i) => ({ ...x, acct: `xxx-x-x${1234 + i * 111}-x (ตัวอย่าง)` })),
            ].map((b) => (
              <button
                key={b.id}
                type="button"
                role="radio"
                aria-checked={bank === b.id}
                onClick={() => setBank(b.id)}
                className={cn(
                  "press flex min-h-12 items-center gap-3 rounded-2xl border-2 px-3 text-left font-medium outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30",
                  bank === b.id ? "border-orange-500 bg-orange-50" : "border-line bg-white",
                )}
              >
                <span aria-hidden className={cn("size-3 shrink-0 rounded-full", b.dot)} />
                <span className="min-w-0 flex-1">
                  {b.label}
                  {b.acct ? <span className="block text-xs font-normal text-ink-muted">{b.acct}</span> : null}
                </span>
                {bank === b.id ? <Check className="size-5 text-orange-700" aria-hidden /> : null}
              </button>
            ))}
          </div>
          {ok ? <p className="rounded-xl bg-grass-100 px-3 py-2 text-sm text-ink">{`ได้รับ ${baht(n)} เต็มจำนวน (ไม่มีค่าธรรมเนียมช่วงทดลอง) · เหลือในกระเป๋า ${baht(available - n)}`}</p> : null}
          <Button size="lg" onClick={submit} loading={withdraw.pending} disabled={!ok}>
            <Landmark aria-hidden /> {ok ? `ยืนยันถอน ${baht(n)}` : amount === "" ? "ใส่จำนวนเงิน" : n < WITHDRAW_MIN ? `ขั้นต่ำ ${baht(WITHDRAW_MIN)}` : "เกินยอดที่ถอนได้"}
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}

type Row = { id: string; title: string; sub: string; amount: number; kind: "in" | "hold" | "refund" | "out" };

/** รายได้โหมดรับงาน: ยอดถอนได้ + ปุ่มถอน · แยกรายได้รับหิ้ว/ฟรีแลนซ์ · รายการเงินเข้า/ระบบถือไว้/ประวัติถอน (ไม่มียอดขาย — อยู่ในโหมดร้านค้า) */
/** เงินโหมดรับงาน (ไม่รวมยอดขาย): ถอนได้ = รายได้ + เงินคืนค่าของ − ถอนไปแล้ว */
export function useWorkMoney() {
  const { data: entries, loading } = useQuery("wallet", () => data.listWallet());
  const { data: jobs } = useQuery("my-jobs", () => data.listMyJobs());
  const { data: payouts } = useQuery("payouts", () => data.listPayouts());
  const taskOf = (id: string) => jobs?.find((t) => t.id === id);
  const work = (entries ?? []).filter((e) => isWorkEntry(e, taskOf(e.taskId)));
  const sum = walletSummary(work, jobs);
  const riderPayouts = (payouts ?? []).filter((p) => p.scope === "rider");
  const paid = riderPayouts.reduce((s, p) => s + p.amount, 0);
  const available = Math.max(0, sum.work + sum.reimbursed - paid);
  return { loading: loading && !entries, entries, work, sum, riderPayouts, paid, available, taskOf };
}

export function WorkWallet() {
  const { loading, entries, work, sum, riderPayouts, available, taskOf } = useWorkMoney();
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<"in" | "hold" | "out">("in");
  // เงินยังโหลดไม่เสร็จ: ไม่โชว์ ฿0 (คนรับงานจะนึกว่าเงินหาย)
  if (loading) return <ListSkeleton rows={4} />;

  const rows: Record<typeof tab, Row[]> = {
    in: work
      .filter((e) => e.kind !== "hold")
      .map((e) => ({
        id: e.id,
        title: entryTitle(e),
        sub: e.kind === "refund" ? `${refundTo(e, taskOf(e.taskId))} · ไม่นับเป็นรายได้ · ${timeAgo(e.at)}` : `${entryParts(e, taskOf(e.taskId)) || "รายได้"} · ${timeAgo(e.at)}`,
        amount: e.amount,
        kind: e.kind === "refund" ? "refund" : "in",
      })),
    hold: work.filter((e) => e.kind === "hold").map((e) => ({ id: e.id, title: entryTitle(e), sub: `รอลูกค้ายืนยัน · ${timeAgo(e.at)}`, amount: e.amount, kind: "hold" })),
    out: riderPayouts.map((p) => ({ id: p.id, title: p.bank === "WADDLE_WALLET" ? "โอนเข้ากระเป๋า Waddle" : `ถอนเข้า ${p.bank}`, sub: timeAgo(p.at), amount: p.amount, kind: "out" })),
  };
  const tabs = [
    { key: "in" as const, label: "เงินเข้า", n: rows.in.filter((x) => x.kind === "in").length },
    { key: "hold" as const, label: "ระบบถือไว้", n: rows.hold.length },
    { key: "out" as const, label: "ถอนแล้ว", n: rows.out.length },
  ];

  return (
    <div className="flex flex-col gap-4">
      {/* ยอดถอนได้ + ปุ่มถอน */}
      <section aria-label="ยอดที่ถอนได้" className="flex flex-col gap-3 rounded-2xl bg-white px-4 py-4 shadow-soft">
        <div className="flex items-center gap-3.5">
          <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-orange-50 text-orange-600">
            <Wallet className="size-6" aria-hidden />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[13px] leading-tight text-ink-muted">ถอนได้ตอนนี้</span>
            <span className="block text-2xl font-bold leading-tight text-ink" data-testid="rider-available">
              {baht(available)}
            </span>
          </span>
          <Button className="h-10 px-4 text-[15px]" onClick={() => setOpen(true)} disabled={available < WITHDRAW_MIN}>
            <ArrowDownToLine aria-hidden /> ถอนเงิน
          </Button>
        </div>
        <p className="flex items-center gap-1.5 rounded-xl bg-orange-50 px-3 py-2 text-sm text-ink-soft">
          <Hourglass className="size-4 shrink-0 text-orange-600" aria-hidden />
          {`ระบบถือไว้ ${baht(sum.held)} · เข้ายอดถอนได้เมื่อลูกค้ายืนยันงาน`}
        </p>
      </section>

      {/* แยกรายได้ */}
      <div className="grid grid-cols-2 gap-2.5">
        <Stat icon={<Bike className="size-4" aria-hidden />} label="รายได้รับหิ้ว" value={baht(sum.errand)} href="/ant/jobs?part=errand" />
        <Stat icon={<BriefcaseBusiness className="size-4" aria-hidden />} label="รายได้ฟรีแลนซ์" value={baht(sum.freelance)} href="/ant/jobs?part=freelance" />
      </div>

      {/* รายการ */}
      <section aria-labelledby="wallet-rows" className="flex flex-col gap-2">
        <h2 id="wallet-rows" className="text-lg font-bold text-ink">
          รายการ
        </h2>
        <div role="radiogroup" aria-label="ประเภทรายการ" className="grid grid-cols-3 gap-1 rounded-full bg-cream-deep p-1">
          {tabs.map((x) => (
            <button
              key={x.key}
              type="button"
              role="radio"
              aria-checked={tab === x.key}
              onClick={() => setTab(x.key)}
              className={cn("press flex h-9 items-center justify-center gap-1 rounded-full text-xs font-semibold outline-none", tab === x.key ? "bg-white text-ink shadow-pop-sm" : "text-ink-muted")}
            >
              {x.label}
              {x.n ? <span className="text-ink-muted">{x.n}</span> : null}
            </button>
          ))}
        </div>
        {loading || !entries ? (
          <ListSkeleton rows={3} />
        ) : rows[tab].length ? (
          <ul className="divide-y divide-ink/6 rounded-2xl bg-white shadow-soft">
            {rows[tab].map((r) => (
              <li key={r.id} className="flex items-center gap-3 p-3">
                <span
                  className={cn(
                    "grid size-10 shrink-0 place-items-center rounded-full",
                    r.kind === "in" ? "bg-grass-100 text-grass-700" : r.kind === "hold" ? "bg-sun-100 text-sun-700" : "bg-cream-deep text-ink-soft",
                  )}
                >
                  {r.kind === "hold" ? (
                    <Hourglass className="size-5" aria-hidden />
                  ) : r.kind === "in" ? (
                    <ArrowDownLeft className="size-5" aria-hidden />
                  ) : (
                    <ArrowUpRight className="size-5" aria-hidden />
                  )}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold text-ink">{r.title}</span>
                  <span className="block truncate text-xs text-ink-muted">{r.sub}</span>
                </span>
                <span
                  className={cn(
                    "shrink-0 font-bold tabular-nums",
                    r.kind === "in" ? "text-grass-700" : r.kind === "hold" ? "text-sun-700" : r.kind === "refund" ? "text-ink-muted line-through" : "text-ink",
                  )}
                >
                  {r.kind === "out" ? "−" : r.kind === "refund" ? "" : "+"}
                  {baht(r.amount)}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="rounded-2xl border border-dashed border-line-strong p-4 text-center text-sm text-ink-muted">
            {tab === "out" ? "ยังไม่เคยถอนเงิน" : tab === "hold" ? "ไม่มีเงินที่รอลูกค้ายืนยัน" : "ยังไม่มีรายได้ · รับงานแรกได้ที่หน้าหลัก"}
          </p>
        )}
      </section>

      <p className="flex items-start gap-1.5 text-xs text-ink-muted">
        <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden />
        ช่วงทดลองยังไม่หักค่าธรรมเนียม ได้เต็มจำนวน · ถอนได้เฉพาะเงินที่เข้ากระเป๋าแล้ว (DEMO ไม่โอนเงินจริง)
      </p>
      <WithdrawSheet scope="rider" available={available} open={open} onOpenChange={setOpen} target="ที่เลือก" />
    </div>
  );
}

function Stat({ label, value, hint, icon, href }: { label: string; value: string; hint?: string; icon?: React.ReactNode; href?: string }) {
  // ลิงก์ครอบ dt/dd ไม่ได้ (dl ต้องมี dt/dd เป็นลูกตรง · B-32) → dl อยู่ในการ์ดแต่ละใบ
  const body = (
    <dl>
      <dt className="flex items-center gap-1 text-xs text-ink-muted">
        {icon}
        {label}
      </dt>
      <dd className="text-xl font-bold tabular-nums text-ink">{value}</dd>
      {hint ? <dd className="text-[11px] leading-snug text-ink-muted">{hint}</dd> : null}
    </dl>
  );
  return href ? (
    <Link href={href} className="press rounded-2xl bg-white p-3 shadow-soft outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30">
      {body}
    </Link>
  ) : (
    <div className="rounded-2xl bg-white p-3 shadow-soft">{body}</div>
  );
}

/** แท็บ "รายได้" ของโหมดรับงาน */
export function WorkWalletScreen() {
  return (
    <>
      <TopBar title="รายได้" subtitle="รายได้จากงานรับหิ้วและฟรีแลนซ์ · ถอนเงิน (DEMO)" hideBack />
      <div className="px-4 pb-8">
        <WorkWallet />
      </div>
    </>
  );
}
