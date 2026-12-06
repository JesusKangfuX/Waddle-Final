"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { data, useMutation, useQuery, type Task } from "@/lib/data";
import { baht } from "@/lib/format";
import { PRICING } from "@/lib/pricing";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Chip } from "@/components/ui/chip";
import { FeeSummary } from "@/components/ui/fee-summary";
import { Field, Input, Textarea } from "@/components/ui/field";
import { FlowPage, FormSection } from "@/components/ui/flow-page";
import { StickyAction } from "@/components/ui/mobile-frame";
import { Notice } from "@/components/ui/notice";
import { PickupPointPicker } from "@/components/ui/pickup-point-picker";
import { RuleAck } from "@/components/ui/rule-ack";
import { PageSkeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { useAgainTask } from "@/features/tasks/again";

const SIZES = [
  { key: "S", label: "S", hint: "ซองเอกสาร" },
  { key: "M", label: "M", hint: "กล่องรองเท้า" },
  { key: "L", label: "L", hint: "ลังขนาดกลาง" },
] as const;

/** P1 ส่งพัสดุ (รองรับ ?item= จาก Lost & Found / ตลาด) · ?again=<งานเดิม> กรอกค่าจากงานเดิมให้ (ฝากซ้ำจากหน้าแรก) */
export function ParcelScreen() {
  const again = useAgainTask("parcel");
  if (again === undefined) return <PageSkeleton />;
  return <ParcelForm again={again} />;
}

function ParcelForm({ again }: { again: Task | null }) {
  const router = useRouter();
  const preset = useSearchParams().get("item") ?? "";
  const { data: points } = useQuery("pickup-points", () => data.listPickupPoints());
  const { data: cart } = useQuery("cart", () => data.getCart());
  const [what, setWhat] = useState(preset || again?.title || "");
  const [from, setFrom] = useState(again?.pickup.pointId ?? "pp-gate");
  // ปลายทางเริ่มต้น = จุด "ส่งที่" ที่เลือกบนหน้าแรก
  const [pickedTo, setTo] = useState<string | null>(again?.dropoff.pointId ?? null);
  const to = pickedTo ?? cart?.pickupPointId ?? "pp-dorm";
  const [toRoom, setToRoom] = useState(Boolean(again?.dropoff.privateDetail));
  const [room, setRoom] = useState(again?.dropoff.privateDetail ?? "");
  const [size, setSize] = useState<"S" | "M" | "L">(again?.parcel?.size ?? "S");
  const [fragile, setFragile] = useState(again?.parcel?.fragile ?? false);
  const [note, setNote] = useState(again?.note ?? "");
  const [ack, setAck] = useState(false);
  const [tried, setTried] = useState(false);
  const create = useMutation(data.createTask);

  const fee = PRICING.parcel[size];
  const errors = {
    what: tried && what.trim().length < 2 ? "บอกว่าเป็นพัสดุอะไร" : undefined,
    same: tried && from === to ? "จุดรับและจุดส่งต้องไม่ใช่ที่เดียวกัน" : undefined,
    room: tried && toRoom && !room.trim() ? "ระบุเลขห้อง/จุดส่ง" : undefined,
    ack: tried && !ack ? "ยืนยันกฎก่อนฝากงาน" : undefined,
  };

  const submit = async () => {
    setTried(true);
    if (what.trim().length < 2 || from === to || (toRoom && !room.trim()) || !ack) return;
    const name = (id: string) => points?.find((p) => p.id === id)?.name ?? "จุดนัดรับ";
    const res = await create.mutate({
      kind: "parcel",
      title: what.trim(),
      pickup: { label: name(from), pointId: from },
      dropoff: { label: name(to), pointId: to, privateDetail: toRoom ? room.trim() : undefined },
      items: [{ name: what.trim(), qty: 1, price: 0 }],
      fee,
      note: note.trim() || undefined,
      parcel: { size, fragile },
    });
    if (res.ok) router.push(`/tasks/${res.value.id}`);
  };

  return (
    <FlowPage
      title="ส่งพัสดุ"
      goose="delivering"
      intro={
        <>
          <span className="block font-bold text-ink">ส่งของในรั้วมหาลัย</span>
          โพสต์แล้วรอมดกดรับงาน มีคนรับแล้วค่อยจ่าย (เงินพักกลาง)
        </>
      }
      action={
        <StickyAction>
          <Button size="lg" className="w-full" onClick={submit} loading={create.pending}>
            โพสต์งาน · ค่าหิ้ว {baht(fee)}
          </Button>
        </StickyAction>
      }
    >
      <FormSection title="พัสดุ">
        <Field label="ส่งอะไร" htmlFor="pc-what" error={errors.what}>
          <Input id="pc-what" value={what} onChange={(e) => setWhat(e.target.value)} placeholder="เช่น ชีทเลกเชอร์ กล่องพัสดุจาก รปภ." aria-invalid={Boolean(errors.what)} maxLength={60} />
        </Field>
        <div className="flex flex-col gap-1.5">
          <span id="pc-size" className="text-sm font-semibold text-ink">
            ขนาด
          </span>
          <div role="radiogroup" aria-labelledby="pc-size" className="grid grid-cols-3 gap-2">
            {SIZES.map((s) => (
              <Chip key={s.key} role="radio" selected={size === s.key} onClick={() => setSize(s.key)} className="h-auto flex-col gap-0 py-2">
                <span className="font-display text-lg">{s.label}</span>
                <span className="text-xs font-medium text-ink-muted">{s.hint}</span>
              </Chip>
            ))}
          </div>
        </div>
        <label htmlFor="pc-fragile" className="flex items-center gap-3 text-base">
          <Checkbox id="pc-fragile" checked={fragile} onCheckedChange={(v) => setFragile(v === true)} />
          แตกง่าย ต้องถือระวัง
        </label>
      </FormSection>

      <FormSection title="รับ–ส่ง">
        <PickupPointPicker value={from} onChange={setFrom} label="รับของที่" />
        <PickupPointPicker value={to} onChange={setTo} label="ส่งที่จุดนัดรับ" />
        {errors.same ? (
          <p role="alert" className="text-sm font-medium text-red-700">
            {errors.same}
          </p>
        ) : null}
        <label htmlFor="pc-room" className="flex items-center justify-between gap-3 text-base">
          <span>
            ส่งถึงหน้าห้องแทน
            <span className="block text-sm text-ink-muted">มดจะเห็นเลขห้องหลังรับงานเท่านั้น</span>
          </span>
          <Switch id="pc-room" checked={toRoom} onCheckedChange={setToRoom} />
        </label>
        {toRoom ? (
          <Field label="เลขห้อง/จุดส่งละเอียด" htmlFor="pc-room-no" error={errors.room}>
            <Input id="pc-room-no" value={room} onChange={(e) => setRoom(e.target.value)} placeholder="เช่น ตึก B ห้อง 512" aria-invalid={Boolean(errors.room)} />
          </Field>
        ) : null}
      </FormSection>

      <Field label="หมายเหตุถึงมด" htmlFor="pc-note" optional>
        <Textarea id="pc-note" value={note} onChange={(e) => setNote(e.target.value)} placeholder="เช่น ฝากไว้กับ รปภ. ชื่อ ..." maxLength={160} />
      </Field>

      <Notice tone="safety" title="ห้ามฝากสินค้าต้องห้าม">
        เช่น ของผิดกฎหมาย อาวุธ สารเสพติด และงานทุจริตการศึกษา (รับทำการบ้าน/ส่งข้อสอบ)
      </Notice>
      <RuleAck id="pc-ack" checked={ack} onChange={setAck} error={errors.ack}>
        พัสดุนี้ไม่ใช่สินค้าต้องห้าม และไม่เกี่ยวกับการทุจริตการศึกษา
      </RuleAck>
      <FeeSummary rows={[["ค่าหิ้ว (ขนาด " + size + ")", fee]]} total={fee} />
    </FlowPage>
  );
}
