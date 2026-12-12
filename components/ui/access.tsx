"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { Bike, BriefcaseBusiness, Lock, LogIn, ShieldCheck, Store } from "lucide-react";
import type { Role } from "@/lib/data/types";
import { data, useMutation, useQuery } from "@/lib/data";
import { capabilitiesOf, capabilityTitle, CAPABILITY_TEXT, GUEST_CAPS, type Capability } from "@/lib/identity";
import { Goose } from "@/components/goose/goose";
import { Button } from "@/components/ui/button";
import { ArtTile } from "@/components/ui/task-art";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { TopBar } from "@/components/ui/top-bar";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";

/**
 * สิทธิ์ของผู้ใช้ปัจจุบัน (ตามการยืนยันตัวตน) · ยังไม่เข้าสู่ระบบ = guest (me เป็น undefined)
 * known = รู้แล้วว่าเข้าสู่ระบบหรือยัง — ส่วนที่ต่างกันตามประเภทผู้ใช้ควรรอ known ก่อน (กันหน้าจอกระพริบเป็นของอีกแบบ)
 */
export function useCapabilities() {
  const { data: me } = useQuery("me", () => data.getMe());
  const { data: session } = useQuery("session", () => data.getSession());
  const known = Boolean(session && me);
  const guest = session ? !session.loggedIn : false;
  return { me: guest || !session ? undefined : me, caps: guest || !session ? GUEST_CAPS : capabilitiesOf(me), ready: known, known, guest };
}

/** หน้าที่ดูได้โดยไม่ต้องเข้าสู่ระบบ (SOS ต้องเปิดได้เสมอ) */
const PUBLIC_EXACT = ["/", "/freelance", "/market", "/safety", "/sos", "/food", "/search"];
const PUBLIC_PREFIX = ["/freelance/", "/users/", "/food/"];
export function isPublicPath(pathname: string) {
  if (pathname === "/market/new" || pathname === "/freelance/post") return false;
  return PUBLIC_EXACT.includes(pathname) || PUBLIC_PREFIX.some((p) => pathname.startsWith(p)) || /^\/market\/[^/]+$/.test(pathname);
}

/* ---------------- ?next= : พากลับไปหน้าที่ค้างไว้หลังเข้าสู่ระบบ/ยืนยันตัวตน ---------------- */

/** next ที่ปลอดภัย: ต้องเป็น path ในแอป (กันพาออกนอกเว็บ) และไม่ใช่หน้าเข้าสู่ระบบเอง */
export function safeNext(raw: string | null | undefined, fallback = "/") {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//") || raw.startsWith("/\\")) return fallback;
  if (/^\/(login|welcome|onboarding)(\/|\?|$)/.test(raw)) return fallback;
  return raw;
}

/**
 * /login หรือ /verify พร้อม next = หน้าที่อยู่ตอนนี้ (อ่านตอนกด จึงได้ ?query ด้วย)
 * need = สิทธิ์ที่หน้านั้นต้องใช้ → หน้า /verify รู้ว่ายืนยันพอแล้วหรือยัง แล้วโชว์ "กลับไปทำต่อ"
 */
export function withNext(target: string, here?: string, need?: Capability) {
  const at = here ?? (typeof window === "undefined" ? "/" : window.location.pathname + window.location.search);
  const next = safeNext(at, "");
  const params = new URLSearchParams();
  if (next && next !== "/") params.set("next", next);
  if (need && target === "/verify") params.set("need", need);
  const qs = params.toString();
  return qs ? `${target}?${qs}` : target;
}

/** ลิงก์ไป /login หรือ /verify ที่จำหน้าปัจจุบันไว้ (href ตอนเรนเดอร์ใช้ pathname · ตอนกดใช้ URL เต็ม) */
function NextLink({ to, need, onGo, onClick, ...props }: Omit<React.ComponentProps<typeof Link>, "href"> & { to: "/login" | "/verify"; need?: Capability; onGo?: () => void }) {
  const pathname = usePathname();
  const router = useRouter();
  return (
    <Link
      {...props}
      href={withNext(to, pathname, need)}
      onClick={(e) => {
        onClick?.(e);
        if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
        e.preventDefault();
        onGo?.();
        router.push(withNext(to, undefined, need));
      }}
    />
  );
}

