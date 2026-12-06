"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  ArrowRight,
  Bell,
  BellRing,
  BookCopy,
  ChevronRight,
  Dumbbell,
  Eye,
  Gift,
  LayoutGrid,
  Package,
  PenLine,
  Printer,
  RotateCcw,
  ShieldCheck,
  ShoppingBag,
  ShoppingBasket,
  WashingMachine,
  type LucideIcon,
} from "lucide-react";
import { data, useQuery, type Task, type Tone } from "@/lib/data";
import { baht } from "@/lib/format";
import { serviceForTask, TONE_ICON, TONE_SOFT_BG } from "@/lib/services";
import { toast } from "@/lib/toast";
import { MyGoose, useMyGoose } from "@/components/goose/my-goose";
import { useCapabilities } from "@/components/ui/access";
import { Button } from "@/components/ui/button";
import { GooseFace } from "@/components/ui/avatar";
import { ItemArt } from "@/components/ui/item-art";
import { PickupPointPicker } from "@/components/ui/pickup-point-picker";
import { FoodArt } from "@/components/ui/thumb-art";
import { againHref, canRepeat, reorderFood } from "@/features/tasks/again";
import { useMyErrands, type Todo } from "@/features/tasks/my-errands";
import { cn } from "@/lib/utils";

type MenuItem = { label: string; href: string; icon: LucideIcon; tone: Tone };

/**
 * เมนูหน้าแรก (แบบ Grab): ปุ่มเดียว = ไปหน้าของเรื่องนั้นทันที
 * 2 บริการที่ใช้บ่อยสุดเป็นการ์ดใหญ่ · ที่เหลือ 8 ช่อง · "ทั้งหมด" = หน้ารวมทุกบริการ (/services)
 * สีพื้นเรียงไม่ให้ช่องติดกันซ้ำสี
 */
const MENU: MenuItem[] = [
  { label: "ฝากซื้อของ", href: "/request/new?category=buy", icon: ShoppingBasket, tone: "orange" },
  { label: "ปริ้นงาน", href: "/request/new?category=print", icon: Printer, tone: "sky" },
  { label: "ช่วยยกของ", href: "/request/new?category=carry", icon: Dumbbell, tone: "grass" },
  { label: "ซักผ้า", href: "/laundry", icon: WashingMachine, tone: "sun" },
  { label: "ขอยืมของ", href: "/request/new?category=borrow", icon: BookCopy, tone: "red" },
  { label: "ตลาด", href: "/market", icon: ShoppingBag, tone: "orange" },
  { label: "ฝากของให้เพื่อน", href: "/gift", icon: Gift, tone: "sky" },
  { label: "ทั้งหมด", href: "/services", icon: LayoutGrid, tone: "ink" },
];

/**
 * H1 หน้าแรก = เมนูฝากงาน (core feature อย่างเดียว ไม่มีตลาด/โปสเตอร์ปน)
 * มุมซ้ายบน = งานที่รอคุณ (ถ้ามี) · ทักทาย + ส่งที่ + ห่าน → แถบ "ฝากอะไรดี?" → การ์ดใหญ่ 2 ใบ → เมนู 8 ช่อง
 * → ฝากซ้ำ (คนใหม่ = วิธีใช้ 3 ขั้น) → ห่านอีกกี่งานกลายร่าง → กติกาสั้น ๆ
 * สวิตช์ ฝากงาน/รับงาน อยู่ในหน้า "ฉัน" ที่เดียว (คนนอกรับงานไม่ได้อยู่แล้ว)
 */
