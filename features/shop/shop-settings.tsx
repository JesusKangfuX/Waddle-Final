"use client";

import { useState } from "react";
import { MapPin, PencilLine } from "lucide-react";
import { data, useMutation, useQuery, type Store } from "@/lib/data";
import { toast } from "@/lib/toast";
import { Button } from "@/components/ui/button";
import { PickupPointPicker } from "@/components/ui/pickup-point-picker";
import { RadioGroup, RadioRow } from "@/components/ui/radio-group";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";

export type ShopDelivery = "pickup" | "both" | "runner";

/** ตัวเลือก "ลูกค้ารับของยังไง" ของร้าน — ใช้ทั้งตอนเปิดร้านและตั้งค่าร้าน */
export const SHOP_DELIVERY_OPTIONS: { value: ShopDelivery; title: string; description: string }[] = [
  { value: "pickup", title: "นัดรับเองเท่านั้น", description: "ไม่มีค่าส่ง · ผู้ขายนัดเวลารับในแชท" },
  { value: "both", title: "ให้ลูกค้าเลือก", description: "ลูกค้าเลือกนัดรับเอง หรือจ้างคนหิ้วส่ง ตอนสั่ง" },
  { value: "runner", title: "ให้คนหิ้วส่งเท่านั้น", description: "ลูกค้าจ่ายค่าหิ้ว · คนรับงานมารับของที่จุดนัดพบของร้าน" },
];

export const shopDeliveryLabel = (d: Store["delivery"]) => SHOP_DELIVERY_OPTIONS.find((o) => o.value === d)?.title ?? "ให้คนหิ้วส่งเท่านั้น";

/** ตั้งค่าการรับของของร้าน: จุดนัดพบ (ที่ผู้ซื้อมารับเอง/คนหิ้วมารับของ) + ลูกค้ารับของยังไง */
export function ShopSettingsCard({ shop }: { shop: Store }) {
  const { data: points } = useQuery("pickup-points", () => data.listPickupPoints());
  const update = useMutation(data.updateShop);
  const [open, setOpen] = useState(false);
  const [delivery, setDelivery] = useState<ShopDelivery>(shop.delivery ?? "runner");
  const [pointId, setPointId] = useState(shop.pickupPointId ?? "pp-library");
  const pointName = points?.find((p) => p.id === shop.pickupPointId)?.name;

  const openEditor = () => {
    // เปิดทุกครั้งเริ่มจากค่าที่บันทึกไว้ล่าสุด (ไม่ค้างค่าที่แก้ค้างไว้ตอนปิดไปเฉย ๆ)
    setDelivery(shop.delivery ?? "runner");
    setPointId(shop.pickupPointId ?? "pp-library");
    setOpen(true);
  };
  const save = async () => {
    const res = await update.mutate({ delivery, pickupPointId: pointId });
    if (!res.ok) return;
    toast("บันทึกการรับของแล้ว", "success");
    setOpen(false);
  };

  return (
    <>
      <div className="flex items-center gap-3 rounded-2xl border border-ink/5 bg-white p-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-grass-100 text-grass-700">
          <MapPin className="size-5" aria-hidden />
        </span>
        <div className="min-w-0 flex-1 text-sm">
          <p className="font-semibold text-ink">{shopDeliveryLabel(shop.delivery)}</p>
          <p className="truncate text-ink-muted">{`จุดนัดพบ: ${pointName ?? "ยังไม่ได้เลือก"}`}</p>
        </div>
        <Button variant="secondary" size="sm" onClick={openEditor}>
          <PencilLine aria-hidden /> แก้ไข
        </Button>
      </div>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent>
          <SheetTitle>การรับของของร้าน</SheetTitle>
          <SheetDescription>ตั้งจุดนัดพบและวิธีที่ลูกค้ารับของ · ออเดอร์ที่สั่งไปแล้วไม่เปลี่ยน</SheetDescription>
          <div className="flex flex-col gap-4 py-4">
            <fieldset className="flex flex-col gap-2">
              <legend className="mb-1.5 text-sm font-semibold">ลูกค้ารับของยังไง</legend>
              <RadioGroup value={delivery} onValueChange={(v) => setDelivery(v as ShopDelivery)}>
                {SHOP_DELIVERY_OPTIONS.map((o) => (
                  <RadioRow key={o.value} id={`set-dl-${o.value}`} value={o.value} title={o.title} description={o.description} />
                ))}
              </RadioGroup>
            </fieldset>
            <PickupPointPicker id="shop-set-point" value={pointId} onChange={setPointId} label="จุดนัดพบของร้าน" />
            <Button size="lg" className="w-full" onClick={save} loading={update.pending}>
              บันทึก
            </Button>
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}
