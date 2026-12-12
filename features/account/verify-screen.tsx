"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Check, ChevronRight, Clock3, Mail, X } from "lucide-react";
import { data, useMutation, useQuery, type Account } from "@/lib/data";
import { capabilitiesOf, KMUTT_EMAIL, loginMethodLabel, type Capabilities, type Capability } from "@/lib/identity";
import { toast } from "@/lib/toast";
import { safeNext } from "@/components/ui/access";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, Input } from "@/components/ui/field";
import { revealFirstError } from "@/components/ui/form-feedback";
import { StickyAction } from "@/components/ui/mobile-frame";
import { PhotoInput } from "@/components/ui/photo-input";
import { PageSkeleton } from "@/components/ui/skeleton";
import { TopBar } from "@/components/ui/top-bar";
import { cn } from "@/lib/utils";

const isCapability = (v: string | null): v is Capability => v === "request" || v === "run" || v === "sell";
const allows = (c: Capabilities, need: Capability) => (need === "run" ? c.canRun : need === "sell" ? c.canSell : c.canRequest);

/**
 * V1 ยืนยันตัวตน — คนใน มจธ.: อีเมล + บัตรนักศึกษา · คนนอก: แค่บัญชีอีเมล/Google ไม่ต้องส่งเอกสาร (D-123)
 * ?next= หน้าที่ผู้ใช้ค้างไว้ · ?need= สิทธิ์ที่หน้านั้นต้องใช้ → ยืนยันพอแล้วโชว์ "กลับไปทำต่อ"
 */
export function VerifyScreen() {
  const params = useSearchParams();
  const router = useRouter();
  const next = safeNext(params.get("next"), "") || null;
  const needParam = params.get("need");
  const need: Capability = isCapability(needParam) ? needParam : "request";
  const { data: me, loading } = useQuery("me", () => data.getMe());
  if (loading && !me) return <PageSkeleton />;
  if (!me) return null;
  const caps = capabilitiesOf(me);
  const current = me.account.type;
  const ready = Boolean(next && allows(caps, need));

  return (
    <>
      {/* ย้อนกลับ = กลับไปหน้าที่ค้างไว้ (ไม่ใช่หน้าที่ปิดตาย) */}
      <TopBar title={current === "kmutt" ? "ยืนยันตัวตน" : "บัญชีของฉัน"} subtitle={me ? caps.badge : undefined} backHref={next ?? "/profile"} />
      <div className={cn("flex flex-col gap-5 px-4 pt-1", ready ? "pb-action" : "pb-10")}>
        <Card className="p-4">
          <p className="text-sm font-semibold">ตอนนี้บัญชีนี้ทำอะไรได้บ้าง</p>
          <ul className="mt-2 flex flex-col gap-1.5 text-sm">
            <Can ok label="ดูบริการฟรีแลนซ์ ผลงาน รีวิว และตลาด" />
            <Can ok={caps.canRequest} label={caps.isKmutt ? "จ้างฟรีแลนซ์ ฝากงานในมอ สั่งอาหาร" : "ทักแชทและจ้างฟรีแลนซ์"} />
            <Can ok={caps.canRun} label="รับงาน เปิดบริการฟรีแลนซ์ และเปิดร้าน" hint={caps.isKmutt ? undefined : "เฉพาะคน มจธ."} />
          </ul>
        </Card>

        <p className="-mb-2 text-sm font-semibold text-ink-muted">{current === "kmutt" ? "นักศึกษา / บุคลากร มจธ. ยืนยัน 2 ขั้น" : "บุคคลทั่วไป"}</p>

        {current === "kmutt" ? <KmuttSteps account={me.account} /> : <ExternalSteps account={me.account} />}

        {current === "kmutt" ? <p className="text-center text-xs text-ink-muted">DEMO: ไม่มีการส่งอีเมล/SMS จริง รหัสจะแสดงบนจอ · ห้ามใช้บัตรจริงตอนทดสอบ</p> : null}
      </div>
      {ready && next ? (
        <StickyAction>
          <Button asChild size="lg" className="w-full">
            {/* B-82: กลับไปหน้าโหมดรับงาน (/ant…) → สลับเป็นโหมดรับงานก่อน ไม่อย่างนั้นหน้า /ant เด้งกลับหน้าแรก */}
            <Link
              href={next}
              onClick={async (e) => {
                if (!next.startsWith("/ant")) return;
                e.preventDefault();
                await data.setRole("ant").catch(() => undefined);
                router.push(next);
              }}
            >
              กลับไปทำต่อ
              <ChevronRight aria-hidden />
            </Link>
          </Button>
        </StickyAction>
      ) : null}
    </>
  );
}

