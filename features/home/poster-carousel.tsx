"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { ArrowRight, ShieldCheck } from "lucide-react";
import type { Poster } from "@/lib/market";
import { Heart, Sparkle, Star } from "@/components/ui/doodles";
import { KeepWords } from "@/components/ui/keep-words";
import { CategoryArt } from "@/components/ui/market-art";
import { cn } from "@/lib/utils";

const THEMES: Record<Poster["theme"], { bg: string; checker: React.CSSProperties; accent: string }> = {
  orange: {
    bg: "bg-orange-500",
    checker: { "--checker-a": "#ffa64d", "--checker-b": "var(--color-orange-500)", "--checker-size": "40px" } as React.CSSProperties,
    accent: "var(--color-sun-400)",
  },
  pink: {
    bg: "bg-pink-400",
    checker: { "--checker-a": "#ffa3cd", "--checker-b": "var(--color-pink-400)", "--checker-size": "40px" } as React.CSSProperties,
    accent: "var(--color-sky-300)",
  },
  sky: {
    bg: "bg-sky-300",
    checker: { "--checker-a": "#bfe0f6", "--checker-b": "var(--color-sky-300)", "--checker-size": "40px" } as React.CSSProperties,
    accent: "var(--color-pink-400)",
  },
};

/** โปสเตอร์ภาพนิ่ง (จุดเด่นสีสดของหน้า): ตารางจาง + ตัวหนังสือสติกเกอร์ + ของลอย + ลายประกาย — ไม่มีกรอบดำ ให้เข้ากับธีมนุ่มทั้งแอป */
function PosterSlide({ poster, index, total, rule }: { poster: Poster; index: number; total: number; rule?: string }) {
  const t = THEMES[poster.theme];
  return (
    <article
      aria-roledescription="สไลด์"
      aria-label={`โปสเตอร์ ${index + 1} จาก ${total}: ${poster.title.replace("\n", " ")}`}
      className={cn("relative h-[232px] w-[90%] shrink-0 snap-center overflow-hidden rounded-[28px] shadow-soft", t.bg)}
    >
      {poster.image ? (
        // eslint-disable-next-line @next/next/no-img-element -- รูปโปสเตอร์ที่ทีมใส่เอง (public/posters)
        <img src={poster.image} alt="" className="absolute inset-0 size-full object-cover" />
      ) : (
        <>
          <div aria-hidden className="bg-checker absolute inset-0 opacity-35" style={t.checker} />
          <div aria-hidden className="absolute -right-10 -top-10 size-44 rounded-full opacity-90" style={{ background: t.accent }} />
          <Sparkle className="absolute left-[52%] top-3 size-6 animate-float" />
          <Star className="absolute bottom-3 left-[47%] size-5 animate-spin-slow" fill="var(--color-white)" />
          <Heart className="absolute right-3 top-[46%] size-5 animate-float [animation-delay:600ms]" />
          <span aria-hidden className="absolute bottom-5 right-3 grid size-[104px] place-items-center rounded-full bg-white shadow-soft">
            <CategoryArt kind={poster.art[0]} className="size-20 animate-float" />
          </span>
          <CategoryArt kind={poster.art[1]} className="absolute right-[92px] top-[54px] size-14 -rotate-12 animate-float [animation-delay:500ms]" />
          <CategoryArt kind={poster.art[2]} className="absolute right-4 top-5 size-12 rotate-12 animate-float [animation-delay:900ms]" />
        </>
      )}
      <div className={cn("relative flex h-full w-[66%] flex-col items-start gap-1.5 p-4 pb-4", poster.image && "justify-end")}>
        <div className={cn("flex flex-col items-start gap-1.5", poster.image && "sr-only")}>
          <span className="-rotate-2 rounded-full bg-white px-2.5 py-0.5 text-xs font-semibold text-ink shadow-pop-sm">{poster.kicker}</span>
          <h2 className="text-sticker whitespace-pre-line pt-1 text-[25px] leading-[1.38] text-white">{poster.title}</h2>
          <p className="text-[13px] font-semibold leading-snug text-ink">
            <KeepWords text={poster.body} />
          </p>
          {rule ? (
            <p className="flex items-center gap-1 text-[11px] font-semibold leading-tight text-ink/85">
              <ShieldCheck className="size-3.5 shrink-0" aria-hidden />
              <span>
                <KeepWords text={rule} />
              </span>
            </p>
          ) : null}
        </div>
        <Link
          href={poster.cta.href}
          className="press mt-auto inline-flex h-9 items-center gap-1 rounded-full bg-white px-3.5 text-sm font-semibold text-ink shadow-pop-sm outline-none focus-visible:ring-4 focus-visible:ring-white/70"
        >
          {poster.cta.label}
          <ArrowRight className="size-4" aria-hidden />
        </Link>
      </div>
    </article>
  );
}

/** แถบโปสเตอร์เลื่อนด้วยนิ้ว (ไม่เลื่อนเอง เพื่อไม่ให้ลายตา) + จุดบอกตำแหน่ง */
export function PosterCarousel({ posters, rule }: { posters: Poster[]; rule?: string }) {
  const scroller = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);

  const onScroll = () => {
    const el = scroller.current;
    if (!el) return;
    const slide = el.firstElementChild as HTMLElement | null;
    const w = slide ? slide.offsetWidth + 12 : el.clientWidth;
    setActive(Math.max(0, Math.min(posters.length - 1, Math.round(el.scrollLeft / w))));
  };
  const goTo = (i: number) => {
    const el = scroller.current;
    const slide = el?.children[i] as HTMLElement | undefined;
    if (el && slide) el.scrollTo({ left: slide.offsetLeft - el.offsetLeft - 16, behavior: "smooth" });
  };

  return (
    <section aria-roledescription="ภาพหมุน" aria-label="โปสเตอร์ตลาดนักศึกษา" className="flex flex-col gap-2">
      <div ref={scroller} onScroll={onScroll} className="no-scrollbar flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-2 pt-1">
        {posters.map((p, i) => (
          <PosterSlide key={p.id} poster={p} index={i} total={posters.length} rule={i === 0 ? rule : undefined} />
        ))}
      </div>
      <div className="flex justify-center gap-1.5">
        {posters.map((p, i) => (
          <button
            key={p.id}
            type="button"
            onClick={() => goTo(i)}
            aria-label={`ไปโปสเตอร์ที่ ${i + 1}`}
            aria-current={i === active ? "true" : undefined}
            className="grid h-6 min-w-6 place-items-center outline-none"
          >
            <span className={cn("block h-2 rounded-full transition-all", i === active ? "w-5 bg-orange-500" : "w-2 bg-ink/20")} />
          </button>
        ))}
      </div>
    </section>
  );
}
