"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { BellRing, ChevronDown, ChevronRight, HandCoins, PackageCheck, Search, Send } from "lucide-react";
import { data, useMutation, useQuery, type Task } from "@/lib/data";
import { baht, timeAgo } from "@/lib/format";
import { TASK_STATUS_META } from "@/lib/status";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/field";
import { StatusBadge } from "@/components/ui/status-tracker";
import { Thumb } from "@/components/ui/thumb-art";
import { isDone, isNotReceived, isOpenOrder, isReady, isToPrepare, isUnpaid, isWaitingReceipt } from "./shop-insights";
import { demoBots } from "@/lib/demo-scope";

export type OrderFilter = "all" | "unpaid" | "prepare" | "receipt" | "done" | "cancelled";

const FILTERS: { key: OrderFilter; label: string; test: (o: Task) => boolean }[] = [
  { key: "all", label: "ทั้งหมด", test: () => true },
  { key: "unpaid", label: "รอจ่าย", test: isUnpaid },
  { key: "prepare", label: "ต้องเตรียมของ", test: isToPrepare },
  { key: "receipt", label: "รอลูกค้ารับ", test: (o) => isWaitingReceipt(o) || isReady(o) },
  { key: "done", label: "เสร็จแล้ว", test: isDone },
  { key: "cancelled", label: "ยกเลิกแล้ว", test: (o) => o.status === "cancelled" },
];

type View = "order" | "product";

/** ร้านแจ้งพร้อมให้รับแล้ว = “พร้อมให้รับ” (ไม่ใช่ “กำลังทำ”) */
/** ค้างนานพอจะเตือน: รอจ่ายเกิน 15 นาที · ส่งมอบแล้วแต่ยังไม่กดรับเกิน 30 นาที (เพิ่งส่งมอบ/เพิ่งสั่งยังไม่ต้องเตือน) */
function needsNudge(o: Task, now = Date.now()) {
  const since = [...o.timeline].reverse().find((t) => t.status === o.status)?.at ?? o.createdAt;
  const min = (now - new Date(since).getTime()) / 60_000;
  return (isUnpaid(o) && min > 15) || (isWaitingReceipt(o) && min > 30);
}
const statusLabel = (o: Task) => (isReady(o) ? "พร้อมให้รับ" : TASK_STATUS_META[o.status].label);
function OrderBadge({ order }: { order: Task }) {
  return isReady(order) ? <span className="shrink-0 rounded-full bg-grass-100 px-2.5 py-1 text-xs font-semibold text-grass-700">พร้อมให้รับ</span> : <StatusBadge status={order.status} />;
}

