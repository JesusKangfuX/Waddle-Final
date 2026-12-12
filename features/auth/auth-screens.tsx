"use client";

import { INTRO_KEY, IntroSlides } from "@/features/auth/intro-slides";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Check, ChevronRight, Clock3, Eye, EyeOff, GraduationCap, Mail, ShieldCheck } from "lucide-react";
import { ArtTile } from "@/components/ui/task-art";
import { data, useMutation, useQuery } from "@/lib/data";
import { capabilitiesOf, KMUTT_EMAIL, KMUTT_STUDENT_EMAIL, loginMethodLabel } from "@/lib/identity";
import { PASSWORD_RULE, passwordProblem } from "@/lib/auth-rules";
import { safeNext } from "@/components/ui/access";
import { toast } from "@/lib/toast";
import { WaddleLogo } from "@/components/ui/logo";
import { LanguageToggle } from "@/components/ui/language-toggle";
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
import { dataSourceMode } from "@/lib/supabase/env";

/** หมายเหตุท้ายหน้าเข้าสู่ระบบ: บอกตามจริงว่าข้อมูลอยู่ที่ไหน (mock = ในเครื่อง · supabase = ฐานข้อมูลของโครงงาน) · D-125 */
const DATA_NOTE = dataSourceMode() === "supabase" ? "DEMO · โครงงานรายวิชา ไม่มีการเก็บเงินจริง · ข้อมูลเก็บในฐานข้อมูลของโครงงาน" : "DEMO · โครงงานรายวิชา ไม่มีการเก็บเงินจริง ไม่ส่งข้อมูลออกนอกเครื่อง";

const POINTS = [
  { emoji: "💼", title: "จ้างฟรีแลนซ์นักศึกษา มจธ.", body: "ทำเว็บ ออกแบบ ถ่ายรูป ติว — ดูผลงานก่อนจ้าง" },
  { emoji: "🛵", title: "ฝากงานด่วนในมอ", body: "ฝากซื้อ ส่งของ ปริ้นงาน · ตั้งค่าหิ้วเอง คนแรกที่กดรับได้งาน" },
  { emoji: "🛡️", title: "จ่ายผ่านแอป ปลอดภัย", body: "ระบบถือเงินไว้จนได้ของหรืออนุมัติงาน (DEMO)" },
];

/**
 * หลังเข้าสู่ระบบ → หน้าตั้งค่าบัญชี โดยจำ ?next= (หน้าที่ผู้ใช้ค้างไว้ก่อนถูกชวนเข้าสู่ระบบ) ต่อไปด้วย
 * อ่านจาก URL ตอนกด จึงไม่ต้องห่อหน้าเข้าสู่ระบบด้วย Suspense
 */
/** จำว่าบัญชีไหนผ่านหน้าตั้งค่าบัญชีแล้ว (ต่อเครื่อง) */
const ONBOARDED_KEY = "waddle-onboarded";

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
    <div className="flex min-h-dvh flex-col px-5 pb-[calc(24px+env(safe-area-inset-bottom))] pt-4">
      <LanguageToggle className="mb-4 self-end" />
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
    { need: "รหัสนักศึกษา 11 หลัก + รูปบัตรนักศึกษา (เดโม: เช็กรูปแบบรหัสแล้วอนุมัติทันที ยังไม่ได้ตรวจกับทะเบียนจริง)", unlocks: "รับงาน เปิดบริการฟรีแลนซ์ เปิดร้าน", later: true },
  ],
  external: [
    {
      need: "สมัครด้วยอีเมล + รหัสผ่าน หรือบัญชี Google",
      unlocks: "ใช้ได้ทันที: ทักแชทและจ้างฟรีแลนซ์ ไม่ต้องส่งเอกสาร (รับงานไม่ได้ — สำหรับนักศึกษา มจธ. เท่านั้น)",
    },
  ],
};

