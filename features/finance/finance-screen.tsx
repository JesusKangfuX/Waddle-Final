"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowDownLeft, ArrowUpRight, BadgeCheck, Bike, Crown, MessageCircle, Package, Store as StoreIcon, UserRound, UserPlus, X } from "lucide-react";
import { data, useMutation, useQuery } from "@/lib/data";
import { baht, timeAgo } from "@/lib/format";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { TopBar } from "@/components/ui/top-bar";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { BANKS, WalletCard } from "@/features/home/wallet-card";
import { walletSummary } from "@/features/provider/earnings";

const MODE_TITLE = { user: "ลูกค้า", ant: "ไรเดอร์", shop: "ร้านค้า" } as const;

/**
 * แท็บ "การเงิน" (D-115): หน้าเปลี่ยนตามโหมดใช้งาน (เปลี่ยนโหมดที่ ฉัน › ตั้งค่า)
 * จ้าง/ฝากงาน = ค่าใช้จ่ายอย่างเดียว · รับงาน = รายรับ/ถอน/รับงาน · ร้านค้า = ออเดอร์/รายได้/Host + ผู้ช่วย
 */
export function FinanceScreen() {
  const { data: session } = useQuery("session", () => data.getSession());
  const mode = session?.role ?? "user";
  return (
    <>
      <TopBar title="การเงิน" subtitle={`โหมด${MODE_TITLE[mode]} · เปลี่ยนโหมดที่ ฉัน › ตั้งค่า`} />
      <div className="flex flex-col gap-4 px-4 pb-8">{mode === "ant" ? <RiderPanel /> : mode === "shop" ? <ShopPanel /> : <CustomerPanel />}</div>
    </>
  );
}

