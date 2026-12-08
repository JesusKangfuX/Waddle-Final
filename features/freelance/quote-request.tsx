"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Clock3, Laptop, MapPin, Wallet } from "lucide-react";
import { data, useMutation, type Gig, type QuoteRequest } from "@/lib/data";
import { baht } from "@/lib/format";
import { BRIEF_QUESTIONS } from "@/lib/skills";
import { toast } from "@/lib/toast";
import { ArtTile } from "@/components/ui/task-art";
import { BahtInput } from "@/components/ui/baht-input";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Field, Input, Textarea } from "@/components/ui/field";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from "@/components/ui/sheet";

const DUE_OPTIONS = [3, 7, 14, 30];

/**
 * ขอใบเสนอราคา (D-094) — ลูกค้าบอกรายละเอียดจากหน้าบริการ
 * → ฟรีแลนซ์ประเมินแล้วส่งใบเสนอราคาในแชท (ไม่ต่ำกว่าราคาเริ่มต้น ไม่มีเพดาน) → ลูกค้ากดรับหรือปฏิเสธ
 */
export function QuoteRequestSheet({
  gig,
  open,
  onOpenChange,
  onAskFirst,
}: {
  gig: Gig;
  open: boolean;
  onOpenChange: (v: boolean) => void;
  onAskFirst?: () => void;
}) {
  const router = useRouter();
  const send = useMutation(data.requestQuote);
  const questions = BRIEF_QUESTIONS[gig.category];
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [detail, setDetail] = useState("");
  const [dueDays, setDueDays] = useState(
    DUE_OPTIONS.find((d) => d >= gig.days) ?? 30,
  );
  const [budget, setBudget] = useState("");
  const [mode, setMode] = useState<"online" | "onsite">(
    gig.mode === "onsite" ? "onsite" : "online",
  );
  const [place, setPlace] = useState("");
  const [tried, setTried] = useState(false);
  const answered = questions.filter((x) => answers[x.q]).length;
  const detailErr =
    detail.trim().length < 10 && answered < 2
      ? "เล่ารายละเอียดอย่างน้อย 10 ตัวอักษร (หรือตอบคำถามด้านบน 2 ข้อ)"
      : undefined;
  const budgetN = Number(budget);
  const lowBudget = Boolean(budget) && budgetN < gig.minPrice;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent>
        <form
          className="flex flex-col gap-4 pb-2"
          onSubmit={async (e) => {
            e.preventDefault();
            setTried(true);
            if (detailErr) {
              toast(detailErr, "error");
              document.getElementById("qr-detail")?.focus();
              return;
            }
            const res = await send.mutate(gig.id, {
              answers: questions
                .filter((x) => answers[x.q])
                .map((x) => ({ q: x.q, a: answers[x.q] })),
              detail,
              dueDays,
              budget: budget ? budgetN : undefined,
              mode,
              place: mode === "onsite" ? place : undefined,
            });
            if (res.ok) {
              toast(
                `ส่งคำขอแล้ว · ฟรีแลนซ์มักตอบใน ~${gig.responseHours} ชม.`,
                "success",
              );
              onOpenChange(false);
              router.push(`/chat/${res.value}`);
            }
          }}
        >
          {/* หัวและปุ่มส่งติดขอบ: ฟอร์มยาว เลื่อนแล้วยังเห็นชื่อฟอร์มและปุ่มส่ง */}
          <div className="sticky top-0 z-10 -mx-4 bg-white px-4 pb-2">
            <SheetTitle>ขอใบเสนอราคา</SheetTitle>
            <SheetDescription>
              บอกรายละเอียดงาน แล้วฟรีแลนซ์ส่งราคาจริงมาให้ (ไม่ต่ำกว่าราคาเริ่มต้น{" "}
              {baht(gig.minPrice)}) · คุณกดรับหรือปฏิเสธได้ · ยังไม่เก็บเงิน
            </SheetDescription>
          </div>

          {questions.map((x) => (
            <div key={x.q} className="flex flex-col gap-1.5">
              <span className="text-sm font-semibold text-ink">{x.q}</span>
              <div
                role="radiogroup"
                aria-label={x.q}
                className="flex flex-wrap gap-2"
              >
                {x.options.map((o) => (
                  <Chip
                    key={o}
                    role="radio"
                    selected={answers[x.q] === o}
                    onClick={() =>
                      setAnswers((a) => ({
                        ...a,
                        [x.q]: a[x.q] === o ? "" : o,
                      }))
                    }
                    className="h-9 px-3"
                  >
                    {o}
                  </Chip>
                ))}
              </div>
            </div>
          ))}

          <Field
            label="รายละเอียดงาน"
            htmlFor="qr-detail"
            optional={answered >= 2}
            error={tried ? detailErr : undefined}
            hint="อยากได้อะไร มีตัวอย่าง/ไฟล์ไหม ใช้ทำอะไร — ไม่ต้องรู้ศัพท์เทคนิค"
          >
            <Textarea
              id="qr-detail"
              value={detail}
              onChange={(e) => setDetail(e.target.value)}
              rows={4}
              maxLength={800}
              aria-invalid={Boolean(tried && detailErr) || undefined}
            />
          </Field>

          <div className="flex flex-col gap-1.5">
            <span className="text-sm font-semibold text-ink">อยากได้ภายใน</span>
            <div
              role="radiogroup"
              aria-label="อยากได้ภายในกี่วัน"
              className="flex flex-wrap gap-2"
            >
              {DUE_OPTIONS.map((d) => (
                <Chip
                  key={d}
                  role="radio"
                  selected={dueDays === d}
                  onClick={() => setDueDays(d)}
                  className="h-9 px-3"
                >
                  {d} วัน
                </Chip>
              ))}
            </div>
          </div>

          {gig.mode === "both" ? (
            <div className="flex flex-col gap-1.5">
              <span className="text-sm font-semibold text-ink">
                ทำงานแบบไหน
              </span>
              <div
                role="radiogroup"
                aria-label="วิธีทำงาน"
                className="flex gap-2"
              >
                <Chip
                  role="radio"
                  selected={mode === "online"}
                  onClick={() => setMode("online")}
                  icon={<Laptop />}
                >
                  ทำออนไลน์
                </Chip>
                <Chip
                  role="radio"
                  selected={mode === "onsite"}
                  onClick={() => setMode("onsite")}
                  icon={<MapPin />}
                >
                  นัดเจอ
                </Chip>
              </div>
            </div>
          ) : null}
          {mode === "onsite" ? (
            <Field
              label="สะดวกนัดที่ไหน"
              htmlFor="qr-place"
              optional
              hint={
                gig.area
                  ? `ฟรีแลนซ์รับนัด: ${gig.area} · ตกลงวันเวลาจริงในใบเสนอราคา`
                  : "ตกลงวันเวลาจริงในใบเสนอราคา"
              }
            >
              <Input
                id="qr-place"
                value={place}
                onChange={(e) => setPlace(e.target.value)}
                maxLength={80}
                placeholder="เช่น ในมอ ใต้ตึกเรียนรวม"
              />
            </Field>
          ) : null}

          <Field
            label="งบที่มี"
            htmlFor="qr-budget"
            optional
            hint={
              lowBudget
                ? `ต่ำกว่าราคาเริ่มต้น ${baht(gig.minPrice)} — ใบเสนอราคาจะไม่ต่ำกว่านี้ แต่บอกไว้ได้ ฟรีแลนซ์อาจปรับขอบเขตงานให้`
                : "ช่วยให้ฟรีแลนซ์เสนอราคาใกล้กับที่คุณคิดไว้"
            }
          >
            <BahtInput
              id="qr-budget"
              value={budget}
              maxDigits={6}
              onChange={setBudget}
              placeholder={`เช่น ${gig.minPrice}`}
            />
          </Field>

          <div className="sticky bottom-0 z-10 -mx-4 flex flex-col gap-2 border-t border-line bg-white px-4 pb-3 pt-3">
            <Button type="submit" size="lg" loading={send.pending}>
              ส่งคำขอใบเสนอราคา
            </Button>
            {onAskFirst ? (
              <p className="text-center text-sm text-ink-muted">
                ยังไม่แน่ใจ?{" "}
                <button
                  type="button"
                  className="font-semibold text-orange-700 underline-offset-2 hover:underline"
                  onClick={() => {
                    onOpenChange(false);
                    onAskFirst();
                  }}
                >
                  ทักถามก่อน
                </button>
              </p>
            ) : null}
          </div>
        </form>
      </SheetContent>
    </Sheet>
  );
}

