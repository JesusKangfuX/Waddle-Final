"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Check, ChevronRight, Clock3, Eye, GraduationCap, Mail, Phone, ShieldCheck } from "lucide-react";
import { ArtTile } from "@/components/ui/task-art";
import { data, useMutation, useQuery } from "@/lib/data";
import { capabilitiesOf, KMUTT_STUDENT_EMAIL } from "@/lib/identity";
import { safeNext } from "@/components/ui/access";
import { WaddleLogo } from "@/components/ui/logo";
import { OutsiderNote } from "@/components/ui/outsider-note";
import { Goose } from "@/components/goose/goose";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, Input } from "@/components/ui/field";
import { Checkbox } from "@/components/ui/checkbox";
import { PageSkeleton } from "@/components/ui/skeleton";
import { TopBar } from "@/components/ui/top-bar";
import { cn } from "@/lib/utils";

const POINTS = [
  { emoji: "💼", title: "จ้างฟรีแลนซ์นักศึกษา มจธ.", body: "ทำเว็บ ออกแบบ ถ่ายรูป ติว — ดูผลงานก่อนจ้าง" },
  { emoji: "🛵", title: "ฝากงานด่วนในมอ", body: "ฝากซื้อ ส่งของ ปริ้นงาน · คนรับงานเสนอราคามาให้เลือก" },
  { emoji: "🛡️", title: "จ่ายผ่านแอป ปลอดภัย", body: "ระบบถือเงินไว้จนได้ของหรืออนุมัติงาน (DEMO)" },
];

/**
 * หลังเข้าสู่ระบบ → หน้าตั้งค่าบัญชี โดยจำ ?next= (หน้าที่ผู้ใช้ค้างไว้ก่อนถูกชวนเข้าสู่ระบบ) ต่อไปด้วย
 * อ่านจาก URL ตอนกด จึงไม่ต้องห่อหน้าเข้าสู่ระบบด้วย Suspense
 */
function onboardingHref() {
  const next = safeNext(new URLSearchParams(window.location.search).get("next"), "");
  return next && next !== "/" ? `/onboarding?next=${encodeURIComponent(next)}` : "/onboarding";
}

/** ดูก่อนโดยไม่เข้าสู่ระบบ: ออกจากบัญชีที่ค้างอยู่ (ถ้ามี) แล้วไปหน้าแรกแบบผู้เยี่ยมชม */
function GuestLink({ className, children }: { className?: string; children: React.ReactNode }) {
  const router = useRouter();
  return (
    <Link
      href="/"
      className={className}
      onClick={async (e) => {
        e.preventDefault();
        await data.logout();
        router.push("/");
      }}
    >
      {children}
    </Link>
  );
}

/** W1 ต้อนรับ — เข้าสู่ระบบ หรือดูฟรีแลนซ์ก่อนโดยไม่ต้องเข้าสู่ระบบ */
export function WelcomeScreen() {
  return (
    <div className="flex min-h-dvh flex-col px-5 pb-[calc(24px+env(safe-area-inset-bottom))] pt-10">
      <p className="mx-auto w-fit rounded-full bg-white px-3 py-1 text-xs font-medium text-ink-muted shadow-pop-sm">มจธ. บางมด · โครงงานรายวิชา</p>
      <div className="relative mx-auto mt-4">
        <span aria-hidden className="absolute inset-x-8 bottom-4 top-12 rounded-full bg-orange-50" />
        <Goose state="wave" size={200} withAnt className="relative" label="ห่านน้อยกับมดน้อยคู่หูโบกปีกทักทาย" />
      </div>
      <h1 className="mt-2 flex justify-center">
        <WaddleLogo size="lg" />
      </h1>
      <p className="mt-2 text-center text-ink-muted">ฟรีแลนซ์และผู้ช่วยในมอ — คนรับงานทุกคนเป็นนักศึกษา มจธ. ที่ยืนยันตัวตนแล้ว</p>
      <ul className="mt-6 flex flex-col gap-2">
        {POINTS.map((p) => (
          <li key={p.title} className="flex items-center gap-3 rounded-2xl border border-ink/5 bg-white p-3 shadow-soft">
            <ArtTile emoji={p.emoji} className="size-10 rounded-xl bg-orange-50" artClassName="size-7" />
            <span>
              <span className="block font-semibold">{p.title}</span>
              <span className="text-sm text-ink-muted">{p.body}</span>
            </span>
          </li>
        ))}
      </ul>
      <OutsiderNote className="mt-3" />
      <div className="mt-auto flex flex-col gap-2 pt-6">
        <Button asChild size="lg" className="w-full">
          <Link href="/login">เข้าสู่ระบบ / สมัครสมาชิก</Link>
        </Button>
        <Button asChild variant="ghost" className="w-full">
          <GuestLink>ดูฟรีแลนซ์ก่อน (ไม่ต้องเข้าสู่ระบบ)</GuestLink>
        </Button>
      </div>
    </div>
  );
}