function Can({ ok, label, hint }: { ok: boolean; label: string; hint?: string }) {
  return (
    <li className="flex items-center gap-2">
      <span className={cn("grid size-5 place-items-center rounded-full", ok ? "bg-grass-100 text-grass-700" : "bg-cream-deep text-ink-muted")}>
        {ok ? <Check className="size-3.5" strokeWidth={3} aria-hidden /> : <X className="size-3.5" strokeWidth={3} aria-hidden />}
      </span>
      <span className={ok ? "text-ink" : "text-ink-muted"}>{label}</span>
      {hint ? <Badge size="sm">{hint}</Badge> : null}
      <span className="sr-only">{ok ? "ทำได้" : "ยังทำไม่ได้"}</span>
    </li>
  );
}

function Step({ n, title, state, children }: { n: number; title: string; state: "todo" | "pending" | "done"; children?: React.ReactNode }) {
  return (
    <Card className="flex flex-col gap-3 p-4">
      <div className="flex items-center gap-3">
        <span
          className={cn(
            "grid size-8 shrink-0 place-items-center rounded-full text-sm font-bold",
            state === "done" ? "bg-grass-500 text-white" : state === "pending" ? "bg-sun-100 text-sun-700" : "bg-cream-deep text-ink-soft",
          )}
        >
          {state === "done" ? <Check className="size-4" strokeWidth={3} aria-hidden /> : state === "pending" ? <Clock3 className="size-4" aria-hidden /> : n}
        </span>
        <p className="flex-1 font-semibold">{title}</p>
        <Badge tone={state === "done" ? "grass" : state === "pending" ? "sun" : "neutral"} size="sm">
          {state === "done" ? "ผ่านแล้ว" : state === "pending" ? "รอตรวจ" : "ยังไม่ทำ"}
        </Badge>
      </div>
      {children}
    </Card>
  );
}

function PendingBox({ what }: { what: string }) {
  const approve = useMutation(data.demoApproveVerification);
  return (
    <div className="flex flex-col gap-2 rounded-xl bg-sun-100 p-3 text-sm text-ink-soft">
      <p>
        ส่ง{what}แล้ว เดโมอนุมัติอัตโนมัติ (ยังไม่ได้ตรวจกับทะเบียนจริง) · เก็บเฉพาะผลการตรวจ <b>ไม่เก็บรูปบัตร</b> หลังตรวจเสร็จ
      </p>
      <Button
        size="sm"
        variant="secondary"
        loading={approve.pending}
        onClick={async () => {
          if ((await approve.mutate()).ok) toast("ยืนยันตัวตนสำเร็จ", "success");
        }}
      >
        ตรวจอีกครั้ง
      </Button>
    </div>
  );
}

function OtpBox({ demoCode, onConfirm, pending }: { demoCode: string; onConfirm: (code: string) => void; pending: boolean }) {
  const [code, setCode] = useState("");
  return (
    <div className="flex flex-col gap-2">
      <Field label="รหัส 6 หลัก" htmlFor="otp" hint={`DEMO: รหัสคือ ${demoCode}`}>
        <Input
          id="otp"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
          className="text-center text-lg tracking-[0.4em]"
        />
      </Field>
      <div className="grid grid-cols-2 gap-2">
        <Button type="button" variant="secondary" onClick={() => setCode(demoCode)}>
          กรอกให้ (DEMO)
        </Button>
        <Button type="button" onClick={() => onConfirm(code)} loading={pending} disabled={code.length !== 6}>
          ยืนยันรหัส
        </Button>
      </div>
    </div>
  );
}

