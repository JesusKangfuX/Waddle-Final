"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { Check, ChevronRight, CircleDashed, Clock3, Mail, Phone, ShieldCheck, X } from "lucide-react";
import { data, useMutation, useQuery, type Account } from "@/lib/data";
import { capabilitiesOf, isThaiIdValid, KMUTT_EMAIL, type Capabilities, type Capability } from "@/lib/identity";
import { toast } from "@/lib/toast";
import { safeNext } from "@/components/ui/access";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, Input } from "@/components/ui/field";
import { revealFirstError } from "@/components/ui/form-feedback";
import { StickyAction } from "@/components/ui/mobile-frame";
import { Notice } from "@/components/ui/notice";
import { PhotoInput } from "@/components/ui/photo-input";
import { PageSkeleton } from "@/components/ui/skeleton";
import { TopBar } from "@/components/ui/top-bar";
import { cn } from "@/lib/utils";

const isCapability = (v: string | null): v is Capability => v === "request" || v === "run" || v === "sell";
const allows = (c: Capabilities, need: Capability) => (need === "run" ? c.canRun : need === "sell" ? c.canSell : c.canRequest);

/**
 * V1 ยืนยันตัวตน — คนใน มจธ.: อีเมล + บัตรนักศึกษา · คนนอก: Google/Facebook/เบอร์โทร + (เบอร์โทร OTP + บัตรประชาชน) (DEMO)
 * ?next= หน้าที่ผู้ใช้ค้างไว้ · ?need= สิทธิ์ที่หน้านั้นต้องใช้ → ยืนยันพอแล้วโชว์ "กลับไปทำต่อ"
 */
