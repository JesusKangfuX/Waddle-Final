"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { BellRing, Flag, MapPinned, Phone, ShieldCheck, Siren } from "lucide-react";
import { data, useMutation, useQuery, type ReportReason, type ReportTarget } from "@/lib/data";
import { toast } from "@/lib/toast";
import { Goose } from "@/components/goose/goose";
import { GateSheet, useCapabilities } from "@/components/ui/access";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ExampleTag } from "@/components/ui/example-tag";
import { Field, Textarea } from "@/components/ui/field";
import { FlowPage } from "@/components/ui/flow-page";
import { revealFirstError } from "@/components/ui/form-feedback";
import { StickyAction } from "@/components/ui/mobile-frame";
import { Notice } from "@/components/ui/notice";
import { RadioGroup, RadioRow } from "@/components/ui/radio-group";
import { Section } from "@/components/ui/section";
import { TopBar } from "@/components/ui/top-bar";

/**
 * 191 (เหตุด่วนเหตุร้าย) และ 1669 (เจ็บป่วยฉุกเฉิน) = เบอร์ฉุกเฉินระดับประเทศ
 * P-19: เบอร์ในมอจากสมุดโทรศัพท์ มจธ. (kmutt.ac.th/en/?p=5165 · ตรวจ 13 ธ.ค. 2026)
 *   งานรักษาความปลอดภัย (สถาบันบริหารจัดการอาคารและสถานที่) 0-2470-8207 · หน่วยบริการสุขภาพ 0-2470-8441
 */
const EMERGENCY = [
  { label: "เหตุด่วนเหตุร้าย", number: "191", example: false },
  { label: "เจ็บป่วยฉุกเฉิน", number: "1669", example: false },
  { label: "รปภ. มจธ. (บางมด)", number: "02-470-8207", example: false },
  { label: "หน่วยบริการสุขภาพ มจธ.", number: "02-470-8441", example: false },
];

export const RULES = [
  "ส่งที่จุดนัดรับเป็นค่าเริ่มต้น เบอร์และเลขห้องแสดงหลังคนฝากชำระเงินเท่านั้น",
  "มีคนรับงานก่อน คนฝากจึงจ่าย (ระบบถือเงินไว้) · ได้ของแล้วคนฝากกด “ได้รับของแล้ว” เงินจึงโอนให้คนรับงาน",
  "ทุกโพสต์และแชทถูกคัดกรองอัตโนมัติ: คำหยาบ เนื้อหาทางเพศ หาคู่/แก้เหงา ขายบริการ",
  "ห้ามซื้อขายหรือฝากส่งสินค้าต้องห้าม",
  "ห้ามรับจ้างทำการบ้าน สอบแทน หรือส่งต่อข้อสอบ (ทุจริตการศึกษา)",
  "คนรับงานห้ามถือของมีค่าในบอร์ดของหาย / เจอของ",
  "ไม่มีใครขอรหัสผ่านบัญชีห้องสมุดหรือบัญชีอื่นของคุณ",
  "ทุกหน้าเงินเป็น DEMO ไม่มีการเก็บเงินจริง",
];

/** S1 ศูนย์ความปลอดภัย (ห่าน serious, ไม่มีมุก) */
export function SafetyScreen() {
  return (
    <FlowPage
      title="ศูนย์ความปลอดภัย"
      goose="serious"
      intro={
        <>
          <span className="block font-bold text-ink">ถ้ารู้สึกไม่ปลอดภัย ขอความช่วยเหลือได้ทันที</span>
          ทุกงานมีปุ่ม SOS รายงาน และบล็อก
        </>
      }
    >
      <Button asChild variant="danger" size="lg" className="w-full">
        <Link href="/sos">
          <Siren aria-hidden /> SOS ขอความช่วยเหลือ
        </Link>
      </Button>
      <Section title="กฎของ Waddle">
        <ol className="flex flex-col gap-2">
          {RULES.map((r, i) => (
            <li key={r} className="flex gap-3 rounded-2xl border border-ink/5 bg-white p-3 text-sm text-ink">
              <span className="grid size-7 shrink-0 place-items-center rounded-full bg-grass-100 font-bold text-grass-700">{i + 1}</span>
              {r}
            </li>
          ))}
        </ol>
      </Section>
      <div className="grid grid-cols-2 gap-3">
        <Button asChild variant="secondary">
          <Link href="/report">
            <Flag aria-hidden /> รายงาน
          </Link>
        </Button>
        <Button asChild variant="secondary">
          <Link href="/settings/blocked">ผู้ใช้ที่บล็อก</Link>
        </Button>
      </div>
    </FlowPage>
  );
}

