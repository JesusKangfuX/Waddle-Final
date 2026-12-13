"use client";

import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Check, Clock3, Flag, FlaskConical, Laptop, MapPin, MessageCircle, PencilLine, RotateCcw, ShieldCheck, Trash2, TriangleAlert } from "lucide-react";
import { data, useMutation, useQuery, type BudgetRange, type JobPost, type Proposal, type SkillCategory } from "@/lib/data";
import { baht, dateTime, timeAgo, whenAgo } from "@/lib/format";
import { matchesQuery } from "@/lib/search";
import {
  BRIEF_QUESTIONS,
  BUDGET_RANGES,
  budgetOf,
  CUSTOM_TYPE_MAX,
  FREELANCE_RULE,
  isSkillCategory,
  MILESTONE_FROM,
  MILESTONE_PRESETS,
  ONSITE_RULE,
  SKILL_CATEGORIES,
  skillOf,
  typeLabel,
} from "@/lib/skills";
import { toast } from "@/lib/toast";
import { BahtInput } from "@/components/ui/baht-input";
import { StarGlyph } from "@/components/ui/task-art";
import { RadioGroup, RadioRow } from "@/components/ui/radio-group";
import { GateSheet, useCapabilities, useRunnerMode } from "@/components/ui/access";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button, IconButton } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Chip } from "@/components/ui/chip";
import { DemoBanner } from "@/components/ui/demo-banner";
import { EmptyState } from "@/components/ui/empty-state";
import { Field, Input, Textarea } from "@/components/ui/field";
import { StickyAction } from "@/components/ui/mobile-frame";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { PageSkeleton } from "@/components/ui/skeleton";
import { TopBar } from "@/components/ui/top-bar";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { MilestonePlanLine, nowLocalInput, SkillIcon, SkillTag, WorkModeTag } from "@/features/freelance/freelance-bits";
import { ratingLabel } from "@/lib/rating";

const DUE_CHOICES = [3, 7, 14, 30];

/** ตัวอย่างหัวข้อโพสต์ตามหมวด */
const POST_TITLE_EXAMPLE: Record<SkillCategory, string> = {
  web: "เช่น ทำเว็บพอร์ตโฟลิโอสำหรับยื่นฝึกงาน",
  design: "เช่น ออกแบบโลโก้ร้านชานม",
  photo: "เช่น ถ่ายรูปรับปริญญา 2 ชั่วโมงในมอ",
  writing: "เช่น แปลเมนูร้านเป็นภาษาอังกฤษ",
  tutor: "เช่น ติวแคลคูลัส 1 ก่อนสอบกลางภาค",
  cad: "เช่น ขึ้นโมเดลกล่องใส่บอร์ดสำหรับพิมพ์ 3 มิติ",
  it: "เช่น ลงวินโดวส์ใหม่ + ย้ายไฟล์ให้",
  event: "เช่น นักดนตรีอะคูสติกงานวันเกิด 2 ชั่วโมง",
  other: "เช่น แต่งหน้าวันรับปริญญา",
};

/** ตัวอย่าง "ผู้จ้างจะได้อะไรบ้าง" ในข้อเสนอ ตามหมวดของโพสต์ */
const SCOPE_EXAMPLE: Record<SkillCategory, string> = {
  web: "เว็บ 1 หน้า รองรับมือถือ\nฟอร์มติดต่อ 1 ฟอร์ม\nไม่รวมค่าโดเมน",
  design: "เมนู A3 2 หน้า (ไทย/อังกฤษ)\nโปสเตอร์ IG 1 ชิ้น\nไฟล์ PDF + PNG",
  photo: "ถ่าย 2 ชั่วโมงในมอ\nแต่งสี 40 รูป\nส่งไฟล์ผ่านลิงก์ใน 3 วัน",
  writing: "แปล 3 หน้า A4\nตรวจทาน 1 รอบ\nไฟล์ Word",
  tutor: "ติว 3 ครั้ง ครั้งละ 2 ชม.\nสรุปเนื้อหา PDF\nแบบฝึกหัดพร้อมเฉลย",
  cad: "โมเดล 1 ชิ้น\nไฟล์ STL + STEP\nปรับขนาดได้ 2 รอบ",
  it: "ลงวินโดวส์ + ไดรเวอร์\nสำรองข้อมูลก่อนลง\nนัดทำในมอ 1 ครั้ง",
  event: "เล่นสด 2 ชั่วโมง\nเครื่องเสียงเล็ก 1 ชุด\nเลือกเพลงได้ 15 เพลง",
  other: "สิ่งที่ผู้จ้างได้ 1 ข้อต่อบรรทัด\nระยะเวลา/จำนวนครั้ง\nสิ่งที่ไม่รวม",
};

/* ================================================================== */
/* F3 โพสต์งานหาฟรีแลนซ์ (ผู้จ้างไม่รู้จะเลือกใคร)                           */
/* ================================================================== */

/** ?edit=<id> = แก้โพสต์ของฉันที่ยังเปิดรับข้อเสนอ (D-071) · ไม่มี = โพสต์ใหม่ */
export function JobPostFormScreen() {
  const params = useSearchParams();
  const editId = params.get("edit");
  const { data: post, loading } = useQuery(editId ? `job-post:${editId}` : null, () => data.getJobPost(editId ?? ""));
  const { me } = useCapabilities();
  if (!editId) return <JobPostForm />;
  if (loading && !post) return <PageSkeleton />;
  if (!post || post.status !== "open" || (me && post.requesterId !== me.id))
    return (
      <>
        <TopBar title="แก้ไขโพสต์" backHref="/tasks" />
        <EmptyState goose="error" title="แก้ไขโพสต์นี้ไม่ได้" description="โพสต์จ้างแล้ว ปิดแล้ว ถูกลบ หรือไม่ใช่โพสต์ของคุณ" />
      </>
    );
  return <JobPostForm key={post.id} initial={post} />;
}

