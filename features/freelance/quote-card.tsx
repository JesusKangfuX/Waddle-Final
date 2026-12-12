"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Clock3, MapPin, RotateCcw, ShieldCheck } from "lucide-react";
import { ArtTile } from "@/components/ui/task-art";
import { data, useMutation, type Quote, type QuoteRequest, type WorkMode } from "@/lib/data";
import { baht, dateTime, shortDate } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { Chip } from "@/components/ui/chip";
import { DECLINE_REASONS, MILESTONE_FROM, MILESTONE_PRESETS, ONSITE_RULE } from "@/lib/skills";
import { MilestonePlanLine, nowLocalInput } from "@/features/freelance/freelance-bits";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/field";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";

const STATUS: Record<Quote["status"], { label: string; tone: "sky" | "grass" | "neutral" | "red" }> = {
  active: { label: "รอผู้จ้างตอบ", tone: "sky" },
  accepted: { label: "ตกลงแล้ว", tone: "grass" },
  declined: { label: "ปฏิเสธแล้ว", tone: "red" },
  superseded: { label: "มีใบใหม่แทน", tone: "neutral" },
};

/** ใบเสนอราคาในแชท — ผู้จ้างกดยอมรับ (ไปชำระเงิน) หรือปฏิเสธพร้อมเหตุผล (D-094) · ฝั่งฟรีแลนซ์มีปุ่มเดโมจำลองลูกค้ายอมรับ */
export function QuoteCard({ quote, canRespond, onAccept, isSeller = false, hasNewer = false }: { quote: Quote; canRespond: boolean; onAccept: () => void; isSeller?: boolean; hasNewer?: boolean }) {
  const router = useRouter();
  const demoAccept = useMutation(data.demoBuyerAcceptQuote);
  const [declineOpen, setDeclineOpen] = useState(false);
  const live = quote.status === "active";
  return (
    <div className={cn("flex flex-col gap-3 rounded-[22px] border-2 bg-white p-4", live ? "border-orange-500" : "border-line")}>
      <div className="flex items-start gap-2">
        <ArtTile emoji="🧾" className="size-9 rounded-xl bg-orange-50" artClassName="size-7" />
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold text-ink-muted">ใบเสนอราคา</p>
          <p className="font-semibold leading-snug text-ink">{quote.title}</p>
        </div>
        <Badge tone={STATUS[quote.status].tone} size="sm">
          {STATUS[quote.status].label}
        </Badge>
      </div>
      <p className="text-sm text-ink-soft" translate="no">
        {quote.scope}
      </p>
      {quote.meetAt ? (
        <p className="flex items-start gap-1.5 rounded-xl bg-sun-100 px-3 py-2 text-sm text-ink">
          <MapPin className="mt-0.5 size-4 shrink-0 text-sun-700" aria-hidden />
          <span>
            <b>นัดเจอ:</b> {dateTime(quote.meetAt)}
            {quote.meetPlace ? ` · ${quote.meetPlace}` : ""}
          </span>
        </p>
      ) : null}
      <div className="flex items-end justify-between gap-2">
        <p className="flex flex-col gap-0.5 text-xs text-ink-muted">
          <span className="flex items-center gap-1">
            <Clock3 className="size-3.5" aria-hidden /> ส่งงานใน {quote.days} วัน
          </span>
          <span className="flex items-center gap-1">
            <RotateCcw className="size-3.5" aria-hidden /> ขอแก้ได้ไม่จำกัด
          </span>
        </p>
        <p className="text-2xl font-bold tabular-nums text-ink">{baht(quote.price)}</p>
      </div>
      <MilestonePlanLine price={quote.price} plan={quote.milestones} viewer={isSeller ? "freelancer" : "client"} />
      {quote.status === "declined" ? (
        <p className="rounded-xl bg-red-100 px-3 py-2 text-sm text-red-700">
          {quote.declineReason ? (
            <>
              เหตุผลที่ปฏิเสธ: <b>{quote.declineReason}</b>
            </>
          ) : (
            "ผู้จ้างปฏิเสธโดยไม่ระบุเหตุผล"
          )}
          {hasNewer ? "" : isSeller ? " · ส่งใบเสนอราคาใหม่ได้" : " · รอฟรีแลนซ์ส่งใบใหม่ หรือคุยต่อในแชท"}
        </p>
      ) : null}
      {canRespond && live ? (
        <p className="flex items-start gap-1.5 rounded-xl bg-sky-100 px-3 py-2 text-xs text-sky-700">
          <ShieldCheck className="mt-0.5 size-3.5 shrink-0" aria-hidden />
          <span>เงินจะพักที่ระบบกลางก่อน ยังไม่โอนให้ฟรีแลนซ์ จนกว่าคุณตรวจงานครบและกดอนุมัติ · ยกเลิกก่อนฟรีแลนซ์เริ่มงาน ได้เงินคืนเต็มจำนวน · หลังเริ่มงาน คืนตามงวดที่ยังไม่อนุมัติ</span>
        </p>
      ) : null}
      {canRespond && live ? (
        <div className="grid grid-cols-[auto_1fr] gap-2">
          <Button size="sm" variant="secondary" onClick={() => setDeclineOpen(true)}>
            ปฏิเสธ
          </Button>
          <Button size="sm" onClick={onAccept}>
            ยอมรับ · ไปชำระเงิน
          </Button>
        </div>
      ) : null}
      {isSeller && live ? (
        <Button
          size="sm"
          variant="secondary"
          className="border-dashed"
          loading={demoAccept.pending}
          onClick={async () => {
            const res = await demoAccept.mutate(quote.id);
            if (res.ok) {
              toast("ลูกค้ายอมรับและจ่ายเงินให้ระบบถือไว้แล้ว เริ่มงานได้เลย", "success");
              router.push(`/ant/jobs/${res.value}`);
            }
          }}
        >
          DEMO: ลูกค้ายอมรับและจ่ายเงิน
        </Button>
      ) : null}
      {canRespond ? <DeclineQuoteSheet quote={quote} open={declineOpen} onOpenChange={setDeclineOpen} /> : null}
    </div>
  );
}