/**
 * W2 เข้าสู่ระบบ / สมัคร — เลือกก่อนว่าเป็นใคร แล้วบอกให้ชัดว่าต้องยืนยันด้วยอะไร
 * นักศึกษา/บุคลากร มจธ.: อีเมลมหาวิทยาลัย → รหัส 6 หลัก (เดโมแสดงรหัสบนจอ)
 * บุคคลทั่วไป: อีเมล + รหัสผ่าน หรือ Google (D-122)
 * เสร็จแล้วไปหน้าตั้งค่าบัญชี (/onboarding)
 */
export function LoginScreen() {
  const [who, setWho] = useState<Who>("kmutt");
  // ผลจาก Google ที่ไม่สำเร็จ (/auth/callback ส่งกลับมาเป็น ?error=) → แจ้งเป็น toast
  useEffect(() => {
    const code = new URLSearchParams(window.location.search).get("error");
    if (code) toast(code === "oauth_denied" ? "ยกเลิกการเข้าสู่ระบบด้วย Google" : "เข้าสู่ระบบด้วย Google ไม่สำเร็จ ลองอีกครั้ง", "error");
  }, []);
  return (
    <div className="flex min-h-dvh flex-col px-5 pb-8 pt-4">
      <LanguageToggle className="mb-2 self-end" />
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
          <ShieldCheck className="size-4 text-grass-700" aria-hidden /> {who === "kmutt" ? "ต้องยืนยันตัวตนด้วยอะไรบ้าง" : "สมัครอย่างไร"}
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
        <p className="mt-3 text-xs text-ink-muted">{DATA_NOTE}</p>
      </div>
    </div>
  );
}

type ExtMode = "signin" | "signup";

