"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { MapPin } from "lucide-react";
import { data, useMutation, type Offer, type ServiceRequest } from "@/lib/data";
import { baht } from "@/lib/format";
import { PRICE_CAP } from "@/lib/moderation";
import { categoryOf, timeLeft } from "@/lib/requests";
import { toast } from "@/lib/toast";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Field, Input, Textarea } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";

/** ฟอร์มเสนอราคา (ฝั่งมด) — ส่งแล้วเปิดแชทส่วนตัวพร้อมการ์ดข้อเสนอ */
export function OfferFormSheet({
  request,
  previous,
  open,
  onOpenChange,
  stayInChat = false,
}: {
  request: ServiceRequest | null;
  previous?: Offer;
  open: boolean;
  onOpenChange: (v: boolean) => void;
  /** อยู่ในห้องแชทอยู่แล้ว ไม่ต้องพาไปไหน */
  stayInChat?: boolean;
}) {
  const router = useRouter();
  const send = useMutation(data.sendOffer);
  const [price, setPrice] = useState(String(previous?.price ?? request?.budget ?? ""));
  const [eta, setEta] = useState(previous?.etaMin ?? 15);
  const [message, setMessage] = useState(previous?.message ?? "");
  const [error, setError] = useState<string>();

  if (!request) return null;
  const cat = categoryOf(request.category);

  const submit = async () => {
    const p = Number(price);
    if (!Number.isFinite(p) || p < 5 || p > PRICE_CAP) {
      setError(`ราคาต้องอยู่ระหว่าง ฿5–${PRICE_CAP}`);
      return;
    }
    setError(undefined);
    const res = await send.mutate(request.id, { price: p, etaMin: eta, message });
    if (!res.ok) return;
    onOpenChange(false);
    toast(previous ? "ส่งข้อเสนอใหม่แล้ว" : "ส่งข้อเสนอแล้ว รอผู้ฝากตอบในแชท", "success");
    if (!stayInChat) router.push(`/chat/${res.value}`);
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent>
        <div className="flex flex-col gap-4 pb-2">
          <div>
            <SheetTitle>{previous ? "แก้ข้อเสนอ" : "เสนอราคา"}</SheetTitle>
            <SheetDescription>
              {cat.label} · {request.title}
            </SheetDescription>
          </div>
          <div className="flex flex-wrap gap-2 text-xs text-ink-muted">
            <span className="flex items-center gap-1 rounded-full bg-cream px-2.5 py-1">
              <MapPin className="size-3.5" aria-hidden />
              {request.place.label}
            </span>
            <span className="rounded-full bg-cream px-2.5 py-1">{timeLeft(request.expiresAt)}</span>
            {request.budget ? <span className="rounded-full bg-orange-50 px-2.5 py-1 text-orange-700">งบผู้ฝาก {baht(request.budget)}</span> : null}
          </div>
          <Field label="ราคาที่เสนอ" htmlFor="of-price" error={error} hint={`รวมค่าหิ้วแล้ว · ไม่เกิน ฿${PRICE_CAP}`}>
            <div className="relative">
              <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink-muted">฿</span>
              <Input id="of-price" inputMode="numeric" className="pl-9 text-lg font-semibold" value={price} onChange={(e) => setPrice(e.target.value.replace(/[^\d]/g, ""))} />
            </div>
          </Field>
          <fieldset>
            <legend className="mb-1.5 text-sm font-semibold">ถึง/เสร็จภายใน</legend>
            <div className="flex gap-2" role="radiogroup">
              {[10, 15, 30, 60].map((m) => (
                <Chip key={m} role="radio" selected={eta === m} onClick={() => setEta(m)} className="flex-1 justify-center px-2">
                  {m} นาที
                </Chip>
              ))}
            </div>
          </fieldset>
          <Field label="ข้อความถึงผู้ฝาก" htmlFor="of-msg" optional>
            <Textarea id="of-msg" className="min-h-20" maxLength={160} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="เช่น ว่างอยู่พอดี เดินผ่านแถวนั้น" />
          </Field>
          <Notice tone="info">ราคาที่ตกลงต้องอยู่ในการ์ดข้อเสนอเท่านั้น ห้ามขอโอนเงินหรือนัดจ่ายนอกแอป</Notice>
          <Button size="lg" onClick={submit} loading={send.pending}>
            {previous ? "ส่งข้อเสนอใหม่" : "ส่งข้อเสนอ"}
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
