"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Users } from "lucide-react";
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
import { TopBar } from "@/components/ui/top-bar";
import { cartTotals, linePrice } from "@/features/food/cart-math";

export function CartScreen() {
  const router = useRouter();
  const { data: cart, loading } = useQuery("cart", () => data.getCart());
  const storeId = cart?.storeId ?? null;
  const { data: store } = useQuery(storeId ? `store:${storeId}` : null, () => data.getStore(storeId ?? ""));
  const { data: rounds } = useQuery("rounds", () => data.listRounds());
  const { data: users } = useQuery("users", () => data.listUsers());
  const [note, setNote] = useState("");
  const [removing, setRemoving] = useState<{ id: string; name: string } | null>(null);
  const checkout = useMutation(data.checkoutCart);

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

  const round = rounds?.find((r) => r.storeId === cart.storeId);
  const roundOn = Boolean(round && cart.roundId === round.id);
  const roundAnt = users?.find((u) => u.id === round?.antId);
  const fee = roundOn && round ? round.feeShare : (store?.fee ?? 0);
  const totals = cartTotals(cart, fee);

  const submit = async () => {
    const res = await checkout.mutate(note.trim() || undefined);
    // สั่งรวมรอบ/ร้านนักศึกษา = มีคนรับแล้ว ไปจ่ายเลย · ปกติ = รอมดรับงานก่อน
    if (res.ok) router.push(res.value.status === "awaiting_payment" ? `/checkout?task=${res.value.id}` : `/tasks/${res.value.id}`);
  };

  return (
    <FlowPage
      title="ตะกร้า"
      subtitle={store?.name}
      goose="ordering"
      backHref={storeId ? `/food/${storeId}` : "/food"}
      intro={
        <>
          <span className="block font-bold text-ink">ตรวจรายการก่อนส่งให้มด</span>
          ร้านทำตามหมายเหตุ มดซื้อและหิ้วมาส่งที่จุดนัดรับ
        </>
      }
      action={
        <StickyAction>
          <Button size="lg" className="w-full" onClick={submit} loading={checkout.pending}>
            สั่งเลย · รอมดรับ · {baht(totals.total)}
          </Button>
        </StickyAction>
      }
    >
      <DemoBanner />
      <Card>
        <ul className="divide-y divide-line">
          {cart.lines.map((l) => (
            <li key={l.lineId} className="flex items-center gap-3 p-4">
              <Thumb art={l.art} title={l.name} tone={store?.tone} size="sm" />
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
            </li>
          ))}
        </ul>
        <Link href={`/food/${cart.storeId}`} className="flex min-h-12 items-center justify-center border-t border-line text-sm font-semibold text-orange-700">
          + เพิ่มเมนูจากร้านนี้
        </Link>
      </Card>

      <section aria-labelledby="cart-dropoff" className="flex flex-col gap-3">
        <h2 id="cart-dropoff" className="text-lg font-bold">
          ส่งที่ไหน
        </h2>
        <PickupPointPicker value={cart.pickupPointId} onChange={(id) => data.setCartPickup(id)} label="จุดนัดรับ (ค่าเริ่มต้น)" />
        <Notice tone="info">ส่งที่จุดนัดรับเป็นค่าเริ่มต้น มดจะไม่เห็นเบอร์ของคุณจนกว่าจะรับงาน</Notice>
      </section>

      {round ? (
        <Card tone="sky" className="flex items-center gap-3 p-4">
          {roundAnt ? <Avatar name={roundAnt.name} tone={roundAnt.tone} src={roundAnt.avatar} size="sm" /> : <Users className="size-6" aria-hidden />}
          <label htmlFor="round-switch" className="min-w-0 flex-1 text-sm text-ink-soft">
            <span className="block font-bold text-ink">สั่งรวมรอบกับ{roundAnt?.name ?? "มด"}</span>
            ออก {clock(round.departAt)} · ค่าหิ้วเหลือ {baht(round.feeShare)} · เหลือ {round.slotsLeft} ที่
          </label>
          <Switch id="round-switch" checked={roundOn} onCheckedChange={(v) => data.setCartRound(v ? round.id : null)} />
        </Card>
      ) : null}

      <Field label="หมายเหตุถึงมด" htmlFor="cart-note" optional>
        <Textarea id="cart-note" value={note} onChange={(e) => setNote(e.target.value)} maxLength={160} placeholder="เช่น ขอช้อนส้อม รอที่ม้านั่งสีฟ้า" />
      </Field>

      <Card className="flex flex-col gap-2 p-4">
        <div className="flex justify-between text-ink-soft">
          <span>ค่าอาหาร ({totals.count} รายการ)</span>
          <span>{baht(totals.itemsTotal)}</span>
        </div>
        <div className="flex justify-between text-ink-soft">
          <span>ค่าหิ้ว{roundOn ? " (สั่งรวมรอบ)" : ""}</span>
          <span>{baht(fee)}</span>
        </div>
        <div className="mt-1 flex justify-between border-t border-dashed border-line pt-2 text-lg font-bold">
          <span>รวม</span>
          <span>{baht(totals.total)}</span>
        </div>
      </Card>
      {round && roundOn ? null : (
        <Notice tone="info">กดสั่งแล้วงานขึ้นบอร์ด รอมดกดรับภายใน 20 นาที · มีคนรับแล้วค่อยชำระเงิน (พักกลาง)</Notice>
      )}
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
