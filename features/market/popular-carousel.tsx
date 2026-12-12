"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import { useReducedMotion } from "framer-motion";
import type { MarketItem, UserSummary } from "@/lib/data";
import { usePrefs } from "@/lib/prefs";
import { smoothCenterChild } from "@/lib/smooth-scroll";
import { PopularCard } from "@/features/market/market-cards";
import { cn } from "@/lib/utils";

/* ย้ายมาจากหน้าแรกเดิม (D-041, D-042) — ตอนนี้อยู่บนหน้าตลาดนักศึกษา */

/** ขายดีตอนนี้ เลื่อนเองทุก 30 วิ */
const AUTOPLAY_MS = 30_000;
/** หลังผู้ใช้แตะ/ปัด/ชี้ หยุดเลื่อนเองชั่วคราวกี่ ms */
const HOLD_AFTER_TOUCH_MS = 6000;
/** จำนวนใบสำเนาที่ต่อหัว/ท้ายแถว (ให้ขอบซ้ายขวาไม่มีช่องว่าง) */
const CLONES = 2;

function centerCard(el: HTMLElement, i: number, smooth: boolean) {
  const card = el.children[i] as HTMLElement | undefined;
  if (!card) return;
  if (smooth) smoothCenterChild(el, i, 1000);
  else {
    const snap = el.style.scrollSnapType;
    el.style.scrollSnapType = "none";
    el.scrollLeft = card.offsetLeft - (el.clientWidth - card.offsetWidth) / 2;
    el.style.scrollSnapType = snap;
  }
}

/**
 * ขายดีตอนนี้: เรียง #1 → #8 แบบวนไม่รู้จบทั้งสองทาง
 * ซ้ายของ #1 คือ #8 · ขวาของ #8 คือ #1 (มีใบสำเนาหัว/ท้าย เลื่อนเสร็จแล้วกระโดดกลับใบจริงแบบมองไม่เห็น)
 * - ขนาดแต่ละใบคำนวณต่อเนื่องจากระยะถึงกลางจอ (ค่อย ๆ ขยาย ไม่กระตุก)
 * - เลื่อนนุ่ม ๆ ไปทางขวาเองทุก 30 วิ · หยุดเมื่อผู้ใช้แตะ/ปัด/ชี้ · มีปุ่มหยุด · ปิดได้ด้วย "ลดการเคลื่อนไหว"
 */
export function PopularCarousel({ items, userOf }: { items: MarketItem[]; userOf: (id: string) => UserSummary | undefined }) {
  const ref = useRef<HTMLDivElement>(null);
  const n = items.length;
  const loop = n > 2;
  const ranked = items.map((item, i) => ({ item, rank: i + 1, clone: false }));
  const slides = loop ? [...ranked.slice(-CLONES).map((r) => ({ ...r, clone: true })), ...ranked, ...ranked.slice(0, CLONES).map((r) => ({ ...r, clone: true }))] : ranked;
  const offset = loop ? CLONES : 0;
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const activeK = useRef(offset);
  const holdUntil = useRef(0);
  const frame = useRef(0);
  const settle = useRef(0);
  const prefs = usePrefs();
  // B-132: เชื่อทั้งสวิตช์ในแอปและค่า "ลดการเคลื่อนไหว" ของเครื่อง
  const osReduce = useReducedMotion();
  const reduceMotion = Boolean(osReduce || prefs.reduceMotion);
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
    activeK.current = best;
    const real = loop ? (((best - CLONES) % n) + n) % n : best;
    setActive((a) => (a === real ? a : real));
  }, [loop, n]);

  // เปิดมาที่ #1 กลางจอ (และเมื่อเปลี่ยนหมวด) ก่อนวาด กันใบกระพริบ
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    centerCard(el, offset, false);
    paint();
  }, [key, offset, paint]);

  // เลื่อนเอง: เฉพาะตอนเห็นบนจอ แท็บเปิดอยู่ ผู้ใช้ไม่ได้แตะ และไม่ได้ขอลดการเคลื่อนไหว
  useEffect(() => {
    const el = ref.current;
    if (!el || paused || reduceMotion || n < 2) return;
    let onScreen = true;
    const io = new IntersectionObserver(([e]) => (onScreen = e.isIntersecting), { threshold: 0.4 });
    io.observe(el);
    const id = window.setInterval(() => {
      if (!onScreen || document.hidden || Date.now() < holdUntil.current) return;
      const next = loop ? activeK.current + 1 : (activeK.current + 1) % n;
      centerCard(el, next, true);
    }, AUTOPLAY_MS);
    return () => {
      window.clearInterval(id);
      io.disconnect();
    };
  }, [paused, reduceMotion, key, loop, n]);

  const hold = (ms = HOLD_AFTER_TOUCH_MS) => {
    holdUntil.current = Date.now() + ms;
  };
  const onScroll = () => {
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(paint);
    if (!loop) return;
    // เลื่อนหยุดแล้วอยู่บนใบสำเนา → กระโดดไปใบจริงที่หน้าตาเหมือนกัน (มองไม่เห็นรอยต่อ)
    window.clearTimeout(settle.current);
    settle.current = window.setTimeout(() => {
      const el = ref.current;
      if (!el) return;
      const k = activeK.current;
      if (k < CLONES) centerCard(el, k + n, false);
      else if (k >= n + CLONES) centerCard(el, k - n, false);
      paint();
    }, 160);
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
        {slides.map(({ item, rank, clone }, k) => (
          <PopularCard key={clone ? `clone-${k}` : item.id} item={item} rank={rank} seller={userOf(item.sellerId)} clone={clone} />
        ))}
      </div>
      <div className="flex items-center justify-center gap-2">
        <div className="flex">
          {ranked.map(({ item, rank }, i) => (
            <button
              key={item.id}
              type="button"
              aria-label={`ไปอันดับ ${rank}`}
              aria-current={i === active ? "true" : undefined}
              onClick={() => {
                hold();
                if (ref.current) centerCard(ref.current, i + offset, true);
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
