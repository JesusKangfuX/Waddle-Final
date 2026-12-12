"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { data, useMutation, useQuery, type GiftMeta } from "@/lib/data";
import { baht } from "@/lib/format";
import { PRICING } from "@/lib/pricing";
import { useToday } from "@/lib/use-today";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Chip } from "@/components/ui/chip";
import { FeeSummary } from "@/components/ui/fee-summary";
import { BahtInput } from "@/components/ui/baht-input";
import { RunnerFeeField, useRunnerFee } from "@/components/ui/fee-field";
import { Field, Input, Textarea } from "@/components/ui/field";
import { FlowPage, FormSection } from "@/components/ui/flow-page";
import { revealFirstError } from "@/components/ui/form-feedback";
import { StickyAction } from "@/components/ui/mobile-frame";
import { Notice } from "@/components/ui/notice";
import { PickupPointPicker } from "@/components/ui/pickup-point-picker";
import { RuleAck } from "@/components/ui/rule-ack";

type Source = GiftMeta["source"];

/** G1 ฝากของให้เพื่อน — ซื้อให้ หรือหิ้วของที่มีอยู่แล้ว · ข้อมูลติดต่อผู้รับแสดงกับคนรับงานหลังรับงานเท่านั้น */
export function GiftScreen() {
  const router = useRouter();
  const today = useToday();
  const { data: points } = useQuery("pickup-points", () => data.listPickupPoints());
  const { data: cart } = useQuery("cart", () => data.getCart());
  const [source, setSource] = useState<Source>("buy");
  const [what, setWhat] = useState("");
  const [shop, setShop] = useState("");
  const [budget, setBudget] = useState("");
  const [from, setFrom] = useState("pp-dorm");
  const [recipient, setRecipient] = useState("");
  const [recipientContact, setRecipientContact] = useState("");
  // ปลายทางเริ่มต้น = จุด "ส่งที่" ที่เลือกบนหน้าแรก
  const [pickedTo, setTo] = useState<string | null>(null);
  const to = pickedTo ?? cart?.pickupPointId ?? "pp-canteen";
  const [timed, setTimed] = useState(false);
  const [at, setAt] = useState("");
  const [anonymous, setAnonymous] = useState(false);
  const [message, setMessage] = useState("");
  const [ack, setAck] = useState(false);
  const [tried, setTried] = useState(false);
  const [atError, setAtError] = useState<string>();
  const create = useMutation(data.createTask);

  const buy = source === "buy";
  const itemPrice = buy ? Math.max(0, Math.round(Number(budget) || 0)) : 0;
  // ค่าหิ้วคนฝากตั้งเอง — แนะนำตามว่าต้องซื้อให้หรือแค่หิ้วไป (D-048)
  const runner = useRunnerFee(PRICING.gift[source]);
  const invalid = {
    what: what.trim().length < 2,
    shop: buy && shop.trim().length < 2,
    budget: buy && !(itemPrice >= 1 && itemPrice <= 2000),
    same: !buy && from === to,
    recipient: !recipient.trim(),
    contact: recipientContact.trim().length < 3,
    at: timed && !at,
    fee: !runner.ok,
    ack: !ack,
  };
  const errors = {
    what: tried && invalid.what ? "บอกว่าจะฝากอะไร" : undefined,
    shop: tried && invalid.shop ? "บอกร้านที่ให้ไปซื้อ" : undefined,
    budget: tried && invalid.budget ? "ใส่งบค่าของ ฿1–2,000 (คนรับงานต้องสำรองจ่าย)" : undefined,
    same: tried && invalid.same ? "จุดรับของกับจุดส่งต้องไม่ใช่ที่เดียวกัน" : undefined,
    recipient: tried && invalid.recipient ? "ระบุชื่อผู้รับ" : undefined,
    contact: tried && invalid.contact ? "ใส่ช่องทางติดต่อผู้รับ คนรับงานต้องนัดส่งของกับเพื่อน" : undefined,
    at: tried && invalid.at ? "เลือกวันเวลาที่อยากให้ถึง" : atError,
    ack: tried && invalid.ack ? "ยืนยันกฎก่อนฝากงาน" : undefined,
  };

  const submit = async () => {
    setTried(true);
    setAtError(undefined);
    if (Object.values(invalid).some(Boolean)) return revealFirstError();
    const deliverAt = timed ? new Date(at) : null;
    if (deliverAt && !(deliverAt.getTime() > Date.now() + 30 * 60_000)) {
      setAtError("นัดเวลาอย่างน้อย 30 นาทีจากตอนนี้");
      return revealFirstError("เวลานัดผ่านไปแล้วหรือใกล้เกินไป — เลือกเวลาใหม่");
    }
    const name = (id: string) => points?.find((p) => p.id === id)?.name ?? "จุดนัดรับ";
    const res = await create.mutate({
      kind: "gift",
      title: `ฝาก${what.trim()}ให้${recipient.trim()}`,
      pickup: buy ? { label: shop.trim() } : { label: name(from), pointId: from },
      dropoff: { label: name(to), pointId: to, privateDetail: `ติดต่อผู้รับ: ${recipientContact.trim()}` },
      items: [{ name: what.trim(), qty: 1, price: itemPrice, detail: buy ? "งบค่าของสูงสุด · คนรับงานสำรองจ่าย" : "คนฝากมีของแล้ว" }],
      ...runner.input,
      gift: {
        recipientName: recipient.trim(),
        message: message.trim() || undefined,
        source,
        deliverAt: deliverAt?.toISOString(),
        anonymous: anonymous || undefined,
      },
    });
    if (res.ok) router.replace(`/tasks/${res.value.id}`);
  };

  return (
    <FlowPage
      title="ฝากของให้เพื่อน"
      goose="delivering"
      intro={
        <>
          <span className="block font-bold text-ink">ซื้อแล้วส่ง หรือหิ้วของไปให้</span>
          เพื่อนรับที่จุดนัดรับ · มีคนรับงานแล้วค่อยจ่าย
        </>
      }
      action={
        <StickyAction>
          <Button size="lg" className="w-full" onClick={submit} loading={create.pending}>
            {runner.postLabel(itemPrice)}
          </Button>
        </StickyAction>
      }
    >
      <div role="radiogroup" aria-label="ของมาจากไหน" className="grid grid-cols-2 gap-2">
        <Chip role="radio" selected={buy} onClick={() => setSource("buy")} className="h-auto flex-col gap-0 whitespace-normal py-2.5 text-center">
          <span className="text-base font-bold">ให้ซื้อให้</span>
          <span className="text-xs font-medium text-ink-muted">จ่ายค่าของ + ค่าหิ้ว</span>
        </Chip>
        <Chip role="radio" selected={!buy} onClick={() => setSource("have")} className="h-auto flex-col gap-0 whitespace-normal py-2.5 text-center">
          <span className="text-base font-bold">ฉันมีของแล้ว</span>
          <span className="text-xs font-medium text-ink-muted">มารับจากฉัน · จ่ายแค่ค่าหิ้ว</span>
        </Chip>
      </div>

      <FormSection title="ของที่ฝาก">
        <Field label="ฝากอะไร" htmlFor="gf-what" error={errors.what}>
          <Input id="gf-what" value={what} onChange={(e) => setWhat(e.target.value)} placeholder="เช่น เค้กกล้วยหอม 1 ชิ้น / ดอกไม้ช่อเล็ก" aria-invalid={Boolean(errors.what)} maxLength={60} />
        </Field>
        {buy ? (
          <>
            <Field label="ซื้อที่ร้าน" htmlFor="gf-from" error={errors.shop}>
              <Input id="gf-from" value={shop} onChange={(e) => setShop(e.target.value)} placeholder="เช่น ขนมหวานแม่มด หน้าหอสมุด" aria-invalid={Boolean(errors.shop)} maxLength={60} />
            </Field>
            <Field label="งบค่าของ (ไม่เกิน)" htmlFor="gf-price" error={errors.budget} hint="จำนวนเต็มบาท · คนรับงานสำรองจ่ายตามราคาจริงไม่เกินงบนี้ ถ้าแพงกว่า/ของหมดจะทักถามก่อน">
              <BahtInput id="gf-price" value={budget} onChange={setBudget} placeholder="เช่น 120" aria-invalid={Boolean(errors.budget) || undefined} />
            </Field>
          </>
        ) : (
          <>
            <PickupPointPicker value={from} onChange={setFrom} label="มารับของจากฉันที่" />
            <p className="-mt-2 text-sm text-ink-muted">นัดเวลาส่งของให้คนรับงานในแชทหลังมีคนรับงาน</p>
          </>
        )}
      </FormSection>

      <FormSection title="ผู้รับ">
        <Field label="ชื่อผู้รับ" htmlFor="gf-to" error={errors.recipient}>
          <Input id="gf-to" value={recipient} onChange={(e) => setRecipient(e.target.value)} placeholder="ชื่อเล่นก็ได้" aria-invalid={Boolean(errors.recipient)} maxLength={40} />
        </Field>
        <Field label="ช่องทางติดต่อผู้รับ" htmlFor="gf-contact" error={errors.contact} hint="ใช้นัดส่งของ · คนรับงานเห็นหลังรับงานเท่านั้น">
          <Input
            id="gf-contact"
            value={recipientContact}
            onChange={(e) => setRecipientContact(e.target.value)}
            placeholder="เช่น LINE ID หรือเบอร์โทร"
            aria-invalid={Boolean(errors.contact)}
            maxLength={60}
          />
        </Field>
        <PickupPointPicker value={to} onChange={setTo} label="ส่งให้เพื่อนที่" />
        {errors.same ? (
          <p role="alert" className="text-sm font-medium text-red-700">
            {errors.same}
          </p>
        ) : null}
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1.5 text-sm font-semibold">ให้ถึงมือเพื่อนเมื่อไร</legend>
          <div role="radiogroup" className="flex gap-2">
            <Chip role="radio" selected={!timed} onClick={() => setTimed(false)} className="flex-1 justify-center">
              เร็วที่สุด
            </Chip>
            <Chip role="radio" selected={timed} onClick={() => setTimed(true)} className="flex-1 justify-center">
              นัดเวลา
            </Chip>
          </div>
          {timed ? (
            <Field label="วันเวลาที่อยากให้ถึง" htmlFor="gf-at" error={errors.at} hint="เช่น เซอร์ไพรส์ตอนเลิกเรียน · เผื่อเวลาให้คนรับงานอย่างน้อย 30 นาที">
              <Input
                id="gf-at"
                type="datetime-local"
                value={at}
                min={today ? `${today}T00:00` : undefined}
                onChange={(e) => (setAt(e.target.value), setAtError(undefined))}
                aria-invalid={Boolean(errors.at)}
              />
            </Field>
          ) : null}
        </fieldset>
        <label htmlFor="gf-anon" className="flex items-center gap-3 text-base">
          <Checkbox id="gf-anon" checked={anonymous} onCheckedChange={(v) => setAnonymous(v === true)} />
          ไม่บอกชื่อผู้ส่ง (เซอร์ไพรส์)
        </label>
        <Field label="การ์ดข้อความ" htmlFor="gf-msg" optional hint="คนรับงานเขียนลงการ์ด/โพสต์อิทแนบไปกับของ">
          <Textarea id="gf-msg" value={message} onChange={(e) => setMessage(e.target.value)} maxLength={120} placeholder="เช่น สุขสันต์วันเกิดนะ!" />
        </Field>
      </FormSection>

      <FormSection title="ค่าหิ้ว">
        <RunnerFeeField id="gf-fee" fee={runner} tried={tried} basis={buy ? `ไปซื้อแล้วเอาไปส่ง ${baht(PRICING.gift.buy)}` : `หิ้วของที่คุณมีไปส่ง ${baht(PRICING.gift.have)}`} />
      </FormSection>

      <Notice tone="info" title="หลังกดโพสต์">
        <ol className="mt-1 list-decimal space-y-0.5 pl-4">
          <li>ตั้งค่าหิ้วเอง → คนแรกที่กดรับได้งาน แล้วชำระผ่านแอป (ระบบถือเงินไว้ก่อน)</li>
          <li>{buy ? "คนรับงานไปซื้อของ ส่งรูปของ + ใบเสร็จในแชท" : "นัดส่งของให้คนรับงานตามจุดที่เลือก"}</li>
          <li>คนรับงานทักเพื่อนเพื่อนัดส่ง แล้วส่งรูปตอนเพื่อนได้รับ</li>
          <li>เพื่อนได้ของแล้ว คุณกด “ได้รับของแล้ว” เงินจึงโอนให้คนรับงาน</li>
        </ol>
      </Notice>
      <RuleAck id="gf-ack" checked={ack} onChange={setAck} error={errors.ack}>
        ของที่ฝากไม่ใช่สินค้าต้องห้าม และผู้รับยินยอมรับของ
      </RuleAck>
      <FeeSummary rows={[...(buy ? [["ค่าของ (งบสูงสุด)", itemPrice] as [string, number]] : []), [buy ? "ค่าหิ้ว (ซื้อ + ส่ง)" : "ค่าหิ้ว", runner.row]]} total={runner.total(itemPrice)} />
    </FlowPage>
  );
}
