"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Store, Users } from "lucide-react";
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
import { QtyStepper } from "@/components/ui/qty-stepper";
import { PageSkeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Thumb } from "@/components/ui/thumb-art";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { RunnerFeeField, useRunnerFee } from "@/components/ui/fee-field";
import { FEE_MISSING_LABEL } from "@/components/ui/fee-summary";
import { revealFirstError } from "@/components/ui/form-feedback";
import { TopBar } from "@/components/ui/top-bar";
import { cartTotals, linePrice } from "@/features/food/cart-math";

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
  // ค่าหิ้วออเดอร์ปกติ = ผู้สั่งตั้งเอง (แนะนำ = ค่าหิ้วปกติของร้าน) · สั่งรวมรอบ/รับเอง ไม่ต้องตั้ง (D-048)
  const runner = useRunnerFee(store?.fee ?? 15);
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
  const closed = Boolean(store && !store.isOpen);
  const customFee = !shopPickup && !roundOn;
  const fee = shopPickup ? 0 : roundOn && round ? round.feeShare : runner.fee;
  const totals = cartTotals(cart, fee);
  const storeCount = new Set(cart.lines.map((l) => l.storeId ?? cart.storeId)).size;
  const multi = storeCount > 1;
  // ค่าหิ้วที่ผู้สั่งตั้งยังว่าง/ไม่ถูก → ยังคิดยอดรวมไม่ได้ (แสดง "—" แทน ฿0)
  const feeMissing = customFee && !runner.ok;
  // ให้คนรับงานเสนอราคา (ค่าเริ่มต้นตาม DECISIONS) → ยังไม่รู้ค่าหิ้วจริง แต่บอกยอดโดยประมาณจากค่าหิ้วทั่วไปของร้าน
  const typicalFee = store?.fee ?? 0;
  const estimate = totals.itemsTotal + typicalFee;

  const submit = async () => {
    setTried(true);
    if (feeMissing) return revealFirstError();
    const res = await checkout.mutate(note.trim() || undefined, customFee ? runner.fee : undefined);
    // สั่งรวมรอบ/ร้านนักศึกษา = มีคนรับแล้ว ไปจ่ายเลย · ปกติ = รอคนรับงานก่อน
    if (res.ok) router.push(res.value.status === "awaiting_payment" ? `/checkout?task=${res.value.id}` : `/tasks/${res.value.id}`);
  };

  return (
    <FlowPage
      title="ตะกร้า"
      subtitle={multi ? `${storeCount} ร้านในที่เดียวกัน` : store?.name}
      goose="ordering"
      backHref={storeId ? `/food/${storeId}` : "/food"}
      intro={
        <>
          <span className="block font-bold text-ink">{shopPickup ? "ตรวจรายการก่อนสั่งกับร้าน" : "ตรวจรายการก่อนส่งให้คนรับงาน"}</span>
          {shopPickup ? "ร้านทำตามหมายเหตุ แล้วคุณไปรับเองที่จุดนัดรับของร้าน" : "ร้านทำตามหมายเหตุ คนรับงานซื้อและหิ้วมาส่งที่จุดนัดรับ"}
        </>
      }
      action={
        <StickyAction>
          <Button size="lg" className="w-full" onClick={submit} loading={checkout.pending} disabled={closed}>
            {closed
              ? "ร้านปิดอยู่"
              : feeMissing
                ? FEE_MISSING_LABEL
                : preAssigned
                  ? `สั่งเลย · ไปชำระ · ${baht(totals.total)}`
                  : customFee && runner.open
                    ? `สั่งเลย · รอคนเสนอค่าหิ้ว · ประมาณ ${baht(estimate)}`
                    : `สั่งเลย · รอคนรับ · ${baht(totals.total)}`}
          </Button>
        </StickyAction>
      }
    >
      {closed && store ? (
        <Notice tone="warn" title="ร้านนี้ปิดอยู่ตอนนี้">
          เปิด {store.openHours} · เก็บตะกร้าไว้ได้ แล้วกลับมาสั่งตอนร้านเปิด
        </Notice>
      ) : null}
      <DemoBanner />
      {roundLeft && !roundOn ? (
        <Notice tone="warn" title="รอบสั่งรวมที่เลือกไว้ออกไปแล้ว">
          ออเดอร์นี้เปลี่ยนเป็นสั่งแบบปกติ (คนรับงานเสนอค่าหิ้ว หรือตั้งเองด้านล่าง) หรือรอรอบถัดไปจากหน้า{" "}
          <Link href="/food/rounds" className="font-semibold text-orange-700 underline">
            สั่งรวมรอบ
          </Link>
        </Notice>
      ) : null}
      {multi ? (
        <Notice tone="info" title={`สั่งรวม ${storeCount} ร้านในที่เดียวกัน`}>
          ไรเดอร์คนเดียวไปรับของทุกร้านแล้วมาส่ง จ่ายค่าหิ้วครั้งเดียว · ถ้าอยากได้ร้านที่อยู่คนละโรงอาหาร ระบบจะแยกเป็นอีกออเดอร์ให้
        </Notice>
      ) : null}
      <Card>
        <ul className="divide-y divide-ink/6">
          {cart.lines.map((l, i) => (
            <li key={l.lineId} className="flex flex-col">
              {multi && (i === 0 || cart.lines[i - 1].storeId !== l.storeId) ? (
                <p className="flex items-center gap-1.5 bg-cream-deep px-4 py-1.5 text-sm font-semibold text-ink-soft">
                  <Store className="size-4" aria-hidden /> {l.storeName ?? store?.name}
                </p>
              ) : null}
              <div className="flex items-center gap-3 p-4">
              <Thumb art={l.art} photo={l.photo} tone={store?.tone} size="sm" />
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-ink">{l.name}</p>
                {l.options.length || l.note ? (
                  <p className="text-sm text-ink-muted">{[...l.options.map((o) => o.name), l.note].filter(Boolean).join(" · ")}</p>
                ) : null}
                <p className="mt-1 font-bold">{baht(linePrice(l) * l.qty)}</p>
              </div>
              <QtyStepper
                value={l.qty}
                min={0}
                onChange={(q) => (q === 0 ? setRemoving({ id: l.lineId, name: l.name }) : data.updateCartQty(l.lineId, q))}
                label={`จำนวน ${l.name}`}
              />
              </div>
            </li>
          ))}
        </ul>
        <Link href={`/food/${cart.storeId}`} className="flex min-h-12 items-center justify-center border-t border-line text-sm font-semibold text-orange-700">
          {multi ? "+ เพิ่มเมนู" : "+ เพิ่มเมนูจากร้านนี้"}
        </Link>
      </Card>

      <section aria-labelledby="cart-dropoff" className="flex flex-col gap-3">
        <h2 id="cart-dropoff" className="text-lg font-bold">
          {shopPickup ? "รับของที่ไหน" : "ส่งที่ไหน"}
        </h2>
        {shopPickup ? (
          <Notice tone="info" title={`รับเองที่ ${shopPoint?.name ?? "จุดนัดรับของร้าน"}`}>
            ร้านนี้ไม่มีคนหิ้วส่ง จึงไม่มีค่าหิ้ว · ร้านจะทักนัดเวลารับในแชทหลังคุณชำระเงิน
          </Notice>
        ) : (
          <>
            <PickupPointPicker
              value={cart.pickupPointId}
              onChange={(id) => data.setCartPickup(id)}
              label={roundOn ? "จุดส่งของรอบนี้" : "จุดนัดรับ (ค่าเริ่มต้น)"}
            />
            <Notice tone="info">
              {roundOn ? "สั่งรวมรอบ ของจะมาส่งที่จุดของรอบนี้พร้อมคนอื่น" : "ส่งที่จุดนัดรับเป็นค่าเริ่มต้น"} · คนรับงานจะไม่เห็นเบอร์ของคุณจนกว่าจะรับงาน
            </Notice>
          </>
        )}
      </section>

      {round && !shopPickup ? (
        <Card tone="sky" className="flex items-center gap-3 p-4">
          {roundAnt ? <Avatar name={roundAnt.name} tone={roundAnt.tone} src={roundAnt.avatar} size="sm" /> : <Users className="size-6" aria-hidden />}
          <label htmlFor="round-switch" className="min-w-0 flex-1 text-sm text-ink-soft">
            <span className="block font-bold text-ink">สั่งรวมรอบกับ{roundAnt?.name ?? "คนรับงาน"}</span>
            ออก {clock(round.departAt)} · ค่าหิ้วเหลือ {baht(round.feeShare)} · เหลือ {round.slotsLeft} ที่
          </label>
          <Switch id="round-switch" checked={roundOn} onCheckedChange={(v) => data.setCartRound(v ? round.id : null)} />
        </Card>
      ) : null}

      {customFee && store ? (
        <section aria-labelledby="cart-fee" className="flex flex-col gap-3">
          <h2 id="cart-fee" className="text-lg font-bold">
            ค่าหิ้ว
          </h2>
          <RunnerFeeField id="cart-fee-input" fee={runner} tried={tried} basis={`ค่าหิ้วปกติของร้านนี้ ${baht(store.fee)}`} />
        </section>
      ) : null}

      <Field label={shopPickup ? "หมายเหตุถึงร้าน" : "หมายเหตุถึงคนรับงาน"} htmlFor="cart-note" optional>
        <Textarea id="cart-note" value={note} onChange={(e) => setNote(e.target.value)} maxLength={160} placeholder="เช่น ขอช้อนส้อม รอที่ม้านั่งสีฟ้า" />
      </Field>

      <Card className="flex flex-col gap-2 p-4">
        <div className="flex justify-between text-ink-soft">
          <span>ค่าอาหาร ({totals.count} รายการ)</span>
          <span>{baht(totals.itemsTotal)}</span>
        </div>
        <div className="flex justify-between text-ink-soft">
          <span>{shopPickup ? "ค่าหิ้ว (รับเอง)" : `ค่าหิ้ว${roundOn ? " (สั่งรวมรอบ)" : ""}`}</span>
          <span>{feeMissing ? "—" : customFee && runner.open ? `รอข้อเสนอ · ทั่วไป ~${baht(typicalFee)}` : baht(fee)}</span>
        </div>
        <div className="mt-1 flex justify-between border-t border-dashed border-line pt-2 text-lg font-bold">
          <span>รวม</span>
          <span>{feeMissing ? "—" : customFee && runner.open ? `ประมาณ ${baht(estimate)}` : baht(totals.total)}</span>
        </div>
        {!feeMissing && customFee && runner.open ? (
          <p className="text-sm text-ink-muted">ยอดจริง = ค่าอาหาร {baht(totals.itemsTotal)} + ค่าหิ้วจากข้อเสนอที่คุณเลือก · ยังไม่ตัดเงินจนกว่าคุณจะกดเลือก</p>
        ) : null}
        {feeMissing ? <p className="text-sm text-ink-muted">ใส่ค่าหิ้วด้านบนก่อน แล้วยอดรวมจะขึ้นที่นี่</p> : null}
        {store ? (
          <p className="text-sm text-ink-muted">
            {shopPickup
              ? `ร้านเตรียมของ ~${store.etaMin} นาทีหลังชำระเงิน`
              : roundOn && round
                ? `ได้ของหลังรอบออก ${clock(round.departAt)} ประมาณ ${store.etaMin} นาที`
                : `ได้ของประมาณ ${store.etaMin}–${store.etaMin + 10} นาที หลังมีคนรับงาน`}
          </p>
        ) : null}
      </Card>
      <Notice tone="info" title="หลังกดสั่ง">
        {shopPickup
          ? "ร้านรับออเดอร์ทันที → ชำระผ่านแอป (ระบบถือเงินไว้) → ไปรับของตามนัด แล้วกด “ได้รับของแล้ว”"
          : roundOn
            ? "มีคนรับงานแล้ว (สั่งรวมรอบ) → ชำระผ่านแอป (ระบบถือเงินไว้) → ได้ของแล้วกด “ได้รับของแล้ว”"
            : "งานขึ้นบอร์ด รอคนกดรับภายใน 20 นาที (ไม่มีคนรับ = ยกเลิกเอง ไม่เสียเงิน) → มีคนรับแล้วค่อยชำระ (ระบบถือเงินไว้) → ได้ของแล้วกด “ได้รับของแล้ว”"}
      </Notice>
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