function Row({ icon, title, sub, amount, tone }: { icon: "in" | "out"; title: string; sub: string; amount: string; tone: "plus" | "minus" | "muted" }) {
  return (
    <li className="flex items-center gap-3 p-3">
      <span className={cn("grid size-10 shrink-0 place-items-center rounded-full", icon === "in" ? "bg-grass-100" : "bg-cream-deep")}>
        {icon === "in" ? <ArrowDownLeft className="size-5" aria-hidden /> : <ArrowUpRight className="size-5" aria-hidden />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold">{title}</span>
        <span className="block text-xs text-ink-muted">{sub}</span>
      </span>
      <span className={cn("font-bold", tone === "plus" ? "text-grass-700" : tone === "minus" ? "text-ink" : "text-ink-muted")}>{amount}</span>
    </li>
  );
}

function QuickLink({ href, icon: Icon, label }: { href: string; icon: typeof UserRound; label: string }) {
  return (
    <Link href={href} className="press flex flex-1 flex-col items-center gap-1 rounded-2xl bg-white p-3 text-center text-sm font-medium shadow-soft outline-none">
      <Icon className="size-5 text-orange-600" aria-hidden />
      {label}
    </Link>
  );
}

/* ---------------- ลูกค้า: มีแต่ค่าใช้จ่าย ---------------- */
function CustomerPanel() {
  const { data: log } = useQuery("credit-log", () => data.listCreditLog());
  const [view, setView] = useState<"spent" | "topup" | null>(null);
  // เงินเข้ามี 2 แบบ: เติมเงิน (มีธนาคาร) กับคืนเงินจากงานที่ยกเลิก (ไม่มีธนาคาร) → คืนเงินหักออกจากค่าใช้จ่าย ไม่นับเป็นเติมเงิน
  const spentRows = (log ?? []).filter((l) => l.amount < 0 || !l.bank);
  const topRows = (log ?? []).filter((l) => l.amount > 0 && l.bank);
  const spent = Math.max(0, spentRows.reduce((s, l) => s - l.amount, 0));
  const topped = topRows.reduce((s, l) => s + l.amount, 0);
  const rows = view === "spent" ? spentRows : topRows;
  return (
    <>
      <WalletCard large className="mx-0" />
      <dl className="grid grid-cols-2 gap-3">
        <button type="button" onClick={() => setView("spent")} className="press rounded-2xl bg-white p-3 text-left shadow-soft outline-none focus-visible:ring-2 focus-visible:ring-orange-500/40">
          <dt className="text-xs text-ink-muted">ค่าใช้จ่ายทั้งหมด · ดูรายการ</dt>
          <dd className="text-xl font-bold" data-testid="spent-total">{baht(spent)}</dd>
        </button>
        <button type="button" onClick={() => setView("topup")} className="press rounded-2xl bg-white p-3 text-left shadow-soft outline-none focus-visible:ring-2 focus-visible:ring-orange-500/40">
          <dt className="text-xs text-ink-muted">เติมเงินทั้งหมด · ดูรายการ</dt>
          <dd className="text-xl font-bold">{baht(topped)}</dd>
        </button>
      </dl>
      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-bold">รายการเงินเข้า–ออก</h2>
        {log && log.length ? (
          <ul className="divide-y divide-ink/6 rounded-2xl border border-ink/5 bg-white">
            {log.map((l) => (
              <Row key={l.id} icon={l.amount >= 0 ? "in" : "out"} title={l.label} sub={timeAgo(l.at)} amount={`${l.amount >= 0 ? "+" : "−"}${baht(Math.abs(l.amount))}`} tone={l.amount >= 0 ? "plus" : "minus"} />
            ))}
          </ul>
        ) : (
          <p className="rounded-2xl border border-dashed border-line-strong p-4 text-center text-sm text-ink-muted">ยังไม่มีรายการ</p>
        )}
      </section>
      <Sheet open={view !== null} onOpenChange={(v) => !v && setView(null)}>
        <SheetContent>
          <SheetTitle>{view === "spent" ? "ประวัติการซื้อ · ค่าใช้จ่ายทั้งหมด" : "ประวัติการเติมเงิน"}</SheetTitle>
          <SheetDescription>
            {view === "spent" ? `รวม ${baht(spent)} · ซื้อของกิน สินค้า และบริการ` : `รวม ${baht(topped)} · เติมเข้ากระเป๋า Waddle`}
          </SheetDescription>
          <div className="max-h-[60vh] overflow-y-auto py-3">
            {rows.length ? (
              <ul className="divide-y divide-ink/6">
                {rows.map((l) => (
                  <Row key={l.id} icon={l.amount >= 0 ? "in" : "out"} title={l.label} sub={timeAgo(l.at)} amount={`${l.amount >= 0 ? "+" : "−"}${baht(Math.abs(l.amount))}`} tone={l.amount >= 0 ? "plus" : "minus"} />
                ))}
              </ul>
            ) : (
              <p className="rounded-2xl border border-dashed border-line-strong p-4 text-center text-sm text-ink-muted">ยังไม่มีรายการ</p>
            )}
          </div>
          {view === "spent" ? (
            <Button asChild variant="secondary">
              <Link href="/tasks">ดูออเดอร์และสถานะทั้งหมด</Link>
            </Button>
          ) : null}
        </SheetContent>
      </Sheet>
    </>
  );
}

/* ---------------- ถอนเงิน (ใช้ร่วมไรเดอร์/ร้าน) ---------------- */
function WithdrawSheet({ scope, available, open, onOpenChange, target }: { scope: "rider" | "shop"; available: number; open: boolean; onOpenChange: (v: boolean) => void; target: string }) {
  const [amount, setAmount] = useState("");
  const [bank, setBank] = useState(BANKS[0].id);
  const withdraw = useMutation(data.withdraw);
  const n = Number(amount);
  const submit = async () => {
    const res = await withdraw.mutate(scope, n, bank);
    if (!res.ok) return;
    toast(`ถอน ${baht(n)} แล้ว (DEMO)`, "success");
    setAmount("");
    onOpenChange(false);
  };
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent>
        <SheetTitle>ถอนเงิน</SheetTitle>
        <SheetDescription>
          ถอนได้สูงสุด {baht(available)} · เข้าบัญชี {target} · จำลอง (DEMO) ไม่โอนเงินจริง
        </SheetDescription>
        <div className="flex flex-col gap-4 py-4">
          <label className="flex flex-col gap-1 text-sm font-medium">
            จำนวนเงินที่ถอน
            <input inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value.replace(/\D/g, ""))} placeholder="เช่น 100" className="h-12 rounded-xl border border-line bg-white px-3 text-base outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30" />
          </label>
          <div role="radiogroup" aria-label="ถอนเข้าธนาคาร" className="flex flex-col gap-2">
            {BANKS.slice(0, 4).map((b) => (
              <button key={b.id} type="button" role="radio" aria-checked={bank === b.id} onClick={() => setBank(b.id)} className={cn("press min-h-12 rounded-xl border px-3 text-left font-medium outline-none", bank === b.id ? "border-orange-500 bg-orange-50" : "border-line bg-white")}>
                {b.label}
              </button>
            ))}
          </div>
          <Button size="lg" onClick={submit} loading={withdraw.pending} disabled={!(n >= 20 && n <= available)}>
            ถอน {n ? baht(n) : ""}
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}

