"use client";

import Link from "next/link";
import {
  Armchair,
  BookCopy,
  Dumbbell,
  Gift,
  Package,
  PartyPopper,
  Printer,
  Search,
  ShieldCheck,
  ShoppingBag,
  ShoppingBasket,
  Sparkles,
  Store,
  Ticket,
  Truck,
  Users,
  UtensilsCrossed,
  WashingMachine,
  type LucideIcon,
} from "lucide-react";
import type { Tone } from "@/lib/data";
import { TONE_ICON, TONE_SOFT_BG } from "@/lib/services";
import { TopBar } from "@/components/ui/top-bar";
import { cn } from "@/lib/utils";

type Item = { label: string; href: string; icon: LucideIcon; tone: Tone };

/** บริการทั้งหมด แบ่งเป็นกลุ่ม — หน้าแรกแสดงเฉพาะที่ใช้บ่อย ที่เหลืออยู่ที่นี่ (แบบหน้า "ทั้งหมด" ของ Grab) */
const GROUPS: { id: string; title: string; hint: string; items: Item[] }[] = [
  {
    id: "errand",
    title: "ฝากงาน",
    hint: "มีคนรับงานก่อน แล้วค่อยจ่าย",
    items: [
      { label: "ฝากซื้ออาหาร", href: "/food", icon: UtensilsCrossed, tone: "orange" },
      { label: "รับ-ส่งพัสดุ", href: "/parcel", icon: Package, tone: "sky" },
      { label: "ฝากซื้อของ", href: "/request/new?category=buy", icon: ShoppingBasket, tone: "sun" },
      { label: "ฝากส่งของ", href: "/request/new?category=deliver", icon: Truck, tone: "grass" },
      { label: "ฝากของให้เพื่อน", href: "/gift", icon: Gift, tone: "red" },
      { label: "ปริ้นงาน", href: "/request/new?category=print", icon: Printer, tone: "sky" },
      { label: "ช่วยยกของ", href: "/request/new?category=carry", icon: Dumbbell, tone: "grass" },
      { label: "ต่อคิวแทน", href: "/request/new?category=queue", icon: Ticket, tone: "sun" },
      { label: "ซักผ้า", href: "/laundry", icon: WashingMachine, tone: "sky" },
      { label: "จองที่นั่งห้องสมุด", href: "/library", icon: Armchair, tone: "grass" },
      { label: "อื่น ๆ", href: "/request/new?category=other", icon: Sparkles, tone: "ink" },
    ],
  },
  {
    id: "trade",
    title: "ยืม · ซื้อ · ขาย",
    hint: "ของจากเพื่อนในมอ นัดรับที่จุดนัดรับ",
    items: [
      { label: "ขอยืมของ", href: "/request/new?category=borrow", icon: BookCopy, tone: "red" },
      { label: "ตลาดนักศึกษา", href: "/market", icon: ShoppingBag, tone: "orange" },
      { label: "ลงขายของ", href: "/market/new", icon: Store, tone: "sun" },
    ],
  },
  {
    id: "campus",
    title: "ในมอ",
    hint: "เรื่องอื่น ๆ ที่ช่วยกันได้",
    items: [
      { label: "สั่งรวมรอบ", href: "/food/rounds", icon: Users, tone: "sky" },
      { label: "ของหาย / เจอของ", href: "/lost-found", icon: Search, tone: "sun" },
      { label: "หาเพื่อนทำกิจกรรม", href: "/activities", icon: PartyPopper, tone: "grass" },
      { label: "ความปลอดภัย", href: "/safety", icon: ShieldCheck, tone: "red" },
    ],
  },
];

/** H4 บริการทั้งหมด */
export function ServicesScreen() {
  return (
    <>
      <TopBar title="บริการทั้งหมด" backHref="/" />
      <div className="flex flex-col gap-6 px-4 pb-10 pt-1">
        {GROUPS.map((g) => (
          <section key={g.id} aria-labelledby={`sv-${g.id}`} className="flex flex-col gap-3">
            <div>
              <h2 id={`sv-${g.id}`} className="text-lg font-semibold text-ink">
                {g.title}
              </h2>
              <p className="text-sm text-ink-muted">{g.hint}</p>
            </div>
            <ul className="grid grid-cols-4 gap-x-2 gap-y-4 rounded-[24px] bg-white p-3 shadow-card">
              {g.items.map((it) => (
                <li key={it.label}>
                  <Link href={it.href} className="group flex flex-col items-center gap-1.5 rounded-2xl outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30">
                    <span
                      className={cn(
                        "press grid size-14 place-items-center rounded-[20px] transition-transform group-hover:-rotate-3 group-active:scale-95",
                        TONE_SOFT_BG[it.tone],
                        TONE_ICON[it.tone],
                      )}
                    >
                      <it.icon className="size-6" strokeWidth={2.1} aria-hidden />
                    </span>
                    <span className="line-clamp-2 text-center text-xs font-medium leading-tight text-ink">{it.label}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </>
  );
}
