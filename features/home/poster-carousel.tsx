"use client";

import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ArrowRight, Pause, Play } from "lucide-react";
import { usePrefs } from "@/lib/prefs";
import { smoothCenterChild } from "@/lib/smooth-scroll";
import type { Poster } from "@/lib/market";
import { KeepWords } from "@/components/ui/keep-words";
import { CategoryArt } from "@/components/ui/market-art";
import { cn } from "@/lib/utils";

const THEMES: Record<Poster["theme"], { bg: string; blob: string; accent: string }> = {
  orange: { bg: "bg-gradient-to-br from-orange-100 to-orange-50", blob: "bg-orange-500/15", accent: "text-orange-700" },
  pink: { bg: "bg-gradient-to-br from-pink-100 to-white", blob: "bg-pink-400/20", accent: "text-pink-600" },
  sky: { bg: "bg-gradient-to-br from-sky-100 to-white", blob: "bg-sky-300/40", accent: "text-sky-700" },
};

/** โปสเตอร์ภาพนิ่งแบบมินิมอล: พื้นไล่สีอ่อน ข้อความซ้าย ภาพขวา (ใส่รูปจริงแทนได้ด้วย poster.image) */
function PosterSlide({ poster, index, total, rule, clone = false }: { poster: Poster; index: number; total: number; rule?: string; clone?: boolean }) {
  const t = THEMES[poster.theme];
  return (
    <article
      aria-hidden={clone || undefined}
      inert={clone || undefined}
      aria-roledescription="สไลด์"
      aria-label={`โปสเตอร์ ${index + 1} จาก ${total}: ${poster.title.replace("\n", " ")}`}
      className={cn("relative h-[188px] w-[88%] shrink-0 snap-center overflow-hidden rounded-[26px]", t.bg)}
    >
      {poster.image ? (
        // eslint-disable-next-line @next/next/no-img-element -- รูปโปสเตอร์ที่ทีมใส่เอง (public/posters)
        <img src={poster.image} alt="" className="absolute inset-0 size-full object-cover" />
      ) : (
        <>
          <span aria-hidden className={cn("absolute -right-8 top-1/2 size-44 -translate-y-1/2 rounded-full", t.blob)} />
          <CategoryArt kind={poster.art[0]} className="absolute right-5 top-1/2 size-[104px] -translate-y-1/2 animate-float drop-shadow-[0_14px_12px_rgb(31_42_74/0.14)]" />
          <CategoryArt kind={poster.art[1]} className="absolute right-[116px] top-4 size-9 -rotate-12 opacity-90" />
        </>
      )}
      <div className={cn("relative flex h-full w-[62%] flex-col items-start justify-center gap-1 pl-5", poster.image && "justify-end pb-4")}>
        <div className={cn("flex flex-col items-start gap-1", poster.image && "sr-only")}>
          <span className={cn("text-xs font-semibold", t.accent)}>{poster.kicker}</span>
          <h3 className="whitespace-pre-line text-xl font-semibold leading-snug text-ink">{poster.title}</h3>
          <p className="text-xs leading-snug text-ink-soft">
            <KeepWords text={rule ? `${poster.body} · ${rule}` : poster.body} />
          </p>
        </div>
        <Link
          href={poster.cta.href}
          className={cn(
            "mt-1 inline-flex min-h-8 items-center gap-1 rounded-full text-sm font-semibold outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30",
            poster.image ? "bg-white px-3 text-ink shadow-soft" : t.accent,
          )}
        >
          {poster.cta.label}
          <ArrowRight className="size-4" aria-hidden />
        </Link>
      </div>
    </article>
  );
}

const AUTOPLAY_MS = 10_000;
/** หลังผู้ใช้แตะ/ปัด/ชี้ หยุดเลื่อนเองชั่วคราวกี่ ms */
const HOLD_MS = 8_000;

/** ลูกที่อยู่ใกล้กลางกล่องที่สุด */
function nearestChild(el: HTMLElement) {
  const mid = el.scrollLeft + el.clientWidth / 2;
  let best = 0;
  let bestDist = Infinity;
  Array.from(el.children).forEach((c, i) => {
    const d = Math.abs((c as HTMLElement).offsetLeft + (c as HTMLElement).offsetWidth / 2 - mid);
    if (d < bestDist) {
      bestDist = d;
      best = i;
    }
  });
  return best;
}

/** จัดลูกตัวที่ k ให้อยู่กลางทันที (ไม่เลื่อน) */
function jumpTo(el: HTMLElement, k: number) {
  const c = el.children[k] as HTMLElement | undefined;
  if (!c) return;
  const snap = el.style.scrollSnapType;
  el.style.scrollSnapType = "none";
  el.scrollLeft = c.offsetLeft - (el.clientWidth - c.offsetWidth) / 2;
  el.style.scrollSnapType = snap;
}