/* ---------------- ไรเดอร์ ---------------- */
function RiderPanel() {
  const { data: entries } = useQuery("wallet", () => data.listWallet());
  const { data: jobs } = useQuery("my-jobs", () => data.listMyJobs());
  const { data: payouts } = useQuery("payouts", () => data.listPayouts());
  const { data: me } = useQuery("me", () => data.getMe());
  const [open, setOpen] = useState(false);
  const sum = walletSummary(entries, jobs);
  const paid = (payouts ?? []).filter((p) => p.scope === "rider").reduce((s, p) => s + p.amount, 0);
  const available = Math.max(0, sum.work + sum.reimbursed - paid);
  const history = [
    ...(entries ?? []).filter((e) => e.kind === "release" && !e.sale).map((e) => ({ id: e.id, title: e.label, at: e.at, amount: e.amount, out: false })),
    ...(payouts ?? []).filter((p) => p.scope === "rider").map((p) => ({ id: p.id, title: `ถอนเข้า ${p.bank}`, at: p.at, amount: p.amount, out: true })),
  ].sort((a, b) => b.at.localeCompare(a.at));
  return (
    <>
      <Card tone="sun" className="flex flex-col gap-3 p-4">
        <div>
          <p className="text-sm text-ink-soft">ถอนได้ตอนนี้</p>
          <p className="font-display text-4xl font-bold" data-testid="rider-available">{baht(available)}</p>
        </div>
        <Button onClick={() => setOpen(true)} disabled={available < 20}>ถอนเงิน</Button>
      </Card>
      <dl className="grid grid-cols-3 gap-2 text-center">
        <Stat label="รายได้ค่าหิ้ว" value={baht(sum.work)} />
        <Stat label="ระบบถือไว้" value={baht(sum.held)} />
        <Stat label="งานที่ส่งสำเร็จ" value={String(me?.antJobsDone ?? 0)} />
      </dl>
      <div className="flex gap-2">
        <QuickLink href="/ant/board" icon={Bike} label="รับออเดอร์" />
        <QuickLink href="/market" icon={StoreIcon} label="สั่งจากตลาด นศ." />
        <QuickLink href="/chat" icon={MessageCircle} label="คุยกับแม่ค้า" />
      </div>
      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-bold">รายรับ / การถอน</h2>
        {history.length ? (
          <ul className="divide-y divide-ink/6 rounded-2xl border border-ink/5 bg-white">
            {history.map((h) => (
              <Row key={h.id} icon={h.out ? "out" : "in"} title={h.title} sub={timeAgo(h.at)} amount={`${h.out ? "−" : "+"}${baht(h.amount)}`} tone={h.out ? "muted" : "plus"} />
            ))}
          </ul>
        ) : (
          <p className="rounded-2xl border border-dashed border-line-strong p-4 text-center text-sm text-ink-muted">ยังไม่มีรายได้ · รับออเดอร์แรกได้ที่ปุ่มด้านบน</p>
        )}
      </section>
      <WithdrawSheet scope="rider" available={available} open={open} onOpenChange={setOpen} target="ของคุณ" />
    </>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-white p-2.5 shadow-soft">
      <dt className="text-xs text-ink-muted">{label}</dt>
      <dd className="text-lg font-bold">{value}</dd>
    </div>
  );
}

