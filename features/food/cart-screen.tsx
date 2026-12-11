"use client";

import { nextOpenLabel } from "@/lib/store-hours";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { MapPin, Minus, Plus, ShoppingBasket, Users } from "lucide-react";
import { data, useMutation, useQuery } from "@/lib/data";
import { baht, clock } from "@/lib/format";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { DemoBanner } from "@/components/ui/demo-banner";
import { EmptyState } from "@/components/ui/empty-state";
import { Field, Textarea } from "@/components/ui/field";
import { FlowPage } from "@/components/ui/flow-page";
import { StickyAction } from "@/components/ui/mobile-frame";
import { Notice } from "@/components/ui/notice";
import { PickupPointPicker } from "@/components/ui/pickup-point-picker";
import { PageSkeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Thumb } from "@/components/ui/thumb-art";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useRunnerFee } from "@/components/ui/fee-field";
import { BahtInput } from "@/components/ui/baht-input";
import { Chip } from "@/components/ui/chip";
import { cartMinFee } from "@/features/food/cart-math";
import { FEE_MISSING_LABEL } from "@/components/ui/fee-summary";
import { revealFirstError } from "@/components/ui/form-feedback";
import { TopBar } from "@/components/ui/top-bar";
import { cartTotals, linePrice } from "@/features/food/cart-math";
import { GROUP_LABEL, storeGroup } from "@/lib/store-group";
import { cn } from "@/lib/utils";

