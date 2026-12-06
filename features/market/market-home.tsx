"use client";

import Link from "next/link";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Pause, Play, Plus } from "lucide-react";
import { data, useQuery, type MarketItem, type UserSummary } from "@/lib/data";
import { usePrefs } from "@/lib/prefs";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Section } from "@/components/ui/section";
import { PopularCard } from "@/features/market/market-cards";
import { cn } from "@/lib/utils";

/*
 * ส่วนประกอบหน้าแรกของตลาดนักศึกษา (ย้ายมาจากหน้าแรกของแอป — หน้าแรกตอนนี้เป็นเมนูฝากงานแบบ Grab)
 * ขายดีตอนนี้ (ใบกลางเด่น เลื่อนเอง) · ปุ่มหมวด · ร้านของนักศึกษา
 */

const AUTOPLAY_MS = 3500;
/** หลังผู้ใช้แตะ/ปัด/ชี้ หยุดเลื่อนเองชั่วคราวกี่ ms */
const HOLD_AFTER_TOUCH_MS = 6000;

function centerCard(el: HTMLElement, i: number, smooth: boolean) {
  const card = el.children[i] as HTMLElement | undefined;
  if (card) el.scrollTo({ left: card.offsetLeft - (el.clientWidth - card.offsetWidth) / 2, behavior: smooth ? "smooth" : "auto" });
}

/**
 * ขายดีตอนนี้ แบบใบกลางเด่น: เรียงแบบโพเดียม (#2 · #1 · #3 · #4 …) เปิดมาที่ #1 กลางจอ
 * - ขนาดแต่ละใบคำนวณต่อเนื่องจากระยะถึงกลางจอ (ค่อย ๆ ขยาย ไม่กระตุก)
 * - เลื่อนเองทุก 3.5 วิ · หยุดเมื่อผู้ใช้แตะ/ปัด/ชี้ แล้วค่อยเล่นต่อ · มีปุ่มหยุด · ปิดเองเมื่อเปิดลดการเคลื่อนไหว
 */
export function PopularCarousel({ items, userOf }: { items: MarketItem[]; userOf: (id: string) => UserSummary | undefined }) {
  const ref = useRef<HTMLDivElement>(null);
  const ranked = items.map((item, i) => ({ item, rank: i + 1 }));
  const podium = ranked.length > 2 ? [ranked[1], ranked[0], ...ranked.slice(2)] : ranked;
  const [active, setActive] = useState(ranked.length > 2 ? 1 : 0);
  const [paused, setPaused] = useState(false);
  const activeRef = useRef(active);
  const holdUntil = useRef(0);
  const frame = useRef(0);
  const { reduceMotion } = usePrefs();
  const key = items.map((i) => i.id).join(",");

  const paint = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    const mid = el.scrollLeft + el.clientWidth / 2;
    let best = 0;
    let bestDist = Infinity;
    Array.from(el.children).forEach((c, i) => {
      const card = c as HTMLElement;
      const d = Math.abs(card.offsetLeft + card.offsetWidth / 2 - mid);
      const t = Math.max(0, 1 - d / (card.offsetWidth + 12));
      const eased = t * t * (3 - 2 * t);
      card.style.setProperty("scale", String(0.86 + 0.14 * eased));
      card.style.setProperty("opacity", String(0.7 + 0.3 * eased));
      if (d < bestDist) {
        bestDist = d;
        best = i;
      }
    });
    activeRef.current = best;
    setActive((a) => (a === best ? a : best));
  }, []);

  // เปิดมาที่ #1 กลางจอ (และเมื่อเปลี่ยนหมวด) ก่อนวาด กันใบกระพริบ
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    centerCard(el, el.children.length > 2 ? 1 : 0, false);
    paint();
  }, [key, paint]);

  // เลื่อนเอง: เฉพาะตอนเห็นบนจอ แท็บเปิดอยู่ ผู้ใช้ไม่ได้แตะ และไม่ได้ขอลดการเคลื่อนไหว
  useEffect(() => {
    const el = ref.current;
    if (!el || paused || reduceMotion || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let onScreen = true;
    const io = new IntersectionObserver(([e]) => (onScreen = e.isIntersecting), { threshold: 0.4 });
    io.observe(el);
    const id = window.setInterval(() => {
      if (!onScreen || document.hidden || Date.now() < holdUntil.current || el.children.length < 2) return;
      centerCard(el, (activeRef.current + 1) % el.children.length, true);
    }, AUTOPLAY_MS);
    return () => {
      window.clearInterval(id);
      io.disconnect();
    };
  }, [paused, reduceMotion, key]);

  const hold = (ms = HOLD_AFTER_TOUCH_MS) => {
    holdUntil.current = Date.now() + ms;
  };
  const onScroll = () => {
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(paint);
  };

  return (
    <div className="flex flex-col gap-1">
      <div
        ref={ref}
        onScroll={onScroll}
        onPointerDown={() => hold()}
        onWheel={() => hold()}
        onMouseEnter={() => hold(60_000)}
        onMouseLeave={() => hold(1500)}
        onFocusCapture={() => hold()}
        className="no-scrollbar relative flex snap-x snap-mandatory gap-3 overflow-x-auto px-[calc(50%-84px)] pb-4 pt-9"
      >
        {podium.map(({ item, rank }) => (
          <PopularCard key={item.id} item={item} rank={rank} seller={userOf(item.sellerId)} />
        ))}
      </div>
      <div className="flex items-center justify-center gap-2">
        <div className="flex">
          {podium.map(({ item, rank }, i) => (
            <button
              key={item.id}
              type="button"
              aria-label={`ไปอันดับ ${rank}`}
              aria-current={i === active ? "true" : undefined}
              onClick={() => {
                hold();
                if (ref.current) centerCard(ref.current, i, true);
              }}
              className="grid h-7 min-w-5 place-items-center outline-none focus-visible:ring-2 focus-visible:ring-orange-500"
            >
              <span className={cn("block h-2 rounded-full transition-all duration-500 ease-out", i === active ? "w-5 bg-orange-500" : "w-2 bg-ink/20")} />
            </button>
          ))}
        </div>
        {!reduceMotion ? (
          <button
            type="button"
            onClick={() => setPaused((v) => !v)}
            aria-label={paused ? "เล่นเลื่อนอัตโนมัติ" : "หยุดเลื่อนอัตโนมัติ"}
            aria-pressed={paused}
            className="press grid size-8 place-items-center rounded-full bg-white text-ink-soft shadow-soft outline-none focus-visible:ring-2 focus-visible:ring-orange-500"
          >
            {paused ? <Play className="size-3.5 fill-current" aria-hidden /> : <Pause className="size-3.5 fill-current" aria-hidden />}
          </button>
        ) : null}
      </div>
    </div>
  );
}

