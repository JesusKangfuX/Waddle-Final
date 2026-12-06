"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { KeyRound } from "lucide-react";
import { data, useMutation, useQuery, type Task } from "@/lib/data";
import { PageSkeleton } from "@/components/ui/skeleton";
import { useAgainTask } from "@/features/tasks/again";
import { baht } from "@/lib/format";
import { PRICING } from "@/lib/pricing";
import { useToday } from "@/lib/use-today";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { FeeSummary } from "@/components/ui/fee-summary";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { FlowPage, FormSection } from "@/components/ui/flow-page";
import { StickyAction } from "@/components/ui/mobile-frame";
import { Notice } from "@/components/ui/notice";
import { PickupPointPicker } from "@/components/ui/pickup-point-picker";
import { QtyStepper } from "@/components/ui/qty-stepper";
import { RuleAck } from "@/components/ui/rule-ack";

// TODO(คน): ช่วงเวลา/โซน/จำนวนที่นั่ง และกฎการจองจริงต้องยืนยันกับหอสมุด
const SLOTS = ["09:00–12:00 น.", "13:00–16:00 น.", "16:00–19:00 น."];
const ZONES = ["โซนอ่านเงียบ", "โซนกลุ่ม", "โซนคอมพิวเตอร์"];

/** B1 จองที่นั่งห้องสมุด — ป้าย "รอยืนยันกฎห้องสมุด" + ห้ามขอรหัสผ่าน · ?again=<งานเดิม> กรอกค่าจากงานเดิมให้ (ฝากซ้ำจากหน้าแรก) */
export function LibraryScreen() {
  const again = useAgainTask("library");
  if (again === undefined) return <PageSkeleton />;
  return <LibraryForm again={again} />;
}

function LibraryForm({ again }: { again: Task | null }) {
  const router = useRouter();
  const { data: points } = useQuery("pickup-points", () => data.listPickupPoints());
  const today = useToday();
  const tomorrow = useToday(1);
  const [picked, setPicked] = useState<string | null>(null);
  const date = picked ?? tomorrow;
  const [slot, setSlot] = useState(again?.library?.timeSlot ?? SLOTS[1]);
  const [zone, setZone] = useState(again?.library?.zone ?? ZONES[0]);
  const [seats, setSeats] = useState(again?.library?.seats ?? 1);
  const [meet, setMeet] = useState(again?.dropoff.pointId ?? "pp-library");
  const [note, setNote] = useState(again?.note ?? "");
  const [ack, setAck] = useState(false);
  const [tried, setTried] = useState(false);
  const create = useMutation(data.createTask);
  const fee = PRICING.libraryFee;

  const submit = async () => {
    setTried(true);
    if (!ack || !date) return;
    const label = points?.find((p) => p.id === meet)?.name ?? "หน้าหอสมุด";
    const res = await create.mutate({
      kind: "library",
      title: "จองที่นั่งห้องสมุด",
      pickup: { label: "หอสมุด" },
      dropoff: { label, pointId: meet },
      items: [],
      fee,
      note: note.trim() || undefined,
      library: { date: new Date(`${date}T00:00:00`).toISOString(), timeSlot: slot, seats, zone },
    });
    if (res.ok) router.push(`/tasks/${res.value.id}`);
  };

  return (
    <FlowPage
      title="จองที่นั่งห้องสมุด"
      goose="library"
      topRight={<Badge tone="sun">รอยืนยันกฎ</Badge>}
      intro={
        <>
          <Badge tone="sun" className="mb-1">
            รอยืนยันกฎห้องสมุด
          </Badge>
          <span className="block">มดไปจองที่นั่งตามกฎของหอสมุด แล้วส่งต่อให้คุณที่หน้าหอสมุด</span>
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
      <Notice tone="safety" title="มดจะไม่ขอรหัสผ่านบัญชีห้องสมุดของคุณ">
        <span className="flex items-start gap-1.5">
          <KeyRound className="mt-0.5 size-4 shrink-0" aria-hidden />
          ห้ามให้รหัสผ่านกับใคร ถ้ามีคนขอ ให้กดรายงานทันที
        </span>
      </Notice>
      <Notice tone="warn" title="กฎการจองยังรอยืนยัน">
        บริการนี้ใช้ได้เฉพาะเมื่อหอสมุดอนุญาตให้จองแทนกัน รายละเอียดด้านล่างเป็นตัวอย่าง
      </Notice>

      <FormSection title="ที่นั่ง">
        <Field label="วันที่" htmlFor="lb-date" error={tried && !date ? "เลือกวันที่" : undefined}>
          <Input id="lb-date" type="date" value={date} min={today || undefined} onChange={(e) => setPicked(e.target.value)} />
        </Field>
        <Field label="ช่วงเวลา" htmlFor="lb-slot">
          <Select id="lb-slot" value={slot} onChange={(e) => setSlot(e.target.value)}>
            {SLOTS.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </Select>
        </Field>
        <Field label="โซน" htmlFor="lb-zone">
          <Select id="lb-zone" value={zone} onChange={(e) => setZone(e.target.value)}>
            {ZONES.map((z) => (
              <option key={z}>{z}</option>
            ))}
          </Select>
        </Field>
        <div className="flex items-center justify-between gap-3">
          <span className="text-base font-semibold">จำนวนที่นั่ง</span>
          <QtyStepper value={seats} onChange={setSeats} max={4} label="จำนวนที่นั่ง" />
        </div>
      </FormSection>
      <FormSection title="นัดส่งต่อ">
        <PickupPointPicker value={meet} onChange={setMeet} label="จุดนัดรับ" />
        <Field label="หมายเหตุ" htmlFor="lb-note" optional>
          <Textarea id="lb-note" value={note} onChange={(e) => setNote(e.target.value)} placeholder="เช่น ขอที่นั่งใกล้ปลั๊ก" maxLength={160} />
        </Field>
      </FormSection>
      <RuleAck id="lb-ack" checked={ack} onChange={setAck} error={tried && !ack ? "ยืนยันก่อนฝากงาน" : undefined}>
        เข้าใจว่าการจองขึ้นกับกฎหอสมุด และจะไม่ให้รหัสผ่านบัญชีกับมด
      </RuleAck>
      <FeeSummary rows={[["ค่าหิ้ว", fee]]} total={fee} />
    </FlowPage>
  );
}