/** datetime-local ต้องเป็นเวลาท้องถิ่น "YYYY-MM-DDTHH:mm" */
function toLocalInput(iso?: string) {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function JobPostForm({ initial }: { initial?: JobPost }) {
  const router = useRouter();
  const params = useSearchParams();
  const create = useMutation(data.createJobPost);
  const update = useMutation(data.updateJobPost);
  const { data: proposals } = useQuery(initial ? `proposals:${initial.id}` : null, () => data.listProposals(initial?.id ?? ""));
  const activeProposals = proposals?.filter((p) => p.status === "active").length ?? 0;
  // หมวดไม่ตั้งให้เอง (เคยเริ่มที่เว็บ/แอปเสมอ → โพสต์ผิดหมวด) · มาจากหน้าหมวด = ?cat= · มาจากคำค้น = เดาจาก ?q=
  const catParam = params.get("cat");
  const qParam = (params.get("q") ?? "").trim();
  const guessed = qParam ? SKILL_CATEGORIES.find((s) => s.key !== "other" && matchesQuery([s.label, s.short, s.hint], qParam))?.key : undefined;
  const initialCat = initial?.category ?? (isSkillCategory(catParam) ? catParam : guessed);
  const [category, setCategoryRaw] = useState<SkillCategory>(initialCat ?? "web");
  const [catChosen, setCatChosen] = useState(Boolean(initialCat));
  const setCategory = (c: SkillCategory) => {
    setCategoryRaw(c);
    setCatChosen(true);
  };
  const [customType, setCustomType] = useState(initial?.customType ?? "");
  // มาจากผลค้นหาที่ไม่เจอ (?q=) → ใช้คำค้นเป็นหัวข้องานตั้งต้น
  const [title, setTitle] = useState(initial?.title ?? (params.get("q") ?? "").slice(0, 80));
  const [meetAt, setMeetAt] = useState(toLocalInput(initial?.meetAt));
  const [minAt] = useState(nowLocalInput);
  const [detail, setDetail] = useState(initial?.detail ?? "");
  const [mode, setMode] = useState<"online" | "onsite">(initial?.mode ?? "online");
  const [place, setPlace] = useState(initial?.place ?? "");
  const [references, setReferences] = useState(initial?.references ?? "");
  const [answers, setAnswers] = useState<Record<string, string>>(() => Object.fromEntries((initial?.answers ?? []).map((x) => [x.q, x.a])));
  const [budgetRange, setBudgetRange] = useState<BudgetRange>(initial?.budgetRange ?? "unsure");
  // D-093: ตั้งราคาเดียว (ฟรีแลนซ์กดขอรับงานได้) หรือให้ฟรีแลนซ์เสนอราคา (ค่าเริ่มต้น)
  const [pricing, setPricing] = useState<"quote" | "fixed">(initial?.fixedPrice ? "fixed" : "quote");
  const [fixedPrice, setFixedPrice] = useState(initial?.fixedPrice ? String(initial.fixedPrice) : "");
  const [priceTouched, setPriceTouched] = useState(false);
  const fixedOk = Number.isInteger(Number(fixedPrice)) && Number(fixedPrice) >= 100 && Number(fixedPrice) <= 100000;
  const [dueDays, setDueDays] = useState(initial?.dueDays ?? 7);
  const [ack, setAck] = useState(Boolean(initial));
  const questions = catChosen ? BRIEF_QUESTIONS[category] : [];
  const answered = questions.filter((x) => answers[x.q]).length;
  const ready =
    title.trim().length >= 6 &&
    (detail.trim().length >= 10 || answered >= 2) &&
    ack &&
    (mode === "online" || place.trim()) &&
    (mode === "online" || !meetAt || meetAt >= minAt) &&
    catChosen &&
    (category !== "other" || customType.trim().length >= 2) &&
    (pricing === "quote" || fixedOk);

  const missing = [
    !catChosen && "หมวดงาน",
    category === "other" && catChosen && customType.trim().length < 2 && "ประเภทงาน",
    title.trim().length < 6 && "หัวข้องาน (6 ตัวอักษรขึ้นไป)",
    detail.trim().length < 10 && answered < 2 && "รายละเอียด หรือตอบคำถาม 2 ข้อ",
    mode === "onsite" && !place.trim() && "สถานที่นัด",
    pricing === "fixed" && !fixedOk && "ราคาที่ตั้ง",
    !ack && "ติ๊กยืนยันว่าเป็นงานจริง",
  ].filter(Boolean);

  return (
    <>
      <TopBar
        title={initial ? "แก้ไขโพสต์" : "โพสต์งานหาฟรีแลนซ์"}
        subtitle={initial ? "บันทึกแล้วโพสต์จะอัปเดตทันที" : "บอกงานกับงบ แล้วให้ฟรีแลนซ์ส่งข้อเสนอมา"}
        backHref={initial ? `/freelance/jobs/${initial.id}` : "/"}
      />
      <form
        className="flex flex-col gap-6 px-4 pb-32"
        onSubmit={async (e) => {
          e.preventDefault();
          const input = {
            category,
            customType: category === "other" ? customType : undefined,
            title,
            detail,
            references,
            answers: questions.filter((x) => answers[x.q]).map((x) => ({ q: x.q, a: answers[x.q] })),
            mode,
            place,
            meetAt: mode === "onsite" && meetAt ? new Date(meetAt).toISOString() : undefined,
            budgetRange: pricing === "fixed" ? ("unsure" as const) : budgetRange,
            fixedPrice: pricing === "fixed" ? Number(fixedPrice) : undefined,
            dueDays,
          };
          if (initial) {
            if (!(await update.mutate(initial.id, input)).ok) return;
            toast(activeProposals ? `แก้ไขแล้ว · ปิดข้อเสนอเดิม ${activeProposals} รายการ ฟรีแลนซ์จะเสนอใหม่ตามรายละเอียดล่าสุด` : "แก้ไขโพสต์แล้ว", "success");
            router.replace(`/freelance/jobs/${initial.id}`);
            return;
          }
          const res = await create.mutate(input);
          if (res.ok) {
            toast("โพสต์งานแล้ว รอดูข้อเสนอได้เลย", "success");
            router.replace(`/freelance/jobs/${res.value.id}`);
          }
        }}
      >
        {initial ? (
          <p className="flex items-start gap-2 rounded-2xl bg-sun-100 px-3.5 py-3 text-sm text-ink-soft">
            <TriangleAlert className="mt-0.5 size-4 shrink-0 text-sun-700" aria-hidden />
            <span>
              บันทึกแล้วโพสต์จะขึ้นป้าย “แก้ไขแล้ว” และ<b className="text-ink">ข้อเสนอเดิมทั้งหมด{activeProposals ? ` (${activeProposals} รายการ)` : ""} จะถูกปิด</b> ฟรีแลนซ์ต้องดูรายละเอียดใหม่แล้วเสนออีกครั้ง —
              กันไม่ให้ใครรับงานจากข้อมูลเก่า
            </span>
          </p>
        ) : null}
        <section className="flex flex-col gap-3" aria-labelledby="jp-cat">
          <h2 id="jp-cat" className="font-semibold text-ink">
            งานหมวดไหน
          </h2>
          <div role="radiogroup" aria-label="หมวดงาน" className="grid grid-cols-5 gap-x-1 gap-y-3">
            {SKILL_CATEGORIES.map((s) => (
              <SkillIcon
                key={s.key}
                skill={s}
                selected={catChosen && category === s.key}
                onClick={() => {
                  setCategory(s.key);
                  setAnswers({});
                }}
              />
            ))}
          </div>
          {category === "other" ? (
            <Field label="งานประเภทไหน" htmlFor="jp-type" hint="ฟรีแลนซ์ที่ทำงานแบบนี้จะเห็นโพสต์และส่งข้อเสนอมา">
              <Input id="jp-type" value={customType} onChange={(e) => setCustomType(e.target.value)} maxLength={CUSTOM_TYPE_MAX} placeholder="เช่น แต่งหน้ารับปริญญา, จัดดอกไม้, พากย์เสียง" />
            </Field>
          ) : (
            <p className="text-sm text-ink-muted">ไม่มีหมวดที่ตรง? เลือก “อื่น ๆ” แล้วบอกประเภทงานเองได้</p>
          )}
        </section>
        <Field label="หัวข้องาน" htmlFor="jp-title" hint={catChosen ? `เช่น ${skillOf(category).hint.split(" ")[0]}…` : "เลือกหมวดด้านบนก่อน แล้วบอกสั้น ๆ ว่าอยากได้อะไร"}>
          <Input id="jp-title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={80} placeholder={catChosen ? POST_TITLE_EXAMPLE[category] : "เช่น ถ่ายรูปสินค้า 20 ชิ้น"} />
        </Field>
        <section className="flex flex-col gap-3" aria-labelledby="jp-q">
          <div>
            <h2 id="jp-q" className="font-semibold text-ink">
              ตอบสั้น ๆ ให้ฟรีแลนซ์ประเมินราคาได้
            </h2>
            <p className="text-sm text-ink-muted">กดเลือกได้เลย ไม่บังคับ · ไม่รู้ก็ข้ามได้ ฟรีแลนซ์จะทักถามในแชท</p>
          </div>
          {questions.map((x) => (
            <div key={x.q} className="flex flex-col gap-1.5">
              <span className="text-sm font-semibold text-ink">{x.q}</span>
              <div role="radiogroup" aria-label={x.q} className="flex flex-wrap gap-2">
                {x.options.map((o) => (
                  <Chip key={o} role="radio" selected={answers[x.q] === o} onClick={() => setAnswers((a) => ({ ...a, [x.q]: a[x.q] === o ? "" : o }))} className="h-9 px-3">
                    {o}
                  </Chip>
                ))}
              </div>
            </div>
          ))}
        </section>
        <Field label="รายละเอียดเพิ่มเติม" htmlFor="jp-detail" optional={answered >= 2} hint="เล่าเพิ่มได้ ไม่ต้องรู้ศัพท์เทคนิค">
          <Textarea id="jp-detail" value={detail} onChange={(e) => setDetail(e.target.value)} rows={5} maxLength={800} />
        </Field>
        <Field label="ตัวอย่างที่ชอบ / ไฟล์ที่มีให้" htmlFor="jp-ref" optional hint="วางลิงก์เว็บ/รูปตัวอย่าง หรือบอกว่ามีโลโก้ รูป ข้อความให้แล้ว">
          <Textarea id="jp-ref" value={references} onChange={(e) => setReferences(e.target.value)} rows={2} maxLength={400} />
        </Field>
        <section className="flex flex-col gap-2" aria-labelledby="jp-mode">
          <h2 id="jp-mode" className="font-semibold text-ink">
            ทำงานแบบไหน
          </h2>
          <div role="radiogroup" aria-label="วิธีทำงาน" className="flex gap-2">
            <Chip role="radio" selected={mode === "online"} onClick={() => setMode("online")} icon={<Laptop />}>
              ทำออนไลน์
            </Chip>
            <Chip role="radio" selected={mode === "onsite"} onClick={() => setMode("onsite")} icon={<MapPin />}>
              นัดเจอ
            </Chip>
          </div>
          {mode === "onsite" ? (
            <>
              <Field label="นัดเจอที่ไหน" htmlFor="jp-place">
                <Input id="jp-place" value={place} onChange={(e) => setPlace(e.target.value)} placeholder="เช่น ร้านของฉัน ซอยประชาอุทิศ 45 / หน้าหอสมุด มจธ." />
              </Field>
              <Field label="วันเวลาที่อยากนัด" htmlFor="jp-meet" optional hint="ยังไม่แน่ใจก็เว้นไว้ แล้วตกลงกับฟรีแลนซ์ในแชท">
                <Input id="jp-meet" type="datetime-local" min={minAt} value={meetAt} onChange={(e) => setMeetAt(e.target.value)} />
              </Field>
              <p className="rounded-xl bg-sun-100 px-3 py-2 text-xs text-ink-soft">{ONSITE_RULE}</p>
            </>
          ) : null}
        </section>
        <section className="flex flex-col gap-2" aria-labelledby="jp-budget-title">
          <h2 id="jp-budget-title" className="font-semibold text-ink">
            ราคา
          </h2>
          <RadioGroup value={pricing} onValueChange={(v) => setPricing(v === "fixed" ? "fixed" : "quote")} aria-label="วิธีตั้งราคา">
            <RadioRow id="jp-pricing-quote" value="quote" title="ให้ฟรีแลนซ์เสนอราคา" description="แต่ละคนเสนอราคาพร้อมบอกว่าได้อะไรบ้าง แล้วคุณเทียบและเลือก — เหมาะกับงานที่ยังไม่รู้ราคา" />
            <RadioRow id="jp-pricing-fixed" value="fixed" title="ตั้งราคาเดียว" description="ฟรีแลนซ์ที่โอเคกับราคานี้กด “ขอรับงาน” ได้เลย แล้วคุณเลือกคนจากโปรไฟล์และผลงาน" />
          </RadioGroup>
          {pricing === "fixed" ? (
            <Field
              label="จ่ายค่างานเท่าไร"
              htmlFor="jp-fixed"
              error={priceTouched && !fixedOk ? "ใส่ราคา ฿100–100,000 (จำนวนเต็มบาท)" : undefined}
              hint="฿100–100,000 · ทุกคนที่ขอรับงานได้ราคานี้ · ยังไม่เก็บเงินจนกว่าคุณจะเลือกคน"
            >
              <BahtInput
                id="jp-fixed"
                value={fixedPrice}
                maxDigits={6}
                onChange={setFixedPrice}
                onBlur={() => setPriceTouched(true)}
                placeholder="เช่น 1500"
                aria-invalid={(priceTouched && !fixedOk) || undefined}
              />
            </Field>
          ) : (
            <>
              <p className="text-sm text-ink-muted">
                งบคร่าว ๆ <span className="text-ink-muted">(ไม่บังคับ)</span> — ช่วยให้ฟรีแลนซ์เสนอราคาใกล้กับที่คุณคิดไว้
              </p>
              <div role="radiogroup" aria-label="งบประมาณ" className="flex flex-wrap gap-2">
                {BUDGET_RANGES.map((b) => (
                  <Chip key={b.key} role="radio" selected={budgetRange === b.key} onClick={() => setBudgetRange(b.key)}>
                    {b.label}
                  </Chip>
                ))}
              </div>
            </>
          )}
        </section>
        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-1.5">
            <span className="text-sm font-semibold text-ink">อยากได้ภายใน</span>
            <div role="radiogroup" aria-label="อยากได้ภายในกี่วัน" className="flex flex-wrap gap-1.5">
              {DUE_CHOICES.map((d) => (
                <Chip key={d} role="radio" selected={dueDays === d} onClick={() => setDueDays(d)} className="h-9 px-3">
                  {d} วัน
                </Chip>
              ))}
            </div>
          </div>
        </div>
        <label htmlFor="jp-ack" className="flex items-start gap-3 text-sm text-ink-soft">
          <Checkbox id="jp-ack" checked={ack} onCheckedChange={(v) => setAck(v === true)} className="mt-0.5" />
          <span>งานนี้เป็นงานจริงของฉัน ไม่ใช่การบ้าน รายงาน หรือโปรเจกต์ส่งอาจารย์</span>
        </label>
        <p className="flex items-start gap-2 text-xs text-ink-muted">
          <ShieldCheck className="mt-0.5 size-4 shrink-0 text-grass-700" aria-hidden />
          โพสต์ฟรี ยังไม่เก็บเงิน · จ่ายเมื่อเลือกข้อเสนอแล้ว ระบบถือเงินไว้จนคุณอนุมัติงาน
        </p>
        <StickyAction>
          {ready ? null : <p className="mb-2 text-center text-xs text-ink-muted">ยังขาด: {missing.join(" · ")}</p>}
          <SubmitError error={create.error ?? update.error} />
          <Button type="submit" size="lg" className="w-full" loading={create.pending || update.pending} disabled={!ready}>
            {initial ? "บันทึกและอัปเดตโพสต์" : "โพสต์งาน"}
          </Button>
        </StickyAction>
      </form>
    </>
  );
}

/** ข้อความที่ระบบไม่ให้ผ่าน (เช่น โดนคัดกรอง) ค้างไว้ใต้ฟอร์ม — toast หายเร็วจนผู้ใช้ไม่ทันอ่าน */
function SubmitError({ error }: { error: string | null }) {
  if (!error) return null;
  return (
    <p role="alert" className="mb-2 flex items-start gap-2 rounded-2xl bg-red-100 px-3.5 py-3 text-sm text-red-700">
      <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
      <span>
        {error}
        <span className="block text-xs text-red-600/80">แก้ข้อความแล้วกดส่งอีกครั้งได้เลย</span>
      </span>
    </p>
  );
}

/* ================================================================== */
/* F4 โพสต์งาน: เจ้าของเปรียบเทียบข้อเสนอ · ฟรีแลนซ์ส่งข้อเสนอ                */
/* ================================================================== */

export function JobPostScreen() {
  const router = useRouter();
  const { id } = useParams<{ id: string }>();
  const { data: post, loading } = useQuery(`job-post:${id}`, () => data.getJobPost(id));
  const { data: proposals } = useQuery(`proposals:${id}`, () => data.listProposals(id));
  const { data: users } = useQuery("users", () => data.listUsers());
  const { caps, me, guest } = useCapabilities();
  const signedOutsider = !guest && Boolean(me) && !caps.isKmutt;
  const runnerMode = useRunnerMode();
  const close = useMutation(data.closeJobPost);
  const remove = useMutation(data.deleteJobPost);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [closeOpen, setCloseOpen] = useState(false);
  const accept = useMutation(data.acceptProposal);
  const openThread = useMutation(data.openThread);
  const [confirm, setConfirm] = useState<Proposal | null>(null);

  if (loading && !post) return <PageSkeleton />;
  if (!post)
    return (
      <>
        <TopBar title="ไม่พบโพสต์" backHref="/" />
        <EmptyState goose="error" title="ไม่พบโพสต์นี้" />
      </>
    );
  const mine = !guest && post.requesterId === me?.id;
  const requester = users?.find((u) => u.id === post.requesterId);
  const active = (proposals ?? []).filter((p) => p.status !== "closed" || post.status !== "open");

  return (
    <>
      <TopBar
        title={mine ? "โพสต์ของฉัน" : "งานที่ลูกค้าโพสต์"}
        subtitle={typeLabel(post)}
        backHref={mine ? "/freelance/jobs?tab=mine" : "/freelance/jobs"}
        right={mine ? undefined : <IconButton aria-label="รายงานโพสต์นี้" size="icon-sm" icon={<Flag />} onClick={() => router.push(`/report?target=jobpost:${post.id}`)} />}
      />
      <div className="flex flex-col gap-4 px-4 pb-10">
        <Card className="flex flex-col gap-3 p-4">
          <div className="flex flex-wrap items-center gap-1.5">
            <SkillTag gig={post} />
            <WorkModeTag mode={post.mode} />
            {post.editedAt ? (
              <Badge size="sm" tone="sun">
                <PencilLine aria-hidden /> แก้ไขแล้ว · {timeAgo(post.editedAt)}
              </Badge>
            ) : null}
            <Badge size="sm" tone={post.status === "open" ? "sky" : post.status === "hired" ? "grass" : "neutral"} className="ml-auto">
              {post.status === "open" ? "เปิดรับข้อเสนอ" : post.status === "hired" ? "จ้างแล้ว" : "ปิดแล้ว"}
            </Badge>
          </div>
          {!mine && post.editedAt && post.status === "open" ? (
            <p className="flex items-start gap-2 rounded-xl bg-sun-100 px-3 py-2 text-sm text-ink-soft">
              <TriangleAlert className="mt-0.5 size-4 shrink-0 text-sun-700" aria-hidden />
              {`${whenAgo("ผู้จ้างแก้ไขโพสต์เมื่อ", post.editedAt)} · อ่านรายละเอียดล่าสุดก่อนรับงาน ข้อเสนอที่ส่งก่อนแก้ถูกปิดแล้ว`}
            </p>
          ) : null}
          <h2 className="text-2xl font-semibold leading-snug text-ink">{post.title}</h2>
          {post.answers?.length ? (
            <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 rounded-xl bg-white px-1 text-sm">
              {post.answers.map((x) => (
                <div key={x.q} className="contents">
                  <dt className="text-ink-muted">{x.q}</dt>
                  <dd className="font-medium text-ink">{x.a}</dd>
                </div>
              ))}
            </dl>
          ) : null}
          {post.detail ? <p className="whitespace-pre-line text-[15px] text-ink-soft">{post.detail}</p> : null}
          {post.references ? (
            <p className="rounded-xl bg-sky-100/60 px-3 py-2 text-sm text-ink-soft">
              <b className="text-ink">ตัวอย่าง/ไฟล์ที่มีให้:</b> {post.references}
            </p>
          ) : null}
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 rounded-xl bg-cream px-3 py-2.5 text-sm">
            <dt className="text-ink-muted">{post.fixedPrice ? "ราคา" : "งบประมาณ"}</dt>
            <dd className="font-semibold text-ink">
              {post.fixedPrice ? `${baht(post.fixedPrice)} · ราคาเดียว` : post.budgetRange === "unsure" ? "ให้ฟรีแลนซ์เสนอราคา" : `${budgetOf(post.budgetRange).label} · ฟรีแลนซ์เสนอราคา`}
            </dd>
            <dt className="text-ink-muted">อยากได้ภายใน</dt>
            <dd className="text-ink">{post.dueDays} วัน</dd>
            <dt className="text-ink-muted">วิธีทำงาน</dt>
            <dd className="text-ink">{post.mode === "onsite" ? `นัดเจอ · ${post.place}` : "ทำออนไลน์ ส่งไฟล์/ลิงก์"}</dd>
            {post.mode === "onsite" && post.meetAt ? (
              <>
                <dt className="text-ink-muted">อยากนัดวันเวลา</dt>
                <dd className="text-ink">{dateTime(post.meetAt)}</dd>
              </>
            ) : null}
            <dt className="text-ink-muted">โพสต์เมื่อ</dt>
            <dd className="text-ink">{timeAgo(post.createdAt)}</dd>
          </dl>
          {mine && post.taskId ? (
            <Button asChild>
              <Link href={`/tasks/${post.taskId}`}>ไปที่งานที่จ้าง</Link>
            </Button>
          ) : null}
          {mine && post.status === "open" ? (
            <div className="grid grid-cols-2 gap-2">
              <Button asChild size="sm" variant="soft">
                <Link href={`/freelance/post?edit=${post.id}`}>
                  <PencilLine aria-hidden /> แก้ไขโพสต์
                </Link>
              </Button>
              <Button size="sm" variant="secondary" className="border-red-100 bg-red-100 text-red-700 hover:bg-red-100" onClick={() => setDeleteOpen(true)}>
                <Trash2 aria-hidden /> ลบโพสต์
              </Button>
            </div>
          ) : null}
        </Card>

        {!mine && requester ? (
          <Card className="flex items-center gap-3 p-4">
            <Avatar name={requester.name} tone={requester.tone} src={requester.avatar} verified={requester.verified} />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-ink-muted">ผู้จ้าง (คนโพสต์)</p>
              <p className="truncate font-semibold text-ink">{requester.name}</p>
              <p className="flex flex-wrap items-center gap-x-1 text-xs text-ink-muted">
                {requester.reviewCount ? (
                  <>
                    <StarGlyph className="text-[12px]" />
                    {requester.rating.toFixed(1)} ({requester.reviewCount}) ·{" "}
                  </>
                ) : null}
                {requester.faculty}
              </p>
            </div>
            <Button asChild size="sm" variant="secondary">
              <Link href={`/users/${requester.id}`}>ดูโปรไฟล์</Link>
            </Button>
          </Card>
        ) : null}

        {mine ? (
          <section aria-labelledby="proposals" className="flex flex-col gap-3">
            <div>
              <h2 id="proposals" className="text-lg font-semibold text-ink">
                ข้อเสนอจากฟรีแลนซ์ ({active.length})
              </h2>
              <p className="text-sm text-ink-muted">
                {post.fixedPrice ? "คนที่ “ขอรับงาน” ได้ราคาที่คุณตั้ง ดูโปรไฟล์และผลงานแล้วเลือกคนที่ใช่ · คุยก่อนได้ · ยังไม่เก็บเงินจนกว่าจะเลือก" : "เทียบว่าได้อะไรบ้าง ส่งกี่วัน ดูผลงาน คุยก่อนได้ · ยังไม่เก็บเงินจนกว่าจะเลือก"}
              </p>
            </div>
            {active.length ? (
              <ul className="flex flex-col gap-3">
                {active.map((p) => {
                  const f = users?.find((u) => u.id === p.freelancerId);
                  return (
                    <li key={p.id}>
                      <Card className="flex flex-col gap-3 p-4">
                        <div className="flex items-center gap-3">
                          <Avatar name={f?.name ?? "?"} tone={f?.tone} src={f?.avatar} verified={f?.verified} />
                          <div className="min-w-0 flex-1">
                            <p className="font-semibold text-ink">{f?.name}</p>
                            <p className="flex items-center gap-1 truncate text-xs text-ink-muted">
                              <StarGlyph className="text-[12px]" />
                              {f ? ratingLabel(f.rating) : ""} · {f?.faculty}
                            </p>
                            {post.fixedPrice ? (
                              <Badge tone={p.quick ? "grass" : "sky"} size="sm" className="mt-1">
                                {p.quick ? "รับตามราคาที่ตั้ง" : "เสนอราคาเอง"}
                              </Badge>
                            ) : null}
                          </div>
                          <div className="text-right">
                            <p className="text-xl font-bold text-ink">{baht(p.price)}</p>
                            <p className="text-xs text-ink-muted">ส่งใน {p.days} วัน</p>
                          </div>
                        </div>
                        <div className="rounded-xl bg-cream px-3 py-2.5">
                          <p className="text-xs font-semibold text-ink-muted">ได้อะไรบ้าง</p>
                          <ul className="mt-1 flex flex-col gap-1">
                            {p.scope.map((x) => (
                              <li key={x} className="flex items-start gap-1.5 text-sm text-ink">
                                <Check className="mt-0.5 size-4 shrink-0 text-grass-700" aria-hidden />
                                {x}
                              </li>
                            ))}
                          </ul>
                          <p className="mt-1.5 flex items-center gap-3 text-xs text-ink-muted">
                            <span className="flex items-center gap-1">
                              <Clock3 className="size-3.5" aria-hidden /> ส่งใน {p.days} วัน
                            </span>
                            <span className="flex items-center gap-1">
                              <RotateCcw className="size-3.5" aria-hidden /> ขอแก้ได้ไม่จำกัด
                            </span>
                          </p>
                        </div>
                        <MilestonePlanLine price={p.price} plan={p.milestones} />
                        <p className="text-sm text-ink-soft">“{p.message}”</p>
                        {p.status === "accepted" ? <Badge tone="grass">เลือกข้อเสนอนี้แล้ว</Badge> : null}
                        <div className="grid grid-cols-2 gap-2">
                          {p.gigId ? (
                            <Button asChild size="sm" variant="secondary">
                              <Link href={`/freelance/${p.gigId}`}>ดูผลงาน</Link>
                            </Button>
                          ) : (
                            <Button asChild size="sm" variant="secondary">
                              <Link href={`/users/${p.freelancerId}`}>ดูโปรไฟล์</Link>
                            </Button>
                          )}
                          <Button
                            size="sm"
                            variant="secondary"
                            loading={openThread.pending}
                            onClick={async () => {
                              const res = await openThread.mutate({ userId: p.freelancerId, title: post.title });
                              if (res.ok) router.push(`/chat/${res.value}?job=${post.id}`);
                            }}
                          >
                            <MessageCircle aria-hidden /> คุยก่อน
                          </Button>
                        </div>
                        {post.status === "open" && p.status === "active" ? <Button onClick={() => setConfirm(p)}>เลือกข้อเสนอนี้ · {baht(p.price)}</Button> : null}
                      </Card>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <EmptyState goose="waiting" title="รอข้อเสนอจากฟรีแลนซ์" description="ฟรีแลนซ์ในหมวดนี้จะเห็นโพสต์ของคุณ และส่งราคามาให้เลือก" />
            )}
            {post.status === "open" ? (
              <Button variant="ghost" onClick={() => setCloseOpen(true)}>
                ปิดโพสต์ (ไม่จ้างแล้ว)
              </Button>
            ) : null}
          </section>
        ) : (
          <ProposalBox
            jobId={post.id}
            requesterId={post.requesterId}
            title={post.title}
            category={post.category}
            dueDays={post.dueDays}
            fixedPrice={post.fixedPrice ?? 0}
            open={post.status === "open"}
            canSend={caps.canRun}
            runnerMode={runnerMode}
            guest={guest}
            outsider={signedOutsider}
          />
        )}
        <p className="text-xs text-ink-muted">{FREELANCE_RULE}</p>
      </div>

      <ConfirmDialog
        open={closeOpen}
        onOpenChange={setCloseOpen}
        title="ปิดโพสต์นี้?"
        description={`${post.title} — ไม่รับข้อเสนอเพิ่ม${active.length ? ` และข้อเสนอที่มีอยู่ ${active.length} รายการจะถูกปิด` : ""} · โพสต์ยังอยู่ในประวัติ (ลบ = เอาออกถาวร)`}
        confirmLabel="ปิดโพสต์"
        cancelLabel="ยังไม่ปิด"
        onConfirm={async () => {
          if (!(await close.mutate(post.id)).ok) return false;
          toast("ปิดโพสต์แล้ว", "info");
        }}
      />
      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="ลบโพสต์นี้?"
        description={`${post.title} — โพสต์จะหายจากบอร์ด ข้อเสนอทั้งหมดถูกปิด · ลบแล้วกู้คืนไม่ได้`}
        confirmLabel="ลบโพสต์"
        cancelLabel="ไม่ลบ"
        onConfirm={async () => {
          if (!(await remove.mutate(post.id)).ok) return false;
          toast("ลบโพสต์แล้ว", "success");
          router.replace("/tasks");
        }}
      />
      <Sheet open={Boolean(confirm)} onOpenChange={(v) => !v && setConfirm(null)}>
        <SheetContent>
          {confirm ? (
            <div className="flex flex-col gap-4 pb-2">
              <div>
                <SheetTitle>เลือกข้อเสนอ {baht(confirm.price)}?</SheetTitle>
                <SheetDescription>
                  ข้อเสนออื่นจะปิดอัตโนมัติ · ชำระ (DEMO) แล้วระบบถือเงินไว้ ฟรีแลนซ์ได้รับเมื่อคุณอนุมัติงาน · ขอแก้ได้ไม่จำกัด
                  {confirm.milestones ? ` · แบ่งโอน ${confirm.milestones.length} งวด` : ""}
                </SheetDescription>
              </div>
              <DemoBanner />
              <Button
                size="lg"
                loading={accept.pending}
                onClick={async () => {
                  const res = await accept.mutate(confirm.id);
                  setConfirm(null);
                  if (res.ok) router.push(`/checkout?task=${res.value.id}`);
                }}
              >
                ยืนยัน · ไปหน้าชำระเงิน (ยังไม่ตัดเงิน)
              </Button>
            </div>
          ) : null}
        </SheetContent>
      </Sheet>
    </>
  );
}

/** ฝั่งฟรีแลนซ์: ส่งข้อเสนอราคาให้โพสต์ของลูกค้า */
function ProposalBox({
  jobId,
  requesterId,
  title,
  category,
  dueDays,
  fixedPrice,
  open,
  canSend,
  runnerMode,
  guest,
  outsider = false,
}: {
  jobId: string;
  requesterId: string;
  title: string;
  category: SkillCategory;
  dueDays: number;
  /** ราคาที่ผู้จ้างตั้ง (D-093) · 0 = ให้ฟรีแลนซ์เสนอราคา → ไม่มีปุ่มขอรับงาน */
  fixedPrice: number;
  open: boolean;
  canSend: boolean;
  runnerMode: boolean;
  guest: boolean;
  /** บุคคลทั่วไปที่เข้าสู่ระบบแล้ว (รับงานไม่ได้ · ยืนยันอะไรก็ไม่ช่วย) */
  outsider?: boolean;
}) {
  const router = useRouter();
  const ask = useMutation(data.openThread);
  const { data: me } = useQuery("me", () => data.getMe());
  const { data: proposals } = useQuery(`proposals:${jobId}`, () => data.listProposals(jobId));
  const { data: myGigs } = useQuery(me ? `gigs:owner:${me.id}` : null, () => data.listGigs({ ownerId: me?.id }));
  const send = useMutation(data.sendProposal);
  const demoAccept = useMutation(data.demoClientAcceptProposal);
  const withdraw = useMutation(data.withdrawProposal);
  const [withdrawOpen, setWithdrawOpen] = useState(false);
  const [price, setPrice] = useState("");
  // ค่าเริ่มต้น = จำนวนวันที่ผู้จ้างอยากได้
  const [days, setDays] = useState(String(dueDays));
  const [scope, setScope] = useState("");
  const [parts, setParts] = useState<1 | 2 | 3>(1);
  const [message, setMessage] = useState("");
  const [gigId, setGigId] = useState<string | undefined>(undefined);
  const [gate, setGate] = useState(false);
  // ?take=1 จากปุ่ม “ขอรับงาน” บนการ์ด → เปิดหน้ายืนยันทันที
  const params = useSearchParams();
  const [takeOpen, setTakeOpen] = useState(params.get("take") === "1" && fixedPrice > 0);
  const mineSent = guest ? undefined : proposals?.find((p) => p.freelancerId === me?.id && p.status !== "closed");

  if (!open && !mineSent) return <p className="rounded-2xl bg-white p-4 text-center text-sm text-ink-muted shadow-soft">โพสต์นี้ปิดรับข้อเสนอแล้ว</p>;

  if (mineSent)
    return (
      <Card className="flex flex-col gap-3 p-4">
        <p className="text-sm font-semibold text-ink-muted">{mineSent.quick ? "คุณขอรับงานนี้ตามราคาที่ตั้ง" : "ข้อเสนอของคุณ"}</p>
        <p className="text-2xl font-bold">
          {baht(mineSent.price)} <span className="text-sm font-normal text-ink-muted">· ส่งใน {mineSent.days} วัน</span>
        </p>
        <ul className="flex flex-col gap-1">
          {mineSent.scope.map((x) => (
            <li key={x} className="flex items-start gap-1.5 text-sm text-ink">
              <Check className="mt-0.5 size-4 shrink-0 text-grass-700" aria-hidden />
              {x}
            </li>
          ))}
        </ul>
        <MilestonePlanLine price={mineSent.price} plan={mineSent.milestones} viewer="freelancer" />
        <p className="text-sm text-ink-soft">“{mineSent.message}”</p>
        <Badge tone={mineSent.status === "accepted" ? "grass" : "sky"}>
          {mineSent.status === "accepted" ? (mineSent.quick ? "ผู้จ้างเลือกคุณแล้ว" : "ลูกค้าเลือกข้อเสนอของคุณแล้ว") : mineSent.quick ? "รอผู้จ้างเลือก" : "รอลูกค้าตัดสินใจ"}
        </Badge>
        {mineSent.status === "active" ? (
          <div className="flex flex-col gap-2 rounded-xl border border-dashed border-line-strong p-3">
            <p className="flex items-center gap-1.5 text-xs font-semibold text-ink-muted">
              <FlaskConical className="size-4" aria-hidden /> เครื่องมือเดโม
            </p>
            <Button
              variant="sky"
              size="sm"
              loading={demoAccept.pending}
              onClick={async () => {
                const res = await demoAccept.mutate(mineSent.id);
                if (res.ok) {
                  toast("ลูกค้าเลือกข้อเสนอและจ่ายเงินแล้ว เริ่มงานได้เลย", "success");
                  router.push(`/ant/jobs/${res.value}`);
                }
              }}
            >
              {mineSent.quick ? "จำลอง: ผู้จ้างเลือกฉันและจ่ายเงิน" : "จำลอง: ลูกค้าเลือกข้อเสนอของฉันและจ่ายเงิน"}
            </Button>
          </div>
        ) : null}
        {mineSent.status === "active" ? (
          <>
            <Button variant="ghost" className="text-red-700" onClick={() => setWithdrawOpen(true)}>
              {mineSent.quick ? "ยกเลิกคำขอ" : "ถอนข้อเสนอ"}
            </Button>
            <ConfirmDialog
              open={withdrawOpen}
              onOpenChange={setWithdrawOpen}
              title={mineSent.quick ? "ยกเลิกคำขอรับงานนี้?" : "ถอนข้อเสนอนี้?"}
              description={mineSent.quick ? "ผู้จ้างจะไม่เห็นคำขอนี้อีก · ถ้าโพสต์ยังเปิดอยู่ ขอใหม่ได้" : "ลูกค้าจะไม่เห็นข้อเสนอนี้อีก · ถ้าโพสต์ยังเปิดรับอยู่ ส่งข้อเสนอใหม่ได้ทันที"}
              confirmLabel={mineSent.quick ? "ยกเลิกคำขอ" : "ถอนข้อเสนอ"}
              cancelLabel="ไม่ถอน"
              onConfirm={async () => {
                if (!(await withdraw.mutate(mineSent.id)).ok) return false;
                toast(mineSent.quick ? "ยกเลิกคำขอแล้ว" : open ? "ถอนข้อเสนอแล้ว ส่งข้อเสนอใหม่ได้" : "ถอนข้อเสนอแล้ว", "info");
              }}
            />
          </>
        ) : null}
      </Card>
    );

  if (!canSend)
    return (
      <Card className="flex flex-col gap-3 p-4 text-center">
        <p className="font-semibold text-ink">ส่งข้อเสนอได้เฉพาะนักศึกษา มจธ. ที่ยืนยันแล้ว</p>
        {outsider ? (
          <>
            <p className="text-sm text-ink-muted">บุคคลทั่วไปจ้างฟรีแลนซ์ได้ แต่รับงานไม่ได้</p>
            <Button asChild variant="secondary">
              <Link href="/freelance/post">โพสต์งานของคุณเอง</Link>
            </Button>
          </>
        ) : (
          <>
            <p className="text-sm text-ink-muted">ฟรีแลนซ์ต้องยืนยันบัตรนักศึกษา เพื่อความปลอดภัยของผู้จ้าง</p>
            <Button variant="secondary" onClick={() => setGate(true)}>
              {guest ? "เข้าสู่ระบบ" : "ดูวิธียืนยันตัวตน"}
            </Button>
          </>
        )}
        <GateSheet need="run" open={gate} onOpenChange={setGate} />
      </Card>
    );

  // ขอรับงานตามราคาที่ผู้จ้างตั้ง (D-065 → D-093) — นักศึกษา มจธ. ที่อยากได้ผลงานลงพอร์ตกดได้เลย ไม่ต้องกรอกข้อเสนอเต็ม และไม่ต้องสลับโหมด
  // เป็นคำขอ ไม่ใช่ได้งานทันที: หลายคนขอได้ ผู้จ้างเลือกคน → จ่ายให้ระบบถือไว้ แล้วจึงเริ่มงาน · มีเฉพาะโพสต์ที่ตั้งราคาเดียว
  const takeJob = async () => {
    const res = await send.mutate(jobId, {
      price: fixedPrice,
      days: dueDays,
      revisions: 0,
      scope: ["ทำงานตามรายละเอียดในโพสต์"],
      message: `ขอรับงานนี้ตามราคาที่ตั้ง ทำตามรายละเอียดในโพสต์ ส่งได้ภายใน ${dueDays} วัน`,
      quick: true,
    });
    if (!res.ok) return false;
    toast("ส่งคำขอแล้ว รอผู้จ้างเลือก", "success");
  };
  const takeCard =
    fixedPrice > 0 ? (
      <Card className="flex flex-col gap-3 p-4">
        <div>
          <h2 className="text-lg font-semibold">ขอรับงานนี้</h2>
          <p className="text-sm text-ink-muted">
            ราคาที่ผู้จ้างตั้ง {baht(fixedPrice)} · ส่งใน {dueDays} วัน · ผู้จ้างเลือกคนจากโปรไฟล์และผลงาน · ได้ผลงานไปลงพอร์ตด้วย
          </p>
        </div>
        <Button size="lg" onClick={() => setTakeOpen(true)}>
          ขอรับงาน · {baht(fixedPrice)}
        </Button>
        {runnerMode ? <p className="text-xs text-ink-muted">อยากเสนอราคาหรือเงื่อนไขเอง กรอกด้านล่างได้</p> : null}
        <ConfirmDialog
          open={takeOpen}
          onOpenChange={setTakeOpen}
          title={`ขอรับงานนี้ · ${baht(fixedPrice)}?`}
          description={`${title} — ส่งคำขอให้ผู้จ้าง อาจมีคนอื่นขอด้วย ผู้จ้างเป็นคนเลือก · ถ้าเลือกคุณ ผู้จ้างจ่ายเงินให้ระบบถือไว้ แล้วคุณจึงเริ่มงาน · ส่งภายใน ${dueDays} วัน`}
          confirmLabel="ส่งคำขอ"
          cancelLabel="ยังก่อน"
          tone="primary"
          onConfirm={takeJob}
        />
      </Card>
    ) : null;

  // ฟอร์มเสนอราคาเต็ม = งานของผู้ให้บริการ → ต้องอยู่โหมดรับงาน (D-055) · โหมดจ้าง/ฝากงานเห็นแค่ปุ่มขอรับงาน (D-059, D-065, D-093)
  if (!runnerMode) return takeCard;

  return (
    <>
      {takeCard}
      <Card className="flex flex-col gap-3 p-4">
        <div className="flex items-center gap-3 rounded-2xl bg-sky-100/60 p-3">
          <p className="min-w-0 flex-1 text-sm text-ink-soft">ข้อมูลยังไม่พอประเมินราคา? ถามผู้จ้างก่อนได้</p>
          <Button
            size="sm"
            variant="secondary"
            loading={ask.pending}
            onClick={async () => {
              const res = await ask.mutate({ userId: requesterId, title });
              if (res.ok) router.push(`/chat/${res.value}?job=${jobId}`);
            }}
          >
            <MessageCircle aria-hidden /> ทักถามผู้จ้าง
          </Button>
        </div>
        <h2 className="text-lg font-semibold">{fixedPrice > 0 ? "หรือเสนอราคาเอง" : "ส่งข้อเสนอ"}</h2>
        <p className="-mt-2 text-sm text-ink-muted">บอกให้ชัดว่าราคานี้ได้อะไรบ้าง ลูกค้าจะเทียบข้อเสนอได้ง่าย</p>
        <div className="grid grid-cols-2 gap-2">
          <Field label="ราคา (บาท)" htmlFor="pp-price">
            <Input id="pp-price" inputMode="numeric" value={price} onChange={(e) => setPrice(e.target.value.replace(/\D/g, ""))} />
          </Field>
          <Field label="ส่งใน (วัน)" htmlFor="pp-days">
            <Input id="pp-days" inputMode="numeric" value={days} onChange={(e) => setDays(e.target.value.replace(/\D/g, ""))} />
          </Field>
        </div>
        <Field label="ผู้จ้างจะได้อะไรบ้าง" htmlFor="pp-scope" hint="1 บรรทัดต่อ 1 ข้อ เช่น จำนวนหน้า ไฟล์ที่ส่ง สิ่งที่ไม่รวม">
          <Textarea id="pp-scope" value={scope} onChange={(e) => setScope(e.target.value)} rows={3} maxLength={400} placeholder={SCOPE_EXAMPLE[category]} />
        </Field>
        <div className="flex flex-col gap-1.5">
          <span className="text-sm font-semibold text-ink">แบ่งรับเงินเป็นงวด</span>
          <div role="radiogroup" aria-label="แบ่งงวด" className="flex flex-wrap gap-2">
            {([1, 2, 3] as const).map((k) => (
              <Chip key={k} role="radio" selected={parts === k} onClick={() => setParts(k)}>
                {MILESTONE_PRESETS[k].label}
              </Chip>
            ))}
          </div>
          <p className="text-xs text-ink-muted">งานใหญ่ (ตั้งแต่ ฿{MILESTONE_FROM.toLocaleString("en-US")}) แนะนำ 2 งวด: ส่งแบบร่างแล้วได้เงินงวดแรกก่อน</p>
          <MilestonePlanLine price={Number(price) || 0} plan={parts > 1 ? MILESTONE_PRESETS[parts].plan : undefined} viewer="freelancer" />
        </div>
        <Field label="แนะนำตัวและวิธีทำงาน" htmlFor="pp-msg" hint={message.trim().length < 10 ? `อย่างน้อย 10 ตัวอักษร (${message.trim().length}/10)` : undefined}>
          <Textarea id="pp-msg" value={message} onChange={(e) => setMessage(e.target.value)} rows={3} maxLength={400} placeholder="เช่น ทำงานแนวนี้มา 2 ปี ส่งแบบร่างให้ดูภายใน 2 วัน" />
        </Field>
        {myGigs?.length ? (
          <div className="flex flex-col gap-1.5">
            <span className="text-sm font-semibold text-ink">แนบบริการเป็นผลงานอ้างอิง (ไม่บังคับ)</span>
            <div className="flex flex-wrap gap-2">
              {myGigs.map((g) => (
                <Chip key={g.id} selected={gigId === g.id} onClick={() => setGigId(gigId === g.id ? undefined : g.id)}>
                  <span className="truncate">{g.title.slice(0, 22)}</span>
                </Chip>
              ))}
            </div>
          </div>
        ) : null}
        <Button
          loading={send.pending}
          disabled={!price || !scope.trim() || message.trim().length < 10}
          onClick={async () => {
            const res = await send.mutate(jobId, {
              price: Number(price),
              days: Number(days),
              revisions: 0, // ขอแก้ได้ไม่จำกัด (D-086)
              scope: scope.split("\n"),
              message,
              gigId,
              milestones: parts > 1 ? MILESTONE_PRESETS[parts].plan : undefined,
            });
            if (res.ok) toast("ส่งข้อเสนอแล้ว รอลูกค้าตัดสินใจ", "success");
          }}
        >
          ส่งข้อเสนอ
        </Button>
        <SubmitError error={send.error} />
        <p className="flex items-center gap-1.5 text-xs text-ink-muted">
          <Clock3 className="size-3.5" aria-hidden /> ลูกค้าเลือกแล้วจะจ่ายให้ระบบถือไว้ก่อน คุณจึงเริ่มงาน
        </p>
      </Card>
    </>
  );
}
