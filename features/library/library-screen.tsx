"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { KeyRound } from "lucide-react";
import { data, useMutation } from "@/lib/data";
import { baht } from "@/lib/format";
import { PRICING } from "@/lib/pricing";
import { useNow } from "@/lib/use-now";
import { useToday } from "@/lib/use-today";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { FeeSummary } from "@/components/ui/fee-summary";
import { RunnerFeeField, useRunnerFee } from "@/components/ui/fee-field";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { FlowPage, FormSection } from "@/components/ui/flow-page";
import { revealFirstError } from "@/components/ui/form-feedback";
import { StickyAction } from "@/components/ui/mobile-frame";
import { Notice } from "@/components/ui/notice";
import { QtyStepper } from "@/components/ui/qty-stepper";
import { RadioGroup, RadioRow } from "@/components/ui/radio-group";
import { RuleAck } from "@/components/ui/rule-ack";

// TODO(คน): เวลาเปิด–ปิด โซน และกฎการนั่งเฝ้าที่จริงต้องยืนยันกับหอสมุด
const START_TIMES = ["08:00", "09:00", "10:00", "11:00", "12:00", "13:00", "14:00", "15:00", "16:00", "17:00", "18:00", "19:00"];
const ZONES = [
  { key: "โซนอ่านเงียบ", hint: "โต๊ะเดี่ยว ห้ามคุย" },
  { key: "โต๊ะกลุ่ม (คุยได้)", hint: "โต๊ะยาวสำหรับติวกับเพื่อน" },
];
const holdText = (m: number) => (m >= 60 ? `${m / 60} ชม.` : `${m} นาที`);
/** "13:00" + 90 นาที → "14:30" */
const addMinutes = (hm: string, m: number) => {
  const [h, min] = hm.split(":").map(Number);
  const t = h * 60 + min + m;
  return `${String(Math.floor(t / 60) % 24).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`;
};

