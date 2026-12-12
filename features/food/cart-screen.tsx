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
import { categoryOf } from "@/features/market/listing-meta";
import { resolveFulfil } from "@/lib/market";
import { GROUP_LABEL, storeGroup } from "@/lib/store-group";
import { cn } from "@/lib/utils";

export function CartScreen() {
  const router = useRouter();
  const { data: cart, loading } = useQuery("cart", () => data.getCart());
  const storeId = cart?.storeId ?? null;
  // ตะกร้าสินค้าจากตลาด (ประกาศของนักศึกษา): ไม่มีร้านจริง รหัสร้านเสมือนเป็น "seller:<id>" · มีได้ 1 ประกาศ (D-130)
  const listingLine = cart?.lines.find((l) => l.listingId);
  const listingId = listingLine?.listingId ?? null;
  const { data: listing } = useQuery(listingId ? `listing:${listingId}` : null, () => data.getListing(listingId ?? ""));
  const { data: store, loading: storeLoading } = useQuery(storeId && !listingId ? `store:${storeId}` : null, () => data.getStore(storeId ?? ""));
  const { data: rounds } = useQuery("rounds", () => data.listRounds());
  const { data: users } = useQuery("users", () => data.listUsers());
  const { data: points } = useQuery("pickup-points", () => data.listPickupPoints());
  const [note, setNote] = useState("");
  const [removing, setRemoving] = useState<{ id: string; name: string } | null>(null);
  const checkout = useMutation(data.checkoutCart);
  const [tried, setTried] = useState(false);
  // ออเดอร์ที่เพิ่งสั่งจากตะกร้านี้ (เก็บไว้ในแท็บนี้) — ถ้าย้อนกลับมาเจอตะกร้าว่าง ให้พาไปดูออเดอร์ล่าสุดได้
  const [lastOrderId] = useState<string | null>(() => {
    try {
      return typeof window === "undefined" ? null : sessionStorage.getItem("waddle:last-order");
    } catch {
      return null;
    }
  });
  // ตะกร้ามีของใหม่แล้ว = ไม่ใช่ "เพิ่งสั่ง" อีก
  const hasLines = Boolean(cart && cart.lines.length > 0);
  useEffect(() => {
    if (!hasLines) return;
    try {
      sessionStorage.removeItem("waddle:last-order");
    } catch {}
  }, [hasLines]);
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

  if ((loading && !cart) || (cart && cart.lines.length > 0 && !listingId && storeLoading && !store)) return <PageSkeleton />;
  if (!cart || cart.lines.length === 0)
    return (
      <>
        <TopBar title="ตะกร้า" backHref="/food" />
        <EmptyState
          goose="empty"
          title={lastOrderId ? "ตะกร้าว่างแล้ว" : "ตะกร้ายังว่าง"}
          description={lastOrderId ? "ออเดอร์ของคุณถูกส่งไปแล้ว ดูสถานะได้ที่ออเดอร์ล่าสุด" : "เลือกร้านแล้วกดใส่ตะกร้าได้เลย"}
          action={
            <div className="flex flex-col items-center gap-2">
              {lastOrderId ? (
                <Button asChild>
                  <Link href={`/tasks/${lastOrderId}`}>ดูออเดอร์ล่าสุด</Link>
                </Button>
              ) : null}
              <Button asChild variant={lastOrderId ? "secondary" : "primary"}>
                <Link href="/food">เลือกร้านอาหาร</Link>
              </Button>
            </div>
          }
        />
      </>
    );

  // รอบที่เลือกไว้ (ถ้ายังไม่ออก) หรือรอบของร้านนี้ที่ยังเปิดอยู่ให้เลือก
  const round = rounds?.find((r) => r.id === cart.roundId) ?? rounds?.find((r) => r.storeId === cart.storeId);
  const roundOn = Boolean(round && cart.roundId === round.id);
  // รอบสั่งรวมใช้ได้กับเมนูของร้านเดียวกับรอบเท่านั้น — มีเมนูร้านอื่นในตะกร้า = ใช้รอบไม่ได้
  const roundMixed = Boolean(round && roundOn && cart.lines.some((l) => (l.storeId ?? cart.storeId) !== round.storeId));
  const roundStoreName = allStores?.find((x) => x.id === round?.storeId)?.name ?? "ร้านของรอบนี้";
  const roundAnt = users?.find((u) => u.id === round?.antId);
  // ร้านนักศึกษา/ของจากตลาด: ผู้ซื้อเลือก "นัดรับเอง" (ไม่มีคนหิ้ว ไม่มีค่าหิ้ว ไม่ต้องเลือกจุดส่ง) หรือ "หาคนหิ้วให้" (ตรงกับ checkoutCart)
  const isListing = Boolean(listingLine);
  const studentCart = isListing || Boolean(store?.ownerId);
  const fulfil = resolveFulfil(cart.fulfil, store, isListing);
  const canChoose = isListing || (Boolean(store?.ownerId) && store?.delivery === "both");
  const shopPickup = studentCart && fulfil === "pickup";
  const shopPoint = points?.find((p) => p.id === (isListing ? listing?.pickupPointId : store?.pickupPointId));
  const preAssigned = shopPickup || roundOn;
  // ของในตลาดมีชิ้นเดียว: ถ้าติดจอง/ขายไป/ถูกลบแล้ว สั่งไม่ได้ · ส่งให้คนหิ้วต้องไม่ใช่จุดเดียวกับที่ผู้ขายนัดรับ
  const listingBlocked = isListing && listing !== undefined && (listing === null || listing.status !== "available");
  const samePoint = isListing && !shopPickup && Boolean(listing) && cart.pickupPointId === listing?.pickupPointId;
  const cartName = store?.name ?? listingLine?.storeName ?? "";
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
    if (feeMissing || samePoint || roundMixed) return revealFirstError();
    const res = await checkout.mutate(note.trim() || undefined, customFee ? runner.fee : undefined);
    // สั่งรวมรอบ/ร้านนักศึกษา = มีคนรับแล้ว ไปจ่ายเลย · ปกติ = รอคนรับงานก่อน
    if (res.ok) {
      try {
        sessionStorage.setItem("waddle:last-order", res.value.id);
      } catch {}
    }
    if (res.ok) router.replace(res.value.status === "awaiting_payment" ? `/checkout?task=${res.value.id}` : `/tasks/${res.value.id}`);
  };

  const stepBtn = "press grid size-7 place-items-center rounded-full text-xs font-bold disabled:opacity-40";
  return (
    <FlowPage
      title={`ตะกร้า (${totals.count})`}
      subtitle={multi ? `${storeCount} ร้าน${multiPlace ? ` · ${placeCount} สถานที่` : ""}` : cartName}
      backHref={listingId ? `/market/${listingId}` : storeId ? `/food/${storeId}` : "/food"}
      className="gap-4"
      action={
        <StickyAction>
          <p className="mb-2 flex items-center justify-between text-sm text-ink-soft">
            <span>{preAssigned ? "เลือกวิธีชำระเงินในขั้นถัดไป" : "ยังไม่ตัดเงิน · จ่ายหลังมีคนรับงาน"}</span>
            <span className="font-bold text-ink">{feeMissing ? "—" : `รวม ${baht(totals.itemsTotal + fee)}`}</span>
          </p>
          <Button size="lg" className="w-full" onClick={submit} loading={checkout.pending} disabled={closed || listingBlocked || samePoint || roundMixed}>
            {closed
              ? "ร้านปิดอยู่"
              : roundMixed
                ? "เอาเมนูร้านอื่นออก หรือสั่งแบบปกติ"
                : listingBlocked
                  ? "สินค้านี้ติดจองหรือขายไปแล้ว"
                  : samePoint
                    ? "เลือกจุดส่งใหม่ก่อน"
                    : feeMissing
                      ? runner.over
                        ? "ค่าหิ้วสูงสุด ฿500"
                        : FEE_MISSING_LABEL
                      : preAssigned
                        ? `ชำระเงิน · ${baht(totals.total)}`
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
      {roundMixed ? (
        <Notice tone="warn" title="สั่งรวมรอบได้เฉพาะเมนูร้านเดียว">
          {`สั่งรวมรอบได้เฉพาะเมนูของ ${roundStoreName} — เอาเมนูร้านอื่นออก หรือปิดสวิตช์สั่งรวมรอบเพื่อสั่งแบบปกติ`}
        </Notice>
      ) : null}
      {roundLeft && !roundOn ? (
        <Notice tone="warn" title="รอบสั่งรวมที่เลือกไว้ออกไปแล้ว">
          ออเดอร์นี้เปลี่ยนเป็นสั่งแบบปกติ หรือรอรอบถัดไปจากหน้า{" "}
          <Link href="/food/rounds" className="font-semibold text-orange-700 underline">
            สั่งรวมรอบ
          </Link>
        </Notice>
      ) : null}

      {isListing && !listingBlocked ? (
        <Notice tone="info" title="สั่งจองล่วงหน้า">
          ของมือสองมีชิ้นเดียว · กดสั่งแล้วประกาศจะติดจองให้คุณ · นัดรับเองหรือให้คนหิ้วส่ง เลือกได้ด้านล่าง
        </Notice>
      ) : null}
      {listingBlocked ? (
        <Notice tone="warn" title="สินค้านี้ติดจองหรือขายไปแล้ว">
          เอาออกจากตะกร้า แล้วเลือกชิ้นอื่นจาก{" "}
          <Link href="/market" className="font-semibold text-orange-700 underline">
            ตลาดนักศึกษา
          </Link>
        </Notice>
      ) : null}

      <div className="flex items-center gap-2.5 px-1">
        <span className="grid size-8 shrink-0 place-items-center rounded-full bg-orange-100 text-orange-700">
          <ShoppingBasket className="size-4" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-base font-bold leading-tight text-ink">รายการสินค้าทั้งหมด</h2>
          <p className="truncate text-xs text-ink-muted">{multi ? `${storeCount} ร้าน · ${cartName}` : cartName}</p>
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
                  {multi && (i === 0 || pl.lines[i - 1].storeId !== l.storeId) ? <p className="px-4 pt-2.5 text-[11px] font-semibold text-ink-muted">{l.storeName ?? cartName}</p> : null}
                  <div className="flex items-center gap-3 px-4 py-3">
                    <Thumb
                      art={l.listingId ? undefined : l.art}
                      emoji={l.listingId && !(l.photo ?? listing?.photo) ? categoryOf(listing?.category ?? "other").emoji : undefined}
                      photo={l.photo ?? (l.listingId ? listing?.photo : undefined)}
                      tone={store?.tone ?? listing?.tone}
                      size="sm"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[15px] font-semibold leading-snug text-ink">{l.name}</p>
                      {l.options.length || l.note ? <p className="truncate text-xs text-ink-muted">{[...l.options.map((o) => o.name), l.note].filter(Boolean).join(" · ")}</p> : null}
                      <p className="mt-0.5 text-[15px] font-bold text-orange-600">
                        {baht(linePrice(l) * l.qty)}
                        {l.qty > 1 ? <span className="ml-1.5 text-xs font-medium text-ink-muted">{`(${baht(linePrice(l))} × ${l.qty})`}</span> : null}
                      </p>
                    </div>
                    {l.listingId ? (
                      <button
                        type="button"
                        className="press min-h-9 shrink-0 rounded-full px-3 text-sm font-semibold text-red-700 outline-none focus-visible:ring-4 focus-visible:ring-red-500/30"
                        onClick={() => setRemoving({ id: l.lineId, name: l.name })}
                      >
                        เอาออก
                      </button>
                    ) : (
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
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        ))}
        {isListing ? null : (
          <Link
            href={store?.canteen ? `/food?c=${store.canteen}` : `/food/${cart.storeId}`}
            className="flex min-h-10 items-center justify-center rounded-full border border-dashed border-orange-300 text-sm font-semibold text-orange-700"
          >
            + เพิ่มเมนู
          </Link>
        )}
      </div>

      <>
        <section aria-labelledby="cart-dropoff" className="flex flex-col gap-2">
          <h2 id="cart-dropoff" className="text-base font-bold">
            {studentCart && (canChoose || shopPickup) ? "รับของยังไง" : "ส่งที่ไหน"}
          </h2>
          {studentCart && canChoose ? (
            <div role="radiogroup" aria-label="วิธีรับของ" className="grid grid-cols-2 gap-1 rounded-full bg-cream-deep p-1">
              {(
                [
                  { key: "pickup", label: "นัดรับเอง" },
                  { key: "runner", label: "หาคนหิ้วให้" },
                ] as const
              ).map((o) => (
                <button
                  key={o.key}
                  type="button"
                  role="radio"
                  aria-checked={fulfil === o.key}
                  onClick={() => fulfil !== o.key && data.setCartFulfil(o.key)}
                  className={cn(
                    "press h-10 rounded-full text-sm font-semibold outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30",
                    fulfil === o.key ? "bg-white text-ink shadow-soft" : "text-ink-muted",
                  )}
                >
                  {o.label}
                </button>
              ))}
            </div>
          ) : null}
          {shopPickup ? (
            <Notice tone="info" title={`รับเองที่ ${shopPoint?.name ?? "จุดนัดรับของผู้ขาย"}`}>
              {canChoose ? "ไม่มีค่าหิ้ว · ผู้ขายจะทักนัดเวลารับในแชทหลังคุณชำระเงิน" : "ร้านนี้ไม่มีคนหิ้วส่ง จึงไม่มีค่าหิ้ว · ผู้ขายจะทักนัดเวลารับในแชทหลังคุณชำระเงิน"}
            </Notice>
          ) : (
            <>
              {studentCart ? <p className="text-sm text-ink-soft">{`คนหิ้วจะไปรับของจากผู้ขายที่ ${shopPoint?.name ?? "จุดนัดรับของผู้ขาย"} แล้วมาส่งให้คุณ`}</p> : null}
              <PickupPointPicker value={cart.pickupPointId} onChange={(id) => data.setCartPickup(id)} label={roundOn ? "จุดส่งของรอบนี้" : studentCart ? "ส่งให้ฉันที่" : "จุดนัดรับ"} />
              {samePoint ? (
                <p role="alert" className="text-sm font-medium text-red-700">
                  เลือกจุดส่งที่ต่างจากจุดนัดรับของผู้ขาย หรือเปลี่ยนเป็น “นัดรับเอง”
                </p>
              ) : null}
            </>
          )}
        </section>

        <Field label={shopPickup ? (isListing ? "ข้อความถึงผู้ขาย" : "รายละเอียดถึงร้าน") : "รายละเอียดการส่ง (คำอธิบายถึงคนรับงาน)"} htmlFor="cart-note" optional>
          <Textarea
            id="cart-note"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={160}
            rows={3}
            placeholder={shopPickup ? "เช่น สะดวกรับช่วงเย็น ขอดูสภาพของก่อนจ่าย" : "เช่น ตึก/ชั้น/ห้อง จุดสังเกต รอที่ม้านั่งสีฟ้า ขอช้อนส้อม"}
          />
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
              error={(tried || runner.touched) && feeMissing ? (runner.over ? "ค่าหิ้วสูงสุด ฿500 ต่องาน" : `ค่าหิ้วขั้นต่ำ ${baht(minFee)} · ตั้งต่ำกว่านี้ไม่ได้`) : undefined}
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

      <Card className="flex flex-col gap-2 p-4">
        <div className="flex justify-between text-ink-soft">
          <span>ค่าสินค้า</span>
          <span className="text-ink">{baht(totals.itemsTotal)}</span>
        </div>
        <div className="flex justify-between text-ink-soft">
          <span>ค่าหิ้ว</span>
          <span className="text-ink">{shopPickup ? "ไม่มี (นัดรับเอง)" : feeMissing ? "—" : customFee && runner.open ? "รอข้อเสนอ" : baht(fee)}</span>
        </div>
        <div className="flex items-end justify-between border-t border-dashed border-line pt-2 text-ink">
          <span className="text-lg font-bold">รวม</span>
          <span className="text-right text-xl font-extrabold">{feeMissing ? "—" : customFee && runner.open ? `${baht(totals.itemsTotal)} + ค่าหิ้ว` : baht(totals.total)}</span>
        </div>
        {feeMissing ? <p className="text-xs text-ink-muted">ใส่ค่าหิ้วด้านบนก่อน แล้วยอดรวมจะขึ้นที่นี่</p> : null}
        <p className="text-xs leading-relaxed text-ink-muted">{shopPickup ? "ชำระผ่านแอปหลังผู้ขายรับออเดอร์ · ระบบถือเงินไว้จนคุณรับของ" : "ชำระหลังมีคนรับงาน · ระบบถือเงินไว้จนคุณได้ของ"}</p>
      </Card>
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