/** แผ่นชวนเข้าสู่ระบบ (ผู้ใช้ที่ยังไม่เข้าสู่ระบบ กดทักแชท/จ้าง/ฝากงาน) */
function LoginSheetBody({ onClose }: { onClose: () => void }) {
  return (
    <div className="flex flex-col items-center gap-2 pb-2 text-center">
      <Goose state="wave" size={96} decorative />
      <SheetTitle className="pr-0">เข้าสู่ระบบก่อนนะ</SheetTitle>
      <SheetDescription>ดูบริการ ผลงาน และรีวิวได้ทุกหน้า แต่จะทักแชท จ้าง หรือฝากงาน ต้องเข้าสู่ระบบก่อน · เสร็จแล้วพากลับมาหน้านี้</SheetDescription>
      <div className="mt-3 flex w-full flex-col gap-2">
        <Button asChild size="lg">
          <NextLink to="/login" onGo={onClose}>
            <LogIn aria-hidden />
            เข้าสู่ระบบ / สมัครสมาชิก
          </NextLink>
        </Button>
        <Button variant="ghost" onClick={onClose}>
          ดูต่อก่อน
        </Button>
      </div>
    </div>
  );
}

/** แผ่นอธิบายเมื่อยังทำสิ่งนั้นไม่ได้ + ปุ่มไปยืนยันตัวตน */
export function GateSheet({ need, open, onOpenChange }: { need: Capability; open: boolean; onOpenChange: (v: boolean) => void }) {
  const { caps, guest } = useCapabilities();
  const text = CAPABILITY_TEXT[need];
  const canFix = need === "request" || caps.isKmutt;
  if (guest)
    return (
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent>
          <LoginSheetBody onClose={() => onOpenChange(false)} />
        </SheetContent>
      </Sheet>
    );
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent>
        <div className="flex flex-col items-center gap-2 pb-2 text-center">
          <Goose state="serious" size={96} decorative />
          <SheetTitle className="pr-0">{capabilityTitle(need, caps)}</SheetTitle>
          <SheetDescription>{text.body(caps)}</SheetDescription>
          <p className="mt-1 rounded-full bg-cream-deep px-3 py-1 text-xs text-ink-soft">สถานะตอนนี้: {caps.badge}</p>
          <div className="mt-3 flex w-full flex-col gap-2">
            {canFix ? (
              <Button asChild size="lg">
                <NextLink to="/verify" need={need} onGo={() => onOpenChange(false)}>
                  <ShieldCheck aria-hidden />
                  {caps.pending ? "ดูสถานะการยืนยัน" : "ยืนยันตัวตน"}
                </NextLink>
              </Button>
            ) : null}
            <Button variant="ghost" onClick={() => onOpenChange(false)}>
              ไว้ทีหลัง
            </Button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}

/** อยู่โหมดรับงานไหม (session.role) — นอกหน้า /ant ใช้กันกดรับงาน/เสนอราคาตอนอยู่โหมดจ้าง/ฝากงาน (D-055) */
export function useRunnerMode() {
  const { data: session } = useQuery("session", () => data.getSession());
  return session?.role === "ant";
}

/**
 * อยู่โหมดจ้าง/ฝากงาน → บอกว่าทำสิ่งนี้ได้ในโหมดรับงาน (ไม่มีปุ่มสลับ: เปลี่ยนโหมดได้ที่ ตั้งค่า ที่เดียว · D-059)
 * ใช้เฉพาะหน้าที่ทั้งหน้าเป็นงานของผู้ให้บริการ (เช่น ลงขายของ) — บอร์ดงาน/หน้าโพสต์ไม่แสดง
 */
