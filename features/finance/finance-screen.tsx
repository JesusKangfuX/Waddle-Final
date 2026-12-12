"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowDownLeft, ArrowUpRight, BadgeCheck, Crown, MessageCircle, Package, Store as StoreIcon, UserRound, UserPlus, X } from "lucide-react";
import { data, useMutation, useQuery } from "@/lib/data";
import { baht, timeAgo } from "@/lib/format";
import { toast } from "@/lib/toast";
import { ConfirmButton } from "@/components/ui/confirm-dialog";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { TopBar } from "@/components/ui/top-bar";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { WalletCard } from "@/features/home/wallet-card";
import { WithdrawSheet, WorkWallet } from "@/features/provider/work-wallet";
import { walletSummary } from "@/features/provider/earnings";

const MODE_TITLE = { user: "ลูกค้า", ant: "รับงาน", shop: "ร้านค้า" } as const;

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
  // โอนรายได้จากงานที่รับเข้ากระเป๋า = เงินเข้า ไม่ใช่เงินคืน (เดิมไปหักค่าใช้จ่าย · B-39)
  const spentRows = (log ?? []).filter((l) => l.amount < 0 || (!l.bank && !l.earnings));
  const topRows = (log ?? []).filter((l) => l.amount > 0 && (l.bank || l.earnings));
  const spent = Math.max(
    0,
    spentRows.reduce((s, l) => s - l.amount, 0),
  );
  const topped = topRows.reduce((s, l) => s + l.amount, 0);
  const rows = view === "spent" ? spentRows : topRows;
  return (
    <>
      <WalletCard large className="mx-0" />
      <div className="grid grid-cols-2 gap-3">
        <button type="button" onClick={() => setView("spent")} className="press rounded-2xl bg-white p-3 text-left shadow-soft outline-none focus-visible:ring-2 focus-visible:ring-orange-500/40">
          <span className="block text-xs text-ink-muted">ค่าใช้จ่ายทั้งหมด · ดูรายการ</span>
          <span className="block text-xl font-bold" data-testid="spent-total">
            {baht(spent)}
          </span>
        </button>
        <button type="button" onClick={() => setView("topup")} className="press rounded-2xl bg-white p-3 text-left shadow-soft outline-none focus-visible:ring-2 focus-visible:ring-orange-500/40">
          <span className="block text-xs text-ink-muted">เติมเงินทั้งหมด · ดูรายการ</span>
          <span className="block text-xl font-bold">{baht(topped)}</span>
        </button>
      </div>
      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-bold">รายการเงินเข้า–ออก</h2>
        {log && log.length ? (
          <ul className="divide-y divide-ink/6 rounded-2xl border border-ink/5 bg-white">
            {log.map((l) => (
              <Row
                key={l.id}
                icon={l.amount >= 0 ? "in" : "out"}
                title={l.label}
                sub={timeAgo(l.at)}
                amount={`${l.amount >= 0 ? "+" : "−"}${baht(Math.abs(l.amount))}`}
                tone={l.amount >= 0 ? "plus" : "minus"}
              />
            ))}
          </ul>
        ) : (
          <p className="rounded-2xl border border-dashed border-line-strong p-4 text-center text-sm text-ink-muted">ยังไม่มีรายการ</p>
        )}
      </section>
      <Sheet open={view !== null} onOpenChange={(v) => !v && setView(null)}>
        <SheetContent>
          <SheetTitle>{view === "spent" ? "ประวัติการซื้อ · ค่าใช้จ่ายทั้งหมด" : "ประวัติการเติมเงิน"}</SheetTitle>
          <SheetDescription>{view === "spent" ? `รวม ${baht(spent)} · ซื้อของกิน สินค้า และบริการ` : `รวม ${baht(topped)} · เติมเข้ากระเป๋า Waddle`}</SheetDescription>
          <div className="max-h-[60vh] overflow-y-auto py-3">
            {rows.length ? (
              <ul className="divide-y divide-ink/6">
                {rows.map((l) => (
                  <Row
                    key={l.id}
                    icon={l.amount >= 0 ? "in" : "out"}
                    title={l.label}
                    sub={timeAgo(l.at)}
                    amount={`${l.amount >= 0 ? "+" : "−"}${baht(Math.abs(l.amount))}`}
                    tone={l.amount >= 0 ? "plus" : "minus"}
                  />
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

/* ---------------- โหมดรับงาน: รายได้ + ถอนเงิน (หน้าเดียวกับแท็บ "รายได้") ---------------- */
function RiderPanel() {
  return <WorkWallet />;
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
  const leave = useMutation(data.leaveShopStaff);
  const [open, setOpen] = useState(false);
  const [pick, setPick] = useState("");

  if (loading && shop === undefined) return null;
  if (!shop)
    return (
      <div className="flex flex-col items-center gap-2 rounded-2xl bg-white p-6 text-center shadow-soft">
        <StoreIcon className="size-8 text-orange-600" aria-hidden />
        <p className="font-semibold">ยังไม่มีร้านค้า</p>
        <p className="text-sm text-ink-muted">เปิดร้านแล้วคุณจะเป็นเจ้าของร้าน และชวนเพื่อนมาช่วยดูแลได้</p>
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
  // ชวนได้เฉพาะคนที่ยืนยันตัวตนแล้ว (ไม่รวมแอดมิน)
  const invitable = (users ?? []).filter((u) => u.id !== hostId && u.verified && u.id !== "u-admin" && !/admin|แอดมิน/i.test(u.name) && !(shop.staffIds ?? []).includes(u.id));

  return (
    <>
      <Card className="flex items-center gap-3 p-3">
        <span className="grid size-10 place-items-center rounded-xl bg-orange-50 text-orange-600">
          <StoreIcon className="size-5" aria-hidden />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-semibold">{shop.name}</span>
          <span className="block text-xs text-ink-muted">{isHost ? "คุณเป็นเจ้าของร้าน" : "คุณเป็นผู้ช่วยดูแลร้าน"}</span>
        </span>
      </Card>
      <Card tone="sun" className="flex flex-col gap-3 p-4">
        <div>
          <p className="text-sm text-ink-soft">รายได้ร้านที่ถอนได้ (ถอนได้เฉพาะเจ้าของร้าน)</p>
          <p className="font-display text-4xl font-bold" data-testid="shop-available">
            {baht(available)}
          </p>
          <p className="text-sm text-ink-soft">
            ยอดขายรวม {baht(sum.sales)} · ถอนแล้ว {baht(paid)}
          </p>
          {sum.salesHeld > 0 ? <p className="mt-1 text-sm font-medium text-orange-700">ระบบถือไว้ {baht(sum.salesHeld)} · เข้ากระเป๋าเมื่อลูกค้ากดรับของ</p> : null}
        </div>
        {isHost ? (
          <Button onClick={() => setOpen(true)} disabled={available < 20}>
            ถอนเงินร้าน
          </Button>
        ) : (
          <p className="rounded-xl bg-white/70 p-2.5 text-sm text-ink-soft">ผู้ช่วยถอนเงินไม่ได้ — เงินร้านเข้าบัญชีเจ้าของร้านแล้วเคลียร์กันเองภายในทีม</p>
        )}
      </Card>
      <dl className="grid grid-cols-4 gap-2 text-center">
        <Stat label="รอจ่าย" value={String(count((s) => s === "awaiting_payment"))} />
        <Stat label="กำลังทำ" value={String(count((s) => s === "paid" || s === "in_progress"))} />
        <Stat label="ส่งแล้ว" value={String(count((s) => s === "delivered"))} />
        <Stat label="เสร็จ" value={String(count((s) => s === "released"))} />
      </dl>
      <div className="flex gap-2">
        <QuickLink href="/shop/orders" icon={Package} label="รับออเดอร์" />
        <QuickLink href="/chat" icon={MessageCircle} label="คุยลูกค้า/คนรับงาน" />
        <QuickLink href="/shop/manage" icon={StoreIcon} label="จัดหน้าร้าน" />
      </div>

      <section aria-labelledby="team" className="flex flex-col gap-2">
        <h2 id="team" className="text-lg font-bold">
          ทีมดูแลร้าน
        </h2>
        <ul className="divide-y divide-ink/6 rounded-2xl border border-ink/5 bg-white">
          <li className="flex items-center gap-3 p-3">
            <Crown className="size-5 text-sun-700" aria-hidden />
            <span className="min-w-0 flex-1 font-semibold">{host?.name ?? "เจ้าของร้าน"}</span>
            <span className="rounded-full bg-sun-100 px-2 py-0.5 text-xs font-semibold">เจ้าของร้าน</span>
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
                <option key={u.id} value={u.id}>
                  {u.name}
                </option>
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
        ) : (
          // B-99: ผู้ช่วยออกจากร้านเองได้ (เดิมต้องรอเจ้าของร้านเอาออก)
          <ConfirmButton
            variant="ghost"
            size="sm"
            className="self-start text-red-600"
            title="ออกจากการเป็นผู้ช่วยร้าน?"
            description="คุณจะไม่เห็นออเดอร์และแชทของร้านนี้อีก · เจ้าของร้านชวนใหม่ได้"
            confirmLabel="ออกจากร้าน"
            cancelLabel="อยู่ต่อ"
            onConfirm={async () => {
              if ((await leave.mutate()).ok) toast("ออกจากร้านแล้ว", "info");
            }}
          >
            ออกจากร้าน
          </ConfirmButton>
        )}
      </section>
      <WithdrawSheet scope="shop" available={available} open={open} onOpenChange={setOpen} target={host?.name ? `เจ้าของร้าน (${host.name})` : "เจ้าของร้าน"} />
    </>
  );
}