/** บุคคลทั่วไป: สมัคร/เข้าสู่ระบบด้วยอีเมล + รหัสผ่าน หรือ Google (D-122) */
function ExternalLogin() {
  const router = useRouter();
  const [mode, setMode] = useState<ExtMode>("signup");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [ack, setAck] = useState(false);
  const [tried, setTried] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const signUp = useMutation(data.signUpWithPassword);
  const signIn = useMutation(data.signInWithPassword);
  const google = useMutation(data.signInWithGoogle);
  const demo = useMutation(data.demoSignInAs);
  const signup = mode === "signup";
  const busy = signUp.pending || signIn.pending || google.pending || demo.pending;

  const errors = tried
    ? {
        name: signup && !name.trim() ? "ใส่ชื่อที่ใช้แสดง" : undefined,
        email: !EXT_EMAIL.test(email.trim()) ? (email ? "อีเมลไม่ถูกต้อง" : "ใส่อีเมล") : signup && KMUTT_EMAIL.test(email.trim()) ? KMUTT_SIGNUP : undefined,
        password: !password ? "ใส่รหัสผ่าน" : signup ? (passwordProblem(password) ?? undefined) : undefined,
        ack: !ack ? ACK_ERROR : undefined,
      }
    : {};
  const invalid = Object.values(errors).some(Boolean);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTried(true);
    setError(null);
    const bad = (signup && !name.trim()) || !EXT_EMAIL.test(email.trim()) || (signup && KMUTT_EMAIL.test(email.trim())) || !password || (signup && passwordProblem(password)) || !ack;
    if (bad) return;
    const res = signup ? await signUp.mutate(email, password, name) : await signIn.mutate(email, password);
    if (res.ok) router.replace(onboardingHref());
    else setError(res.error);
  };

  // Google ไม่ต้องกรอกช่องใดหรือติ๊กกล่อง — กดแล้วไปหน้า Google เลย (การกดถือว่ายอมรับกฎ ตามข้อความใต้ปุ่ม)
  const withGoogle = async () => {
    setTried(false);
    setError(null);
    const next = onboardingHref();
    const res = await google.mutate(next);
    if (!res.ok) setError(res.error);
    else if (!res.value) router.replace(next); // เดโม: เข้าเสร็จในหน้าเดิม (ของจริงเบราว์เซอร์กำลังไปหน้า Google)
  };

  return (
    <div className="mt-4 flex flex-col gap-4 rounded-[26px] bg-white p-5 shadow-soft">
      <div role="tablist" aria-label="สมัครหรือเข้าสู่ระบบ" className="grid grid-cols-2 gap-1 rounded-2xl bg-cream-deep p-1">
        {(["signup", "signin"] as const).map((m) => (
          <button
            key={m}
            type="button"
            role="tab"
            aria-selected={mode === m}
            onClick={() => {
              setMode(m);
              setTried(false);
              setError(null);
            }}
            className={cn(
              "press rounded-xl py-2 text-sm font-semibold outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30",
              mode === m ? "bg-white text-ink shadow-soft" : "text-ink-muted",
            )}
          >
            {m === "signup" ? "สมัครสมาชิก" : "เข้าสู่ระบบ"}
          </button>
        ))}
      </div>

      <div className="flex flex-col gap-1.5">
        <Button variant="secondary" size="lg" loading={google.pending} disabled={busy && !google.pending} onClick={withGoogle}>
          <GoogleMark /> ดำเนินการต่อด้วย Google
        </Button>
        <p className="text-center text-xs text-ink-muted">
          การดำเนินการต่อถือว่ายอมรับ{" "}
          <Link href="/safety" className="font-semibold text-orange-700 underline underline-offset-2">
            กฎความปลอดภัย
          </Link>
          {" และ "}
          <Link href="/privacy" className="font-semibold text-orange-700 underline underline-offset-2">
            นโยบายความเป็นส่วนตัว
          </Link>
        </p>
      </div>

      <div className="flex items-center gap-3 text-xs text-ink-muted">
        <span className="h-px flex-1 bg-line" aria-hidden /> หรือใช้อีเมล <span className="h-px flex-1 bg-line" aria-hidden />
      </div>

      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        {signup ? (
          <Field label="ชื่อที่ใช้แสดง" htmlFor="ext-name" error={errors.name}>
            <Input id="ext-name" autoComplete="name" maxLength={40} value={name} onChange={(e) => setName(e.target.value)} aria-invalid={Boolean(errors.name)} />
          </Field>
        ) : null}
        <Field label="อีเมล" htmlFor="ext-email" error={errors.email}>
          <Input
            id="ext-email"
            type="email"
            inputMode="email"
            autoComplete="email"
            autoCapitalize="none"
            spellCheck={false}
            placeholder="name@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            aria-invalid={Boolean(errors.email)}
          />
        </Field>
        <Field label="รหัสผ่าน" htmlFor="ext-password" error={errors.password} hint={signup ? PASSWORD_RULE : undefined}>
          <div className="relative">
            <Input
              id="ext-password"
              type={show ? "text" : "password"}
              autoComplete={signup ? "new-password" : "current-password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              aria-invalid={Boolean(errors.password)}
              className="pr-12"
            />
            <button
              type="button"
              onClick={() => setShow((v) => !v)}
              aria-label={show ? "ซ่อนรหัสผ่าน" : "แสดงรหัสผ่าน"}
              aria-pressed={show}
              className="absolute right-1.5 top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-xl text-ink-muted outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30"
            >
              {show ? <EyeOff className="size-5" aria-hidden /> : <Eye className="size-5" aria-hidden />}
            </button>
          </div>
        </Field>

        <div className="flex flex-col gap-1">
          <label htmlFor="login-ack-ext" className="flex items-start gap-3 text-sm text-ink-soft">
            <Checkbox id="login-ack-ext" checked={ack} onCheckedChange={(v) => setAck(v === true)} aria-invalid={Boolean(errors.ack) || undefined} className="mt-0.5" />
            <span>ฉันยอมรับกฎความปลอดภัย และจะไม่จ้างทำการบ้าน รายงาน หรือโปรเจกต์ส่งอาจารย์</span>
          </label>
          <Link href="/safety" className="ml-9 w-fit text-sm font-semibold text-orange-700 underline underline-offset-2">
            อ่านกฎทั้งหมด
          </Link>
          {errors.ack ? (
            <p role="alert" className="pl-9 text-sm font-medium text-red-700">
              {errors.ack}
            </p>
          ) : null}
        </div>

        {error && !invalid ? (
          <p role="alert" className="text-sm font-medium text-red-700">
            {error}
          </p>
        ) : null}

        <Button type="submit" size="lg" className="w-full" loading={signUp.pending || signIn.pending} disabled={busy && !(signUp.pending || signIn.pending)}>
          <Mail aria-hidden /> {signup ? "สมัครสมาชิก" : "เข้าสู่ระบบ"}
        </Button>
      </form>

      <p className="text-xs text-ink-muted">
        {signup ? "มีบัญชีแล้ว? " : "ยังไม่มีบัญชี? "}
        <button
          type="button"
          className="font-semibold text-orange-700 underline underline-offset-2"
          onClick={() => {
            setMode(signup ? "signin" : "signup");
            setTried(false);
            setError(null);
          }}
        >
          {signup ? "เข้าสู่ระบบ" : "สมัครสมาชิก"}
        </button>
      </p>
      <button
        type="button"
        disabled={busy}
        onClick={async () => {
          if ((await demo.mutate("external", "google")).ok) router.replace(onboardingHref());
        }}
        className="w-fit text-xs font-semibold text-ink-muted underline underline-offset-2"
      >
        DEMO: เข้าเป็นบุคคลทั่วไปตัวอย่าง
      </button>
    </div>
  );
}

