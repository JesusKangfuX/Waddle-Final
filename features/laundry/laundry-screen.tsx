"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { data, useMutation, useQuery, type LaundryMachine, type LaundryMeta, type TaskItem } from "@/lib/data";
import { baht } from "@/lib/format";
import { PRICING } from "@/lib/pricing";
import { useNow } from "@/lib/use-now";
import { Button } from "@/components/ui/button";
import { FeeSummary } from "@/components/ui/fee-summary";
import { RunnerFeeField, useRunnerFee } from "@/components/ui/fee-field";
import { Field, Select, Textarea } from "@/components/ui/field";
import { FlowPage, FormSection } from "@/components/ui/flow-page";
import { revealFirstError } from "@/components/ui/form-feedback";
import { StickyAction } from "@/components/ui/mobile-frame";
import { Notice } from "@/components/ui/notice";
import { PickupPointPicker } from "@/components/ui/pickup-point-picker";
import { QtyStepper } from "@/components/ui/qty-stepper";
import { RadioGroup, RadioRow } from "@/components/ui/radio-group";
import { RuleAck } from "@/components/ui/rule-ack";
import { cn } from "@/lib/utils";

const LD = PRICING.laundry;

/** ร้านสะดวกซักคิดเงินเป็น "เครื่อง" — ให้ตัวอย่างผ้าที่จับต้องได้แทนคำว่า "ถุง" */
const MACHINES: { kg: LaundryMachine; title: string; example: string }[] = [
  { kg: 9, title: "เครื่อง 9 กก.", example: "ผ้าใช้ ~1 สัปดาห์: เสื้อ 8–10 ตัว กางเกง 3–4 ตัว ชุดชั้นใน ผ้าขนหนู 1 ผืน (≈ ตะกร้าผ้า 1 ใบ)" },
  { kg: 14, title: "เครื่อง 14 กก.", example: "ผ้า ~2 สัปดาห์ หรือมียีนส์/ผ้าขนหนูหลายผืน (≈ ถุงกระสอบลายสก็อตใบใหญ่ 1 ใบ)" },
  { kg: 18, title: "เครื่อง 18 กก. · ผ้านวม", example: "ผ้านวม/ผ้าห่มหนา 1 ผืน หรือผ้าปูที่นอนทั้งชุด + ปลอกหมอน" },
];

const SERVICE_LABEL: Record<LaundryMeta["service"], string> = {
  wash_dry: "ซัก + อบแห้ง",
  wash_dry_fold: "ซัก + อบ + พับ",
  wash: "ซักอย่างเดียว",
};

/** เส้นตายคืนผ้าเป็นเวลาจริง (ไม่ใช่ "อีก N ชม.") — "วันนี้" เลือกได้ถ้ายังไม่เกินบ่าย 4 (ซัก ~40 + อบ ~40 นาที + เดินทาง) */
const RETURN_OPTIONS = [
  { key: "today", label: "วันนี้ ก่อน 21:00 น.", day: 0, hour: 21 },
  { key: "tomorrow_noon", label: "พรุ่งนี้ ก่อน 12:00 น.", day: 1, hour: 12 },
  { key: "tomorrow_eve", label: "พรุ่งนี้ ก่อน 20:00 น.", day: 1, hour: 20 },
  { key: "2days", label: "มะรืนนี้ ก่อน 20:00 น.", day: 2, hour: 20 },
] as const;
type ReturnKey = (typeof RETURN_OPTIONS)[number]["key"];
const TODAY_CUTOFF_HOUR = 16;