export function RunnerModeNotice({ what = "รับงานหรือเสนอราคา", className }: { what?: string; className?: string }) {
  return (
    <div className={cn("flex items-center gap-3 rounded-2xl bg-cream-deep p-3", className)}>
      <ArtTile emoji="🛵" className="size-10 rounded-xl bg-white" artClassName="size-7" />
      <p className="min-w-0 flex-1 text-sm text-ink-soft">
        <b className="block text-ink">{what}ได้ในโหมดรับงาน</b>
        เปลี่ยนโหมดได้ที่{" "}
        <Link href="/settings" className="font-semibold text-orange-700 underline underline-offset-2">
          ฉัน › ตั้งค่า
        </Link>
      </p>
    </div>
  );
}

/**
 * สลับโหมด "จ้าง/ฝากงาน | รับงาน" — อยู่ที่หน้า ตั้งค่า ที่เดียว (เฉพาะคน มจธ. · D-059)
 * กดแล้วสลับทันที (เดิมถามยืนยันทุกครั้ง · D-126) · โหมดดูจากหน้าที่อยู่ (/ant = รับงาน, / = ฝากงาน) หน้าอื่นดูจาก session.role
 * กดรับงานโดยไม่มีสิทธิ์ → อธิบายเหตุผล (ไม่ต้องยืนยัน เพราะสลับไม่ได้อยู่แล้ว)
 */
export function ModeSwitch({ className, size = "md" }: { className?: string; size?: "md" | "lg" }) {
  const pathname = usePathname();
  const router = useRouter();
  const { caps } = useCapabilities();
  const { data: session } = useQuery("session", () => data.getSession());
  const setRole = useMutation(data.setRole);
  const [gate, setGate] = useState(false);
  const [gateSell, setGateSell] = useState(false);
  const mode: Role = pathname.startsWith("/ant") ? "ant" : pathname.startsWith("/shop") ? "shop" : pathname === "/" ? "user" : (session?.role ?? "user");

  const ask = (to: Role) => {
    if (to === "ant" && !caps.canRun) {
      setGate(true);
      return;
    }
    if (to === "shop" && !caps.canSell) {
      setGateSell(true);
      return;
    }
    // สลับทันที ไม่ถามยืนยัน (เปลี่ยนกลับได้ทันทีที่ปุ่มเดิม · toast บอกผล · D-126)
    void go(to);
  };
  const go = async (to: Role) => {
    if (!(await setRole.mutate(to)).ok) return false;
    toast(to === "ant" ? "เปลี่ยนเป็นโหมดรับงานแล้ว" : to === "shop" ? "เปลี่ยนเป็นโหมดร้านค้าแล้ว" : "เปลี่ยนเป็นโหมดจ้าง/ฝากงานแล้ว", "success");
    router.push(to === "ant" ? "/ant" : to === "shop" ? "/shop/manage" : "/");
  };

  const opts = [
    { key: "user" as const, label: "จ้าง/ฝากงาน", icon: BriefcaseBusiness, on: mode === "user", color: "text-orange-600" },
    { key: "ant" as const, label: "รับงาน", icon: Bike, on: mode === "ant", color: "text-grass-700" },
    { key: "shop" as const, label: "ร้านค้า", icon: Store, on: mode === "shop", color: "text-sky-700" },
  ];
  return (
    <>
      <div role="radiogroup" aria-label="สลับโหมด" data-i18n-ctx="mode" className={cn("inline-flex rounded-full bg-cream-deep p-1", size === "lg" && "w-full", className)}>
        {opts.map((o) => (
          <button
            key={o.key}
            type="button"
            role="radio"
            aria-checked={o.on}
            onClick={() => (o.on ? undefined : ask(o.key))}
            className={cn(
              "press flex items-center justify-center gap-1.5 rounded-full font-semibold transition-colors",
              size === "lg" ? "h-12 flex-1 text-[15px]" : "h-9 px-3 text-sm",
              o.on ? "bg-white text-ink shadow-pop-sm" : "text-ink-muted hover:text-ink",
            )}
          >
            <o.icon className={cn("size-4", o.on && o.color)} aria-hidden />
            {o.label}
            {(o.key === "ant" && !caps.canRun) || (o.key === "shop" && !caps.canSell) ? <Lock className="size-3.5 text-ink-muted" aria-label="ต้องยืนยันตัวตน" /> : null}
          </button>
        ))}
      </div>
      <GateSheet need="run" open={gate} onOpenChange={setGate} />
      <GateSheet need="sell" open={gateSell} onOpenChange={setGateSell} />
    </>
  );
}