/** การ์ดคำขอใบเสนอราคาในแชท — ฝั่งฟรีแลนซ์มีปุ่ม "ส่งใบเสนอราคา" */
export function QuoteRequestCard({
  request,
  minPrice,
  isSeller,
  onQuote,
}: {
  request: QuoteRequest;
  minPrice?: number;
  isSeller: boolean;
  onQuote?: () => void;
}) {
  return (
    <div className="flex flex-col gap-3 rounded-[22px] border-2 border-sky-300 bg-white p-4">
      <div className="flex items-center gap-2">
        <ArtTile
          emoji="📝"
          className="size-9 rounded-xl bg-sky-100"
          artClassName="size-7"
        />
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold text-ink-muted">คำขอใบเสนอราคา</p>
          <p className="font-semibold leading-snug text-ink">
            {isSeller ? "ลูกค้าบอกรายละเอียดงานมาแล้ว" : "รายละเอียดที่คุณส่ง"}
          </p>
        </div>
      </div>
      {request.answers?.length ? (
        <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
          {request.answers.map((x) => (
            <div key={x.q} className="contents">
              <dt className="text-ink-muted">{x.q}</dt>
              <dd className="font-medium text-ink">{x.a}</dd>
            </div>
          ))}
        </dl>
      ) : null}
      {request.detail ? (
        <p className="whitespace-pre-line text-sm text-ink-soft">
          {request.detail}
        </p>
      ) : null}
      <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-ink-soft">
        <span className="flex items-center gap-1">
          <Clock3 className="size-4" aria-hidden /> อยากได้ใน {request.dueDays}{" "}
          วัน
        </span>
        <span className="flex items-center gap-1">
          <Wallet className="size-4" aria-hidden />{" "}
          {request.budget ? `งบ ${baht(request.budget)}` : "ไม่ได้บอกงบ"}
        </span>
        <span className="flex items-center gap-1">
          {request.mode === "onsite" ? (
            <MapPin className="size-4" aria-hidden />
          ) : (
            <Laptop className="size-4" aria-hidden />
          )}
          {request.mode === "onsite"
            ? `นัดเจอ${request.place ? ` · ${request.place}` : ""}`
            : "ทำออนไลน์"}
        </span>
      </p>
      {isSeller && onQuote ? (
        <>
          <Button size="sm" onClick={onQuote}>
            ส่งใบเสนอราคา
          </Button>
          {minPrice ? (
            <p className="-mt-1 text-center text-xs text-ink-muted">
              ราคาต้องไม่ต่ำกว่าราคาเริ่มต้นของคุณ {baht(minPrice)} · ไม่มีเพดาน
            </p>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