/** B1 จองที่นั่งห้องสมุด = คนที่อยู่หอสมุดอยู่แล้วไปนั่งเฝ้าที่ให้จนคุณมาถึง — กล่องแจ้ง "กฎการจองยังรอยืนยัน" (กล่องเดียว) + ห้ามขอรหัสผ่าน */
export function LibraryScreen() {
  const router = useRouter();
  const now = useNow(60_000);
  const today = useToday();
  const tomorrow = useToday(1);
  const [picked, setPicked] = useState<string | null>(null);
  const date = picked ?? tomorrow;
  const [start, setStart] = useState("13:00");
  const [hold, setHold] = useState<number>(PRICING.libraryHold[1].minutes);
  const [zone, setZone] = useState(ZONES[0].key);
  const [seats, setSeats] = useState(1);
  const [plug, setPlug] = useState(false);
  const [note, setNote] = useState("");
  const [ack, setAck] = useState(false);
  const [tried, setTried] = useState(false);
  const create = useMutation(data.createTask);
  // ค่าหิ้วคนฝากตั้งเอง — แนะนำตามเวลาที่ให้นั่งเฝ้าที่ (D-048)
  const runner = useRunnerFee(PRICING.libraryHold.find((h) => h.minutes === hold)?.fee ?? PRICING.libraryHold[0].fee);

  const isToday = Boolean(today) && date === today;
  const nowHm = now === null ? null : new Date(now).toTimeString().slice(0, 5);
  const startPast = isToday && start !== "asap" && nowHm !== null && start <= nowHm;
  // วันที่ในอดีต (พิมพ์เอง/เบราว์เซอร์ที่ไม่สน min) จองไม่ได้
  const datePast = Boolean(date && today && date < today);
  const invalid = {
    date: !date || datePast,
    start: !datePast && ((start === "asap" && !isToday) || startPast),
    fee: !runner.ok,
    ack: !ack,
  };
  const errors = {
    date: (tried || datePast) && invalid.date ? (datePast ? "เลือกวันนี้หรือวันถัดไป" : "เลือกวันที่") : undefined,
    start: tried && invalid.start ? (startPast ? "เวลานี้ผ่านไปแล้ว — เลือก “เร็วที่สุด” หรือเวลาถัดไป" : "“เร็วที่สุด” ใช้ได้เฉพาะวันนี้") : undefined,
    ack: tried && invalid.ack ? "ยืนยันก่อนฝากงาน" : undefined,
  };

  const submit = async () => {
    setTried(true);
    if (Object.values(invalid).some(Boolean)) return revealFirstError();
    const where = "หอสมุด · โต๊ะที่จองไว้ (ส่งตำแหน่งในแชท)";
    const res = await create.mutate({
      kind: "library",
      title: `จองที่นั่งห้องสมุด ${seats} ที่`,
      pickup: { label: where, pointId: "pp-library" },
      dropoff: { label: where, pointId: "pp-library" },
      items: [],
      ...runner.input,
      note: note.trim() || undefined,
      // วันที่ส่งเป็นเวลาไทยตรง ๆ — ไม่แปลงเป็น UTC (ไม่งั้นฐานตัด 10 ตัวแรกได้วันก่อนหน้า · B-111)
      library: { date: `${date}T00:00:00+07:00`, startTime: start, holdMinutes: hold, seats, zone, needsPlug: plug || undefined },
    });
    if (res.ok) router.push(`/tasks/${res.value.id}`);
  };

  return (
    <FlowPage
      title="จองที่นั่งห้องสมุด"
      goose="library"
      intro={
        <>
          <span className="block font-bold text-ink">ให้คนช่วยนั่งเฝ้าโต๊ะในหอสมุด</span>
          คนที่อยู่หอสมุดอยู่แล้วไปนั่งเฝ้าให้ จนคุณมาถึงแล้วสลับที่กัน
        </>
      }
      action={
        <StickyAction>
          <Button size="lg" className="w-full" onClick={submit} loading={create.pending}>
            {runner.postLabel(0)}
          </Button>
        </StickyAction>
      }
    >
      <Notice tone="safety" title="คนรับงานจะไม่ขอรหัสผ่านบัญชีห้องสมุดของคุณ">
        <span className="flex items-start gap-1.5">
          <KeyRound className="mt-0.5 size-4 shrink-0" aria-hidden />
          ห้ามให้รหัสผ่านกับใคร ถ้ามีคนขอ ให้กดรายงานทันที
        </span>
      </Notice>
      <Notice tone="info" title="ใช้ได้กับที่นั่งทั่วไปเท่านั้น">
        ห้องค้นคว้ากลุ่มต้องจองด้วยบัญชีของคุณเองในระบบหอสมุด · ทำตามกฎของหอสมุดเรื่องการนั่งเฝ้าที่
      </Notice>

      <FormSection title="อยากได้ที่นั่งแบบไหน">
        <div className="grid grid-cols-2 gap-3">
          <Field label="วันที่" htmlFor="lb-date" error={errors.date}>
            <Input id="lb-date" type="date" value={date} min={today || undefined} onChange={(e) => setPicked(e.target.value)} aria-invalid={Boolean(errors.date)} />
          </Field>
          <Field label="มีที่นั่งรอตั้งแต่" htmlFor="lb-start">
            <Select id="lb-start" value={start} onChange={(e) => setStart(e.target.value)} aria-invalid={Boolean(errors.start)}>
              {isToday ? <option value="asap">เร็วที่สุด</option> : null}
              {START_TIMES.map((t) => (
                <option key={t} value={t}>
                  {t} น.
                </option>
              ))}
            </Select>
          </Field>
        </div>
        {errors.start ? (
          <p role="alert" className="-mt-2 text-sm font-medium text-red-700">
            {errors.start}
          </p>
        ) : null}
        <RadioGroup value={zone} onValueChange={setZone} aria-label="โซน">
          {ZONES.map((z, i) => (
            <RadioRow key={z.key} id={`lb-zone-${i}`} value={z.key} title={z.key} description={z.hint} />
          ))}
        </RadioGroup>
        <div className="flex items-center justify-between gap-3">
          <span>
            <span className="block text-base font-semibold">จำนวนที่นั่ง</span>
            <span className="block text-sm text-ink-muted">เฝ้าที่ให้คนอื่นเกิน 2 ที่ มักผิดกฎหอสมุด</span>
          </span>
          <QtyStepper value={seats} onChange={setSeats} max={2} label="จำนวนที่นั่ง" />
        </div>
        <label htmlFor="lb-plug" className="flex items-center gap-3 text-base">
          <Checkbox id="lb-plug" checked={plug} onCheckedChange={(v) => setPlug(v === true)} />
          ต้องมีปลั๊กไฟใกล้โต๊ะ
        </label>
      </FormSection>

      <FormSection title="ให้นั่งเฝ้าที่รอคุณได้นานสุด">
        <RadioGroup value={String(hold)} onValueChange={(v) => setHold(Number(v))} aria-label="เวลานั่งเฝ้าที่">
          {PRICING.libraryHold.map((h) => (
            <RadioRow
              key={h.minutes}
              id={`lb-hold-${h.minutes}`}
              value={String(h.minutes)}
              title={holdText(h.minutes)}
              description={start === "asap" ? "นับจากตอนได้ที่นั่ง" : `คุณมาถึงได้ช้าสุด ${addMinutes(start, h.minutes)} น.`}
            />
          ))}
        </RadioGroup>
        <p className="text-sm text-ink-muted">ถ้าคุณมาไม่ทันเวลา คนรับงานปล่อยที่ได้ และนับว่างานเสร็จแล้ว</p>
        <Field label="หมายเหตุ" htmlFor="lb-note" optional>
          <Textarea id="lb-note" value={note} onChange={(e) => setNote(e.target.value)} placeholder="เช่น ขอโต๊ะริมหน้าต่าง ชั้น 2" maxLength={160} />
        </Field>
      </FormSection>

      <FormSection title="ค่าหิ้ว">
        <RunnerFeeField
          id="lb-fee"
          fee={runner}
          tried={tried}
          basis={`ตามเวลาเฝ้าที่ ${PRICING.libraryHold.map((h) => `${holdText(h.minutes)} ${baht(h.fee)}`).join(" · ")}`}
        />
      </FormSection>

      <Notice tone="info" title="หลังกดโพสต์">
        <ol className="mt-1 list-decimal space-y-0.5 pl-4">
          <li>ตั้งค่าหิ้วเอง → คนแรกที่กดรับได้งาน แล้วชำระผ่านแอป (ระบบถือเงินไว้ก่อน)</li>
          <li>คนรับงานได้ที่นั่งแล้วส่งรูปโต๊ะ + ชั้น/ตำแหน่งในแชท</li>
          <li>คุณมาถึงแล้วสลับที่กัน กด “ได้รับของแล้ว” (ได้ที่นั่งแล้ว) เงินจึงโอนให้คนรับงาน</li>
        </ol>
      </Notice>
      <RuleAck id="lb-ack" checked={ack} onChange={setAck} error={errors.ack}>
        เข้าใจว่าการจองขึ้นกับกฎหอสมุด และจะไม่ให้รหัสผ่านบัญชีกับคนรับงาน
      </RuleAck>
      <FeeSummary rows={[[`ค่าหิ้ว (เฝ้าที่ได้นานสุด ${holdText(hold)})`, runner.row]]} total={runner.total(0)} />
    </FlowPage>
  );
}