function KmuttSteps({ account }: { account: Account }) {
  const [email, setEmail] = useState(account.email ?? "");
  const [emailError, setEmailError] = useState<string>();
  const [demoCode, setDemoCode] = useState<string | null>(null);
  const [studentId, setStudentId] = useState(account.studentId ?? "");
  const [photo, setPhoto] = useState("");
  const [tried, setTried] = useState(false);
  const start = useMutation(data.startEmailOtp);
  const confirm = useMutation(data.confirmEmailOtp);
  const submit = useMutation(data.submitStudentCard);
  const emailDone = account.type === "kmutt" && account.emailVerified;
  const errors = {
    studentId: tried && !/^\d{11}$/.test(studentId) ? (studentId ? "รหัสนักศึกษาต้องเป็นตัวเลข 11 หลัก" : "ใส่รหัสนักศึกษา 11 หลัก") : undefined,
    photo: tried && !photo ? "แนบรูปบัตรนักศึกษา (ด้านหน้า)" : undefined,
  };

  return (
    <div className="flex flex-col gap-3">
      <Step n={1} title="ยืนยันอีเมล มจธ." state={emailDone ? "done" : "todo"}>
        {emailDone ? (
          <p className="flex items-center gap-2 text-sm text-ink-soft">
            <Mail className="size-4" aria-hidden /> {account.email}
          </p>
        ) : (
          <>
            <Field label="อีเมลมหาวิทยาลัย" htmlFor="kmutt-email" error={emailError} hint="ลงท้ายด้วย kmutt.ac.th เช่น ชื่อ.นามสกุล@mail.kmutt.ac.th">
              <Input
                id="kmutt-email"
                type="email"
                value={email}
                onChange={(e) => (setEmail(e.target.value), setEmailError(undefined))}
                placeholder="name.surname@mail.kmutt.ac.th"
                aria-invalid={Boolean(emailError)}
              />
            </Field>
            {demoCode ? (
              <OtpBox
                demoCode={demoCode}
                pending={confirm.pending}
                onConfirm={async (c) => {
                  if ((await confirm.mutate(c)).ok) toast("ยืนยันอีเมลแล้ว", "success");
                }}
              />
            ) : (
              <Button
                variant="secondary"
                loading={start.pending}
                onClick={async () => {
                  if (!KMUTT_EMAIL.test(email.trim())) {
                    setEmailError("ใช้อีเมลที่ลงท้ายด้วย kmutt.ac.th เท่านั้น");
                    return revealFirstError("อีเมลยังไม่ถูกต้อง — ดูช่องที่ขึ้นตัวแดง");
                  }
                  const res = await start.mutate(email);
                  if (res.ok) setDemoCode(res.value);
                }}
              >
                ส่งรหัสไปที่อีเมล
              </Button>
            )}
          </>
        )}
      </Step>

      <Step n={2} title="ยืนยันบัตรนักศึกษา" state={account.studentCard === "approved" ? "done" : account.studentCard === "pending" ? "pending" : "todo"}>
        {account.studentCard === "approved" ? (
          <p className="text-sm text-ink-soft">รหัสนักศึกษา {account.studentId} · รับงาน เปิดบริการฟรีแลนซ์ และเปิดร้านได้แล้ว</p>
        ) : account.studentCard === "pending" ? (
          <PendingBox what="บัตรนักศึกษา" />
        ) : !emailDone ? (
          <p className="text-sm text-ink-muted">ยืนยันอีเมลก่อน แล้วค่อยส่งบัตรนักศึกษา</p>
        ) : (
          <>
            <Field label="รหัสนักศึกษา" htmlFor="sid" error={errors.studentId} hint="ตัวเลข 11 หลัก ต้องตรงกับบัตร">
              <Input id="sid" inputMode="numeric" maxLength={11} value={studentId} onChange={(e) => setStudentId(e.target.value.replace(/\D/g, ""))} aria-invalid={Boolean(errors.studentId)} />
            </Field>
            <PhotoInput id="student-card" label="รูปบัตรนักศึกษา (ด้านหน้า)" value={photo} onChange={setPhoto} error={errors.photo} />
            <Button
              loading={submit.pending}
              onClick={async () => {
                setTried(true);
                if (!/^\d{11}$/.test(studentId) || !photo) return revealFirstError();
                if ((await submit.mutate(studentId, photo)).ok) toast("ยืนยันบัตรนักศึกษาสำเร็จ", "success");
              }}
            >
              ยืนยันตัวตน
            </Button>
          </>
        )}
      </Step>
    </div>
  );
}

/** บุคคลทั่วไป: ไม่ต้องยืนยันเอกสาร (D-123) — แสดงแค่บัญชีที่ใช้เข้าสู่ระบบ */
function ExternalSteps({ account }: { account: Account }) {
  return (
    <div className="flex flex-col gap-3">
      <Step n={1} title="บัญชีที่ใช้เข้าสู่ระบบ" state="done">
        <p className="flex items-center gap-2 rounded-xl border border-grass-500 bg-grass-100 px-3 py-2.5 text-sm">
          {account.linked.google ? <span className="grid size-5 place-items-center text-xs font-bold">G</span> : <Mail className="size-4" aria-hidden />}
          <span className="min-w-0 flex-1 truncate">
            {loginMethodLabel(account)}
            {account.email ? ` · ${account.email}` : ""}
          </span>
          <Check className="size-4 shrink-0 text-grass-700" aria-hidden />
        </p>
        <p className="text-sm text-ink-soft">บุคคลทั่วไปไม่ต้องส่งเอกสาร ทักแชทและจ้างฟรีแลนซ์ได้เลย · รับงานและเปิดร้านได้เฉพาะคน มจธ.</p>
      </Step>
    </div>
  );
}