/** S3 SOS — หน้าเต็ม สงบ ชัดเจน · เปิดได้โดยไม่ต้องเข้าสู่ระบบ (เบอร์ฉุกเฉินโทรได้เลย) — แจ้งทีมต้องมีบัญชี */
export function SosScreen() {
  const taskId = useSearchParams().get("task");
  const [notified, setNotified] = useState(false);
  const [gate, setGate] = useState(false);
  const report = useMutation(data.createReport);
  const { guest } = useCapabilities();
  const { data: task } = useQuery(taskId && !guest ? `task:${taskId}` : null, () => data.getTask(taskId ?? ""));

  return (
    <>
      <TopBar title="SOS" subtitle={taskId ? `เกี่ยวกับงาน ${task?.title ?? ""}`.trim() : undefined} />
      <div className="flex flex-col gap-4 px-4 pb-10">
        <div className="flex items-center gap-3 rounded-xl border border-red-600 bg-red-100 p-4">
          <Goose state="serious" context="safety" size={88} decorative />
          <p className="flex-1 text-ink-soft">
            <span className="block text-lg font-bold text-ink">ตั้งสติ ไปที่ที่มีคน</span>
            ถ้าอยู่ในอันตราย โทรเบอร์ฉุกเฉินก่อน แล้วแจ้งทีม Waddle
          </p>
        </div>
        <ul className="flex flex-col gap-2">
          {EMERGENCY.map((e) => (
            <li key={e.label}>
              <a
                href={e.example ? undefined : `tel:${e.number}`}
                aria-disabled={e.example || undefined}
                className="flex min-h-16 items-center gap-3 rounded-2xl border border-ink/5 bg-white px-4 py-2 shadow-pop-sm"
              >
                <span className="grid size-11 place-items-center rounded-full bg-red-600 text-white">
                  <Phone className="size-5" aria-hidden />
                </span>
                <span className="flex-1">
                  <span className="block font-bold">{e.label}</span>
                  <span className="font-display text-xl font-bold">{e.number}</span>
                </span>
                {e.example ? <ExampleTag /> : null}
              </a>
            </li>
          ))}
        </ul>
        <Button
          variant="danger"
          size="lg"
          disabled={notified}
          loading={report.pending}
          onClick={async () => {
            // ยังไม่เข้าสู่ระบบ: โทรเบอร์ฉุกเฉินได้ แต่การแจ้งทีมต้องมีบัญชี (ทีมจะติดต่อกลับทางแชท)
            if (guest) return setGate(true);
            const target: ReportTarget = taskId ? { type: "task", id: taskId } : { type: "user", id: "self" };
            if ((await report.mutate(target, "unsafe", "กด SOS จากแอป")).ok) {
              setNotified(true);
              toast("แจ้งทีม Waddle แล้ว", "success");
            }
          }}
        >
          <BellRing aria-hidden /> {notified ? "แจ้งทีมแล้ว" : "แจ้งทีม Waddle"}
        </Button>
        {guest ? <p className="-mt-2 text-center text-xs text-ink-muted">แจ้งทีมต้องเข้าสู่ระบบก่อน · โทรเบอร์ฉุกเฉินด้านบนได้ทันที</p> : null}
        <Card className="flex items-center gap-3 p-4 text-sm text-ink-soft">
          <MapPinned className="size-6 shrink-0" aria-hidden />
          แชร์ตำแหน่งสดให้ทีม (เร็ว ๆ นี้) · ต้องได้รับอนุญาตจากคุณทุกครั้ง
        </Card>
        {notified ? (
          <Notice tone="info" title="รับเรื่องแล้ว">
            ทีมจะติดต่อกลับทางแชท{taskId ? "ของงานนี้" : ""} ถ้าอยู่ในอันตรายให้โทร 191 ทันที
          </Notice>
        ) : null}
      </div>
      <GateSheet need="request" open={gate} onOpenChange={setGate} />
    </>
  );
}

const REASONS: { key: ReportReason; label: string }[] = [
  { key: "unsafe", label: "ไม่ปลอดภัย / คุกคาม" },
  { key: "harassment", label: "พูดจาไม่เหมาะสม" },
  { key: "prohibited_item", label: "สินค้าต้องห้าม" },
  { key: "academic_dishonesty", label: "ทุจริตการศึกษา (รับทำการบ้าน ฯลฯ)" },
  { key: "scam", label: "หลอกลวง / ขอโอนเงินนอกแอป" },
  { key: "other", label: "อื่น ๆ" },
];