export function VerifyScreen() {
  const params = useSearchParams();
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
      <TopBar title="ยืนยันตัวตน" subtitle={me ? caps.badge : undefined} backHref={next ?? "/profile"} />
      <div className={cn("flex flex-col gap-5 px-4 pt-1", ready ? "pb-action" : "pb-10")}>
        <Card className="p-4">
          <p className="text-sm font-semibold">ตอนนี้บัญชีนี้ทำอะไรได้บ้าง</p>
          <ul className="mt-2 flex flex-col gap-1.5 text-sm">
            <Can ok label="ดูบริการฟรีแลนซ์ ผลงาน รีวิว และตลาด" />
            <Can ok={caps.canRequest} label={caps.isKmutt ? "จ้างฟรีแลนซ์ ฝากงานในมอ สั่งอาหาร" : "ทักแชทและจ้างฟรีแลนซ์"} />
            <Can ok={caps.canRun} label="รับงาน เปิดบริการฟรีแลนซ์ และเปิดร้าน" hint={caps.isKmutt ? undefined : "เฉพาะคน มจธ."} />
          </ul>
        </Card>

        <p className="-mb-2 text-sm font-semibold text-ink-muted">{current === "kmutt" ? "นักศึกษา / บุคลากร มจธ. ยืนยัน 2 ขั้น" : "บุคคลทั่วไป ยืนยัน 2 ขั้น"}</p>

        {current === "kmutt" ? <KmuttSteps account={me.account} /> : <ExternalSteps account={me.account} />}

        <p className="text-center text-xs text-ink-muted">
          DEMO: ไม่มีการส่งอีเมล/SMS จริง รหัสจะแสดงบนจอ · ห้ามใช้บัตรจริงตอนทดสอบ
        </p>
      </div>
      {ready && next ? (
        <StickyAction>
          <Button asChild size="lg" className="w-full">
            <Link href={next}>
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
        ส่ง{what}แล้ว ระบบกำลังตรวจอัตโนมัติ · เก็บเฉพาะผลการตรวจ <b>ไม่เก็บรูปบัตร</b> หลังตรวจเสร็จ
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
        <Input id="otp" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} className="text-center text-lg tracking-[0.4em]" />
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

/** ยืนยันเบอร์โทรด้วยรหัส OTP (บุคคลทั่วไปที่เข้าระบบด้วย Google/Facebook ยังไม่มีเบอร์) */
function PhoneOtp({ error }: { error?: string }) {
  const [phone, setPhone] = useState("");
  const [demoCode, setDemoCode] = useState<string | null>(null);
  const startPhone = useMutation(data.startPhoneOtp);
  const confirmPhone = useMutation(data.confirmPhoneOtp);
  if (demoCode)
    return (
      <div className="flex flex-col gap-2 rounded-xl bg-cream px-3 py-3">
        <p className="text-sm text-ink-soft">
          ส่งรหัสไปที่ <span className="font-semibold text-ink">{phone}</span> แล้ว{" "}
          <button type="button" className="font-semibold text-orange-700" onClick={() => setDemoCode(null)}>
            เปลี่ยนเบอร์
          </button>
        </p>
        <OtpBox
          demoCode={demoCode}
          pending={confirmPhone.pending}
          onConfirm={async (c) => {
            if ((await confirmPhone.mutate(c)).ok) toast("ยืนยันเบอร์โทรแล้ว", "success");
          }}
        />
      </div>
    );
  return (
    <Field label="เบอร์โทรศัพท์" htmlFor="verify-phone" error={error} hint="รับรหัส OTP ทาง SMS · ทีมใช้ติดต่อเมื่อมีปัญหาเท่านั้น ฟรีแลนซ์ไม่เห็นเบอร์นี้">
      <div className="flex gap-2">
        <Input
          id="verify-phone"
          inputMode="tel"
          autoComplete="tel"
          placeholder="08x-xxx-xxxx"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          aria-invalid={Boolean(error)}
        />
        <Button
          variant="secondary"
          className="shrink-0"
          loading={startPhone.pending}
          onClick={async () => {
            const res = await startPhone.mutate(phone);
            if (res.ok) setDemoCode(res.value);
          }}
        >
          ขอรหัส
        </Button>
      </div>
    </Field>
  );
}

function ExternalSteps({ account }: { account: Account }) {
  const [idNo, setIdNo] = useState("");
  const [card, setCard] = useState("");
  const [selfie, setSelfie] = useState("");
  const [consent, setConsent] = useState(false);
  const [tried, setTried] = useState(false);
  const link = useMutation(data.linkSocial);
  const submit = useMutation(data.submitIdCard);
  const linked = account.linked.google || account.linked.facebook || Boolean(account.linked.phone);
  const approved = account.idCard === "approved";
  // ตรวจทุกช่องพร้อมกัน แสดงตัวแดงครบทุกช่องจากบนลงล่าง (ไม่ใช่ทีละ toast)
  const errors = tried
    ? {
        linked: !linked ? "เชื่อมบัญชีในขั้นที่ 1 ก่อน" : undefined,
        phone: !account.linked.phone ? "ยืนยันเบอร์โทรด้วยรหัส OTP ก่อน" : undefined,
        idNo: !isThaiIdValid(idNo) ? (idNo ? "เลขบัตรประชาชนไม่ถูกต้อง ตรวจอีกครั้ง" : "ใส่เลขบัตรประชาชน 13 หลัก") : undefined,
        card: !card ? "แนบรูปบัตรประชาชน (ด้านหน้า)" : undefined,
        selfie: !selfie ? "แนบรูปถ่ายตัวเองคู่กับบัตร" : undefined,
        consent: !consent ? "ติ๊กยินยอมก่อนยืนยันตัวตน" : undefined,
      }
    : {};
  const valid = linked && Boolean(account.linked.phone) && isThaiIdValid(idNo) && Boolean(card) && Boolean(selfie) && consent;

  return (
    <div className="flex flex-col gap-3">
      <Step n={1} title="เชื่อมบัญชี" state={linked ? "done" : "todo"}>
        <p className="text-sm text-ink-muted">ใช้เข้าสู่ระบบครั้งต่อไป{approved ? "" : " · ขั้นนี้อย่างเดียวยังดูได้อย่างเดียว"}</p>
        <div className="flex flex-col gap-2">
          <SocialRow label="Google" done={account.linked.google} onClick={() => link.mutate("google")} />
          <SocialRow label="Facebook" done={account.linked.facebook} onClick={() => link.mutate("facebook")} />
          {account.linked.phone ? <PhoneDone phone={account.linked.phone} /> : null}
        </div>
        {errors.linked ? (
          <p role="alert" className="text-sm font-medium text-red-700">
            {errors.linked}
          </p>
        ) : null}
      </Step>

      <Step n={2} title="ยืนยันเบอร์โทร + บัตรประชาชน" state={approved ? "done" : account.idCard === "pending" ? "pending" : "todo"}>
        {approved ? (
          <p className="text-sm text-ink-soft">ทักแชทและจ้างฟรีแลนซ์ได้แล้ว · รับงานและเปิดร้านได้เฉพาะคน มจธ.</p>
        ) : account.idCard === "pending" ? (
          <PendingBox what="บัตรประชาชน" />
        ) : (
          <>
            <p className="text-sm text-ink-muted">เบอร์โทร (OTP) + บัตรประชาชน 13 หลัก + เซลฟี่คู่บัตร + ยินยอม PDPA · ระบบตรวจอัตโนมัติ ข้อมูลถูกต้องผ่านทันที</p>
            {account.linked.phone ? <PhoneDone phone={account.linked.phone} /> : <PhoneOtp error={errors.phone} />}
            <Notice tone="info" title="ข้อมูลส่วนบุคคล">
              ใช้ตรวจว่าเป็นบุคคลจริงเท่านั้น หลังตรวจเสร็จระบบลบรูปบัตรและรูปถ่าย เก็บไว้เพียงผลการยืนยัน
            </Notice>
            <Field label="เลขบัตรประชาชน 13 หลัก" htmlFor="idno" error={errors.idNo} hint="DEMO: ใช้เลขตัวอย่าง 1234567890121">
              <Input id="idno" inputMode="numeric" maxLength={13} value={idNo} onChange={(e) => setIdNo(e.target.value.replace(/\D/g, ""))} aria-invalid={Boolean(errors.idNo)} />
            </Field>
            <PhotoInput id="id-card" label="รูปบัตรประชาชน (ด้านหน้า)" value={card} onChange={setCard} error={errors.card} />
            <PhotoInput id="selfie" label="รูปถ่ายตัวเองคู่กับบัตร" value={selfie} onChange={setSelfie} error={errors.selfie} />
            <div className="flex flex-col gap-1">
              <label htmlFor="pdpa" className="flex items-start gap-3 text-sm text-ink-soft">
                <Checkbox id="pdpa" checked={consent} onCheckedChange={(v) => setConsent(v === true)} aria-invalid={Boolean(errors.consent) || undefined} className="mt-0.5" />
                <span>ยินยอมให้ตรวจข้อมูลบัตรและเทียบใบหน้า เพื่อยืนยันตัวตนตาม พ.ร.บ.คุ้มครองข้อมูลส่วนบุคคล</span>
              </label>
              {errors.consent ? (
                <p role="alert" className="pl-9 text-sm font-medium text-red-700">
                  {errors.consent}
                </p>
              ) : null}
            </div>
            <Button
              loading={submit.pending}
              onClick={async () => {
                setTried(true);
                if (!valid) return revealFirstError();
                if ((await submit.mutate(idNo, card, selfie, consent)).ok) toast("ยืนยันตัวตนสำเร็จ", "success");
              }}
            >
              <ShieldCheck aria-hidden />
              ยืนยันตัวตน
            </Button>
          </>
        )}
      </Step>
    </div>
  );
}

function PhoneDone({ phone }: { phone: string }) {
  return (
    <p className="flex items-center gap-2 rounded-xl border border-grass-500 bg-grass-100 px-3 py-2.5 text-sm">
      <Phone className="size-4" aria-hidden /> เบอร์ {phone} ยืนยันแล้ว <Check className="ml-auto size-4 text-grass-700" aria-hidden />
    </p>
  );
}

function SocialRow({ label, done, onClick }: { label: string; done: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={done ? undefined : onClick}
      className={cn(
        "press flex items-center gap-3 rounded-xl border px-3 py-2.5 text-left text-sm font-medium",
        done ? "border-grass-500 bg-grass-100" : "border-line-strong bg-white",
      )}
    >
      <span className="grid size-7 place-items-center rounded-full bg-cream-deep text-xs font-bold">{label.charAt(0)}</span>
      <span className="flex-1">{done ? `เชื่อม ${label} แล้ว` : `ดำเนินการต่อด้วย ${label}`}</span>
      {done ? <Check className="size-4 text-grass-700" aria-hidden /> : <CircleDashed className="size-4 text-ink-muted" aria-hidden />}
    </button>
  );
}