/** แท็บ “ออเดอร์”: ดูตามออเดอร์หรือแยกตามสินค้า · คนที่ยังไม่ได้รับของ · ทวง/ส่งมอบได้ทันที */
export function ShopOrders({ orders, filter, onFilter }: { orders: Task[]; filter: OrderFilter; onFilter: (f: OrderFilter) => void }) {
  const { data: users } = useQuery("users", () => data.listUsers());
  const { data: products } = useQuery("shop-products-all", async () => {
    const shop = await data.getMyShop();
    return shop ? data.listMenu(shop.id) : [];
  });
  const simulate = useMutation(data.simulateShopOrder);
  const remind = useMutation(data.remindShopCustomer);
  const start = useMutation(data.startJob);
  const deliver = useMutation(data.deliverJob);
  const ready = useMutation(data.markOrderReady);
  const [view, setView] = useState<View>("product");
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const [confirmDeliver, setConfirmDeliver] = useState<Task | null>(null);
  const receive = useMutation(data.simulateNext);

  const userOf = (id: string) => users?.find((u) => u.id === id);
  const nameOf = (id: string) => userOf(id)?.name ?? "ลูกค้า";
  const test = FILTERS.find((f) => f.key === filter)?.test ?? (() => true);
  const needle = q.trim().toLowerCase();
  const list = useMemo(
    () => orders.filter(test).filter((o) => !needle || nameOf(o.requesterId).toLowerCase().includes(needle) || o.items.some((i) => i.name.toLowerCase().includes(needle))),
    [orders, filter, needle, users], // eslint-disable-line react-hooks/exhaustive-deps
  );

  const openOrders = orders.filter(isOpenOrder);
  const notReceived = orders.filter(isNotReceived);
  const buyers = new Set(orders.filter((o) => o.status !== "cancelled").map((o) => o.requesterId)).size;
  const waitingBuyers = new Set(notReceived.map((o) => o.requesterId)).size;
  const toPrepareQty = orders.filter(isToPrepare).reduce((n, o) => n + o.items.reduce((m, l) => m + l.qty, 0), 0);
  const counts = (f: (o: Task) => boolean) => orders.filter(f).length;

  const advance = async (o: Task) => {
    if (o.status === "paid") {
      const r = await start.mutate(o.id);
      if (r.ok) toast("เริ่มเตรียมของแล้ว", "success");
    } else if (o.status === "in_progress" && !o.readyAt) {
      const r = await ready.mutate(o.id);
      if (r.ok) toast("แจ้งลูกค้าแล้วว่าของพร้อมให้รับ", "success");
    } else if (o.status === "in_progress") setConfirmDeliver(o);
  };
  const doDeliver = async (o: Task) => {
    const r = await deliver.mutate(o.id, undefined, "hand");
    if (r.ok) toast("แจ้งส่งมอบแล้ว รอลูกค้ากดรับของ", "success");
  };
  const nudge = async (o: Task) => {
    const r = await remind.mutate(o.id);
    if (r.ok) toast(`ส่งข้อความเตือน ${nameOf(o.requesterId)} แล้ว`, "success");
  };
  const nudgeAll = async () => {
    // B-122: เตือนคนละครั้ง (ออเดอร์ล่าสุดของแต่ละคน) · ข้ามออเดอร์ที่เพิ่งเตือนไปใน 30 นาที
    const recent = (o: Task) => Boolean(o.remindedAt && Date.now() - new Date(o.remindedAt).getTime() < 30 * 60000);
    const perBuyer = new Map<string, Task>();
    for (const o of orders.filter((x) => needsNudge(x) && !recent(x))) if (!perBuyer.has(o.requesterId)) perBuyer.set(o.requesterId, o);
    if (!perBuyer.size) {
      toast("เพิ่งเตือนทุกคนไปแล้ว · เตือนซ้ำได้อีกครั้งหลัง 30 นาที", "error");
      return;
    }
    let sent = 0;
    for (const o of perBuyer.values()) if ((await remind.mutate(o.id)).ok) sent += 1;
    if (sent) toast(`เตือนลูกค้า ${sent} คนแล้ว`, "success");
  };

  /* ---- มุมมองแยกตามสินค้า ---- */
  const byProduct = useMemo(() => {
    const map = new Map<string, { name: string; qty: number; revenue: number; rows: { o: Task; qty: number }[] }>();
    for (const o of list) {
      for (const l of o.items) {
        const g = map.get(l.name) ?? { name: l.name, qty: 0, revenue: 0, rows: [] };
        g.qty += l.qty;
        g.revenue += l.qty * l.price;
        g.rows.push({ o, qty: l.qty });
        map.set(l.name, g);
      }
    }
    return [...map.values()].sort((a, b) => b.qty - a.qty);
  }, [list]);

  const actionFor = (o: Task) => {
    if (o.status === "paid") return { label: "เริ่มเตรียมของ", icon: PackageCheck, run: () => advance(o), primary: true };
    if (o.status === "in_progress" && !o.readyAt) return { label: "แจ้งพร้อมให้รับ", icon: BellRing, run: () => advance(o), primary: true };
    if (o.status === "in_progress") return { label: "แจ้งส่งมอบ", icon: Send, run: () => advance(o), primary: true };
    if (isUnpaid(o)) return { label: "เตือนจ่าย", icon: BellRing, run: () => nudge(o), primary: false };
    if (isWaitingReceipt(o)) return { label: "เตือนให้กดรับ", icon: BellRing, run: () => nudge(o), primary: false };
    return null;
  };

  return (
    <div className="flex flex-col gap-3.5">
      <dl className="grid grid-cols-4 gap-2 text-center">
        <Sum label="ลูกค้าสั่ง (คน)" value={buyers} />
        <Sum label="ค้างรับของ (คน)" value={waitingBuyers} tone={waitingBuyers ? "text-orange-700" : undefined} />
        <Sum label="ออเดอร์ค้าง" value={openOrders.length} />
        <Sum label="ต้องเตรียม (ชิ้น)" value={toPrepareQty} />
      </dl>

      {orders.some((o) => needsNudge(o)) ? (
        <div className="flex items-center gap-3 rounded-2xl bg-orange-50 p-3">
          <HandCoins className="size-6 shrink-0 text-orange-600" aria-hidden />
          <p className="min-w-0 flex-1 text-sm text-ink-soft">
            <b className="text-ink">{`มี ${new Set(orders.filter((o) => needsNudge(o)).map((o) => o.requesterId)).size} คนที่ยังไม่จ่ายหรือยังไม่กดรับของ`}</b>
            <br />
            กดเตือนทุกคนในครั้งเดียวได้
          </p>
          <Button size="sm" variant="secondary" loading={remind.pending} onClick={nudgeAll}>
            <BellRing aria-hidden />
            เตือนทั้งหมด
          </Button>
        </div>
      ) : null}

      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-ink-muted" aria-hidden />
        <Input aria-label="ค้นหาชื่อลูกค้าหรือสินค้า" value={q} onChange={(e) => setQ(e.target.value)} placeholder="ค้นหาชื่อลูกค้า / สินค้า" className="pl-10" />
      </div>

      <div role="radiogroup" aria-label="กรองออเดอร์" className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-0.5">
        {FILTERS.map((f) => (
          <Chip key={f.key} role="radio" selected={filter === f.key} onClick={() => onFilter(f.key)} className="h-9 px-3.5">
            {f.label}
            <span className={cn("text-xs", filter === f.key ? "text-orange-700" : "text-ink-muted")}>{counts(f.test)}</span>
          </Chip>
        ))}
      </div>

      <div role="radiogroup" aria-label="มุมมอง" className="grid grid-cols-2 gap-1 rounded-full bg-cream-deep p-1">
        {(
          [
            ["product", "แยกตามสินค้า"],
            ["order", "ตามออเดอร์"],
          ] as const
        ).map(([k, label]) => (
          <button
            key={k}
            type="button"
            role="radio"
            aria-checked={view === k}
            onClick={() => setView(k)}
            className={cn(
              "press h-9 rounded-full text-sm font-semibold outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30",
              view === k ? "bg-white text-ink shadow-soft" : "text-ink-muted",
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {!list.length ? (
        <p className="rounded-2xl border border-dashed border-line-strong p-5 text-center text-sm text-ink-muted">ไม่มีออเดอร์ในหมวดนี้</p>
      ) : view === "order" ? (
        <ul className="flex flex-col gap-2">
          {list.map((o) => {
            const a = actionFor(o);
            const u = userOf(o.requesterId);
            return (
              <li key={o.id} className="flex flex-col gap-2.5 rounded-2xl border border-ink/5 bg-white p-3">
                <Link href={`/ant/jobs/${o.id}`} className="flex items-center gap-3 outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30">
                  <Avatar name={u?.name ?? "ลูกค้า"} tone={u?.tone} src={u?.avatar} size="md" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">
                      {u?.name ?? "ลูกค้า"} · {baht(o.total)}
                    </span>
                    <span className="block truncate text-sm text-ink-muted">{o.items.map((i) => `${i.name} ×${i.qty}`).join(", ")}</span>
                    <span className="block text-xs text-ink-muted">
                      {timeAgo(o.createdAt)} · {statusLabel(o)}
                    </span>
                  </span>
                  <OrderBadge order={o} />
                  <ChevronRight className="size-5 shrink-0 text-ink-muted" aria-hidden />
                </Link>
                {a ? (
                  <Button size="sm" variant={a.primary ? "primary" : "secondary"} loading={start.pending || deliver.pending || remind.pending} onClick={a.run}>
                    <a.icon aria-hidden />
                    {a.label}
                  </Button>
                ) : null}
              </li>
            );
          })}
        </ul>
      ) : (
        <ul className="flex flex-col gap-2.5">
          {byProduct.map((g) => {
            const p = products?.find((x) => x.name === g.name);
            const people = new Set(g.rows.map((r) => r.o.requesterId)).size;
            const waiting = new Set(g.rows.filter((r) => isNotReceived(r.o)).map((r) => r.o.requesterId)).size;
            const expanded = open[g.name] ?? (filter !== "all" || byProduct.length <= 2);
            return (
              <li key={g.name} className="overflow-hidden rounded-2xl border border-ink/5 bg-white">
                <button
                  type="button"
                  aria-expanded={expanded}
                  onClick={() => setOpen((s) => ({ ...s, [g.name]: !expanded }))}
                  className="flex w-full items-center gap-3 p-3 text-left outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30"
                >
                  <Thumb art={p?.art ?? "dessert"} photo={p?.photo} size="sm" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{g.name}</span>
                    <span className="block text-xs text-ink-muted">
                      {`${g.qty} ชิ้น · ${people} คนสั่ง`} · {baht(g.revenue)}
                    </span>
                    {waiting ? <span className="mt-0.5 inline-flex rounded-full bg-orange-100 px-2 py-0.5 text-[11px] font-semibold text-orange-700">{`ยังไม่ได้รับของ ${waiting} คน`}</span> : null}
                  </span>
                  <ChevronDown className={cn("size-5 shrink-0 text-ink-muted transition-transform", expanded && "rotate-180")} aria-hidden />
                </button>
                {expanded ? (
                  <ul className="divide-y divide-ink/5 border-t border-ink/5 bg-cream/40">
                    {g.rows.map(({ o, qty }) => {
                      const a = actionFor(o);
                      const u = userOf(o.requesterId);
                      return (
                        <li key={`${o.id}-${g.name}`} className="flex items-center gap-2.5 px-3 py-2.5">
                          <Avatar name={u?.name ?? "ลูกค้า"} tone={u?.tone} src={u?.avatar} size="sm" />
                          <Link href={`/ant/jobs/${o.id}`} className="min-w-0 flex-1 outline-none focus-visible:underline">
                            <span className="block truncate text-sm font-semibold">
                              {u?.name ?? "ลูกค้า"} <span className="font-normal text-ink-muted">× {qty}</span>
                            </span>
                            <span className="block text-xs text-ink-muted">
                              {timeAgo(o.createdAt)} · {statusLabel(o)}
                            </span>
                          </Link>
                          {a ? (
                            <Button size="sm" variant={a.primary ? "primary" : "secondary"} onClick={a.run} aria-label={`${a.label} ${u?.name ?? ""}`}>
                              {a.label}
                            </Button>
                          ) : (
                            <OrderBadge order={o} />
                          )}
                        </li>
                      );
                    })}
                  </ul>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}

      <Button
        variant="soft"
        loading={simulate.pending}
        onClick={async () => {
          const res = await simulate.mutate();
          if (res.ok) toast("มีออเดอร์ใหม่เข้าร้าน", "success");
        }}
      >
        DEMO: จำลองออเดอร์ใหม่
      </Button>
      {/* ลูกค้าจำลองกดรับของ = ยอดขายเข้าร้าน → ทั้งร้านและลูกค้าต้องเป็นบัญชีตัวอย่าง (D-130) */}
      {orders.some((o) => isWaitingReceipt(o) && demoBots(o.requesterId, o.antId)) ? (
        <Button
          variant="soft"
          loading={receive.pending}
          onClick={async () => {
            const o = orders.find((x) => isWaitingReceipt(x) && demoBots(x.requesterId, x.antId));
            if (o && (await receive.mutate(o.id)).ok) toast("ลูกค้ากดรับของแล้ว ยอดขายเข้ากระเป๋า", "success");
          }}
        >
          DEMO: ลูกค้ากดรับของ
        </Button>
      ) : null}
      <ConfirmDialog
        open={Boolean(confirmDeliver)}
        onOpenChange={(v) => !v && setConfirmDeliver(null)}
        tone="primary"
        title="ส่งมอบของให้ลูกค้าแล้วใช่ไหม?"
        description="ลูกค้าจะได้รับแจ้งให้ตรวจรับของ · เงินจะเข้ากระเป๋าร้านเมื่อลูกค้ากดรับ"
        confirmLabel="ส่งมอบแล้ว"
        cancelLabel="ยังไม่ส่ง"
        onConfirm={async () => {
          if (confirmDeliver) await doDeliver(confirmDeliver);
        }}
      />
    </div>
  );
}

function Sum({ label, value, tone }: { label: string; value: number; tone?: string }) {
  return (
    <div className="rounded-xl bg-white px-1.5 py-2 shadow-soft">
      <dd className={cn("text-xl font-bold leading-tight", tone)}>{value}</dd>
      <dt className="text-[10.5px] leading-tight text-ink-muted">{label}</dt>
    </div>
  );
}
