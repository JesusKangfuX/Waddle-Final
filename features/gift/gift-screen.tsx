"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { data, useMutation, useQuery, type Task } from "@/lib/data";
import { baht } from "@/lib/format";
import { PRICING } from "@/lib/pricing";
import { Button } from "@/components/ui/button";
import { FeeSummary } from "@/components/ui/fee-summary";
import { Field, Input, Textarea } from "@/components/ui/field";
import { FlowPage, FormSection } from "@/components/ui/flow-page";
import { StickyAction } from "@/components/ui/mobile-frame";
import { Notice } from "@/components/ui/notice";
import { PickupPointPicker } from "@/components/ui/pickup-point-picker";
import { RuleAck } from "@/components/ui/rule-ack";
import { PageSkeleton } from "@/components/ui/skeleton";
import { useAgainTask } from "@/features/tasks/again";

const SELF_HANDOFF = "ผู้ฝากส่งของให้มดที่จุดนัดรับ";

/** G1 ฝากของให้เพื่อน — ข้อมูลผู้รับแสดงกับมดหลังรับงานเท่านั้น · ?again=<งานเดิม> กรอกค่าจากงานเดิมให้ (ฝากซ้ำจากหน้าแรก) */
export function GiftScreen() {
  const again = useAgainTask("gift");
  if (again === undefined) return <PageSkeleton />;
  return <GiftForm again={again} />;
}

function GiftForm({ again }: { again: Task | null }) {
  const router = useRouter();
  const { data: points } = useQuery("pickup-points", () => data.listPickupPoints());
  const { data: cart } = useQuery("cart", () => data.getCart());
  const first = again?.items[0];
  const [what, setWhat] = useState(first?.name ?? "");
  const [buyFrom, setBuyFrom] = useState(again && again.pickup.label !== SELF_HANDOFF ? again.pickup.label : "");
  const [price, setPrice] = useState(first?.price ? String(first.price) : "");
  const [recipient, setRecipient] = useState(again?.gift?.recipientName ?? "");
  const [recipientContact, setRecipientContact] = useState(again?.dropoff.privateDetail?.replace(/^ติดต่อผู้รับ: /, "") ?? "");
  // ปลายทางเริ่มต้น = จุด "ส่งที่" ที่เลือกบนหน้าแรก
  const [pickedTo, setTo] = useState<string | null>(again?.dropoff.pointId ?? null);
  const to = pickedTo ?? cart?.pickupPointId ?? "pp-canteen";
  const [message, setMessage] = useState(again?.gift?.message ?? "");
  const [ack, setAck] = useState(false);
  const [tried, setTried] = useState(false);
  const create = useMutation(data.createTask);

  const itemPrice = Math.max(0, Math.round(Number(price) || 0));
  const fee = PRICING.giftBase;
  const errors = {
    what: tried && what.trim().length < 2 ? "บอกว่าจะฝากอะไร" : undefined,
    price: tried && price !== "" && !(Number(price) >= 0) ? "ใส่เป็นตัวเลข" : undefined,
    recipient: tried && !recipient.trim() ? "ระบุชื่อผู้รับ" : undefined,
    ack: tried && !ack ? "ยืนยันกฎก่อนฝากงาน" : undefined,
  };

  const submit = async () => {
    setTried(true);
    if (what.trim().length < 2 || !recipient.trim() || !ack || errors.price) return;
    const point = points?.find((p) => p.id === to);
    const res = await create.mutate({
      kind: "gift",
      title: `ฝาก${what.trim()}ให้${recipient.trim()}`,
      pickup: { label: buyFrom.trim() || SELF_HANDOFF },
      dropoff: { label: point?.name ?? "จุดนัดรับ", pointId: to, privateDetail: recipientContact.trim() ? `ติดต่อผู้รับ: ${recipientContact.trim()}` : undefined },
      items: [{ name: what.trim(), qty: 1, price: itemPrice }],
      fee,
      gift: { recipientName: recipient.trim(), message: message.trim() || undefined },
    });
    if (res.ok) router.push(`/tasks/${res.value.id}`);
  };

  return (
    <FlowPage
      title="ฝากของให้เพื่อน"
      goose="delivering"
      intro={
        <>
          <span className="block font-bold text-ink">ซื้อแล้วส่ง หรือหิ้วของไปให้</span>
          เพื่อนรับที่จุดนัดรับ · มีมดรับงานแล้วค่อยจ่าย
        </>
      }
      action={
        <StickyAction>
          <Button size="lg" className="w-full" onClick={submit} loading={create.pending}>
            โพสต์งาน · {baht(fee + itemPrice)}
          </Button>
        </StickyAction>
      }
    >
      <FormSection title="ของที่ฝาก">
        <Field label="ฝากอะไร" htmlFor="gf-what" error={errors.what}>
          <Input id="gf-what" value={what} onChange={(e) => setWhat(e.target.value)} placeholder="เช่น เค้กวันเกิด ดอกไม้ ชีท" aria-invalid={Boolean(errors.what)} maxLength={60} />
        </Field>
        <Field label="ซื้อจากที่ไหน" htmlFor="gf-from" optional hint="เว้นว่างถ้าคุณมีของอยู่แล้ว (นัดให้มดรับที่จุดนัดรับ)">
          <Input id="gf-from" value={buyFrom} onChange={(e) => setBuyFrom(e.target.value)} placeholder="เช่น ขนมหวานแม่มด หน้าหอสมุด" />
        </Field>
        <Field label="ราคาของโดยประมาณ (บาท)" htmlFor="gf-price" optional error={errors.price}>
          <Input id="gf-price" inputMode="numeric" value={price} onChange={(e) => setPrice(e.target.value.replace(/[^\d]/g, ""))} placeholder="0" />
        </Field>
      </FormSection>

      <FormSection title="ผู้รับ">
        <Field label="ชื่อผู้รับ" htmlFor="gf-to" error={errors.recipient}>
          <Input id="gf-to" value={recipient} onChange={(e) => setRecipient(e.target.value)} placeholder="ชื่อเล่นก็ได้" aria-invalid={Boolean(errors.recipient)} />
        </Field>
        <Field label="ช่องทางติดต่อผู้รับ" htmlFor="gf-contact" optional hint="มดจะเห็นหลังรับงานเท่านั้น">
          <Input id="gf-contact" value={recipientContact} onChange={(e) => setRecipientContact(e.target.value)} placeholder="เช่น LINE หรือเบอร์" />
        </Field>
        <PickupPointPicker value={to} onChange={setTo} label="ส่งที่จุดนัดรับ" />
        <Field label="การ์ดข้อความ" htmlFor="gf-msg" optional>
          <Textarea id="gf-msg" value={message} onChange={(e) => setMessage(e.target.value)} maxLength={120} placeholder="เช่น สุขสันต์วันเกิดนะ!" />
        </Field>
      </FormSection>

      <Notice tone="info">เพื่อนได้รับของแล้ว คุณกด “ได้รับของแล้ว” ระบบจะโอนเงินให้มดทันที</Notice>
      <RuleAck id="gf-ack" checked={ack} onChange={setAck} error={errors.ack}>
        ของที่ฝากไม่ใช่สินค้าต้องห้าม และผู้รับยินยอมรับของ
      </RuleAck>
      <FeeSummary
        rows={[
          ["ค่าของ (ประมาณ)", itemPrice],
          ["ค่าหิ้ว", fee],
        ]}
        total={fee + itemPrice}
      />
    </FlowPage>
  );
}