/** ปฏิเสธใบเสนอราคา + เหตุผล (ไม่บังคับ) → ฟรีแลนซ์เห็นแล้วส่งใบใหม่ได้ (D-094) */
function DeclineQuoteSheet({ quote, open, onOpenChange }: { quote: Quote; open: boolean; onOpenChange: (v: boolean) => void }) {
  const decline = useMutation(data.declineQuote);
  const [reason, setReason] = useState<string>("");
  const [note, setNote] = useState("");
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent>
        <div className="flex flex-col gap-4 pb-2">
          <div>
            <SheetTitle>ปฏิเสธใบเสนอราคา {baht(quote.price)}?</SheetTitle>
            <SheetDescription>บอกเหตุผลให้ฟรีแลนซ์รู้ จะได้ส่งใบใหม่ที่ตรงใจขึ้น · ไม่บังคับ</SheetDescription>
          </div>
          <div role="radiogroup" aria-label="เหตุผลที่ปฏิเสธ" className="flex flex-wrap gap-2">
            {DECLINE_REASONS.map((r) => (
              <Chip key={r} role="radio" selected={reason === r} onClick={() => setReason((x) => (x === r ? "" : r))}>
                {r}
              </Chip>
            ))}
          </div>
          <Field label="บอกเพิ่ม" htmlFor={`dq-note-${quote.id}`} optional hint="เช่น งบมี ฿1,000 · อยากได้ภายในศุกร์นี้">
            <Input id={`dq-note-${quote.id}`} value={note} onChange={(e) => setNote(e.target.value)} maxLength={80} />
          </Field>
          <Button
            size="lg"
            variant="secondary"
            loading={decline.pending}
            onClick={async () => {
              const why = [reason, note.trim()].filter(Boolean).join(" · ");
              if (!(await decline.mutate(quote.id, why || undefined)).ok) return;
              toast("ปฏิเสธแล้ว · ฟรีแลนซ์ส่งใบใหม่ได้ หรือคุยต่อในแชท", "info");
              onOpenChange(false);
            }}
          >
            ปฏิเสธใบเสนอราคานี้
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}