export function LaundryScreen() {
  const router = useRouter();
  const now = useNow(60_000);
  const { data: points } = useQuery("pickup-points", () => data.listPickupPoints());
  const [qty, setQty] = useState<Record<LaundryMachine, number>>({ 9: 1, 14: 0, 18: 0 });
  const [service, setService] = useState<LaundryMeta["service"]>("wash_dry");
  const [detergent, setDetergent] = useState<LaundryMeta["detergent"]>("shop");
  const [point, setPoint] = useState("pp-dorm");
  const [ret, setRet] = useState<ReturnKey>("tomorrow_noon");
  const [note, setNote] = useState("");
  const [ack, setAck] = useState(false);
  const [tried, setTried] = useState(false);
  const create = useMutation(data.createTask);

  const todayOk = now === null || new Date(now).getHours() < TODAY_CUTOFF_HOUR;
  const loads = MACHINES.filter((m) => qty[m.kg] > 0).map((m) => ({ kg: m.kg, qty: qty[m.kg] }));
  const machines = loads.reduce((s, l) => s + l.qty, 0);
  const dry = service !== "wash";
  const fold = service === "wash_dry_fold";

  const items: TaskItem[] = [
    ...loads.map((l) => ({ name: `ซัก เครื่อง ${l.kg} กก.`, qty: l.qty, price: LD.wash[l.kg] })),
    ...(dry ? loads.map((l) => ({ name: `อบ เครื่อง ${l.kg} กก.`, qty: l.qty, price: LD.dry[l.kg] })) : []),
    ...(detergent === "shop" && machines ? [{ name: "ผงซัก + ปรับผ้านุ่มของร้าน", qty: machines, price: LD.detergent }] : []),
  ];
  const itemsTotal = items.reduce((s, i) => s + i.price * i.qty, 0);
  // ค่าหิ้วคนฝากตั้งเอง — แนะนำ = ไป–กลับร้าน + รอเครื่อง (+ ค่าพับซึ่งเป็นค่าแรงคนรับงาน) (D-048)
  const runner = useRunnerFee(LD.fee + (fold ? LD.fold * machines : 0));

  const errors = {
    loads: tried && machines === 0 ? "เลือกอย่างน้อย 1 เครื่อง" : undefined,
    ret: tried && ret === "today" && !todayOk ? "เลยบ่าย 4 แล้ว ซักไม่ทันคืนวันนี้ — เลือกพรุ่งนี้" : undefined,
    ack: tried && !ack ? "ยืนยันก่อนฝากงาน" : undefined,
  };

  const submit = async () => {
    setTried(true);
    if (!ack || machines === 0 || !runner.ok || (ret === "today" && !todayOk)) return revealFirstError();
    const label = points?.find((p) => p.id === point)?.name ?? "จุดนัดรับ";
    const opt = RETURN_OPTIONS.find((r) => r.key === ret) ?? RETURN_OPTIONS[1];
    const due = new Date();
    due.setDate(due.getDate() + opt.day);
    due.setHours(opt.hour, 0, 0, 0);
    const res = await create.mutate({
      kind: "laundry",
      title: `ซักผ้า ${loads.map((l) => `${l.kg} กก.${l.qty > 1 ? ` ×${l.qty}` : ""}`).join(" + ")}`,
      pickup: { label, pointId: point },
      dropoff: { label, pointId: point },
      items,
      ...runner.input,
      note: note.trim() || undefined,
      laundry: { loads, service, detergent, returnBy: due.toISOString() },
    });
    if (res.ok) router.push(`/tasks/${res.value.id}`);
  };

  return (
    <FlowPage
      title="ฝากซักผ้า"
      goose="laundry"
      intro={
        <>
          <span className="block font-bold text-ink">คนรับงานหิ้วผ้าไปร้านสะดวกซัก แล้วเอามาคืน</span>
          ค่าเครื่องตามที่ใช้จริง + ค่าหิ้ว (คนรับงานเสนอ หรือตั้งเองก็ได้) · รับ–คืนที่จุดเดียวกัน
        </>
      }
      action={
        <StickyAction>
          <Button size="lg" className="w-full" onClick={submit} loading={create.pending}>
            {runner.postLabel(itemsTotal)}
          </Button>
        </StickyAction>
      }
    >
      <FormSection title="ผ้าเยอะแค่ไหน">
        <p className="-mt-2 text-sm text-ink-muted">ร้านคิดเงินเป็นรอบเครื่อง เลือกขนาดและจำนวนเครื่อง (ผสมได้ เช่น ผ้าปกติ + ผ้านวม)</p>
        <ul className="flex flex-col gap-2" aria-label="เครื่องซัก">
          {MACHINES.map((m) => {
            const n = qty[m.kg];
            return (
              <li key={m.kg} className={cn("flex flex-col gap-1 rounded-2xl border px-4 py-3", n > 0 ? "border-orange-500 bg-orange-50" : "border-ink/5 bg-white")}>
                <p className="font-semibold text-ink">{m.title}</p>
                <p className="text-sm text-ink-muted">{m.example}</p>
                <div className="mt-1 flex items-center justify-between gap-3">
                  <span className="text-sm font-semibold text-ink-soft">
                    ซัก {baht(LD.wash[m.kg])}
                    {dry ? ` + อบ ${baht(LD.dry[m.kg])}` : ""} / เครื่อง
                  </span>
                  <QtyStepper value={n} min={0} max={3} onChange={(v) => setQty((q) => ({ ...q, [m.kg]: v }))} label={`จำนวน${m.title}`} />
                </div>
              </li>
            );
          })}
        </ul>
        {errors.loads ? (
          <p role="alert" className="text-sm font-medium text-red-700">
            {errors.loads}
          </p>
        ) : null}
        <Notice tone="info" title="กะไม่ถูก? เลือกเครื่องเล็กไว้ก่อน">
          เสื้อยืด ≈ 0.2 กก. · ยีนส์ ≈ 0.7 กก. · ผ้าขนหนู ≈ 0.5 กก. ผ้าควรเต็มแค่ ~3/4 ถังจึงซักสะอาด ถ้าผ้าเกินเครื่องที่เลือก คนรับงานจะทักถามในแชทก่อนเพิ่มเครื่อง
        </Notice>
      </FormSection>

      <FormSection title="บริการ">
        <span id="ld-service" className="-mb-2 text-sm font-semibold text-ink">
          ซัก อบ พับ
        </span>
        <RadioGroup aria-labelledby="ld-service" value={service} onValueChange={(v) => setService(v as LaundryMeta["service"])}>
          <RadioRow id="ld-wd" value="wash_dry" title={SERVICE_LABEL.wash_dry} description="ได้ผ้าแห้งใส่ถุงรวม ยังไม่พับ" />
          <RadioRow id="ld-wdf" value="wash_dry_fold" title={SERVICE_LABEL.wash_dry_fold} description={`คนรับงานพับใส่ถุงให้ · แนะนำเพิ่มค่าหิ้ว ${baht(LD.fold)} / เครื่อง`} />
          <RadioRow id="ld-w" value="wash" title={SERVICE_LABEL.wash} description="ไม่อบ คืนแบบหมาด ๆ ไปตากเอง (ประหยัดค่าอบ)" />
        </RadioGroup>
        <span id="ld-detergent" className="-mb-2 mt-1 text-sm font-semibold text-ink">
          น้ำยาซักผ้า
        </span>
        <RadioGroup value={detergent} onValueChange={(v) => setDetergent(v as LaundryMeta["detergent"])} aria-labelledby="ld-detergent">
          <RadioRow id="ld-shop" value="shop" title="ใช้น้ำยาของร้าน" description={`ผงซัก + ปรับผ้านุ่ม +${baht(LD.detergent)} / เครื่อง`} />
          <RadioRow id="ld-own" value="own" title="ใส่น้ำยาของฉันไว้ในถุง" description="ไม่มีค่าน้ำยา — แยกใส่ถุงเล็กให้เห็นชัด" />
        </RadioGroup>
      </FormSection>

      <FormSection title="รับ–คืน">
        <PickupPointPicker value={point} onChange={setPoint} label="จุดรับ–คืนผ้า" />
        <Field label="ต้องการผ้าคืนภายใน" htmlFor="ld-ret" error={errors.ret} hint="ซัก ~40 นาที + อบ ~40 นาทีต่อเครื่อง · ฝากก่อนบ่าย 4 มักได้คืนวันเดียวกัน">
          <Select id="ld-ret" value={ret} onChange={(e) => setRet(e.target.value as ReturnKey)} aria-invalid={Boolean(errors.ret)}>
            {RETURN_OPTIONS.map((r) => (
              <option key={r.key} value={r.key} disabled={r.key === "today" && !todayOk}>
                {r.key === "today" && !todayOk ? `${r.label} (ไม่ทันแล้ว)` : r.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="หมายเหตุถึงคนรับงาน" htmlFor="ld-note" optional>
          <Textarea id="ld-note" value={note} onChange={(e) => setNote(e.target.value)} placeholder="เช่น แยกผ้าขาว เสื้อลายสกรีนห้ามอบ ใช้น้ำเย็น" maxLength={160} />
        </Field>
      </FormSection>

      <FormSection title="ค่าหิ้ว">
        <RunnerFeeField
          id="ld-fee"
          fee={runner}
          tried={tried}
          basis={`ไป–กลับร้าน + รอเครื่อง ${baht(LD.fee)}${fold && machines ? ` + พับผ้า ${baht(LD.fold)} × ${machines} เครื่อง` : ""}`}
        />
      </FormSection>

      <Notice tone="info" title="หลังกดโพสต์">
        <ol className="mt-1 list-decimal space-y-0.5 pl-4">
          <li>คนรับงานเสนอค่าหิ้ว → คุณเลือกข้อเสนอแล้วชำระผ่านแอป (ระบบถือเงินไว้ก่อน)</li>
          <li>นัดเวลามารับผ้าในแชท ใส่ผ้าในถุง/ตะกร้าแล้วเขียนชื่อติดไว้</li>
          <li>คนรับงานสำรองจ่ายค่าเครื่องที่ร้าน ส่งรูปตอนซักและตอนอบเสร็จ</li>
          <li>ได้ผ้าคืนแล้วกด “ได้รับของแล้ว” เงินจึงโอนให้คนรับงาน</li>
        </ol>
      </Notice>
      <RuleAck id="ld-ack" checked={ack} onChange={setAck} error={errors.ack}>
        เช็กกระเป๋าเสื้อผ้าแล้ว ไม่มีของมีค่า (คนรับงานไม่รับผิดชอบของในกระเป๋า) ผ้าที่ห้ามอบ/ต้องแยกซักเขียนไว้ในหมายเหตุแล้ว
      </RuleAck>
      <FeeSummary
        rows={[
          ...items.map((i): [string, number] => [`${i.name}${i.qty > 1 ? ` × ${i.qty}` : ""}`, i.price * i.qty]),
          [fold ? "ค่าหิ้ว (ไป–กลับร้าน + พับผ้า)" : "ค่าหิ้ว (ไป–กลับร้าน)", runner.row],
        ]}
        total={runner.total(itemsTotal)}
      />
    </FlowPage>
  );
}