export function CategoryPill({ selected, label, onClick, children }: { selected: boolean; label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onClick}
      className={cn(
        "press flex h-12 shrink-0 items-center gap-2 rounded-2xl border-2 pl-2 pr-4 text-sm outline-none transition-colors focus-visible:ring-4 focus-visible:ring-orange-500/30",
        selected ? "border-orange-500 bg-orange-50 font-semibold text-orange-700" : "border-transparent bg-white font-medium text-ink shadow-soft",
      )}
    >
      <span className="grid size-8 place-items-center">{children}</span>
      {label}
    </button>
  );
}

export function EmptyCategory({ label, newOnly = false }: { label: string; newOnly?: boolean }) {
  return (
    <div className="mx-4 flex flex-col items-center gap-2 rounded-[24px] bg-white px-4 py-6 text-center shadow-soft">
      <p className="font-semibold text-ink">{newOnly ? `ยังไม่มีร้านใหม่${label ? `หมวด${label}` : ""}` : `ยังไม่มีสินค้า${label ? `หมวด${label}` : ""}`}</p>
      <p className="text-sm text-ink-muted">เป็นคนแรกที่ลงขายเลยไหม?</p>
      <Button asChild size="sm">
        <Link href="/market/new">
          <Plus aria-hidden /> ลงขายของ
        </Link>
      </Button>
    </div>
  );
}

/** ร้านของนักศึกษาแบบวงกลม (เหมือนสตอรี่) = รูปโปรไฟล์ของผู้ขายแต่ละคน → หน้าโปรไฟล์ร้าน · วงแหวนส้ม = ติดตามอยู่ */
export function StudentShops() {
  const { data: items } = useQuery("market:sellers", () => data.listMarketItems({ sort: "popular" }));
  const { data: users } = useQuery("users", () => data.listUsers());
  const { data: following } = useQuery("my-following", () => data.listFollowing());
  const { data: me } = useQuery("me", () => data.getMe());
  const sellers: { user: UserSummary; label: string }[] = [];
  for (const item of items ?? []) {
    if (sellers.some((x) => x.user.id === item.sellerId)) continue;
    const u = users?.find((x) => x.id === item.sellerId);
    if (u) sellers.push({ user: u, label: item.shopName ?? u.name });
  }
  return (
    <Section title="ร้านของนักศึกษา" id="market-shops" className="[&>div:first-child]:px-4">
      <ul className="no-scrollbar flex gap-3 overflow-x-auto px-4 pb-2">
        {sellers.map(({ user: u, label }) => {
          const followed = following?.some((f) => f.id === u.id);
          return (
            <li key={u.id} className="shrink-0">
              <Link href={`/users/${u.id}`} className="group flex w-20 flex-col items-center gap-1.5 outline-none">
                <span className={cn("press relative grid size-[72px] place-items-center rounded-full bg-white shadow-soft", followed ? "ring-2 ring-orange-500" : "ring-1 ring-line")}>
                  <Avatar name={u.name} tone={u.tone} src={u.avatar} size="lg" verified={u.verified} />
                </span>
                <span className="line-clamp-2 text-center text-xs font-medium leading-tight text-ink">{label}</span>
                {followed ? <span className="sr-only">ติดตามอยู่</span> : null}
              </Link>
            </li>
          );
        })}
        <li className="shrink-0">
          <Link href={me ? "/profile/storefront" : "/verify"} className="group flex w-20 flex-col items-center gap-1.5 outline-none">
            <span className="grid size-[72px] place-items-center rounded-full border-2 border-dashed border-line-strong bg-white text-ink-soft group-hover:border-orange-500 group-hover:text-orange-600">
              <Plus className="size-7" strokeWidth={2.2} aria-hidden />
            </span>
            <span className="text-center text-xs font-medium leading-tight text-ink">จัดหน้าร้านเลย</span>
          </Link>
        </li>
      </ul>
    </Section>
  );
}
