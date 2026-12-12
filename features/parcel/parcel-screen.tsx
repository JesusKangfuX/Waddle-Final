"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Check } from "lucide-react";
import { ArtGlyph } from "@/components/ui/task-art";
import { cn } from "@/lib/utils";
import { data, useMutation, useQuery, type ParcelMeta, type TaskItem } from "@/lib/data";
import { baht } from "@/lib/format";
import { PRICING } from "@/lib/pricing";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Chip } from "@/components/ui/chip";
import { FeeSummary } from "@/components/ui/fee-summary";
import { BahtInput } from "@/components/ui/baht-input";
import { RunnerFeeField, useRunnerFee } from "@/components/ui/fee-field";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { FlowPage, FormSection } from "@/components/ui/flow-page";
import { revealFirstError } from "@/components/ui/form-feedback";
import { StickyAction } from "@/components/ui/mobile-frame";
import { Notice } from "@/components/ui/notice";
import { PickupPointPicker } from "@/components/ui/pickup-point-picker";
import { PosterPicker } from "@/components/ui/poster-picker";
import { RuleAck } from "@/components/ui/rule-ack";
import { Switch } from "@/components/ui/switch";

/** ขนาดบอกด้วย "ถือยังไง" + น้ำหนัก + ของที่เห็นภาพ แทนตัวอักษร S/M/L เฉย ๆ */
const SIZES = [
  { key: "S", carry: "ใส่เป้ได้", limit: "ไม่เกิน 2 กก.", example: "ซองเอกสาร A4 กล่องมือถือ หนังสือ 1–2 เล่ม" },
  { key: "M", carry: "ถือมือเดียวได้", limit: "ไม่เกิน 5 กก.", example: "กล่องรองเท้า กล่อง Shopee ขนาดกลาง หม้อหุงข้าวเล็ก" },
  { key: "L", carry: "ต้องใช้สองมือ", limit: "ไม่เกิน 15 กก.", example: "แพ็กน้ำ 6 ขวด พัดลมตั้งโต๊ะ กล่องยาวเกิน 50 ซม." },
] as const;

const CARRIERS = ["ไปรษณีย์ไทย", "Kerry / KEX", "Flash Express", "J&T Express", "Shopee Express", "Lazada (LEX)", "อื่น ๆ"];

type Mode = ParcelMeta["mode"];