/* ---------------- ร้านค้า: Host 1 คน + ผู้ช่วย ---------------- */
function ShopPanel() {
  const { data: shop, loading } = useQuery("my-shop", () => data.getMyShop());
  const { data: orders } = useQuery("shop-orders", () => data.listShopOrders());
  const { data: payouts } = useQuery("payouts", () => data.listPayouts());
  const { data: entries } = useQuery("wallet", () => data.listWallet());
  const { data: jobs } = useQuery("my-jobs", () => data.listMyJobs());
  const { data: users } = useQuery("users", () => data.listUsers());
  const { data: me } = useQuery("me", () => data.getMe());
  const add = useMutation(data.addShopStaff);
  const remove = useMutation(data.removeShopStaff);
  const [open, setOpen] = useState(false);
  const [pick, setPick] = useState("");

  if (loading && shop === undefined) return null;
  if (!shop)
    return (
      <div className="flex flex-col items-center gap-2 rounded-2xl bg-white p-6 text-center shadow-soft">
        <StoreIcon className="size-8 text-orange-600" aria-hidden />
        <p className="font-semibold">ยังไม่มีร้านค้า</p>
        <p className="text-sm text-ink-muted">เปิดร้านแล้วคุณจะเป็น Host (เจ้าของธุรกิจ) และชวนเพื่อนมาช่วยดูแลได้</p>
        <Button asChild>
          <Link href="/shop/new">เปิดร้าน</Link>
        </Button>
      </div>
    );

  const isHost = shop.ownerId === me?.id;
  const sum = walletSummary(entries, jobs);
  const paid = (payouts ?? []).filter((p) => p.scope === "shop").reduce((s, p) => s + p.amount, 0);
  const available = Math.max(0, sum.sales - paid);
  const count = (f: (s: string) => boolean) => (orders ?? []).filter((o) => f(o.status)).length;
  const hostId = shop.ownerId ?? shop.hostId;
  const host = users?.find((u) => u.id === hostId);
  const staff = (shop.staffIds ?? []).map((id) => users?.find((u) => u.id === id)).filter((u): u is NonNullable<typeof u> => Boolean(u));
  const invitable = (users ?? []).filter((u) => u.id !== hostId && !(shop.staffIds ?? []).includes(u.id));

  return (
    <>
      <Card className="flex items-center gap-3 p-3">
        <span className="grid size-10 place-items-center rounded-xl bg-orange-50 text-orange-600">
          <StoreIcon className="size-5" aria-hidden />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-semibold">{shop.name}</span>
          <span className="block text-xs text-ink-muted">{isHost ? "คุณคือ Host (เจ้าของร้าน)" : "คุณเป็นผู้ช่วยดูแลร้าน"}</span>
        </span>
      </Card>
      <Card tone="sun" className="flex flex-col gap-3 p-4">
        <div>
          <p className="text-sm text-ink-soft">รายได้ร้านที่ถอนได้ (เข้า Host เท่านั้น)</p>
          <p className="font-display text-4xl font-bold" data-testid="shop-available">{baht(available)}</p>
          <p className="text-sm text-ink-soft">ยอดขายรวม {baht(sum.sales)} · ถอนแล้ว {baht(paid)}</p>
        </div>
        {isHost ? (
          <Button onClick={() => setOpen(true)} disabled={available < 20}>ถอนเงินร้าน</Button>
        ) : (
          <p className="rounded-xl bg-white/70 p-2.5 text-sm text-ink-soft">ผู้ช่วยถอนเงินไม่ได้ — เงินร้านเข้าบัญชี Host แล้วเคลียร์กันเองภายในทีม</p>
        )}
      </Card>
      <dl className="grid grid-cols-4 gap-2 text-center">
        <Stat label="รอจ่าย" value={String(count((s) => s === "awaiting_payment"))} />
        <Stat label="กำลังทำ" value={String(count((s) => s === "paid" || s === "in_progress"))} />
        <Stat label="ส่งแล้ว" value={String(count((s) => s === "delivered"))} />
        <Stat label="เสร็จ" value={String(count((s) => s === "released"))} />
      </dl>
      <div className="flex gap-2">
        <QuickLink href="/shop/manage" icon={Package} label="รับออเดอร์/สินค้า" />
        <QuickLink href="/chat" icon={MessageCircle} label="คุยลูกค้า/ไรเดอร์" />
        <QuickLink href="/shop/manage" icon={StoreIcon} label="จัดหน้าร้าน" />
      </div>

      <section aria-labelledby="team" className="flex flex-col gap-2">
        <h2 id="team" className="text-lg font-bold">ทีมดูแลร้าน</h2>
        <ul className="divide-y divide-ink/6 rounded-2xl border border-ink/5 bg-white">
          <li className="flex items-center gap-3 p-3">
            <Crown className="size-5 text-sun-700" aria-hidden />
            <span className="min-w-0 flex-1 font-semibold">{host?.name ?? "Host"}</span>
            <span className="rounded-full bg-sun-100 px-2 py-0.5 text-xs font-semibold">Host</span>
          </li>
          {staff.map((u) => (
            <li key={u.id} className="flex items-center gap-3 p-3">
              <BadgeCheck className="size-5 text-grass-700" aria-hidden />
              <span className="min-w-0 flex-1 truncate">{u.name}</span>
              <span className="text-xs text-ink-muted">ผู้ช่วย</span>
              {isHost ? (
                <Button size="icon-sm" variant="ghost" aria-label={`เอา ${u.name} ออกจากทีม`} onClick={() => remove.mutate(u.id)}>
                  <X aria-hidden />
                </Button>
              ) : null}
            </li>
          ))}
        </ul>
        {isHost ? (
          <div className="flex gap-2">
            <select aria-label="เลือกเพื่อนที่จะชวน" value={pick} onChange={(e) => setPick(e.target.value)} className="h-11 min-w-0 flex-1 rounded-xl border border-line bg-white px-3 text-sm">
              <option value="">เลือกเพื่อนที่จะชวนมาช่วย</option>
              {invitable.map((u) => (
                <option key={u.id} value={u.id}>{u.name}</option>
              ))}
            </select>
            <Button
              disabled={!pick}
              onClick={async () => {
                const res = await add.mutate(pick);
                if (res.ok) {
                  toast("ชวนเพื่อนเป็นผู้ช่วยแล้ว", "success");
                  setPick("");
                }
              }}
            >
              <UserPlus aria-hidden /> ชวน
            </Button>
          </div>
        ) : null}
      </section>
      <WithdrawSheet scope="shop" available={available} open={open} onOpenChange={setOpen} target={`Host (${host?.name ?? "เจ้าของร้าน"})`} />
    </>
  );
}