type Who = "kmutt" | "external";

const WHO: Record<Who, { title: string; body: string; emoji: string }> = {
  kmutt: { title: "นักศึกษา / บุคลากร มจธ.", body: "จ้างฟรีแลนซ์ ฝากงานในมอ และรับงานหารายได้", emoji: "🎓" },
  external: { title: "บุคคลทั่วไป", body: "จ้างฟรีแลนซ์นักศึกษา มจธ. (รับงานไม่ได้)", emoji: "🙂" },
};

/** สิ่งที่ต้องใช้ยืนยันตัวตน แยกตามประเภทผู้ใช้ — แสดงก่อนเข้าสู่ระบบให้รู้ล่วงหน้า */
const REQUIREMENTS: Record<Who, { need: string; unlocks: string; later?: boolean }[]> = {
  kmutt: [
    { need: "อีเมล @mail.kmutt.ac.th + รหัส 6 หลักทางอีเมล", unlocks: "ใช้ได้ทันที: จ้างฟรีแลนซ์ ฝากงานในมอ ซื้อของในตลาด" },
    { need: "รหัสนักศึกษา 11 หลัก + รูปบัตรนักศึกษา (ระบบตรวจอัตโนมัติ ผ่านทันที)", unlocks: "รับงาน เปิดบริการฟรีแลนซ์ เปิดร้าน", later: true },
  ],
  external: [
    { need: "บัญชี Google / Facebook หรือเบอร์โทรศัพท์", unlocks: "ใช้ได้ทันที: ดูบริการ ผลงาน และรีวิว" },
    {
      need: "เบอร์โทร (รหัส OTP) + บัตรประชาชน 13 หลัก + เซลฟี่คู่บัตร + ยินยอม PDPA (ระบบตรวจอัตโนมัติ ผ่านทันที)",
      unlocks: "ทักแชทและจ้างฟรีแลนซ์ (รับงานไม่ได้ — สำหรับนักศึกษา มจธ. เท่านั้น)",
      later: true,
    },
  ],
};

/**
 * W2 เข้าสู่ระบบ / สมัคร — เลือกก่อนว่าเป็นใคร แล้วบอกให้ชัดว่าต้องยืนยันด้วยอะไร
 * นักศึกษา/บุคลากร มจธ.: อีเมลมหาวิทยาลัย → รหัส 6 หลัก (เดโมแสดงรหัสบนจอ)
 * บุคคลทั่วไป: Google / Facebook / เบอร์โทร (DEMO)
 * เสร็จแล้วไปหน้าตั้งค่าบัญชี (/onboarding)
 */