const TARGET_LABEL: Record<ReportTarget["type"], string> = {
  task: "งาน",
  user: "ผู้ใช้",
  listing: "สินค้าในตลาด",
  message: "ข้อความ",
  lostfound: "ประกาศของหาย / เจอของ",
  activity: "กิจกรรม",
  gig: "บริการฟรีแลนซ์",
  jobpost: "โพสต์หาฟรีแลนซ์",
  general: "เรื่องทั่วไป",
};

/** ชื่อของสิ่งที่ถูกรายงาน (ชื่องาน/ชื่อผู้ใช้/ชื่อสินค้า) แทนรหัสภายใน เช่น t-mwfky4g20k2 */
function useTargetName(target: ReportTarget | null) {
  const key = target && target.type !== "message" ? `report-target:${target.type}:${target.id}` : null;
  const { data: name } = useQuery(key, async () => {
    if (!target) return null;
    if (target.type === "task") return (await data.getTask(target.id))?.title ?? null;
    if (target.type === "user") return (await data.getUser(target.id))?.name ?? null;
    if (target.type === "listing") return (await data.getListing(target.id))?.title ?? null;
    if (target.type === "lostfound") return (await data.getLostFound(target.id))?.title ?? null;
    if (target.type === "activity") return (await data.getActivity(target.id))?.title ?? null;
    if (target.type === "gig") return (await data.getGig(target.id))?.title ?? null;
    return null;
  });
  if (!target) return "เรื่องทั่วไป";
  if (target.type === "message") return "ข้อความในแชท";
  return name ? `${TARGET_LABEL[target.type]} · ${name}` : TARGET_LABEL[target.type];
}

/** S2 รายงาน */
export function ReportScreen() {
  const router = useRouter();
  const raw = useSearchParams().get("target") ?? "";
  const [type, id] = raw.split(":") as [ReportTarget["type"] | "", string | undefined];
  const target: ReportTarget | null = type && id && type in TARGET_LABEL ? { type, id } : null;
  const subtitle = useTargetName(target);
  const { data: me } = useQuery("me", () => data.getMe());
  const [reason, setReason] = useState<ReportReason | "">("");
  const [detail, setDetail] = useState("");
  const [tried, setTried] = useState(false);
  const report = useMutation(data.createReport);

  const submit = async () => {
    setTried(true);
    if (!reason || detail.trim().length < 5) return revealFirstError();
    const t = target ?? { type: "general" as const, id: "general" };
    if ((await report.mutate(t, reason, detail.trim())).ok) {
      toast("ส่งรายงานแล้ว ขอบคุณที่ช่วยดูแลชุมชน", "success");
      router.back();
    }
  };

  return (
    <FlowPage
      title="รายงาน"
      subtitle={subtitle}
      goose="serious"
      intro={
        <>
          <span className="block font-bold text-ink">ข้อมูลของคุณเป็นความลับ</span>
          ทีมจะตรวจสอบภายใน 24 ชม. (ตัวอย่าง)
        </>
      }
      action={
        <StickyAction>
          <Button size="lg" className="w-full" onClick={submit} loading={report.pending}>
            ส่งรายงาน
          </Button>
        </StickyAction>
      }
    >
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-base font-bold">เหตุผล</legend>
        <RadioGroup value={reason} onValueChange={(v) => setReason(v as ReportReason)}>
          {REASONS.map((r) => (
            <RadioRow key={r.key} id={`rr-${r.key}`} value={r.key} title={r.label} />
          ))}
        </RadioGroup>
        {tried && !reason ? (
          <p role="alert" className="text-sm font-medium text-red-700">
            เลือกเหตุผล
          </p>
        ) : null}
      </fieldset>
      <Field label="รายละเอียด" htmlFor="report-detail" error={tried && detail.trim().length < 5 ? "อธิบายสั้น ๆ อย่างน้อย 5 ตัวอักษร" : undefined}>
        <Textarea id="report-detail" value={detail} onChange={(e) => setDetail(e.target.value)} maxLength={500} placeholder="เกิดอะไรขึ้น เมื่อไร" aria-invalid={tried && detail.trim().length < 5} />
      </Field>
      <Notice tone="info">
        <span className="flex items-start gap-1.5">
          <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden /> ถ้าไม่อยากเจอคนนี้อีก กดบล็อกได้จากหน้าโปรไฟล์หรือแชท
        </span>
      </Notice>
    </FlowPage>
  );
}