/** โลโก้ G ของ Google (สี่สีตามแนวทางปุ่ม Sign in with Google) */
function GoogleMark() {
  return (
    <svg viewBox="0 0 48 48" className="size-5" aria-hidden>
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}

const EXT_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const KMUTT_SIGNUP = "อีเมล มจธ. ให้เลือก “นักศึกษา / บุคลากร มจธ.” ด้านบน";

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
  const confirmCode = async (value: string) => {
    const r = await confirm.mutate(clean, value);
    if (r.ok) router.replace(onboardingHref());
  };
  const verify = async (e: React.FormEvent) => {
    e.preventDefault();
    await confirmCode(code);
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
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={() => {
              // กรอกแล้วเข้าสู่ระบบให้เลย ไม่ต้องกดซ้ำอีกปุ่ม (D-126)
              setCode(demoCode);
              void confirmCode(demoCode);
            }}
            loading={confirm.pending}
          >
            กรอกและเข้าสู่ระบบ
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

/**
 * ตั้งชื่อเล่น (B-120): บัญชีใหม่ยังไม่มีชื่อ หรือชื่อเป็นส่วนหน้าของอีเมล (อีเมล มจธ. = ชื่อ.นามสกุล)
 * → ให้ตั้งชื่อที่แสดงก่อน ไม่ให้ชื่อจริง+นามสกุล/อีเมลโผล่ให้คนอื่นเห็น
 */
function needsNickname(name: string, email?: string) {
  const local = (email ?? "").split("@")[0]?.toLowerCase();
  return name === "ผู้ใช้ใหม่" || Boolean(local && name.toLowerCase() === local);
}

function NicknameCard() {
  const save = useMutation(data.setMyName);
  const [name, setName] = useState("");
  const [tried, setTried] = useState(false);
  const bad = name.trim().length < 2 || name.trim().length > 30;
  return (
    <Card className="flex flex-col gap-3 border-orange-200 p-4">
      <h2 className="font-semibold">ตั้งชื่อที่แสดง</h2>
      <p className="text-sm text-ink-soft">ชื่อนี้ขึ้นบนงาน แชท และรีวิวให้คนอื่นเห็น · ใช้ชื่อเล่นได้ ไม่ต้องใช้ชื่อจริง-นามสกุล</p>
      <form
        className="flex flex-col gap-3"
        onSubmit={async (e) => {
          e.preventDefault();
          setTried(true);
          if (bad) return;
          if ((await save.mutate(name.trim())).ok) toast("ตั้งชื่อแล้ว", "success");
        }}
      >
        <Field label="ชื่อเล่น" htmlFor="ob-nick" error={tried && bad ? "ชื่อที่แสดง 2–30 ตัวอักษร" : undefined}>
          <Input id="ob-nick" maxLength={30} autoComplete="nickname" value={name} onChange={(e) => setName(e.target.value)} aria-invalid={(tried && bad) || undefined} />
        </Field>
        <Button type="submit" disabled={save.pending}>
          บันทึกชื่อ
        </Button>
      </form>
    </Card>
  );
}

export function OnboardingScreen() {
  const router = useRouter();
  // หน้าที่ผู้ใช้ค้างไว้ก่อนเข้าสู่ระบบ (เช่น หน้าบริการที่กดทักแชท) — "ไว้ทีหลัง/เริ่มใช้งาน" พากลับไปที่นั่น
  const next = safeNext(useSearchParams().get("next"));
  const { data: me } = useQuery("me", () => data.getMe());
  // ผู้ใช้ใหม่: แนะนำแอป 3 หน้า (สั่ง / รับงาน / ขาย) แล้วเลือกโหมดเริ่มต้น — ดูครั้งเดียวต่อเครื่อง
  const [intro, setIntro] = useState(() => typeof window !== "undefined" && !localStorage.getItem(INTRO_KEY));
  // บัญชีนี้เคยกด "เริ่มใช้งาน" บนเครื่องนี้แล้ว → ล็อกอินครั้งต่อไปข้ามหน้านี้ไปเลย (เดิมเจอทุกครั้งที่ล็อกอิน · D-126)
  // ใส่อีเมลด้วย: โหมดข้อมูลจำลองทุกบัญชีใช้ id เดียวกัน (ME_ID)
  const doneKey = me?.id ? `${ONBOARDED_KEY}:${me.id}:${me.account.email ?? ""}` : null;
  const skip = Boolean(doneKey && !intro && typeof window !== "undefined" && localStorage.getItem(doneKey));
  useEffect(() => {
    if (skip) router.replace(next);
  }, [skip, next, router]);
  const finish = () => {
    if (doneKey) localStorage.setItem(doneKey, "1");
    router.replace(next);
  };
  if (!me || skip) return <PageSkeleton />;
  if (intro)
    return (
      <IntroSlides
        kmutt={me.account.type === "kmutt"}
        onDone={(role) => {
          localStorage.setItem(INTRO_KEY, "1");
          setIntro(false);
          void data.setRole(role);
        }}
      />
    );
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
          label: loginMethodLabel(a),
          detail: a.email && !a.linked.google ? `${a.email} · ใช้เข้าสู่ระบบครั้งต่อไป` : "ใช้เข้าสู่ระบบครั้งต่อไป",
          state: "done",
          need: true,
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

        {needsNickname(me.name, a.email) ? <NicknameCard /> : null}

        <Card className="flex flex-col gap-3 p-4">
          <h2 className="font-semibold">{kmutt ? "การยืนยันตัวตน" : "บัญชีที่ใช้เข้าสู่ระบบ"}</h2>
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
        <Button size="lg" variant={left ? "secondary" : "primary"} onClick={finish}>
          {left ? (next === "/" ? "ไว้ทีหลัง ไปหน้าแรก" : "ไว้ทีหลัง กลับไปหน้าที่ดูอยู่") : next === "/" ? "เริ่มใช้งาน" : "เริ่มใช้งาน · กลับไปหน้าที่ดูอยู่"}
          <ChevronRight aria-hidden />
        </Button>
      </div>
    </>
  );
}