export function LoginScreen() {
  const [who, setWho] = useState<Who>("kmutt");
  return (
    <div className="flex min-h-dvh flex-col px-5 pb-8 pt-8">
      <div className="flex items-end justify-between">
        <div>
          <WaddleLogo size="sm" className="mb-1" />
          <h1 className="text-2xl font-semibold leading-tight tracking-tight">เข้าสู่ระบบ / สมัคร</h1>
          <p className="mt-1 text-sm text-ink-muted">ครั้งแรกระบบสร้างบัญชีให้อัตโนมัติ</p>
        </div>
        <Goose state="idle" size={92} decorative />
      </div>

      <h2 className="mt-5 font-semibold text-ink">คุณคือ</h2>
      <div role="radiogroup" aria-label="ประเภทผู้ใช้" className="mt-2 grid grid-cols-2 gap-2">
        {(Object.keys(WHO) as Who[]).map((k) => {
          const w = WHO[k];
          const on = who === k;
          return (
            <button
              key={k}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => setWho(k)}
              className={cn(
                "press flex flex-col gap-1.5 rounded-[22px] border-2 bg-white p-3 text-left outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30",
                on ? "border-orange-500 bg-orange-50" : "border-transparent shadow-soft",
              )}
            >
              <ArtTile emoji={w.emoji} className={cn("size-9 rounded-xl", on ? "bg-white" : "bg-cream-deep")} artClassName="size-7" />
              <span className="text-sm font-semibold leading-snug text-ink">{w.title}</span>
              <span className="text-xs leading-snug text-ink-muted">{w.body}</span>
            </button>
          );
        })}
      </div>

      <section aria-labelledby="req-title" className="mt-4 rounded-[22px] bg-white p-4 shadow-soft">
        <h2 id="req-title" className="flex items-center gap-2 text-sm font-semibold text-ink">
          <ShieldCheck className="size-4 text-grass-700" aria-hidden /> ต้องยืนยันตัวตนด้วยอะไรบ้าง
        </h2>
        <ol className="mt-2 flex flex-col gap-2.5">
          {REQUIREMENTS[who].map((r, i) => (
            <li key={r.need} className="flex gap-2.5 text-sm">
              <span className="grid size-6 shrink-0 place-items-center rounded-full bg-orange-100 text-xs font-bold text-orange-700">{i + 1}</span>
              <span>
                <span className="block font-medium text-ink">{r.need}</span>
                <span className="block text-xs text-ink-muted">
                  → {r.unlocks}
                  {r.later ? " · ทำทีหลังได้" : ""}
                </span>
              </span>
            </li>
          ))}
        </ol>
      </section>

      {who === "kmutt" ? <KmuttLogin /> : <ExternalLogin />}

      <div className="mt-auto pt-6 text-center">
        <GuestLink className="inline-flex items-center gap-1 text-sm font-semibold text-orange-700">
          <Eye className="size-4" aria-hidden /> ยังไม่เข้าสู่ระบบ ขอดูฟรีแลนซ์ก่อน
        </GuestLink>
        <p className="mt-1 text-xs text-ink-muted">ดูได้: หน้าแรก บริการฟรีแลนซ์ ผลงาน รีวิว ตลาดนักศึกษา · แชทและการจ้างต้องเข้าสู่ระบบ</p>
        <p className="mt-3 text-xs text-ink-muted">DEMO · โครงงานรายวิชา ไม่มีการเก็บเงินจริง ไม่ส่งข้อมูลออกนอกเครื่อง</p>
      </div>
    </div>
  );
}

/** บุคคลทั่วไป: เข้าระบบด้วยบัญชีโซเชียล/เบอร์โทร (DEMO) */
function ExternalLogin() {
  const router = useRouter();
  const signIn = useMutation(data.demoSignInAs);
  const [ack, setAck] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const go = async (via: "google" | "facebook" | "phone") => {
    if (!ack) return setError(ACK_ERROR);
    setError(null);
    if ((await signIn.mutate("external", via)).ok) router.replace(onboardingHref());
  };
  return (
    <div className="mt-4 flex flex-col gap-3 rounded-[26px] bg-white p-5 shadow-soft">
      {/* ติ๊กยอมรับกฎก่อน แล้วค่อยเลือกช่องทาง (ปุ่มอยู่ใต้ช่องติ๊ก ไม่ต้องเลื่อนหา) */}
      <label htmlFor="login-ack-ext" className="flex items-start gap-3 text-sm text-ink-soft">
        <Checkbox
          id="login-ack-ext"
          checked={ack}
          onCheckedChange={(v) => {
            setAck(v === true);
            if (v === true) setError(null);
          }}
          aria-invalid={Boolean(error) || undefined}
          className="mt-0.5"
        />
        <span>ฉันยอมรับกฎความปลอดภัย และจะไม่จ้างทำการบ้าน รายงาน หรือโปรเจกต์ส่งอาจารย์</span>
      </label>
      <Link href="/safety" className="-mt-2 ml-9 w-fit text-sm font-semibold text-orange-700 underline underline-offset-2">
        อ่านกฎทั้งหมด
      </Link>
      {error ? (
        <p role="alert" className="text-sm font-medium text-red-700">
          {error}
        </p>
      ) : null}
      <Button variant="secondary" size="lg" loading={signIn.pending} onClick={() => go("google")}>
        <span aria-hidden className="text-lg font-bold text-sky-700">G</span> ดำเนินการต่อด้วย Google
      </Button>
      <Button variant="secondary" size="lg" loading={signIn.pending} onClick={() => go("facebook")}>
        <span aria-hidden className="text-lg font-bold text-sky-700">f</span> ดำเนินการต่อด้วย Facebook
      </Button>
      <Button variant="secondary" size="lg" loading={signIn.pending} onClick={() => go("phone")}>
        <Phone aria-hidden /> ใช้เบอร์โทรศัพท์
      </Button>
      <p className="text-xs text-ink-muted">DEMO: ยังไม่เชื่อมบัญชีจริง กดแล้วเข้าเป็นผู้ใช้ตัวอย่าง “บี”</p>
    </div>
  );
}