/** P1 รับ-ส่งพัสดุ (รองรับ ?item= จาก Lost & Found / ตลาด และ ?mode=pickup) */
export function ParcelScreen() {
  const router = useRouter();
  const params = useSearchParams();
  const preset = params.get("item") ?? "";
  const { data: points } = useQuery("pickup-points", () => data.listPickupPoints());
  const { data: cart } = useQuery("cart", () => data.getCart());
  const [mode, setMode] = useState<Mode>(preset || params.get("mode") === "send" ? "send" : "pickup");
  const [what, setWhat] = useState(preset);
  const [labelName, setLabelName] = useState("");
  const [tracking, setTracking] = useState("");
  const [carrier, setCarrier] = useState("");
  const [codOn, setCodOn] = useState(false);
  const [cod, setCod] = useState("");
  const [receiver, setReceiver] = useState("");
  const [from, setFrom] = useState("pp-gate");
  // ปลายทางเริ่มต้น = จุด "ส่งที่" ที่เลือกบนหน้าแรก
  const [pickedTo, setTo] = useState<string | null>(null);
  const to = pickedTo ?? cart?.pickupPointId ?? "pp-dorm";
  const [toRoom, setToRoom] = useState(false);
  const [room, setRoom] = useState("");
  const [photo, setPhoto] = useState("");
  const [more, setMore] = useState(false);
  const [size, setSize] = useState<ParcelMeta["size"]>("S");
  const [fragile, setFragile] = useState(false);
  const [note, setNote] = useState("");
  const [ack, setAck] = useState(false);
  const [tried, setTried] = useState(false);
  const create = useMutation(data.createTask);

  const pickup = mode === "pickup";
  const codNum = pickup && codOn ? Number(cod) || 0 : 0;
  // ค่าหิ้วคนฝากตั้งเอง — ราคาแนะนำคิดจากขนาด + ส่งถึงหน้าห้อง (D-048)
  const runner = useRunnerFee(PRICING.parcel[size] + (toRoom ? PRICING.parcelToDoor : 0));

  const invalid = {
    what: what.trim().length < 2,
    labelName: pickup && labelName.trim().length < 2,
    cod: pickup && codOn && !(codNum >= 1 && codNum <= 2000),
    same: from === to,
    room: toRoom && !room.trim(),
    fee: !runner.ok,
    ack: !ack,
  };
  const errors = {
    what: tried && invalid.what ? (pickup ? "บอกลักษณะพัสดุ เช่น กล่อง Shopee สีขาว" : "บอกว่าเป็นของอะไร") : undefined,
    labelName: tried && invalid.labelName ? "ใส่ชื่อผู้รับตามที่เขียนบนกล่อง" : undefined,
    cod: tried && invalid.cod ? "ใส่ยอดเก็บเงินปลายทาง ฿1–2,000" : undefined,
    same: tried && invalid.same ? "จุดรับและจุดส่งต้องไม่ใช่ที่เดียวกัน" : undefined,
    room: tried && invalid.room ? "ระบุเลขห้อง/จุดส่ง" : undefined,
    ack: tried && invalid.ack ? "ยืนยันกฎก่อนฝากงาน" : undefined,
  };

  const submit = async () => {
    setTried(true);
    if (Object.values(invalid).some(Boolean)) return revealFirstError();
    const name = (id: string) => points?.find((p) => p.id === id)?.name ?? "จุดนัดรับ";
    const thing = what.trim();
    const items: TaskItem[] = [{ name: thing, qty: 1, price: 0, detail: pickup && carrier ? carrier : undefined }];
    if (codNum) items.push({ name: "เก็บเงินปลายทาง (COD)", qty: 1, price: codNum, detail: "คนรับงานสำรองจ่ายให้ขนส่ง" });
    const res = await create.mutate({
      kind: "parcel",
      title: pickup ? `รับพัสดุ ${thing}` : thing,
      pickup: { label: name(from), pointId: from },
      dropoff: { label: name(to), pointId: to, privateDetail: toRoom ? room.trim() : undefined },
      items,
      ...runner.input,
      note: note.trim() || undefined,
      parcel: {
        mode,
        size,
        fragile,
        ...(pickup ? { labelName: labelName.trim(), tracking: tracking.trim() || undefined, carrier: carrier || undefined, cod: codNum || undefined } : { receiverName: receiver.trim() || undefined }),
        toDoor: toRoom || undefined,
        photo: photo || undefined,
      },
    });
    if (res.ok) router.replace(`/tasks/${res.value.id}`);
  };

  return (
    <FlowPage
      title="รับ-ส่งพัสดุ"
      goose="delivering"
      intro={
        <>
          <span className="block font-bold text-ink">ไปรับพัสดุให้ หรือส่งของในรั้วมหาลัย</span>
          ตั้งค่าหิ้วเอง · คนแรกที่กดรับได้งาน แล้วค่อยจ่าย (ระบบถือเงินไว้)
        </>
      }
      action={
        <StickyAction>
          <Button size="lg" className="w-full" onClick={submit} loading={create.pending}>
            {runner.postLabel(codNum)}
          </Button>
        </StickyAction>
      }
    >
      <div role="radiogroup" aria-label="ให้ช่วยแบบไหน" className="grid grid-cols-2 gap-2">
        {[
          { key: "pickup" as const, emoji: "📥", title: "รับพัสดุของฉัน", sub: "ที่ป้อม รปภ./ห้องพัสดุหอ" },
          { key: "send" as const, emoji: "📤", title: "ส่งของของฉัน", sub: "ส่งจากจุดหนึ่งไปอีกจุด" },
        ].map((o) => {
          const on = mode === o.key;
          return (
            <button
              key={o.key}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => setMode(o.key)}
              className={cn(
                "press relative flex items-center gap-2.5 rounded-2xl p-2.5 text-left outline-none transition-colors focus-visible:ring-4 focus-visible:ring-orange-500/30",
                on ? "bg-orange-50 ring-2 ring-orange-500" : "bg-white shadow-soft",
              )}
            >
              <span className={cn("grid size-9 shrink-0 place-items-center rounded-xl", on ? "bg-white" : "bg-cream")}>
                <ArtGlyph emoji={o.emoji} className="text-[20px]" />
              </span>
              <span>
                <span className={cn("block text-sm font-bold leading-tight", on ? "text-orange-800" : "text-ink")}>{o.title}</span>
                <span className="block text-[11px] leading-snug text-ink-muted">{o.sub}</span>
              </span>
              {on ? <Check className="absolute right-2 top-2 size-4 rounded-full bg-orange-500 p-0.5 text-white" aria-hidden /> : null}
            </button>
          );
        })}
      </div>

      <FormSection title="พัสดุ">
        <PosterPicker id="pc-photo" buttonLabel="ถ่าย / เลือกรูปพัสดุ" label="รูปพัสดุ / ของที่ฝาก" value={photo} onChange={setPhoto} hint="ถ่ายให้เห็นกล่อง/ของ ช่วยให้คนรับงานหาเจอไว" />
        <Field label={pickup ? "พัสดุหน้าตาแบบไหน" : "ส่งอะไร"} htmlFor="pc-what" error={errors.what}>
          <Input
            id="pc-what"
            value={what}
            onChange={(e) => setWhat(e.target.value)}
            placeholder={pickup ? "เช่น กล่อง Shopee สีขาว" : "เช่น ชีทเลกเชอร์ / กล่องขนม"}
            aria-invalid={Boolean(errors.what)}
            maxLength={60}
          />
        </Field>
        {pickup ? (
          <Field label="ชื่อบนกล่อง" htmlFor="pc-label" error={errors.labelName} hint="ชื่อที่เขียนบนพัสดุ คนรับงานใช้ตอนไปรับ">
            <Input id="pc-label" value={labelName} onChange={(e) => setLabelName(e.target.value)} placeholder="เช่น สมชาย ใจดี" aria-invalid={Boolean(errors.labelName)} maxLength={60} />
          </Field>
        ) : null}

        <div className="flex flex-col gap-2">
          <span id="pc-size" className="text-sm font-semibold text-ink">
            ขนาด
          </span>
          <div role="radiogroup" aria-labelledby="pc-size" className="grid grid-cols-3 gap-2">
            {SIZES.map((x) => (
              <Chip key={x.key} role="radio" selected={size === x.key} onClick={() => setSize(x.key)} className="h-auto flex-col gap-0 whitespace-normal py-2 text-center">
                <span className="text-base font-bold">{x.key === "S" ? "เล็ก" : x.key === "M" ? "กลาง" : "ใหญ่"}</span>
                <span className="text-[11px] font-medium text-ink-muted">{x.carry}</span>
              </Chip>
            ))}
          </div>
          <p className="text-xs text-ink-muted">
            {SIZES.find((x) => x.key === size)?.limit} · เช่น {SIZES.find((x) => x.key === size)?.example} · ของใหญ่กว่านี้ใช้{" "}
            <Link href="/request/new?category=carry" className="font-semibold text-orange-700 underline">
              ช่วยยกของ
            </Link>
          </p>
        </div>
        <label htmlFor="pc-fragile" className="flex items-center gap-3 text-base">
          <Checkbox id="pc-fragile" checked={fragile} onCheckedChange={(v) => setFragile(v === true)} />
          แตกง่าย ต้องถือระวัง
        </label>

        {pickup ? (
          <>
            <button type="button" onClick={() => setMore((v) => !v)} aria-expanded={more} className="w-fit text-sm font-semibold text-orange-700 underline-offset-2 hover:underline">
              {more ? "ซ่อนข้อมูลเพิ่มเติม" : "+ เลขพัสดุ / ขนส่ง / เก็บเงินปลายทาง (ถ้ามี)"}
            </button>
            {more || codOn || tracking || carrier ? (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="เลขพัสดุ" htmlFor="pc-track" optional hint="4–6 ตัวท้ายก็พอ">
                    <Input id="pc-track" value={tracking} onChange={(e) => setTracking(e.target.value.toUpperCase())} placeholder="เช่น 4821" maxLength={24} />
                  </Field>
                  <Field label="ขนส่ง" htmlFor="pc-carrier" optional>
                    <Select id="pc-carrier" value={carrier} onChange={(e) => setCarrier(e.target.value)}>
                      <option value="">ไม่แน่ใจ</option>
                      {CARRIERS.map((c) => (
                        <option key={c}>{c}</option>
                      ))}
                    </Select>
                  </Field>
                </div>
                <label htmlFor="pc-cod" className="flex items-center justify-between gap-3 text-base">
                  <span>
                    เก็บเงินปลายทาง (COD)
                    <span className="block text-sm text-ink-muted">คนรับงานสำรองจ่ายให้ขนส่งก่อน</span>
                  </span>
                  <Switch id="pc-cod" checked={codOn} onCheckedChange={setCodOn} />
                </label>
                {codOn ? (
                  <Field label="ยอดที่ต้องจ่ายขนส่ง (บาท)" htmlFor="pc-cod-amt" error={errors.cod} hint="จำนวนเต็มบาท ตามที่เขียนบนกล่อง">
                    <BahtInput id="pc-cod-amt" value={cod} onChange={setCod} placeholder="เช่น 259" aria-invalid={Boolean(errors.cod) || undefined} />
                  </Field>
                ) : null}
              </>
            ) : null}
          </>
        ) : null}
      </FormSection>

      <FormSection title="รับ–ส่ง">
        <PickupPointPicker value={from} onChange={setFrom} label={pickup ? "พัสดุอยู่ที่" : "รับของที่"} />
        <PickupPointPicker value={to} onChange={setTo} label={pickup ? "เอามาส่งให้ฉันที่" : "ส่งที่จุดนัดรับ"} />
        {errors.same ? (
          <p role="alert" className="text-sm font-medium text-red-700">
            {errors.same}
          </p>
        ) : null}
        <label htmlFor="pc-room" className="flex items-center justify-between gap-3 text-base">
          <span>
            ส่งถึงหน้าห้องแทน (แนะนำค่าหิ้ว +{baht(PRICING.parcelToDoor)})<span className="block text-sm text-ink-muted">หอที่ต้องแตะคีย์การ์ด คนรับงานอาจขึ้นไม่ได้ · เลขห้องแสดงหลังรับงานเท่านั้น</span>
          </span>
          <Switch id="pc-room" checked={toRoom} onCheckedChange={setToRoom} />
        </label>
        {toRoom ? (
          <Field label="เลขห้อง/จุดส่งละเอียด" htmlFor="pc-room-no" error={errors.room}>
            <Input id="pc-room-no" value={room} onChange={(e) => setRoom(e.target.value)} placeholder="เช่น ตึก B ห้อง 512" aria-invalid={Boolean(errors.room)} />
          </Field>
        ) : null}
        {!pickup ? (
          <Field label="ชื่อผู้รับปลายทาง" htmlFor="pc-receiver" optional hint="ถ้าไม่ใช่คุณ เช่น ส่งให้เพื่อน">
            <Input id="pc-receiver" value={receiver} onChange={(e) => setReceiver(e.target.value)} placeholder="ชื่อเล่นก็ได้" maxLength={40} />
          </Field>
        ) : null}
      </FormSection>

      <Field label="หมายเหตุถึงคนรับงาน" htmlFor="pc-note" optional>
        <Textarea id="pc-note" value={note} onChange={(e) => setNote(e.target.value)} placeholder={pickup ? "เช่น พัสดุอยู่ชั้นวางหลังเคาน์เตอร์ แจ้งเลขห้อง 512" : "เช่น ฝากไว้กับ รปภ. ชื่อ ..."} maxLength={160} />
      </Field>

      <FormSection title="ค่าหิ้ว">
        <RunnerFeeField
          id="pc-fee"
          fee={runner}
          tried={tried}
          basis={`ขนาด S ${baht(PRICING.parcel.S)} · M ${baht(PRICING.parcel.M)} · L ${baht(PRICING.parcel.L)}${toRoom ? ` + ส่งถึงหน้าห้อง ${baht(PRICING.parcelToDoor)}` : ""}`}
        />
      </FormSection>

      {pickup ? (
        <Notice tone="info" title="จุดรับพัสดุบางที่ขอดูบัตรนักศึกษา">
          ถ้าต้องใช้บัตรหรือใบมอบฉันทะ ตกลงกับคนรับงานในแชทหลังรับงาน · ห้ามให้รหัสผ่านหรือ OTP ของบัญชีใด ๆ
        </Notice>
      ) : null}
      <Notice tone="safety" title="ห้ามฝากสินค้าต้องห้าม">
        เช่น ของผิดกฎหมาย อาวุธ สารเสพติด และงานทุจริตการศึกษา (รับทำการบ้าน/ส่งข้อสอบ)
      </Notice>
      <Notice tone="info" title="หลังกดโพสต์">
        <ol className="mt-1 list-decimal space-y-0.5 pl-4">
          <li>ตั้งค่าหิ้วเอง → คนแรกที่กดรับได้งาน แล้วชำระผ่านแอป (ระบบถือเงินไว้ก่อน)</li>
          <li>{pickup ? "คนรับงานเห็นชื่อหน้ากล่อง/เลขพัสดุ แล้วไปรับให้" : "คนรับงานไปรับของตามจุดที่นัด"} ส่งรูปตอนส่งถึง</li>
          <li>ได้ของแล้วกด “ได้รับของแล้ว” เงินจึงโอนให้คนรับงาน</li>
        </ol>
      </Notice>
      <RuleAck id="pc-ack" checked={ack} onChange={setAck} error={errors.ack}>
        พัสดุนี้ไม่ใช่สินค้าต้องห้าม และไม่เกี่ยวกับการทุจริตการศึกษา
      </RuleAck>
      <FeeSummary rows={[[toRoom ? "ค่าหิ้ว (ส่งถึงหน้าห้อง)" : "ค่าหิ้ว", runner.row], ...(codNum ? [["เก็บเงินปลายทาง (สำรองจ่าย)", codNum] as [string, number]] : [])]} total={runner.total(codNum)} />
    </FlowPage>
  );
}
