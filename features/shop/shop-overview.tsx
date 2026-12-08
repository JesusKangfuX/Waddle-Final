"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowDownLeft, ArrowUpRight, Clock, Crown, HandCoins, PackageCheck, Sparkles, Users, Wallet } from "lucide-react";
import { data, useMutation, useQuery, type Task } from "@/lib/data";
import { baht, timeAgo } from "@/lib/format";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Chip } from "@/components/ui/chip";
import { Thumb } from "@/components/ui/thumb-art";
import { customerStats, dailyRevenue, inPeriod, isToPrepare, isUnpaid, isWaitingReceipt, ledger, percent, productStats, summarize, type Period } from "./shop-insights";

const PERIODS: { key: Period; label: string }[] = [
  { key: 7, label: "7 วัน" },
  { key: 30, label: "30 วัน" },
  { key: 0, label: "ทั้งหมด" },
];

type Group = "product" | "customer";

/** แท็บ “ภาพรวม”: รายรับมาจากไหน อะไรขายดี เงินเข้า–ออก — Host และผู้ช่วยเห็นเหมือนกัน */
export function ShopOverview({ orders, onGoOrders, isHost }: { orders: Task[]; onGoOrders: (filter: "unpaid" | "prepare" | "receipt") => void; isHost: boolean }) {
  const { data: users } = useQuery("users", () => data.listUsers());
  const { data: products } = useQuery("shop-products-all", async () => {
    const shop = await data.getMyShop();
    return shop ? data.listMenu(shop.id) : [];
  });
  const { data: payouts } = useQuery("payouts", () => data.listPayouts());
  const seed = useMutation(data.seedShopDemo);
  const [period, setPeriod] = useState<Period>(30);
  const [group, setGroup] = useState<Group>("product");

  const nameOf = (id: string) => users?.find((u) => u.id === id)?.name ?? "ลูกค้า";
  const scoped = useMemo(() => inPeriod(orders, period), [orders, period]);
  const prev = useMemo(() => (period ? inPeriod(orders, period, 1) : []), [orders, period]);
  const sum = useMemo(() => summarize(scoped), [scoped]);
  const prevSum = useMemo(() => summarize(prev), [prev]);
  const all = useMemo(() => summarize(orders), [orders]);
  const stats = useMemo(() => productStats(scoped), [scoped]);
  const customers = useMemo(() => customerStats(scoped), [scoped]);
  const days = useMemo(() => dailyRevenue(orders, period === 7 ? 7 : 30), [orders, period]);
  const shopPayouts = payouts?.filter((p) => p.scope === "shop") ?? [];
  const paidOut = shopPayouts.reduce((n, p) => n + p.amount, 0);
  const rows = useMemo(() => ledger(orders, shopPayouts, nameOf), [orders, payouts, users]); // eslint-disable-line react-hooks/exhaustive-deps
  const photoOf = (name: string) => products?.find((p) => p.name === name);

  if (!orders.length)
    return (
      <Card tone="orange" className="flex flex-col items-center gap-3 p-6 text-center">
        <Sparkles className="size-8 text-orange-600" aria-hidden />
        <div>
          <p className="text-lg font-semibold">ยังไม่มีข้อมูลขาย</p>
          <p className="mx-auto max-w-[30ch] text-sm text-ink-soft">เติมข้อมูลตัวอย่างเพื่อดูภาพรวมรายรับ สินค้าขายดี และลูกค้าที่สั่งซื้อ</p>
        </div>
        <Button
          loading={seed.pending}
          onClick={async () => {
            const res = await seed.mutate();
            if (res.ok) toast(`เติมข้อมูลตัวอย่าง ${res.value} ออเดอร์แล้ว`, "success");
          }}
        >
          เติมข้อมูลตัวอย่าง (DEMO)
        </Button>
      </Card>
    );

  const delta = period && prevSum.revenue > 0 ? Math.round(((sum.revenue - prevSum.revenue) / prevSum.revenue) * 100) : null;
  const maxDay = Math.max(1, ...days.map((d) => d.revenue));
  const topRevenue = Math.max(1, ...stats.map((s) => s.revenue));
  const unpaidN = orders.filter(isUnpaid).length;
  const prepareN = orders.filter(isToPrepare).length;
  const receiptN = orders.filter(isWaitingReceipt).length;
  const best = [...stats].sort((a, b) => b.qty - a.qty).slice(0, 3);
  const withdrawable = Math.max(0, all.revenue - paidOut);
  const channel =
    group === "product"
      ? stats.map((s) => ({ key: s.key, label: s.name, revenue: s.revenue, sub: `${s.qty} ชิ้น · ${s.customers} คนสั่ง` }))
      : customers.filter((c) => c.revenue > 0).map((c) => ({ key: c.id, label: nameOf(c.id), revenue: c.revenue, sub: `สั่ง ${c.orders} ครั้ง` }));
  const channelTotal = channel.reduce((n, c) => n + c.revenue, 0);

  return (
    <div className="flex flex-col gap-4">
      <div role="radiogroup" aria-label="ช่วงเวลา" className="flex gap-2">
        {PERIODS.map((p) => (
          <Chip key={p.key} role="radio" selected={period === p.key} onClick={() => setPeriod(p.key)} className="h-9 px-3.5">
            {p.label}
          </Chip>
        ))}
      </div>

      <Card tone="sun" className="flex flex-col gap-3 p-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-sm text-ink-soft">{period ? `รายรับ ${period} วันล่าสุด` : "รายรับทั้งหมด"}</p>
            <p className="font-display text-4xl font-bold leading-tight" data-testid="shop-revenue">
              {baht(sum.revenue)}
            </p>
          </div>
          {delta !== null ? (
            <span className={cn("mt-1 inline-flex items-center gap-0.5 rounded-full px-2.5 py-1 text-xs font-bold", delta >= 0 ? "bg-grass-100 text-grass-700" : "bg-red-100 text-red-700")}>
              {delta >= 0 ? <ArrowUpRight className="size-3.5" aria-hidden /> : <ArrowDownLeft className="size-3.5" aria-hidden />}
              {Math.min(999, Math.abs(delta))}%
            </span>
          ) : null}
        </div>
        <dl className="grid grid-cols-3 gap-2 text-center">
          <Tile label="ออเดอร์" value={String(sum.orders)} />
          <Tile label="ลูกค้า (คน)" value={String(sum.customers)} />
          <Tile label="เฉลี่ย/ออเดอร์" value={baht(sum.avg)} />
        </dl>
        {delta !== null ? <p className="text-xs text-ink-soft">{`เทียบ ${period} วันก่อนหน้า ${baht(prevSum.revenue)}`}</p> : null}
      </Card>

      {unpaidN + prepareN + receiptN > 0 ? (
        <section aria-label="ต้องจัดการตอนนี้" className="grid grid-cols-3 gap-2">
          <Todo icon={Clock} tone="bg-sun-100 text-sun-700" label="รอลูกค้าจ่าย" n={unpaidN} onClick={() => onGoOrders("unpaid")} />
          <Todo icon={PackageCheck} tone="bg-orange-100 text-orange-700" label="ต้องเตรียมของ" n={prepareN} onClick={() => onGoOrders("prepare")} />
          <Todo icon={HandCoins} tone="bg-sky-100 text-sky-700" label="รอลูกค้ากดรับ" n={receiptN} onClick={() => onGoOrders("receipt")} />
        </section>
      ) : null}

      <Card className="flex flex-col gap-3 p-4">
        <div className="flex items-baseline justify-between">
          <h2 className="text-base font-semibold">รายรับรายวัน</h2>
          <span className="text-xs text-ink-muted">{period === 7 ? "7 วันล่าสุด" : "30 วันล่าสุด"}</span>
        </div>
        <div className="flex h-28 items-end gap-[3px]" role="img" aria-label={`กราฟรายรับรายวัน สูงสุด ${baht(maxDay)}`}>
          {days.map((d) => (
            <div key={d.key} className="flex h-full min-w-0 flex-1 flex-col justify-end" title={`${d.label}: ${baht(d.revenue)}`}>
              <div className={cn("w-full rounded-t-md", d.revenue ? "bg-orange-500" : "bg-ink/10")} style={{ height: `${Math.max(d.revenue ? 8 : 3, (d.revenue / maxDay) * 100)}%` }} />
            </div>
          ))}
        </div>
        <div className="flex gap-[3px] text-center text-[10px] text-ink-muted" aria-hidden>
          {days.map((d, i) => (
            <span key={d.key} className="min-w-0 flex-1 truncate">
              {period === 7 || i % 5 === 0 || i === days.length - 1 ? d.label : ""}
            </span>
          ))}
        </div>
      </Card>

      <section className="flex flex-col gap-2.5" aria-labelledby="src">
        <div className="flex items-center justify-between gap-2">
          <h2 id="src" className="text-base font-semibold">
            รายรับมาจากไหน
          </h2>
          <div role="radiogroup" aria-label="แยกตาม" className="flex gap-1.5">
            <Chip role="radio" selected={group === "product"} onClick={() => setGroup("product")} className="h-8 px-3 text-xs">
              สินค้า
            </Chip>
            <Chip role="radio" selected={group === "customer"} onClick={() => setGroup("customer")} className="h-8 px-3 text-xs">
              ลูกค้า
            </Chip>
          </div>
        </div>
        {channel.length ? (
          <ol className="flex flex-col gap-2 rounded-2xl border border-ink/5 bg-white p-3">
            {channel.slice(0, 6).map((c, i) => (
              <li key={c.key} className="flex flex-col gap-1">
                <div className="flex items-baseline justify-between gap-2 text-sm">
                  <span className="flex min-w-0 items-center gap-1.5">
                    <span className={cn("grid size-5 shrink-0 place-items-center rounded-full text-[11px] font-bold", i === 0 ? "bg-sun-300 text-ink" : "bg-cream-deep text-ink-soft")}>{i + 1}</span>
                    <span className="truncate font-medium">{c.label}</span>
                  </span>
                  <span className="shrink-0 font-semibold">
                    {baht(c.revenue)} <span className="text-xs font-medium text-ink-muted">({percent(c.revenue, channelTotal)}%)</span>
                  </span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-cream-deep">
                  <div
                    className={cn("h-full rounded-full", i === 0 ? "bg-orange-500" : "bg-orange-500/55")}
                    style={{ width: `${(c.revenue / (group === "product" ? topRevenue : Math.max(1, channel[0]?.revenue ?? 1))) * 100}%` }}
                  />
                </div>
                <p className="pl-6 text-xs text-ink-muted">{c.sub}</p>
              </li>
            ))}
          </ol>
        ) : (
          <p className="rounded-2xl border border-dashed border-line-strong p-4 text-center text-sm text-ink-muted">ช่วงนี้ยังไม่มีรายรับ</p>
        )}
      </section>

      {best.length ? (
        <section className="flex flex-col gap-2.5" aria-labelledby="best">
          <h2 id="best" className="text-base font-semibold">
            สินค้าขายดี
          </h2>
          <ul className="grid grid-cols-3 gap-2">
            {best.map((b, i) => {
              const p = photoOf(b.name);
              return (
                <li key={b.key} className="relative flex flex-col items-center gap-1 rounded-2xl border border-ink/5 bg-white p-2.5 text-center shadow-soft">
                  <span className={cn("absolute left-2 top-2 grid size-6 place-items-center rounded-full text-xs font-bold", i === 0 ? "bg-sun-300 text-ink" : "bg-cream-deep text-ink-soft")}>
                    {i === 0 ? <Crown className="size-3.5" aria-hidden /> : i + 1}
                  </span>
                  <Thumb art={p?.art ?? "dessert"} photo={p?.photo} size="md" />
                  <p className="line-clamp-2 min-h-8 text-xs font-semibold leading-tight">{b.name}</p>
                  <p className="text-sm font-bold text-orange-700">{`${b.qty} ชิ้น`}</p>
                  <p className="text-[11px] text-ink-muted">{`${b.customers} คนสั่ง`}</p>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      <section className="flex flex-col gap-2.5" aria-labelledby="money">
        <div className="flex items-center justify-between">
          <h2 id="money" className="text-base font-semibold">
            เงินเข้า – ออก
          </h2>
          <Link href="/finance" className="text-sm font-semibold text-orange-700">
            การเงินเต็ม ›
          </Link>
        </div>
        <dl className="grid grid-cols-2 gap-2">
          <Flow icon={ArrowDownLeft} tone="text-grass-700 bg-grass-100" label="เงินเข้าแล้ว (ทั้งหมด)" value={baht(all.revenue)} />
          <Flow icon={Wallet} tone="text-sky-700 bg-sky-100" label="ระบบถือไว้ (รอรับของ)" value={baht(all.held)} />
          <Flow icon={ArrowUpRight} tone="text-orange-700 bg-orange-100" label="ถอนแล้ว" value={baht(paidOut)} />
          <Flow icon={ArrowUpRight} tone="text-red-700 bg-red-100" label="คืนเงินลูกค้า" value={baht(all.refunded)} />
        </dl>
        <Card tone="grass" className="flex items-center justify-between gap-3 p-3.5">
          <div>
            <p className="text-sm text-ink-soft">ถอนได้ตอนนี้</p>
            <p className="font-display text-2xl font-bold">{baht(withdrawable)}</p>
          </div>
          <p className="max-w-[16ch] text-right text-xs text-ink-soft">{isHost ? "ถอนได้ที่หน้าการเงิน" : "ผู้ช่วยดูได้อย่างเดียว · ถอนที่ Host"}</p>
        </Card>
        {rows.length ? (
          <ul className="divide-y divide-ink/5 rounded-2xl border border-ink/5 bg-white">
            {rows.slice(0, 8).map((r) => (
              <li key={`${r.id}-${r.dir}`} className="flex items-center gap-3 p-3">
                <span className={cn("grid size-8 shrink-0 place-items-center rounded-full", r.dir === "in" ? "bg-grass-100 text-grass-700" : "bg-red-100 text-red-700")}>
                  {r.dir === "in" ? <ArrowDownLeft className="size-4" aria-hidden /> : <ArrowUpRight className="size-4" aria-hidden />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{r.label}</span>
                  <span className="block truncate text-xs text-ink-muted">
                    {r.detail} · {timeAgo(r.at)}
                  </span>
                </span>
                <span className={cn("shrink-0 text-sm font-bold", r.dir === "in" ? "text-grass-700" : "text-red-700")}>
                  {r.dir === "in" ? "+" : "−"}
                  {baht(r.amount)}
                </span>
              </li>
            ))}
          </ul>
        ) : null}
      </section>

      <section className="flex flex-col gap-2.5" aria-labelledby="cust">
        <div className="flex items-center justify-between">
          <h2 id="cust" className="flex items-center gap-1.5 text-base font-semibold">
            <Users className="size-4" aria-hidden />
            ลูกค้าประจำ
          </h2>
          <span className="text-xs text-ink-muted">{`${customers.length} คนสั่งในช่วงนี้`}</span>
        </div>
        <ul className="flex flex-col gap-2">
          {customers.slice(0, 5).map((c, i) => {
            const u = users?.find((x) => x.id === c.id);
            return (
              <li key={c.id} className="flex items-center gap-3 rounded-2xl border border-ink/5 bg-white p-3">
                <Avatar name={u?.name ?? "ลูกค้า"} tone={u?.tone} src={u?.avatar} size="md" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{u?.name ?? "ลูกค้า"}</span>
                  <span className="block text-xs text-ink-muted">
                    {`สั่ง ${c.orders} ครั้ง`} · {timeAgo(c.last)}
                    {c.open ? ` · ${`ค้างรับ ${c.open}`}` : ""}
                  </span>
                </span>
                <span className="text-right">
                  <span className="block font-bold">{baht(c.revenue)}</span>
                  {i === 0 ? <span className="text-[11px] font-semibold text-sun-700">อันดับ 1</span> : null}
                </span>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}

function Tile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-white/75 px-2 py-2">
      <dd className="text-base font-bold leading-tight">{value}</dd>
      <dt className="text-[11px] text-ink-soft">{label}</dt>
    </div>
  );
}

function Todo({ icon: Icon, tone, label, n, onClick }: { icon: typeof Clock; tone: string; label: string; n: number; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="press flex flex-col items-center gap-1 rounded-2xl border border-ink/5 bg-white p-2.5 text-center shadow-soft outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30"
    >
      <span className={cn("grid size-9 place-items-center rounded-full", tone)}>
        <Icon className="size-[18px]" aria-hidden />
      </span>
      <span className="text-xl font-bold leading-none">{n}</span>
      <span className="text-[11px] leading-tight text-ink-soft">{label}</span>
    </button>
  );
}

function Flow({ icon: Icon, tone, label, value }: { icon: typeof Clock; tone: string; label: string; value: string }) {
  return (
    <div className="flex items-center gap-2.5 rounded-2xl border border-ink/5 bg-white p-3">
      <span className={cn("grid size-9 shrink-0 place-items-center rounded-full", tone)}>
        <Icon className="size-[18px]" aria-hidden />
      </span>
      <div className="min-w-0">
        <dd className="truncate font-bold leading-tight">{value}</dd>
        <dt className="text-[11px] leading-tight text-ink-muted">{label}</dt>
      </div>
    </div>
  );
}