export function CartScreen() {
  const router = useRouter();
  const { data: cart, loading } = useQuery("cart", () => data.getCart());
  const storeId = cart?.storeId ?? null;
  const { data: store } = useQuery(storeId ? `store:${storeId}` : null, () => data.getStore(storeId ?? ""));
  const { data: rounds } = useQuery("rounds", () => data.listRounds());
  const { data: users } = useQuery("users", () => data.listUsers());
  const { data: points } = useQuery("pickup-points", () => data.listPickupPoints());
  const [note, setNote] = useState("");
  const [removing, setRemoving] = useState<{ id: string; name: string } | null>(null);
  const checkout = useMutation(data.checkoutCart);
  const [tried, setTried] = useState(false);
  const { data: allStores } = useQuery("stores:all", () => data.listStores("all"));
  // ค่าหิ้วออเดอร์ปกติ = ผู้สั่งตั้งเอง (แนะนำ = ค่าหิ้วปกติของร้าน) · สั่งรวมรอบ/รับเอง ไม่ต้องตั้ง (D-048)
  const itemCount = cart?.lines.reduce((n, l) => n + l.qty, 0) ?? 0;
  const minFee = cartMinFee(itemCount);
  const runner = useRunnerFee(minFee, { fixed: true });
  // ขั้นต่ำเปลี่ยนตามจำนวนชิ้น → ค่าหิ้วที่ใส่ไว้ตามขั้นต่ำเดิม/ต่ำกว่าขั้นต่ำใหม่ ให้ขยับตามอัตโนมัติ
  const prevMin = useRef(minFee);
  const { value: feeValue, setValue: setFeeValue } = runner;
  useEffect(() => {
    if (prevMin.current !== minFee) {
      const n = Number(feeValue);
      if (feeValue === "" || n === prevMin.current || n < minFee) setFeeValue(String(minFee));
      prevMin.current = minFee;
    }
  }, [minFee, feeValue, setFeeValue]);
  // รอบสั่งรวมที่เลือกไว้ออกไปแล้ว (หายจากรายการรอบ) → ล้างออกจากตะกร้า กลับเป็นออเดอร์ปกติ
  const roundGone = Boolean(cart?.roundId && rounds && !rounds.some((r) => r.id === cart.roundId));
  const [roundLeft, setRoundLeft] = useState(false);
  if (roundGone && !roundLeft) setRoundLeft(true);
  useEffect(() => {
    if (roundGone) void data.setCartRound(null);
  }, [roundGone]);

  if (loading && !cart) return <PageSkeleton />;
  if (!cart || cart.lines.length === 0)
    return (
      <>
        <TopBar title="ตะกร้า" backHref="/food" />
        <EmptyState
          goose="empty"
          title="ตะกร้ายังว่าง"
          description="เลือกร้านแล้วกดใส่ตะกร้าได้เลย"
          action={
            <Button asChild>
              <Link href="/food">เลือกร้านอาหาร</Link>
            </Button>
          }
        />
      </>
    );

  // รอบที่เลือกไว้ (ถ้ายังไม่ออก) หรือรอบของร้านนี้ที่ยังเปิดอยู่ให้เลือก
  const round = rounds?.find((r) => r.id === cart.roundId) ?? rounds?.find((r) => r.storeId === cart.storeId);
  const roundOn = Boolean(round && cart.roundId === round.id);
  const roundAnt = users?.find((u) => u.id === round?.antId);
  // ร้านนักศึกษาแบบ "รับเอง" ไม่มีคนหิ้ว → ไม่มีค่าหิ้ว และไม่ต้องเลือกจุดส่ง (ตรงกับ checkoutCart)
  const shopPickup = Boolean(store?.ownerId && store.delivery === "pickup");
  const shopPoint = points?.find((p) => p.id === store?.pickupPointId);
  const preAssigned = shopPickup || roundOn;
  // ร้านไหนในตะกร้าปิดอยู่ (ตามเวลาจริง) → สั่งไม่ได้จนกว่าร้านเปิด
  const closedStore = store && !store.isOpen ? store : allStores?.find((x) => !x.isOpen && cart.lines.some((l) => (l.storeId ?? cart.storeId) === x.id));
  const closed = Boolean(closedStore);
  const customFee = !shopPickup && !roundOn;
  const storeCount = new Set(cart.lines.map((l) => l.storeId ?? cart.storeId)).size;
  const multi = storeCount > 1;
  // แบ่งตะกร้าตามสถานที่ (ศูนย์อาหาร/ร้านเดี่ยว) — ต่างสถานที่เลือกได้ว่าไรเดอร์คนเดียวหรือแยกงาน
  const places: { key: string; label: string; lines: typeof cart.lines }[] = [];
  for (const l of cart.lines) {
    const ls = allStores?.find((x) => x.id === (l.storeId ?? cart.storeId));
    const key = ls ? storeGroup(ls) : "x";
    const label = ls ? (GROUP_LABEL[key] ?? (key.startsWith("campus:") ? `ร้านในมอ · ${ls.name}` : (ls.location ?? ls.name))) : (l.storeName ?? "");
    const hit = places.find((pl) => pl.key === key);
    if (hit) hit.lines.push(l);
    else places.push({ key, label, lines: [l] });
  }
  const placeCount = Math.max(1, places.length);
  const multiPlace = placeCount > 1;
  const fee = shopPickup ? 0 : roundOn && round ? round.feeShare : runner.fee * placeCount;
  const totals = cartTotals(cart, fee);
  // ค่าหิ้วที่ผู้สั่งตั้งยังว่าง/ไม่ถูก → ยังคิดยอดรวมไม่ได้ (แสดง "—" แทน ฿0)
  const feeMissing = customFee && (!runner.ok || runner.fee < minFee);

  // การชำระเงินเกิดที่หน้าชำระเงินหลังมีคนรับงานเท่านั้น (ที่เดียว ไม่จ่ายสองรอบ) — ตะกร้าแค่ส่งออเดอร์
  const submit = async () => {
    setTried(true);
    if (feeMissing) return revealFirstError();
    const res = await checkout.mutate(note.trim() || undefined, customFee ? runner.fee : undefined);
    // สั่งรวมรอบ/ร้านนักศึกษา = มีคนรับแล้ว ไปจ่ายเลย · ปกติ = รอคนรับงานก่อน
    if (res.ok) router.push(res.value.status === "awaiting_payment" ? `/checkout?task=${res.value.id}` : `/tasks/${res.value.id}`);
  };

  const stepBtn = "press grid size-7 place-items-center rounded-full text-xs font-bold disabled:opacity-40";
  return (
    <FlowPage
      title={`ตะกร้า (${totals.count})`}
      subtitle={multi ? `${storeCount} ร้าน${multiPlace ? ` · ${placeCount} สถานที่` : ""}` : store?.name}
      backHref={storeId ? `/food/${storeId}` : "/food"}
      className="gap-4"
      action={
        <StickyAction>
          <p className="mb-2 flex items-center justify-between text-sm text-ink-soft">
            <span>{preAssigned ? "เลือกวิธีชำระเงินในขั้นถัดไป" : "ยังไม่ตัดเงิน · จ่ายหลังมีคนรับงาน"}</span>
            <span className="font-bold text-ink">{feeMissing ? "—" : `รวม ${baht(totals.itemsTotal + fee)}`}</span>
          </p>
          <Button size="lg" className="w-full" onClick={submit} loading={checkout.pending} disabled={closed}>
            {closed
              ? "ร้านปิดอยู่"
              : feeMissing
                ? FEE_MISSING_LABEL
                : preAssigned
                  ? `สั่งเลย · ไปชำระ · ${baht(totals.total)}`
                  : customFee && runner.open
                    ? `สั่งเลย · ${baht(totals.itemsTotal)} + ค่าหิ้ว`
                    : `สั่งเลย · ${baht(totals.total)}`}
          </Button>
        </StickyAction>
      }
    >
      {closedStore ? (
        <Notice tone="warn" title={`${closedStore.name} ปิดอยู่ตอนนี้`}>
          {`${nextOpenLabel(closedStore.openHours) ?? `เปิด ${closedStore.openHours}`} · เก็บตะกร้าไว้ได้ แล้วกลับมาสั่งตอนร้านเปิด`}
        </Notice>
      ) : null}
      <DemoBanner />
      {roundLeft && !roundOn ? (
        <Notice tone="warn" title="รอบสั่งรวมที่เลือกไว้ออกไปแล้ว">
          ออเดอร์นี้เปลี่ยนเป็นสั่งแบบปกติ หรือรอรอบถัดไปจากหน้า{" "}
          <Link href="/food/rounds" className="font-semibold text-orange-700 underline">
            สั่งรวมรอบ
          </Link>
        </Notice>
      ) : null}

      <div className="flex items-center gap-2.5 px-1">
        <span className="grid size-8 shrink-0 place-items-center rounded-full bg-orange-100 text-orange-700">
          <ShoppingBasket className="size-4" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-base font-bold leading-tight text-ink">รายการสินค้าทั้งหมด</h2>
          <p className="truncate text-xs text-ink-muted">{multi ? `${storeCount} ร้าน · ${store?.name ?? ""}` : (store?.name ?? "")}</p>
        </div>
      </div>

      <div className={"flex flex-col gap-3"}>
        {places.map((pl) => (
          <section key={pl.key} aria-label={pl.label} className="overflow-hidden rounded-[22px] bg-white shadow-soft">
            {multiPlace ? (
              <p className="flex items-center gap-1.5 bg-orange-50 px-4 py-2 text-xs font-bold text-orange-800">
                <MapPin className="size-3.5" aria-hidden /> {pl.label}
              </p>
            ) : null}
            <ul className="divide-y divide-ink/5">
              {pl.lines.map((l, i) => (
                <li key={l.lineId} className="flex flex-col">
                  {multi && (i === 0 || pl.lines[i - 1].storeId !== l.storeId) ? <p className="px-4 pt-2.5 text-[11px] font-semibold text-ink-muted">{l.storeName ?? store?.name}</p> : null}
                  <div className="flex items-center gap-3 px-4 py-3">
                    <Thumb art={l.art} photo={l.photo} tone={store?.tone} size="sm" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[15px] font-semibold leading-snug text-ink">{l.name}</p>
                      {l.options.length || l.note ? <p className="truncate text-xs text-ink-muted">{[...l.options.map((o) => o.name), l.note].filter(Boolean).join(" · ")}</p> : null}
                      <p className="mt-0.5 text-[15px] font-bold text-orange-600">
                        {baht(linePrice(l) * l.qty)}
                        {l.qty > 1 ? <span className="ml-1.5 text-xs font-medium text-ink-muted">{`(${baht(linePrice(l))} × ${l.qty})`}</span> : null}
                      </p>
                    </div>
                    <div role="group" aria-label={`จำนวน ${l.name}`} className="flex items-center gap-2">
                      <button
                        type="button"
                        aria-label="ลดจำนวน"
                        className={cn(stepBtn, "border border-orange-200 bg-orange-50 text-orange-700")}
                        onClick={() => (l.qty <= 1 ? setRemoving({ id: l.lineId, name: l.name }) : data.updateCartQty(l.lineId, l.qty - 1))}
                      >
                        <Minus className="size-3.5" strokeWidth={3} aria-hidden />
                      </button>
                      <output aria-live="polite" className="min-w-4 text-center text-sm font-bold text-ink">
                        {l.qty}
                      </output>
                      <button type="button" aria-label="เพิ่มจำนวน" className={cn(stepBtn, "bg-orange-500 text-white")} disabled={l.qty >= 20} onClick={() => data.updateCartQty(l.lineId, l.qty + 1)}>
                        <Plus className="size-3.5" strokeWidth={3} aria-hidden />
                      </button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        ))}
        <Link
          href={store?.canteen ? `/food?c=${store.canteen}` : `/food/${cart.storeId}`}
          className="flex min-h-10 items-center justify-center rounded-full border border-dashed border-orange-300 text-sm font-semibold text-orange-700"
        >
          + เพิ่มเมนู
        </Link>
      </div>

      <>
        <section aria-labelledby="cart-dropoff" className="flex flex-col gap-2">
          <h2 id="cart-dropoff" className="text-base font-bold">
            {shopPickup ? "รับของที่ไหน" : "ส่งที่ไหน"}
          </h2>
          {shopPickup ? (
            <Notice tone="info" title={`รับเองที่ ${shopPoint?.name ?? "จุดนัดรับของร้าน"}`}>
              ร้านนี้ไม่มีคนหิ้วส่ง จึงไม่มีค่าหิ้ว · ร้านจะทักนัดเวลารับในแชทหลังคุณชำระเงิน
            </Notice>
          ) : (
            <PickupPointPicker value={cart.pickupPointId} onChange={(id) => data.setCartPickup(id)} label={roundOn ? "จุดส่งของรอบนี้" : "จุดนัดรับ"} />
          )}
        </section>

        <Field label={shopPickup ? "รายละเอียดถึงร้าน" : "รายละเอียดการส่ง (คำอธิบายถึงคนรับงาน)"} htmlFor="cart-note" optional>
          <Textarea id="cart-note" value={note} onChange={(e) => setNote(e.target.value)} maxLength={160} rows={3} placeholder="เช่น ตึก/ชั้น/ห้อง จุดสังเกต รอที่ม้านั่งสีฟ้า ขอช้อนส้อม" />
        </Field>

        {round && !shopPickup ? (
          <Card tone="sky" className="flex items-center gap-3 p-3">
            {roundAnt ? <Avatar name={roundAnt.name} tone={roundAnt.tone} src={roundAnt.avatar} size="sm" /> : <Users className="size-6" aria-hidden />}
            <label htmlFor="round-switch" className="min-w-0 flex-1 text-sm text-ink-soft">
              <span className="block font-bold text-ink">สั่งรวมรอบกับ{roundAnt?.name ?? "คนรับงาน"}</span>
              ออก {clock(round.departAt)} · ค่าหิ้วเหลือ {baht(round.feeShare)} · เหลือ {round.slotsLeft} ที่
            </label>
            <Switch id="round-switch" checked={roundOn} onCheckedChange={(v) => data.setCartRound(v ? round.id : null)} />
          </Card>
        ) : null}

        {customFee && store ? (
          <section aria-labelledby="cart-fee" className="flex flex-col gap-2">
            <h2 id="cart-fee" className="text-base font-bold">
              ค่าหิ้ว
            </h2>
            <Field
              label={<span className="sr-only">จะให้ค่าหิ้วเท่าไร</span>}
              htmlFor="cart-fee-input"
              error={(tried || runner.touched) && feeMissing ? `ค่าหิ้วขั้นต่ำ ${baht(minFee)} · ตั้งต่ำกว่านี้ไม่ได้` : undefined}
              hint={`ขั้นต่ำ ${baht(minFee)}${minFee > 10 ? ` (สั่ง ${itemCount} ชิ้น)` : ""} · ตั้งเพิ่มได้ตามความเหมาะสม`}
            >
              <BahtInput id="cart-fee-input" placeholder="ราคาตามความเหมาะสม" value={runner.value} onChange={runner.setValue} aria-invalid={((tried || runner.touched) && feeMissing) || undefined} />
            </Field>
            <div className="flex flex-wrap gap-2" role="group" aria-label="ค่าหิ้วที่แนะนำ">
              {[minFee, minFee + 5, minFee + 10].map((v, i) => (
                <Chip key={v} selected={runner.value === String(v)} onClick={() => runner.setValue(String(v))}>
                  {i === 0 ? `ขั้นต่ำ ${baht(v)}` : baht(v)}
                </Chip>
              ))}
            </div>
          </section>
        ) : null}
      </>

      <>
        <div className="relative -mb-1 mt-1 drop-shadow-sm">
          <div className="bg-white px-5 pb-5 pt-4 font-mono text-[15px] text-ink-soft">
            <p className="text-center text-base font-bold tracking-wide text-ink">WADDLE · ใบสรุปรายการ</p>
            <p className="text-center text-xs text-ink-muted">
              {store?.name}
              {multi ? ` +${storeCount - 1} ร้าน` : ""}
            </p>
            <hr className="my-3 border-dashed border-ink/25" />
            <div className="flex justify-between">
              <span>{`ค่าอาหาร (${totals.count} รายการ)`}</span>
              <span className="text-ink">{baht(totals.itemsTotal)}</span>
            </div>
            <div className="mt-1 flex justify-between">
              <span>{shopPickup ? "ค่าหิ้ว (รับเอง)" : `ค่าหิ้ว${roundOn ? " (สั่งรวมรอบ)" : multiPlace ? ` (${placeCount} ที่)` : ""}`}</span>
              <span className="text-ink">{feeMissing ? "—" : customFee && runner.open ? "รอข้อเสนอ" : baht(fee)}</span>
            </div>
            <hr className="my-3 border-dashed border-ink/25" />
            <div className="flex items-end justify-between text-ink">
              <span className="text-lg font-bold">รวมทั้งหมด</span>
              <span className="text-right text-2xl font-extrabold">{feeMissing ? "—" : customFee && runner.open ? `${baht(totals.itemsTotal)} + ค่าหิ้ว` : baht(totals.total)}</span>
            </div>
            {feeMissing ? <p className="mt-2 text-xs text-ink-muted">ใส่ค่าหิ้วด้านบนก่อน แล้วยอดรวมจะขึ้นที่นี่</p> : null}
            <p className="mt-3 text-center text-xs leading-relaxed text-ink-muted">{shopPickup ? "ชำระผ่านแอปหลังร้านรับออเดอร์ · ระบบถือเงินไว้จนคุณรับของ" : "ชำระหลังมีคนรับงาน · ระบบถือเงินไว้จนคุณได้ของ"}</p>
          </div>
          <div
            aria-hidden
            className="h-2 w-full"
            style={{ background: "radial-gradient(circle at 8px 8px, transparent 6px, #fff 6.5px) repeat-x", backgroundSize: "16px 8px", backgroundPosition: "0 0" }}
          />
        </div>
      </>
      <ConfirmDialog
        open={removing !== null}
        onOpenChange={(v) => !v && setRemoving(null)}
        title={`เอา “${removing?.name ?? ""}” ออกจากตะกร้า?`}
        description="ตัวเลือกและหมายเหตุของเมนูนี้จะหายไปด้วย"
        confirmLabel="เอาออก"
        cancelLabel="เก็บไว้"
        onConfirm={async () => {
          if (removing) await data.updateCartQty(removing.id, 0);
        }}
      />
    </FlowPage>
  );
}