const EMAIL_ERROR = "ใช้อีเมลมหาวิทยาลัยที่ลงท้ายด้วย @mail.kmutt.ac.th";
const ACK_ERROR = "ยอมรับกฎก่อนเข้าสู่ระบบ";

/** นักศึกษา/บุคลากร มจธ.: อีเมลมหาวิทยาลัย → รหัส 6 หลัก */
function KmuttLogin() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [demoCode, setDemoCode] = useState<string | null>(null);
  const [ack, setAck] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const request = useMutation(data.requestLoginCode);
  const confirm = useMutation(data.confirmLoginCode);
  // รหัสว่าง ("") = ส่งรหัสทางอีเมลจริงแล้ว (โหมด Supabase) → ไปหน้ากรอกรหัสแต่ไม่แสดงรหัส
  const step = demoCode !== null ? "code" : "email";
  const clean = email.trim().toLowerCase();
  const emailError = error === EMAIL_ERROR;

  const sendCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!KMUTT_STUDENT_EMAIL.test(clean)) return setError(EMAIL_ERROR);
    if (!ack) return setError(ACK_ERROR);
    setError(null);
    const r = await request.mutate(clean);
    if (r.ok) setDemoCode(r.value);
  };
  const verify = async (e: React.FormEvent) => {
    e.preventDefault();
    const r = await confirm.mutate(clean, code);
    if (r.ok) router.replace(onboardingHref());
  };

  return step === "email" ? (
    <form onSubmit={sendCode} noValidate className="mt-4 flex flex-col gap-4 rounded-[26px] bg-white p-5 shadow-soft">
      <Field label="อีเมลมหาวิทยาลัย" htmlFor="login-email" hint="ต้องลงท้ายด้วย @mail.kmutt.ac.th · บัญชีเดโมที่มีข้อมูลตัวอย่าง: fah.example@mail.kmutt.ac.th">
        <div className="relative">
          <Mail className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-ink-muted" aria-hidden />
          <Input
            id="login-email"
            type="email"
            inputMode="email"
            autoComplete="email"
            autoCapitalize="none"
            spellCheck={false}
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              // แก้อีเมลแล้วไม่ต้องค้างตัวแดง (ตรวจใหม่ตอนกดส่งรหัส)
              if (emailError) setError(null);
            }}
            placeholder="ชื่อ.นามสกุล@mail.kmutt.ac.th"
            className="pl-12"
            aria-invalid={emailError || undefined}
          />
        </div>
      </Field>
      <label htmlFor="login-ack" className="flex items-start gap-3 text-sm text-ink-soft">
        <Checkbox
          id="login-ack"
          checked={ack}
          onCheckedChange={(v) => {
            setAck(v === true);
            if (v === true && error === ACK_ERROR) setError(null);
          }}
          aria-invalid={error === ACK_ERROR || undefined}
          className="mt-0.5"
        />
        <span>ฉันอ่านและยอมรับกฎความปลอดภัย รวมถึงห้ามสินค้าต้องห้ามและงานทุจริตการศึกษา</span>
      </label>
      <Link href="/safety" className="-mt-2 ml-9 w-fit text-sm font-semibold text-orange-700 underline underline-offset-2">
        อ่านกฎทั้งหมด
      </Link>
      {error ? (
        <p role="alert" className="text-sm font-medium text-red-700">
          {error}
        </p>
      ) : null}
      <Button type="submit" size="lg" className="w-full" loading={request.pending}>
        <GraduationCap aria-hidden /> ส่งรหัสเข้าอีเมล
      </Button>
    </form>
  ) : (
    <form onSubmit={verify} noValidate className="mt-4 flex flex-col gap-4 rounded-[26px] bg-white p-5 shadow-soft">
      <p className="text-sm text-ink-soft">
        ส่งรหัส 6 หลักไปที่ <span className="font-semibold text-ink">{clean}</span>
      </p>
      <Field label="รหัสยืนยัน 6 หลัก" htmlFor="login-code">
        <Input
          id="login-code"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
          placeholder="••••••"
          className="text-center text-xl font-semibold tracking-[0.4em]"
        />
      </Field>
      {demoCode ? (
        <div className="flex items-center gap-3 rounded-2xl bg-sun-100 p-3 text-sm text-ink-soft">
          <span className="min-w-0 flex-1">
            DEMO: ยังไม่ส่งอีเมลจริง รหัสคือ <span className="font-bold tracking-widest text-ink">{demoCode}</span>
          </span>
          <Button type="button" size="sm" variant="secondary" onClick={() => setCode(demoCode)}>
            กรอกให้
          </Button>
        </div>
      ) : (
        <p className="rounded-2xl bg-sun-100 p-3 text-sm text-ink-soft">เปิดอีเมลแล้วกรอกรหัส 6 หลัก · ไม่เจอให้ดูในโฟลเดอร์สแปม</p>
      )}
      <Button type="submit" size="lg" className="w-full" loading={confirm.pending} disabled={code.length !== 6}>
        เข้าสู่ระบบ
      </Button>
      <button
        type="button"
        className="text-sm font-semibold text-orange-700"
        onClick={() => {
          setDemoCode(null);
          setCode("");
        }}
      >
        เปลี่ยนอีเมล
      </button>
    </form>
  );
}

