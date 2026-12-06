"use client";

import { useState } from "react";
import { Check, CircleDashed, Clock3, Mail, Phone, ShieldCheck, X } from "lucide-react";
import { data, useMutation, useQuery, type Account } from "@/lib/data";
import { capabilitiesOf } from "@/lib/identity";
import { toast } from "@/lib/toast";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, Input } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";
import { PhotoInput } from "@/components/ui/photo-input";
import { PageSkeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { TopBar } from "@/components/ui/top-bar";
import { cn } from "@/lib/utils";

/** V1 ยืนยันตัวตน — คนใน มจธ.: อีเมล + บัตรนักศึกษา · คนนอก: Google/Facebook/เบอร์โทร + บัตรประชาชน (DEMO) */
export function VerifyScreen() {
  const { data: me, loading } = useQuery("me", () => data.getMe());
  const [path, setPath] = useState<"kmutt" | "external" | null>(null);
  if (loading && !me) return <PageSkeleton />;
  if (!me) return null;
  const caps = capabilitiesOf(me);
  const current = path ?? me.account.type;

  return (
    <>
      <TopBar title="ยืนยันตัวตน" subtitle={caps.badge} backHref="/profile" />
      <div className="flex flex-col gap-5 px-4 pb-10 pt-1">
        <Card className="p-4">
          <p className="text-sm font-semibold">ตอนนี้บัญชีนี้ทำอะไรได้บ้าง</p>
          <ul className="mt-2 flex flex-col gap-1.5 text-sm">
            <Can ok label="ดูร้าน บอร์ดคำขอ และตลาด" />
            <Can ok={caps.canRequest} label="ฝากงาน สั่งอาหาร ซื้อของ" />
            <Can ok={caps.canRun} label="รับงาน (เป็นมด) และเปิดร้าน" hint={caps.isKmutt ? undefined : "เฉพาะคน มจธ."} />
          </ul>
        </Card>

        <Tabs value={current} onValueChange={(v) => setPath(v as "kmutt" | "external")}>
          <TabsList>
            <TabsTrigger value="kmutt">คนใน มจธ.</TabsTrigger>
            <TabsTrigger value="external">บุคคลทั่วไป</TabsTrigger>
          </TabsList>
        </Tabs>

        {current === "kmutt" ? <KmuttSteps account={me.account} /> : <ExternalSteps account={me.account} />}

        <p className="text-center text-xs text-ink-muted">
          DEMO: ไม่มีการส่งอีเมล/SMS จริง รหัสจะแสดงบนจอ · ห้ามใช้บัตรจริงตอนทดสอบ
        </p>
      </div>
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
        ส่ง{what}แล้ว แอดมินจะตรวจภายใน 1 วันทำการ · ระบบเก็บเฉพาะผลการตรวจ <b>ไม่เก็บรูปบัตร</b> หลังตรวจเสร็จ
      </p>
      <Button
        size="sm"
        variant="secondary"
        loading={approve.pending}
        onClick={async () => {
          if ((await approve.mutate()).ok) toast("ยืนยันตัวตนสำเร็จ", "success");
        }}
      >
        DEMO: อนุมัติแทนแอดมิน
      </Button>
    </div>
  );
}

function OtpBox({ demoCode, onConfirm, pending }: { demoCode: string; onConfirm: (code: string) => void; pending: boolean }) {
  const [code, setCode] = useState("");
  return (
    <div className="flex flex-col gap-2">
      <Field label="รหัส 6 หลัก" htmlFor="otp" hint={`DEMO: รหัสคือ ${demoCode}`}>
        <Input id="otp" inputMode="numeric" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} className="text-center text-lg tracking-[0.4em]" />
      </Field>
      <Button onClick={() => onConfirm(code)} loading={pending} disabled={code.length !== 6}>
        ยืนยันรหัส
      </Button>
    </div>
  );
}

function KmuttSteps({ account }: { account: Account }) {
  const [email, setEmail] = useState(account.email ?? "");
  const [demoCode, setDemoCode] = useState<string | null>(null);
  const [studentId, setStudentId] = useState(account.studentId ?? "");
  const [photo, setPhoto] = useState("");
  const start = useMutation(data.startEmailOtp);
  const confirm = useMutation(data.confirmEmailOtp);
  const submit = useMutation(data.submitStudentCard);
  const emailDone = account.type === "kmutt" && account.emailVerified;

  return (
    <div className="flex flex-col gap-3">
      <Step n={1} title="ยืนยันอีเมล มจธ." state={emailDone ? "done" : "todo"}>
        {emailDone ? (
          <p className="flex items-center gap-2 text-sm text-ink-soft">
            <Mail className="size-4" aria-hidden /> {account.email}
          </p>
        ) : (
          <>
            <Field label="อีเมลมหาวิทยาลัย" htmlFor="kmutt-email" hint="ลงท้ายด้วย kmutt.ac.th เช่น ชื่อ.นามสกุล@mail.kmutt.ac.th">
              <Input id="kmutt-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name.surname@mail.kmutt.ac.th" />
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
          <p className="text-sm text-ink-soft">รหัสนักศึกษา {account.studentId} · รับงานและเปิดร้านได้แล้ว</p>
        ) : account.studentCard === "pending" ? (
          <PendingBox what="บัตรนักศึกษา" />
        ) : !emailDone ? (
          <p className="text-sm text-ink-muted">ยืนยันอีเมลก่อน แล้วค่อยส่งบัตรนักศึกษา</p>
        ) : (
          <>
            <Field label="รหัสนักศึกษา" htmlFor="sid" hint="ตัวเลข 11 หลัก ต้องตรงกับบัตร">
              <Input id="sid" inputMode="numeric" maxLength={11} value={studentId} onChange={(e) => setStudentId(e.target.value.replace(/\D/g, ""))} />
            </Field>
            <PhotoInput id="student-card" label="รูปบัตรนักศึกษา (ด้านหน้า)" value={photo} onChange={setPhoto} />
            <Button
              loading={submit.pending}
              onClick={async () => {
                if ((await submit.mutate(studentId, photo)).ok) toast("ส่งบัตรนักศึกษาแล้ว", "success");
              }}
            >
              ส่งตรวจ
            </Button>
          </>
        )}
      </Step>
    </div>
  );
}