/**
 * ฟรีแลนซ์ส่งใบเสนอราคาในแชท (ฉันเป็นเจ้าของบริการ)
 * บริการนัดเจอ: ต้องใส่วันเวลา + สถานที่นัด · ได้ทั้งสองแบบ: เปิดสวิตช์ "นัดเจอ" ถ้าตกลงกันว่าเจอตัว
 * ราคาต้องไม่ต่ำกว่าราคาเริ่มต้นของบริการ ไม่มีเพดาน · เติมค่าจากคำขอของลูกค้า (D-094)
 */
export function QuoteFormSheet({
  threadId,
  defaultTitle,
  minPrice,
  request,
  mode = "online",
  area,
  open,
  onOpenChange,
}: {
  threadId: string;
  defaultTitle: string;
  /** ราคาเริ่มต้นของบริการ = ขั้นต่ำของใบเสนอราคา */
  minPrice: number;
  /** คำขอล่าสุดของลูกค้า (เติมวันส่งงาน/สถานที่ให้) */
  request?: QuoteRequest;
  /** วิธีทำงานของบริการ */
  mode?: WorkMode;
  /** พื้นที่รับนัดของบริการ (เติมเป็นสถานที่นัดตั้งต้น) */
  area?: string;
  open: boolean;
  onOpenChange: (v: boolean) => void;
}) {
  const send = useMutation(data.sendQuote);
  const [title, setTitle] = useState(defaultTitle);
  const [scope, setScope] = useState("");
  const [price, setPrice] = useState("");
  const [days, setDays] = useState(String(request?.dueDays ?? 3));
  const [nowMs] = useState(() => Date.now());
  const [parts, setParts] = useState<1 | 2 | 3>(1);
  const [meetOn, setMeetOn] = useState(mode === "onsite" || request?.mode === "onsite");
  const [meetAt, setMeetAt] = useState("");
  const [meetPlace, setMeetPlace] = useState(request?.place ?? area ?? "");
  const [minAt] = useState(nowLocalInput);
  const [tried, setTried] = useState(false);
  const meet = mode === "onsite" || (mode === "both" && meetOn);
  const meetErr = {
    at: !meetAt ? "เลือกวันเวลานัด" : meetAt < minAt ? "ต้องเป็นเวลาข้างหน้า" : undefined,
    place: !meetPlace.trim() ? "บอกสถานที่นัด" : undefined,
  };
  const priceErr = price && Number(price) < minPrice ? `ไม่ต่ำกว่าราคาเริ่มต้น ${baht(minPrice)}` : undefined;
  const ready = scope.trim().length >= 5 && Number(price) >= minPrice && Number(days) > 0;
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent>
        <form
          className="flex flex-col gap-4 pb-2"
          onSubmit={async (e) => {
            e.preventDefault();
            setTried(true);
            if (meet && (meetErr.at || meetErr.place)) {
              toast(meetErr.at ?? meetErr.place ?? "", "error");
              return;
            }
            const res = await send.mutate(threadId, {
              title,
              scope,
              price: Number(price),
              days: Number(days),
              revisions: 0,
              milestones: parts > 1 ? MILESTONE_PRESETS[parts].plan : undefined,
              ...(meet ? { meetAt: new Date(meetAt).toISOString(), meetPlace: meetPlace.trim() } : {}),
            });
            if (res.ok) {
              toast("ส่งใบเสนอราคาแล้ว รอผู้จ้างตอบ", "success");
              onOpenChange(false);
            }
          }}
        >
          <div>
            <SheetTitle>ส่งใบเสนอราคา</SheetTitle>
            <SheetDescription>สรุปสิ่งที่จะทำ ราคา และเวลาส่งงาน ตามที่คุยกัน — ผู้จ้างกดยอมรับแล้วจ่ายให้ระบบถือไว้</SheetDescription>
          </div>
          {request ? (
            <p className="rounded-xl bg-sky-100 px-3 py-2 text-sm text-ink-soft">
              คำขอของลูกค้า: อยากได้ใน <b className="text-ink">{request.dueDays} วัน</b> ·{" "}
              {request.budget ? (
                <>
                  งบ <b className="text-ink">{baht(request.budget)}</b>
                </>
              ) : (
                "ไม่ได้บอกงบ"
              )}
              {request.budget && request.budget < minPrice ? ` (ต่ำกว่าราคาเริ่มต้น — เสนอขั้นต่ำ ${baht(minPrice)} หรือปรับขอบเขตงาน)` : ""}
            </p>
          ) : null}
          <Field label="ชื่องาน" htmlFor="q-title">
            <Input id="q-title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={80} />
          </Field>
          <Field label="ขอบเขตงาน" htmlFor="q-scope" hint="ทำอะไรบ้าง ส่งเป็นไฟล์อะไร">
            <Textarea id="q-scope" value={scope} onChange={(e) => setScope(e.target.value)} rows={3} maxLength={300} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="ราคา (บาท)" htmlFor="q-price" error={priceErr} hint={priceErr ? undefined : `ตั้งแต่ ${baht(minPrice)}`}>
              <Input
                id="q-price"
                inputMode="numeric"
                value={price}
                placeholder={String(minPrice)}
                aria-invalid={Boolean(priceErr) || undefined}
                onChange={(e) => setPrice(e.target.value.replace(/\D/g, ""))}
              />
            </Field>
            <Field label="ส่งใน (วัน)" htmlFor="q-days" hint={Number(days) > 0 ? `กำหนดส่งประมาณ ${shortDate(new Date(nowMs + Number(days) * 86400000).toISOString())} (นับจากวันที่ลูกค้าชำระเงิน)` : undefined}>
              <Input id="q-days" inputMode="numeric" value={days} onChange={(e) => setDays(e.target.value.replace(/\D/g, ""))} />
            </Field>
          </div>
          {mode === "both" ? (
            <label htmlFor="q-meet-on" className="flex items-center justify-between gap-3 rounded-2xl border border-ink/5 bg-cream px-4 py-3">
              <span>
                <span className="block font-semibold text-ink">นัดเจอ</span>
                <span className="text-sm text-ink-muted">เปิดเมื่อตกลงกันว่าทำงานแบบเจอตัว</span>
              </span>
              <Switch id="q-meet-on" checked={meetOn} onCheckedChange={setMeetOn} />
            </label>
          ) : null}
          {meet ? (
            <div className="flex flex-col gap-3">
              <Field label="วันเวลานัด" htmlFor="q-meet-at" error={tried ? meetErr.at : undefined}>
                <Input id="q-meet-at" type="datetime-local" min={minAt} value={meetAt} onChange={(e) => setMeetAt(e.target.value)} aria-invalid={Boolean(tried && meetErr.at)} />
              </Field>
              <Field label="สถานที่นัด" htmlFor="q-meet-place" error={tried ? meetErr.place : undefined} hint="ที่สาธารณะหรือจุดนัดรับ">
                <Input id="q-meet-place" value={meetPlace} onChange={(e) => setMeetPlace(e.target.value)} maxLength={80} aria-invalid={Boolean(tried && meetErr.place)} />
              </Field>
              <p className="rounded-xl bg-sun-100 px-3 py-2 text-xs text-ink-soft">{ONSITE_RULE}</p>
            </div>
          ) : null}
          <div className="flex flex-col gap-1.5">
            <span className="text-sm font-semibold text-ink">แบ่งรับเงินเป็นงวด</span>
            <div role="radiogroup" aria-label="แบ่งงวด" className="flex gap-2">
              {([1, 2, 3] as const).map((k) => (
                <Chip key={k} role="radio" selected={parts === k} onClick={() => setParts(k)}>
                  {MILESTONE_PRESETS[k].label}
                </Chip>
              ))}
            </div>
            <p className="text-xs text-ink-muted">งานใหญ่ (ตั้งแต่ ฿{MILESTONE_FROM.toLocaleString("en-US")}) แนะนำ 2 งวด: ส่งแบบร่างแล้วได้เงินงวดแรกก่อน</p>
            <MilestonePlanLine price={Number(price) || 0} plan={parts > 1 ? MILESTONE_PRESETS[parts].plan : undefined} viewer="freelancer" />
          </div>
          <div className="sticky bottom-0 z-10 -mx-4 border-t border-line bg-white px-4 pb-3 pt-3">
            <Button type="submit" size="lg" className="w-full" loading={send.pending} disabled={!ready}>
              ส่งใบเสนอราคา
            </Button>
          </div>
        </form>
      </SheetContent>
    </Sheet>
  );
}