export function HomeScreen() {
  const { data: me } = useQuery("me", () => data.getMe());
  const { data: cart } = useQuery("cart", () => data.getCart());
  const { data: points } = useQuery("pickup-points", () => data.listPickupPoints());
  const { data: notes } = useQuery("notifications", () => data.listNotifications());
  const { active, todos } = useMyErrands();
  const goose = useMyGoose("user");
  const { caps } = useCapabilities();
  const unread = notes?.filter((n) => !n.read).length ?? 0;

  return (
    <div className="flex flex-col gap-5 pb-6">
      {/* หัวหน้า: พื้นส้มอ่อนไล่ลงครีม ให้หน้าดูมีชีวิตแต่ไม่รก */}
      <header className="relative flex flex-col gap-4 bg-linear-to-b from-orange-100 to-cream px-4 pb-1 pt-4">
        <div className="flex min-h-11 items-center gap-2">
          <TaskPill todos={todos} activeCount={active.length} />
          <span className="flex-1" />
          <Link
            href="/notifications"
            aria-label={`แจ้งเตือน${unread ? ` ${unread} รายการใหม่` : ""}`}
            className="press relative grid size-11 place-items-center rounded-2xl bg-white text-ink shadow-soft"
          >
            <Bell className="size-5" aria-hidden />
            {unread ? <span className="absolute right-2.5 top-2.5 size-2.5 rounded-full bg-red-600 ring-2 ring-white" /> : null}
          </Link>
        </div>
        <div className="flex items-end gap-2">
          <div className="min-w-0 flex-1 pb-1">
            <h1 className="text-[26px] font-semibold leading-tight text-ink">
              สวัสดี {me?.name ?? "…"} <span aria-hidden>👋</span>
            </h1>
            <div className="-mx-2 mt-0.5">
              <PickupPointPicker
                variant="chip"
                id="home-location"
                label="ส่งที่"
                value={cart?.pickupPointId ?? "pp-lecture"}
                onChange={(id) => {
                  void data.setCartPickup(id);
                  const name = points?.find((p) => p.id === id)?.name;
                  if (name) toast(`ส่งที่ “${name}” แล้ว`, "success");
                }}
              />
            </div>
          </div>
          <Link href="/goose" aria-label={`ห่านของฉัน: ${goose.stage.name} ระดับ ${goose.stage.level}`} className="-mb-2 shrink-0 rounded-full outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30">
            <MyGoose track="user" state="wave" size={84} />
          </Link>
        </div>

        {/* แถบหลักของแอป (เหมือนช่อง "จะไปไหน?" ของ Grab) */}
        <Link
          href="/request/new"
          aria-label="ฝากอะไรดี? แตะเพื่อโพสต์งาน — มีคนรับก่อนแล้วค่อยจ่าย"
          className="press relative z-10 flex h-[60px] items-center gap-3 rounded-2xl border border-line bg-white pl-4 pr-2 shadow-soft outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30"
        >
          <PenLine className="size-5 shrink-0 text-orange-600" aria-hidden />
          <span className="min-w-0 flex-1">
            <span className="block text-[15px] font-semibold leading-tight text-ink">ฝากอะไรดี?</span>
            <span className="block truncate text-xs text-ink-muted">เช่น ซื้อข้าวมันไก่ ปริ้นสไลด์ ช่วยยกของ</span>
          </span>
          <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-xl bg-orange-500 text-ink shadow-cta">
            <ArrowRight className="size-5" strokeWidth={2.4} />
          </span>
        </Link>
      </header>

      {me && !caps.canRequest ? (
        <div className="mx-4 flex items-start gap-3 rounded-2xl bg-sun-100 p-3">
          <Eye className="mt-0.5 size-5 shrink-0 text-sun-700" aria-hidden />
          <div className="min-w-0 flex-1 text-sm text-ink-soft">
            <p className="font-semibold text-ink">บัญชีนี้ดูได้อย่างเดียว</p>
            <p>{caps.next ?? "รอผลตรวจเอกสาร"}</p>
          </div>
          <Button asChild size="sm">
            <Link href="/verify">ยืนยัน</Link>
          </Button>
        </div>
      ) : null}

      <nav aria-label="บริการ" className="flex flex-col gap-5 px-4">
        <div className="grid grid-cols-2 gap-3">
          <BigTile href="/food" title="ฝากซื้ออาหาร" hint="สั่งจากร้านในมอ" bg="bg-orange-100" art={<FoodArt kind="rice" className="size-full" />} />
          <BigTile href="/parcel" title="รับ-ส่งพัสดุ" hint="ไปรับให้ถึงจุดนัด" bg="bg-sky-100" art={<ItemArt kind="box" className="size-full" />} />
        </div>
        <ul className="grid grid-cols-4 gap-x-2 gap-y-4">
          {MENU.map((m) => (
            <li key={m.label}>
              <Link href={m.href} className="group flex flex-col items-center gap-1.5 rounded-2xl outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30">
                <span
                  className={cn(
                    "press grid size-14 place-items-center rounded-[20px] transition-transform group-hover:-rotate-3 group-active:scale-95",
                    TONE_SOFT_BG[m.tone],
                    TONE_ICON[m.tone],
                  )}
                >
                  <m.icon className="size-6" strokeWidth={2.1} aria-hidden />
                </span>
                <span className="line-clamp-2 text-center text-xs font-medium leading-tight text-ink">{m.label}</span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <RepeatOrGuide />
      <GooseProgress />

      <Link href="/safety" className="mx-4 flex items-center gap-3 rounded-2xl bg-white/70 px-3.5 py-3 text-sm text-ink-soft outline-none">
        <ShieldCheck className="size-5 shrink-0 text-grass-700" aria-hidden />
        <span className="flex-1 leading-snug">มีคนรับงานก่อนแล้วค่อยจ่าย · เงินพักกลางจนคุณได้รับของ</span>
        <ChevronRight className="size-4 shrink-0 text-ink-muted" aria-hidden />
      </Link>
    </div>
  );
}

/**
 * ฝากซ้ำ (แบบ "สั่งอีกครั้ง"): งานล่าสุดของฉัน แตะแล้วได้ฟอร์มที่กรอกไว้ให้ / อาหารใส่เมนูเดิมลงตะกร้า
 * คนที่ยังไม่เคยฝาก → แสดงวิธีใช้ 3 ขั้นแทน (หายไปเองเมื่อเริ่มใช้งาน)
 */
function RepeatOrGuide() {
  const router = useRouter();
  const { data: tasks } = useQuery("my-tasks", () => data.listMyTasks());
  const [busy, setBusy] = useState<string | null>(null);
  if (!tasks) return null;
  const seen = new Set<string>();
  const recent = tasks
    .filter((t) => {
      if (!canRepeat(t) || seen.has(t.title)) return false;
      seen.add(t.title);
      return true;
    })
    .slice(0, 6);
  if (!recent.length) return <HowItWorks />;

  const again = async (t: Task) => {
    if (t.kind !== "food") return router.push(againHref(t));
    setBusy(t.id);
    const added = await reorderFood(t);
    setBusy(null);
    if (!added) {
      toast("เมนูเดิมหมดแล้ว เลือกใหม่ในร้านได้เลย");
      return router.push(`/food/${t.storeId}`);
    }
    toast("ใส่เมนูเดิมลงตะกร้าแล้ว ตรวจแล้วกดสั่งได้เลย", "success");
    router.push("/cart");
  };

  return (
    <section aria-labelledby="home-repeat-title" className="flex flex-col gap-2.5">
      <div className="flex items-center justify-between px-4">
        <h2 id="home-repeat-title" className="text-base font-semibold text-ink">
          ฝากซ้ำ
        </h2>
        <Link href="/tasks" className="-mr-1 inline-flex min-h-10 items-center gap-0.5 rounded-full px-2 text-sm font-semibold text-orange-700 hover:underline">
          ดูทั้งหมด
          <ChevronRight className="size-4" aria-hidden />
        </Link>
      </div>
      <ul className="no-scrollbar flex gap-2.5 overflow-x-auto px-4 pb-2">
        {recent.map((t) => {
          const s = serviceForTask(t);
          return (
            <li key={t.id} className="shrink-0">
              <button
                type="button"
                onClick={() => again(t)}
                disabled={busy === t.id}
                aria-label={`ฝากอีกครั้ง: ${t.title}`}
                className="press flex w-[156px] flex-col gap-2 rounded-2xl bg-white p-3 text-left shadow-soft outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30 disabled:opacity-60"
              >
                <span className="flex items-center gap-2">
                  <span className={cn("grid size-9 shrink-0 place-items-center rounded-xl", TONE_SOFT_BG[s.tone], TONE_ICON[s.tone])}>
                    <s.icon className="size-[18px]" aria-hidden />
                  </span>
                  <span className="min-w-0 truncate text-xs text-ink-muted">{s.label}</span>
                </span>
                <span className="line-clamp-2 min-h-10 text-sm font-semibold leading-snug text-ink">{t.title}</span>
                <span className="flex items-center justify-between gap-1">
                  <span className="text-sm font-semibold text-ink">{baht(t.total)}</span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-orange-50 px-2.5 py-1 text-xs font-semibold text-orange-700">
                    <RotateCcw className="size-3.5" aria-hidden />
                    ฝากอีก
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** วิธีใช้ 3 ขั้น สำหรับคนที่ยังไม่เคยฝากงาน */
function HowItWorks() {
  const steps = [
    { title: "โพสต์งาน", hint: "บอกสิ่งที่อยากได้ ตั้งค่าจ้างเอง" },
    { title: "มีคนรับ แล้วค่อยจ่าย", hint: "เงินพักกลางไว้ก่อน" },
    { title: "ได้ของแล้วกดยืนยัน", hint: "ระบบโอนให้มดทันที" },
  ];
  return (
    <section aria-labelledby="home-how-title" className="mx-4 rounded-[24px] bg-white p-4 shadow-soft">
      <h2 id="home-how-title" className="text-base font-semibold text-ink">
        ฝากงานครั้งแรก? ง่ายแค่ 3 ขั้น
      </h2>
      <ol className="relative mt-3 grid grid-cols-3 gap-2">
        <span aria-hidden className="absolute left-[16%] right-[16%] top-[18px] border-t-2 border-dashed border-orange-100" />
        {steps.map((s, i) => (
          <li key={s.title} className="relative flex flex-col items-center gap-1.5 text-center">
            <span className="grid size-9 place-items-center rounded-full bg-orange-500 text-sm font-bold text-ink ring-4 ring-white">{i + 1}</span>
            <span className="text-xs font-semibold leading-tight text-ink">{s.title}</span>
            <span className="text-[11px] leading-snug text-ink-muted">{s.hint}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** แถบความคืบหน้าห่าน: หน้าห่านนิ่ง (ไม่ใช่มาสคอตที่ขยับ) + อีกกี่งานจะกลายร่าง (ห่านโตเต็มที่แล้ว = ไม่แสดง) */
function GooseProgress() {
  const g = useMyGoose("user");
  if (!g.ready || !g.next) return null;
  return (
    <Link href="/goose" className="press mx-4 flex items-center gap-3 rounded-2xl bg-white px-3.5 py-3 shadow-soft outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30">
      <span aria-hidden className="grid size-11 shrink-0 place-items-center overflow-hidden rounded-full bg-sun-100 ring-2 ring-sun-300">
        <GooseFace preset="goose-sun" className="size-full" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-xs font-medium text-ink-muted">ห่านของฉัน · {g.stage.name}</span>
        <span className="block truncate text-sm font-semibold text-ink">อีก {g.remaining} งาน จะกลายร่างเป็น{g.next.name}!</span>
        <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-cream-deep">
          <span className="block h-full rounded-full bg-orange-500" style={{ width: `${Math.max(6, g.progress * 100)}%` }} />
        </span>
      </span>
      <ChevronRight className="size-4 shrink-0 text-ink-muted" aria-hidden />
    </Link>
  );
}

/** การ์ดใหญ่ของบริการที่ใช้บ่อยที่สุด: ชื่อ + คำอธิบายสั้น + ภาพลายเส้นมุมขวาล่าง */
function BigTile({ href, title, hint, bg, art }: { href: string; title: string; hint: string; bg: string; art: React.ReactNode }) {
  return (
    <Link href={href} className={cn("press group relative flex h-[118px] flex-col overflow-hidden rounded-[24px] p-3.5 outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30", bg)}>
      <span className="relative z-10 text-base font-semibold leading-tight text-ink">{title}</span>
      <span className="relative z-10 mt-0.5 text-xs text-ink-soft">{hint}</span>
      <span aria-hidden className="absolute -bottom-3 -right-2 size-[86px] transition-transform duration-500 ease-out group-hover:-rotate-6 group-hover:scale-105">
        {art}
      </span>
    </Link>
  );
}

/**
 * มุมซ้ายบน: งานที่รอคุณทำต่อ (ส้ม เด่น) หรือจำนวนงานที่กำลังเดิน (ขาว) · ไม่มีงาน = ไม่แสดง
 * แตะแล้วไปหน้างานของฉัน ซึ่งมีรายการ "รอคุณทำต่อ" พร้อมปุ่มอยู่บนสุด
 */
function TaskPill({ todos, activeCount }: { todos: Todo[]; activeCount: number }) {
  if (todos.length) {
    return (
      <Link
        href="/tasks"
        className="press inline-flex h-11 items-center gap-2 rounded-full bg-orange-500 pl-1.5 pr-4 text-sm font-semibold text-ink shadow-cta outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30"
      >
        <span className="grid size-8 place-items-center rounded-full bg-white text-orange-600">
          <BellRing className="size-4 motion-safe:animate-wiggle" aria-hidden />
        </span>
        รอคุณทำต่อ {todos.length} งาน
      </Link>
    );
  }
  if (!activeCount) return null;
  return (
    <Link href="/tasks" className="press inline-flex h-11 items-center gap-2 rounded-full bg-white pl-1.5 pr-4 text-sm font-semibold text-ink shadow-soft outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30">
      <span className="grid size-8 place-items-center rounded-full bg-orange-100 text-orange-700">
        <Package className="size-4" aria-hidden />
      </span>
      {activeCount} งานกำลังเดิน
    </Link>
  );
}