function ExternalSteps({ account }: { account: Account }) {
  const [phone, setPhone] = useState("");
  const [demoCode, setDemoCode] = useState<string | null>(null);
  const [idNo, setIdNo] = useState("");
  const [card, setCard] = useState("");
  const [selfie, setSelfie] = useState("");
  const [consent, setConsent] = useState(false);
  const link = useMutation(data.linkSocial);
  const startPhone = useMutation(data.startPhoneOtp);
  const confirmPhone = useMutation(data.confirmPhoneOtp);
  const submit = useMutation(data.submitIdCard);
  const linked = account.linked.google || account.linked.facebook || Boolean(account.linked.phone);

  if (account.type === "kmutt" && account.emailVerified) {
    return <Notice tone="info" title="บัญชีนี้เป็นคน มจธ. แล้ว">ไม่ต้องยืนยันด้วยบัตรประชาชน</Notice>;
  }

  return (
    <div className="flex flex-col gap-3">
      <Step n={1} title="เชื่อมบัญชี" state={linked ? "done" : "todo"}>
        <p className="text-sm text-ink-muted">ใช้เข้าสู่ระบบครั้งต่อไป · ขั้นนี้อย่างเดียวยังดูได้อย่างเดียว</p>
        <div className="flex flex-col gap-2">
          <SocialRow label="Google" done={account.linked.google} onClick={() => link.mutate("google")} />
          <SocialRow label="Facebook" done={account.linked.facebook} onClick={() => link.mutate("facebook")} />
          {account.linked.phone ? (
            <p className="flex items-center gap-2 rounded-xl border border-grass-500 bg-grass-100 px-3 py-2.5 text-sm">
              <Phone className="size-4" aria-hidden /> เบอร์ {account.linked.phone} <Check className="ml-auto size-4 text-grass-700" aria-hidden />
            </p>
          ) : demoCode ? (
            <OtpBox
              demoCode={demoCode}
              pending={confirmPhone.pending}
              onConfirm={async (c) => {
                if ((await confirmPhone.mutate(c)).ok) toast("ยืนยันเบอร์โทรแล้ว", "success");
              }}
            />
          ) : (
            <div className="flex gap-2">
              <Input aria-label="เบอร์โทรศัพท์" inputMode="tel" placeholder="08x-xxx-xxxx" value={phone} onChange={(e) => setPhone(e.target.value)} />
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
          )}
        </div>
      </Step>

      <Step n={2} title="ยืนยันบัตรประชาชน" state={account.idCard === "approved" ? "done" : account.idCard === "pending" ? "pending" : "todo"}>
        {account.idCard === "approved" ? (
          <p className="text-sm text-ink-soft">ฝากงานและสั่งของได้แล้ว · รับงานและเปิดร้านได้เฉพาะคน มจธ.</p>
        ) : account.idCard === "pending" ? (
          <PendingBox what="บัตรประชาชน" />
        ) : (
          <>
            <Notice tone="info" title="ข้อมูลส่วนบุคคล">
              ใช้ตรวจว่าเป็นบุคคลจริงเท่านั้น หลังตรวจเสร็จระบบลบรูปบัตรและรูปถ่าย เก็บไว้เพียงผลการยืนยัน
            </Notice>
            <Field label="เลขบัตรประชาชน 13 หลัก" htmlFor="idno" hint="DEMO: ใช้เลขตัวอย่าง 1234567890121">
              <Input id="idno" inputMode="numeric" maxLength={13} value={idNo} onChange={(e) => setIdNo(e.target.value.replace(/\D/g, ""))} />
            </Field>
            <PhotoInput id="id-card" label="รูปบัตรประชาชน (ด้านหน้า)" value={card} onChange={setCard} />
            <PhotoInput id="selfie" label="รูปถ่ายตัวเองคู่กับบัตร" value={selfie} onChange={setSelfie} />
            <label htmlFor="pdpa" className="flex items-start gap-3 text-sm text-ink-soft">
              <Checkbox id="pdpa" checked={consent} onCheckedChange={(v) => setConsent(v === true)} className="mt-0.5" />
              <span>ยินยอมให้ตรวจข้อมูลบัตรและเทียบใบหน้า เพื่อยืนยันตัวตนตาม พ.ร.บ.คุ้มครองข้อมูลส่วนบุคคล</span>
            </label>
            <Button
              disabled={!linked}
              loading={submit.pending}
              onClick={async () => {
                if ((await submit.mutate(idNo, card, selfie, consent)).ok) toast("ส่งบัตรประชาชนแล้ว", "success");
              }}
            >
              <ShieldCheck aria-hidden />
              ส่งตรวจ
            </Button>
            {!linked ? <p className="text-center text-xs text-ink-muted">เชื่อมบัญชีในขั้นที่ 1 ก่อน</p> : null}
          </>
        )}
      </Step>
    </div>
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