/**
 * แถบโปสเตอร์วนไม่รู้จบไปทางขวา: เลื่อนนุ่ม ๆ เองทุก 10 วิ สุดแผ่นสุดท้ายแล้วต่อด้วยแผ่นแรกทางขวาเลย (ไม่ย้อนกลับ)
 * ทำด้วยแผ่นสำเนาที่หัว/ท้ายแถว แล้วกระโดดกลับแผ่นจริงแบบมองไม่เห็นเมื่อเลื่อนเสร็จ
 * หยุดชั่วคราวเมื่อผู้ใช้แตะ/ปัด/ชี้ · มีปุ่มหยุด/เล่น · ปิดได้ด้วย "ลดการเคลื่อนไหว" ในตั้งค่าแอป
 */
export function PosterCarousel({ posters, rule }: { posters: Poster[]; rule?: string }) {
  const scroller = useRef<HTMLDivElement>(null);
  const n = posters.length;
  const loop = n > 1;
  // [สำเนาแผ่นสุดท้าย, แผ่นจริง 1..n, สำเนาแผ่นแรก, สำเนาแผ่นที่สอง]
  const slides = loop
    ? [{ p: posters[n - 1], real: n - 1, clone: true }, ...posters.map((p, i) => ({ p, real: i, clone: false })), { p: posters[0], real: 0, clone: true }, { p: posters[1], real: 1, clone: true }]
    : posters.map((p, i) => ({ p, real: i, clone: false }));
  const offset = loop ? 1 : 0;
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const activeK = useRef(offset);
  const holdUntil = useRef(0);
  const settle = useRef(0);
  const { reduceMotion } = usePrefs();

  // เปิดมาที่แผ่นจริงแผ่นแรก
  useLayoutEffect(() => {
    if (scroller.current) jumpTo(scroller.current, offset);
  }, [offset, n]);

  const onScroll = () => {
    const el = scroller.current;
    if (!el) return;
    const k = nearestChild(el);
    activeK.current = k;
    setActive(slides[k]?.real ?? 0);
    // เลื่อนหยุดแล้วอยู่บนแผ่นสำเนา → กระโดดไปแผ่นจริงที่หน้าตาเหมือนกัน
    window.clearTimeout(settle.current);
    settle.current = window.setTimeout(() => {
      if (!loop) return;
      const kk = nearestChild(el);
      if (kk === 0) jumpTo(el, n);
      else if (kk >= n + 1) jumpTo(el, kk - n);
      activeK.current = nearestChild(el);
    }, 160);
  };
  const goTo = (i: number) => {
    const el = scroller.current;
    if (el) smoothCenterChild(el, i + offset);
  };
  const hold = (ms = HOLD_MS) => {
    holdUntil.current = Date.now() + ms;
  };

  useEffect(() => {
    const el = scroller.current;
    if (!el || paused || reduceMotion || !loop) return;
    let onScreen = true;
    const io = new IntersectionObserver(([e]) => (onScreen = e.isIntersecting), { threshold: 0.4 });
    io.observe(el);
    const id = window.setInterval(() => {
      if (!onScreen || document.hidden || Date.now() < holdUntil.current) return;
      smoothCenterChild(el, activeK.current + 1, 900);
    }, AUTOPLAY_MS);
    return () => {
      window.clearInterval(id);
      io.disconnect();
    };
  }, [paused, reduceMotion, loop]);

  return (
    <section aria-roledescription="ภาพหมุน" aria-label="โปสเตอร์ตลาดนักศึกษา" className="flex flex-col gap-1">
      <div
        ref={scroller}
        onScroll={onScroll}
        onPointerDown={() => hold()}
        onWheel={() => hold()}
        onMouseEnter={() => hold(60_000)}
        onMouseLeave={() => hold(2_000)}
        onFocusCapture={() => hold()}
        className="no-scrollbar relative flex snap-x snap-mandatory gap-3 overflow-x-auto px-[6%] pb-1"
      >
        {slides.map((s, k) =>
          <PosterSlide key={s.clone ? `clone-${k}` : s.p.id} poster={s.p} index={s.real} total={n} rule={s.real === 0 ? rule : undefined} clone={s.clone} />,
        )}
      </div>
      <div className="flex items-center justify-center gap-1">
        {posters.map((p, i) => (
          <button
            key={p.id}
            type="button"
            onClick={() => {
              hold();
              goTo(i);
            }}
            aria-label={`ไปโปสเตอร์ที่ ${i + 1}`}
            aria-current={i === active ? "true" : undefined}
            className="grid h-6 min-w-5 place-items-center outline-none focus-visible:ring-2 focus-visible:ring-orange-500"
          >
            <span className={cn("block h-1.5 rounded-full transition-all duration-300", i === active ? "w-5 bg-orange-500" : "w-1.5 bg-ink/20")} />
          </button>
        ))}
        {!reduceMotion ? (
          <button
            type="button"
            onClick={() => setPaused((v) => !v)}
            aria-label={paused ? "เล่นโปสเตอร์อัตโนมัติ" : "หยุดโปสเตอร์อัตโนมัติ"}
            aria-pressed={paused}
            className="ml-1 grid size-6 place-items-center rounded-full text-ink-muted outline-none hover:text-ink focus-visible:ring-2 focus-visible:ring-orange-500"
          >
            {paused ? <Play className="size-3 fill-current" aria-hidden /> : <Pause className="size-3 fill-current" aria-hidden />}
          </button>
        ) : null}
      </div>
    </section>
  );
}
