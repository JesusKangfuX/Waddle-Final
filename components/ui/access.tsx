"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { Bike, Lock, ShieldCheck, ShoppingBag } from "lucide-react";
import { data, useMutation, useQuery } from "@/lib/data";
import { capabilitiesOf, CAPABILITY_TEXT, type Capability } from "@/lib/identity";
import { Goose } from "@/components/goose/goose";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { TopBar } from "@/components/ui/top-bar";
import { cn } from "@/lib/utils";

/** สิทธิ์ของผู้ใช้ปัจจุบัน (ตามการยืนยันตัวตน) */
export function useCapabilities() {
  const { data: me } = useQuery("me", () => data.getMe());
  return { me, caps: capabilitiesOf(me), ready: Boolean(me) };
}

/** แผ่นอธิบายเมื่อยังทำสิ่งนั้นไม่ได้ + ปุ่มไปยืนยันตัวตน */
export function GateSheet({ need, open, onOpenChange }: { need: Capability; open: boolean; onOpenChange: (v: boolean) => void }) {
  const { caps } = useCapabilities();
  const text = CAPABILITY_TEXT[need];
  const canFix = need === "request" || caps.isKmutt;
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent>
        <div className="flex flex-col items-center gap-2 pb-2 text-center">
          <Goose state="serious" size={96} decorative />
          <SheetTitle className="pr-0">{text.title}</SheetTitle>
          <SheetDescription>{text.body(caps)}</SheetDescription>
          <p className="mt-1 rounded-full bg-cream-deep px-3 py-1 text-xs text-ink-soft">สถานะตอนนี้: {caps.badge}</p>
          <div className="mt-3 flex w-full flex-col gap-2">
            {canFix ? (
              <Button asChild size="lg">
                <Link href="/verify" onClick={() => onOpenChange(false)}>
                  <ShieldCheck aria-hidden />
                  ยืนยันตัวตน
                </Link>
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

/**
 * สลับโหมด "ฝากงาน | รับงาน" — อยู่ตำแหน่งเดียวกันทุกหน้าหลัก
 * โหมดดูจากหน้าที่อยู่ (/ant = รับงาน) ไม่ต้องจำสถานะ · กดรับงานโดยไม่มีสิทธิ์ → อธิบายเหตุผล
 */
export function ModeSwitch({ className, size = "md" }: { className?: string; size?: "md" | "lg" }) {
  const pathname = usePathname();
  const router = useRouter();
  const { caps } = useCapabilities();
  const setRole = useMutation(data.setRole);
  const { data: session } = useQuery("session", () => data.getSession());
  const [gate, setGate] = useState(false);
  // หน้าแรกสองฝั่งดูจาก URL · หน้าอื่น (เช่น "ฉัน") ดูจากโหมดที่ใช้อยู่จริง
  const runner = pathname.startsWith("/ant") || (pathname !== "/" && session?.role === "ant");

  const go = async (to: "user" | "ant") => {
    if (to === "ant" && !caps.canRun) {
      setGate(true);
      return;
    }
    await setRole.mutate(to);
    router.push(to === "ant" ? "/ant" : "/");
  };

  const opts = [
    { key: "user" as const, label: "ฝากงาน", icon: ShoppingBag, on: !runner, color: "text-orange-600" },
    { key: "ant" as const, label: "รับงาน", icon: Bike, on: runner, color: "text-grass-700" },
  ];
  // นอกหน้าแรกสองฝั่ง ต้องรู้โหมดจริงก่อน — ไม่งั้นแวบแรกจะโชว์ "ฝากงาน" ผิด ๆ ทั้งที่อยู่โหมดรับงาน
  const known = pathname === "/" || pathname.startsWith("/ant") || session !== undefined;
  if (!known) {
    return <div aria-hidden className={cn("rounded-full bg-cream-deep", size === "lg" ? "h-14 w-full" : "h-11 w-[196px]", className)} />;
  }
  return (
    <>
      <div role="radiogroup" aria-label="สลับโหมด" className={cn("inline-flex rounded-full bg-cream-deep p-1", size === "lg" && "w-full", className)}>
        {opts.map((o) => (
          <button
            key={o.key}
            type="button"
            role="radio"
            aria-checked={o.on}
            onClick={() => (o.on ? undefined : go(o.key))}
            className={cn(
              "press flex items-center justify-center gap-1.5 rounded-full font-semibold transition-colors",
              size === "lg" ? "h-12 flex-1 text-base" : "h-9 px-3.5 text-sm",
              o.on ? "bg-white text-ink shadow-pop-sm" : "text-ink-muted hover:text-ink",
            )}
          >
            <o.icon className={cn("size-4", o.on && o.color)} aria-hidden />
            {o.label}
            {o.key === "ant" && !caps.canRun ? <Lock className="size-3.5 text-ink-muted" aria-label="ต้องยืนยันตัวตน" /> : null}
          </button>
        ))}
      </div>
      <GateSheet need="run" open={gate} onOpenChange={setGate} />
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
  { prefix: "/activities/new", need: "request" },
  { prefix: "/lost-found/new", need: "request" },
  { prefix: "/ant", need: "run" },
  { prefix: "/shop", need: "sell" },
];

/** กันหน้าที่ต้องมีสิทธิ์: แสดงคำอธิบาย + ปุ่มยืนยันตัวตนแทนเนื้อหา */
export function RouteGate({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { caps, ready } = useCapabilities();
  const rule = ROUTE_RULES.find((r) => pathname === r.prefix || pathname.startsWith(r.prefix + "/"));
  if (!rule || !ready) return <>{children}</>;
  const allowed = rule.need === "request" ? caps.canRequest : rule.need === "run" ? caps.canRun : caps.canSell;
  if (allowed) return <>{children}</>;
  const text = CAPABILITY_TEXT[rule.need];
  const canFix = rule.need === "request" || caps.isKmutt;
  return (
    <>
      <TopBar title={text.title} backHref="/" />
      <div className="flex flex-col items-center gap-2 px-6 pb-10 pt-6 text-center">
        <Goose state="serious" size={130} decorative />
        <h2 className="text-lg font-semibold">{text.title}</h2>
        <p className="max-w-[32ch] text-sm text-ink-muted">{text.body(caps)}</p>
        <p className="mt-1 rounded-full bg-cream-deep px-3 py-1 text-xs text-ink-soft">สถานะตอนนี้: {caps.badge}</p>
        <div className="mt-4 flex w-full max-w-xs flex-col gap-2">
          {canFix ? (
            <Button asChild size="lg">
              <Link href="/verify">
                <ShieldCheck aria-hidden />
                ยืนยันตัวตน
              </Link>
            </Button>
          ) : null}
          <Button variant="secondary" onClick={() => router.push("/")}>
            กลับไปดูต่อ
          </Button>
        </div>
      </div>
    </>
  );
}