/* ================================================================== */
/* W3 ตั้งค่าบัญชีหลังเข้าสู่ระบบ: ยืนยันอะไรแล้ว / ยังขาดอะไร / ทำอะไรได้แล้ว   */
/* ================================================================== */

export function OnboardingScreen() {
  const router = useRouter();
  // หน้าที่ผู้ใช้ค้างไว้ก่อนเข้าสู่ระบบ (เช่น หน้าบริการที่กดทักแชท) — "ไว้ทีหลัง/เริ่มใช้งาน" พากลับไปที่นั่น
  const next = safeNext(useSearchParams().get("next"));
  const { data: me } = useQuery("me", () => data.getMe());
  if (!me) return <PageSkeleton />;
  const caps = capabilitiesOf(me);
  const a = me.account;
  const kmutt = a.type === "kmutt";
  const steps: { label: string; detail: string; state: "done" | "pending" | "todo"; need: boolean }[] = kmutt
    ? [
        { label: "อีเมล มจธ.", detail: a.email ?? "", state: a.emailVerified ? "done" : "todo", need: true },
        {
          label: "บัตรนักศึกษา",
          detail: "จำเป็นถ้าจะรับงาน เปิดบริการฟรีแลนซ์ หรือเปิดร้าน",
          state: a.studentCard === "approved" ? "done" : a.studentCard === "pending" ? "pending" : "todo",
          need: false,
        },
      ]
    : [
        {
          label: a.linked.google ? "บัญชี Google" : a.linked.facebook ? "บัญชี Facebook" : "เบอร์โทรศัพท์",
          detail: "ใช้เข้าสู่ระบบครั้งต่อไป",
          state: "done",
          need: true,
        },
        {
          label: "บัตรประชาชน + เซลฟี่",
          detail: `${a.linked.phone ? "" : "พร้อมยืนยันเบอร์โทร (OTP) · "}จำเป็นก่อนทักแชทหรือจ้างฟรีแลนซ์ (กันมิจฉาชีพ) · ระบบตรวจอัตโนมัติ ผ่านทันที`,
          state: a.idCard === "approved" ? "done" : a.idCard === "pending" ? "pending" : "todo",
          need: false,
        },
      ];
  const can = [
    { ok: true, label: "ดูบริการฟรีแลนซ์ ผลงาน รีวิว และตลาด" },
    { ok: caps.canRequest, label: kmutt ? "จ้างฟรีแลนซ์ และฝากงานในมอ" : "ทักแชทและจ้างฟรีแลนซ์" },
    { ok: caps.canRun, label: "รับงาน เปิดบริการฟรีแลนซ์ เปิดร้าน", hint: kmutt ? undefined : "เฉพาะนักศึกษา มจธ." },
  ];
  const left = steps.find((s) => s.state === "todo");

  return (
    <>
      <TopBar title="ตั้งค่าบัญชี" hideBack />
      <div className="flex flex-col gap-4 px-4 pb-10">
        <div className="flex items-center gap-3">
          <Goose state="wave" size={88} decorative />
          <div>
            <p className="text-xl font-semibold text-ink">ยินดีต้อนรับ {me.name}!</p>
            <Badge tone={kmutt ? "orange" : "sky"} className="mt-1">
              {kmutt ? "นักศึกษา / บุคลากร มจธ." : "บุคคลทั่วไป"}
            </Badge>
          </div>
        </div>

        <Card className="flex flex-col gap-3 p-4">
          <h2 className="font-semibold">การยืนยันตัวตน</h2>
          <ol className="flex flex-col gap-3">
            {steps.map((s, i) => (
              <li key={s.label} className="flex items-start gap-3">
                <span
                  className={cn(
                    "grid size-7 shrink-0 place-items-center rounded-full text-xs font-bold",
                    s.state === "done" ? "bg-grass-500 text-white" : s.state === "pending" ? "bg-sun-100 text-sun-700" : "bg-cream-deep text-ink-soft",
                  )}
                >
                  {s.state === "done" ? <Check className="size-4" strokeWidth={3} aria-hidden /> : s.state === "pending" ? <Clock3 className="size-4" aria-hidden /> : i + 1}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2 font-medium text-ink">
                    {s.label}
                    <Badge size="sm" tone={s.state === "done" ? "grass" : s.state === "pending" ? "sun" : "neutral"}>
                      {s.state === "done" ? "ผ่านแล้ว" : s.state === "pending" ? "รอตรวจ" : "ยังไม่ทำ"}
                    </Badge>
                  </span>
                  <span className="block text-sm text-ink-muted">{s.detail}</span>
                </span>
              </li>
            ))}
          </ol>
        </Card>

        <Card className="flex flex-col gap-2 p-4">
          <h2 className="font-semibold">ตอนนี้ทำอะไรได้บ้าง</h2>
          <ul className="flex flex-col gap-1.5 text-sm">
            {can.map((c) => (
              <li key={c.label} className="flex items-center gap-2">
                <span className={cn("grid size-5 place-items-center rounded-full", c.ok ? "bg-grass-100 text-grass-700" : "bg-cream-deep text-ink-muted")}>
                  {c.ok ? <Check className="size-3.5" strokeWidth={3} aria-hidden /> : "–"}
                </span>
                <span className={c.ok ? "text-ink" : "text-ink-muted"}>{c.label}</span>
                {c.hint ? <Badge size="sm">{c.hint}</Badge> : null}
              </li>
            ))}
          </ul>
        </Card>

        {left ? (
          <Button asChild size="lg">
            <Link href={next === "/" ? "/verify" : `/verify?next=${encodeURIComponent(next)}`}>
              <ShieldCheck aria-hidden /> ยืนยัน{left.label}ตอนนี้
            </Link>
          </Button>
        ) : null}
        <Button size="lg" variant={left ? "secondary" : "primary"} onClick={() => router.replace(next)}>
          {left ? (next === "/" ? "ไว้ทีหลัง ไปหน้าแรก" : "ไว้ทีหลัง กลับไปหน้าที่ดูอยู่") : next === "/" ? "เริ่มใช้งาน" : "เริ่มใช้งาน · กลับไปหน้าที่ดูอยู่"}
          <ChevronRight aria-hidden />
        </Button>
      </div>
    </>
  );
}