const ROUTE_RULES: { prefix: string; need: Capability }[] = [
  { prefix: "/request/new", need: "request" },
  { prefix: "/cart", need: "request" },
  { prefix: "/checkout", need: "request" },
  { prefix: "/parcel", need: "request" },
  { prefix: "/gift", need: "request" },
  { prefix: "/laundry", need: "request" },
  { prefix: "/library", need: "request" },
  { prefix: "/market/new", need: "request" },
  { prefix: "/freelance/post", need: "request" },
  { prefix: "/activities/new", need: "request" },
  { prefix: "/lost-found/new", need: "request" },
  { prefix: "/ant", need: "run" },
  { prefix: "/shop", need: "sell" },
];

/** งานในมอ/ตลาดนักศึกษา = เฉพาะบัญชี มจธ. (บุคคลทั่วไปจ้างฟรีแลนซ์ได้อย่างเดียว) · /request/new หน้าเลือกเปิดได้ ฟอร์มกันในหน้าเอง */
const CAMPUS_ONLY = ["/parcel", "/gift", "/laundry", "/library", "/cart", "/campus", "/market/new"];
const matches = (pathname: string, prefix: string) => pathname === prefix || pathname.startsWith(prefix + "/");

/** หน้าแจ้ง "งานในมอใช้ได้เฉพาะคน มจธ." สำหรับบุคคลทั่วไป พร้อมทางไปจ้างฟรีแลนซ์ */
export function CampusOnly() {
  const router = useRouter();
  return (
    <>
      <TopBar title="เฉพาะคน มจธ." backHref="/" />
      <div className="flex flex-col items-center gap-2 px-6 pb-10 pt-6 text-center">
        <Goose state="serious" size={130} decorative />
        <h2 className="text-lg font-semibold">งานในมอใช้ได้เฉพาะคน มจธ.</h2>
        <p className="max-w-[32ch] text-sm text-ink-muted">ฝากงานในมอ สั่งอาหาร และซื้อขายในตลาดนักศึกษา ใช้ได้เฉพาะนักศึกษา/บุคลากร มจธ. · บุคคลทั่วไปจ้างฟรีแลนซ์นักศึกษา มจธ. ได้ทุกหมวด</p>
        <div className="mt-4 flex w-full max-w-xs flex-col gap-2">
          <Button asChild size="lg">
            <Link href="/freelance">
              <BriefcaseBusiness aria-hidden />
              จ้างฟรีแลนซ์แทน
            </Link>
          </Button>
          <Button variant="secondary" onClick={() => (window.history.length > 1 ? router.back() : router.push("/"))}>
            กลับไปดูต่อ
          </Button>
        </div>
      </div>
    </>
  );
}

/**
 * หน้าของโหมดรับงาน (B-42): โหมดจ้าง/ฝากงานเปิดไม่ได้ · โหมดร้านค้าเปิดได้เฉพาะหน้าออเดอร์ (/ant/jobs/…)
 * บริการฟรีแลนซ์ของฉัน (/ant/services) เปิดได้ทุกโหมด
 */
function runnerPageBlocked(pathname: string, role: Role) {
  if (role === "ant" || pathname.startsWith("/ant/services")) return false;
  const runnerPage = pathname === "/ant" || ["/ant/board", "/ant/leads", "/ant/jobs", "/ant/wallet"].some((p) => matches(pathname, p));
  if (!runnerPage) return false;
  return role === "user" || !pathname.startsWith("/ant/jobs");
}

