"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { data, useMutation, useQuery, type LaundryMeta, type Task } from "@/lib/data";
import { PageSkeleton } from "@/components/ui/skeleton";
import { useAgainTask } from "@/features/tasks/again";
import { baht } from "@/lib/format";
import { PRICING } from "@/lib/pricing";
import { Button } from "@/components/ui/button";
import { FeeSummary } from "@/components/ui/fee-summary";
import { Field, Select, Textarea } from "@/components/ui/field";
import { FlowPage, FormSection } from "@/components/ui/flow-page";
import { StickyAction } from "@/components/ui/mobile-frame";
import { PickupPointPicker } from "@/components/ui/pickup-point-picker";
import { QtyStepper } from "@/components/ui/qty-stepper";
import { RadioGroup, RadioRow } from "@/components/ui/radio-group";
import { RuleAck } from "@/components/ui/rule-ack";

const RETURN_OPTIONS = [
  { key: "today", label: "วันนี้ ก่อน 20:00 น.", hours: 8 },
  { key: "tomorrow", label: "พรุ่งนี้ ก่อน 12:00 น.", hours: 24 },
  { key: "2days", label: "ภายใน 2 วัน", hours: 48 },
];

/** L1 ฝากซักผ้า · ?again=<งานเดิม> กรอกค่าจากงานเดิมให้ (ฝากซ้ำจากหน้าแรก) */
export function LaundryScreen() {
  const again = useAgainTask("laundry");
  if (again === undefined) return <PageSkeleton />;
  return <LaundryForm again={again} />;
}

function LaundryForm({ again }: { again: Task | null }) {
  const router = useRouter();
  const { data: points } = useQuery("pickup-points", () => data.listPickupPoints());
  const [bags, setBags] = useState(again?.laundry?.bags ?? 1);
  const [service, setService] = useState<LaundryMeta["service"]>(again?.laundry?.service ?? "wash_dry");
  const [point, setPoint] = useState(again?.pickup.pointId ?? "pp-dorm");
  const [ret, setRet] = useState("tomorrow");
  const [note, setNote] = useState(again?.note ?? "");
  const [ack, setAck] = useState(false);
  const [tried, setTried] = useState(false);
  const create = useMutation(data.createTask);

  const per = PRICING.laundryPerBag[service];
  const fee = PRICING.laundryFee;
  const total = per * bags + fee;

  const submit = async () => {
    setTried(true);
    if (!ack) return;
    const label = points?.find((p) => p.id === point)?.name ?? "จุดนัดรับ";
    const hours = RETURN_OPTIONS.find((r) => r.key === ret)?.hours ?? 24;
    const res = await create.mutate({
      kind: "laundry",
      title: `ซักผ้า ${bags} ถุง`,
      pickup: { label, pointId: point },
      dropoff: { label, pointId: point },
      items: [{ name: service === "wash_dry" ? "ซัก + อบ" : "ซัก + อบ + พับ", qty: bags, price: per }],
      fee,
      note: note.trim() || undefined,
      laundry: { bags, service, returnBy: new Date(Date.now() + hours * 3_600_000).toISOString() },
    });
    if (res.ok) router.push(`/tasks/${res.value.id}`);
  };

  return (
    <FlowPage
      title="ฝากซักผ้า"
      goose="laundry"
      intro={
        <>
          <span className="block font-bold text-ink">มดรับผ้าไปร้านซัก แล้วส่งคืน</span>
          รับ–คืนที่จุดนัดรับเดียวกัน
        </>
      }
      action={
        <StickyAction>
          <Button size="lg" className="w-full" onClick={submit} loading={create.pending}>
            โพสต์งาน · {baht(total)}
          </Button>
        </StickyAction>
      }
    >
      <FormSection title="ผ้าที่ฝาก">
        <div className="flex items-center justify-between gap-3">
          <span className="text-base font-semibold">จำนวนถุง</span>
          <QtyStepper value={bags} onChange={setBags} max={5} label="จำนวนถุงผ้า" />
        </div>
        <RadioGroup value={service} onValueChange={(v) => setService(v as LaundryMeta["service"])} aria-label="บริการ">
          <RadioRow id="ld-wd" value="wash_dry" title="ซัก + อบ" description={`${baht(PRICING.laundryPerBag.wash_dry)} / ถุง`} />
          <RadioRow id="ld-wdf" value="wash_dry_fold" title="ซัก + อบ + พับ" description={`${baht(PRICING.laundryPerBag.wash_dry_fold)} / ถุง`} />
        </RadioGroup>
      </FormSection>
      <FormSection title="รับ–คืน">
        <PickupPointPicker value={point} onChange={setPoint} label="จุดนัดรับ–คืนผ้า" />
        <Field label="ต้องการคืนภายใน" htmlFor="ld-ret">
          <Select id="ld-ret" value={ret} onChange={(e) => setRet(e.target.value)}>
            {RETURN_OPTIONS.map((r) => (
              <option key={r.key} value={r.key}>
                {r.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="หมายเหตุ" htmlFor="ld-note" optional>
          <Textarea id="ld-note" value={note} onChange={(e) => setNote(e.target.value)} placeholder="เช่น แยกผ้าขาว ห้ามอบเสื้อยืด" maxLength={160} />
        </Field>
      </FormSection>
      <RuleAck id="ld-ack" checked={ack} onChange={setAck} error={tried && !ack ? "ยืนยันก่อนฝากงาน" : undefined}>
        ไม่มีของมีค่าในกระเป๋าเสื้อผ้า (มดไม่รับผิดชอบของมีค่า)
      </RuleAck>
      <FeeSummary
        rows={[
          [`ค่าซัก ${bags} ถุง`, per * bags],
          ["ค่าหิ้ว", fee],
        ]}
        total={total}
      />
    </FlowPage>
  );
}