function ModeMismatch() {
  const router = useRouter();
  const { caps } = useCapabilities();
  const setRole = useMutation(data.setRole);
  return (
    <>
      <TopBar title="หน้านี้อยู่ในโหมดรับงาน" backHref="/" />
      <div className="flex flex-col items-center gap-2 px-6 pb-10 pt-6 text-center">
        <Goose state="idle" size={130} decorative />
        <h2 className="text-lg font-semibold">หน้านี้อยู่ในโหมดรับงาน</h2>
        <p className="max-w-[32ch] text-sm text-ink-muted">ตอนนี้คุณอยู่โหมดอื่น · สลับเป็นโหมดรับงานก่อนจึงเปิดหน้านี้ได้</p>
        <div className="mt-4 flex w-full max-w-xs flex-col gap-2">
          {caps.canRun ? (
            <Button
              size="lg"
              disabled={setRole.pending}
              onClick={async () => {
                if ((await setRole.mutate("ant")).ok) toast("เปลี่ยนเป็นโหมดรับงานแล้ว", "success");
              }}
            >
              <Bike aria-hidden />
              สลับเป็นโหมดรับงาน
            </Button>
          ) : null}
          <Button variant="secondary" onClick={() => router.push("/")}>
            กลับหน้าแรก
          </Button>
        </div>
      </div>
    </>
  );
}

/** กันหน้าที่ต้องมีสิทธิ์: แสดงคำอธิบาย + ปุ่มยืนยันตัวตนแทนเนื้อหา */
export function RouteGate({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { caps, ready, guest } = useCapabilities();
  const { data: session } = useQuery("session", () => data.getSession());
  if (ready && guest && !isPublicPath(pathname))
    return (
      <>
        <TopBar title="เข้าสู่ระบบก่อน" backHref="/" />
        <div className="flex flex-col items-center gap-2 px-6 pb-10 pt-6 text-center">
          <Goose state="wave" size={130} decorative />
          <h2 className="text-lg font-semibold">หน้านี้ต้องเข้าสู่ระบบ</h2>
          <p className="max-w-[32ch] text-sm text-ink-muted">ยังไม่เข้าสู่ระบบก็ดูฟรีแลนซ์ ผลงาน รีวิว และตลาดนักศึกษาได้ · แชท งานของฉัน และการจ้าง ต้องเข้าสู่ระบบ</p>
          <div className="mt-4 flex w-full max-w-xs flex-col gap-2">
            <Button asChild size="lg">
              <NextLink to="/login">
                <LogIn aria-hidden />
                เข้าสู่ระบบ / สมัครสมาชิก
              </NextLink>
            </Button>
            <Button variant="secondary" onClick={() => (window.history.length > 1 ? router.back() : router.push("/"))}>
              กลับไปดูต่อ
            </Button>
          </div>
        </div>
      </>
    );
  if (ready && !guest && !caps.isKmutt && CAMPUS_ONLY.some((p) => matches(pathname, p))) return <CampusOnly />;
  if (ready && !guest && session?.loggedIn && runnerPageBlocked(pathname, session.role)) return <ModeMismatch />;
  const rule = ROUTE_RULES.find((r) => matches(pathname, r.prefix));
  if (!rule || !ready) return <>{children}</>;
  const allowed = rule.need === "request" ? caps.canRequest : rule.need === "run" ? caps.canRun : caps.canSell;
  if (allowed) return <>{children}</>;
  const text = CAPABILITY_TEXT[rule.need];
  const title = capabilityTitle(rule.need, caps);
  const canFix = rule.need === "request" || caps.isKmutt;
  return (
    <>
      <TopBar title={title} backHref="/" />
      <div className="flex flex-col items-center gap-2 px-6 pb-10 pt-6 text-center">
        <Goose state="serious" size={130} decorative />
        <h2 className="text-lg font-semibold">{title}</h2>
        <p className="max-w-[32ch] text-sm text-ink-muted">{text.body(caps)}</p>
        <p className="mt-1 rounded-full bg-cream-deep px-3 py-1 text-xs text-ink-soft">สถานะตอนนี้: {caps.badge}</p>
        <div className="mt-4 flex w-full max-w-xs flex-col gap-2">
          {canFix ? (
            <Button asChild size="lg">
              <NextLink to="/verify" need={rule.need}>
                <ShieldCheck aria-hidden />
                {caps.pending ? "ดูสถานะการยืนยัน" : "ยืนยันตัวตน"}
              </NextLink>
            </Button>
          ) : null}
          <Button variant="secondary" onClick={() => (window.history.length > 1 ? router.back() : router.push("/"))}>
            กลับไปดูต่อ
          </Button>
        </div>
      </div>
    </>
  );
}
