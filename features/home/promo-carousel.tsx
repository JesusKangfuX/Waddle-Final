"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { ArrowRight } from "lucide-react";
import { ArtIcon } from "@/components/ui/art-icon";
import { cn } from "@/lib/utils";

type Slide = { id: string; kicker: string; title: string; body: string; href: string; cta: string; bg: string; accent: string; emoji?: string; photo?: string; fade?: boolean; collage?: boolean };

/** ป้ายโฆษณาบนสุดของหน้าแรก (D-114): ฟีเจอร์/ความสะดวกของแอป + ร้านและเมนูเด่น — เลื่อนซ้ายขวาได้ */
const SLIDES: Slide[] = [
  {
    id: "food",
    kicker: "ส่งถึงจุดนัดรับ", // P-12: เดิม "Food Service" (อังกฤษปนในโหมดไทย)
    title: "สั่งอาหารในมอ\nบริการส่งอาหาร",
    body: "หอหญิง · หอชาย · KFC · อื่น ๆ",
    href: "/food",
    cta: "สั่งอาหาร",
    bg: "from-sun-100 to-white",
    accent: "text-sun-700",
    photo: "/promo/food.webp",
    fade: true,
  },
  {
    id: "campus",
    kicker: "ฝากงานในมอ",
    title: "ฝากซื้อ ปริ้นงาน\nส่งของ และอื่น ๆ",
    body: "ดูบริการเพิ่มเติมได้ที่นี่",
    href: "/campus",
    cta: "ฝากงาน",
    bg: "from-sky-100 to-white",
    accent: "text-sky-700",
    photo: "/promo/campus.webp",
    fade: true,
    collage: true,
  },
  {
    id: "freelance",
    kicker: "จ้างฟรีแลนซ์",
    title: "จ้างนักศึกษา มจธ.\nทำงานให้คุณ",
    body: "ดีไซน์ โค้ด ถ่ายรูป งานจบในแอป จ่ายผ่านระบบ",
    href: "/freelance",
    cta: "ดูฟรีแลนซ์",
    bg: "from-orange-100 to-orange-50",
    accent: "text-orange-700",
    photo: "/promo/freelance.webp",
    fade: true,
  },
  {
    id: "drink",
    kicker: "แบรนด์ในมอ",
    title: "KAMU KAMU · Café Amazon\nStarbucks",
    body: "เครื่องดื่มเย็น ๆ ส่งถึงหอ",
    href: "/food?c=campus",
    cta: "ดูร้านเครื่องดื่ม",
    bg: "from-pink-100 to-white",
    accent: "text-pink-600",
    photo: "/promo/drink.webp",
    fade: true,
    collage: true,
  },
  {
    id: "market",
    kicker: "ตลาดนักศึกษา",
    title: "ขนม ของทำมือ\nของมือสอง",
    body: "คุยกับร้านก่อนสั่งได้เลย",
    href: "/market",
    cta: "เข้าตลาด",
    bg: "from-grass-100 to-white",
    accent: "text-grass-700",
    photo: "/promo/market.webp",
    fade: true,
  },
];

export function PromoCarousel() {
  const ref = useRef<HTMLUListElement>(null);
  const [active, setActive] = useState(0);
  const onScroll = () => {
    const el = ref.current;
    if (!el) return;
    const mid = el.scrollLeft + el.clientWidth / 2;
    let best = 0;
    let dist = Infinity;
    Array.from(el.children).forEach((c, i) => {
      const d = Math.abs((c as HTMLElement).offsetLeft + (c as HTMLElement).offsetWidth / 2 - mid);
      if (d < dist) {
        dist = d;
        best = i;
      }
    });
    setActive(best);
  };
  return (
    <section aria-roledescription="ภาพหมุน" aria-label="โฆษณาและข่าวใน Waddle" className="flex flex-col gap-1.5">
      <ul ref={ref} onScroll={onScroll} className="no-scrollbar flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-1">
        {SLIDES.map((s, i) => (
          <li key={s.id} aria-label={`${i + 1} จาก ${SLIDES.length}: ${s.title.replace("\n", " ")}`} className="w-[86%] shrink-0 snap-center first:ml-0 md:w-[60%] lg:w-[48%] 2xl:w-[32%]">
            <Link href={s.href} className={cn("relative flex h-[196px] overflow-hidden rounded-[24px] bg-gradient-to-br p-4 outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30", s.bg)}>
              {s.fade ? (
                <span
                  aria-hidden
                  className={cn("pointer-events-none absolute inset-0 z-[1] bg-gradient-to-r to-transparent", s.collage ? "from-black/35 via-black/10" : "from-black/75 via-black/45")}
                />
              ) : null}
              <span className={cn("relative z-10 flex flex-col items-start justify-center gap-0.5", s.collage ? "w-[60%]" : "w-[72%]")}>
                {s.kicker ? <span className={cn("text-xs font-semibold", s.fade ? "text-[rgb(255_255_255/0.9)]" : s.accent)}>{s.kicker}</span> : null}
                <span className={cn("whitespace-pre-line text-[17px] font-semibold leading-tight", s.fade ? "text-white [text-shadow:0_1px_6px_rgba(0,0,0,.45)]" : "text-ink")}>{s.title}</span>
                {s.body ? <span className={cn("line-clamp-2 text-xs leading-snug", s.fade ? "text-[rgb(255_255_255/0.85)]" : "text-ink-soft")}>{s.body}</span> : null}
                <span
                  className={cn(
                    "inline-flex items-center gap-1 rounded-full bg-white pr-2 font-semibold text-ink shadow-soft",
                    s.id === "food" ? "mt-2.5" : "mt-1",
                    s.id === "drink" ? "py-[3px] pl-3 text-[13.5px]" : "py-[3px] pl-3.5 text-sm",
                  )}
                >
                  {s.cta}
                  <ArrowRight className="size-3.5" aria-hidden />
                </span>
              </span>
              {s.photo && s.fade ? (
                // eslint-disable-next-line @next/next/no-img-element -- รูปประกอบป้าย (Unsplash) ใน public/promo
                <img src={s.photo} alt="" draggable={false} className="pointer-events-none absolute inset-0 size-full object-cover" />
              ) : s.photo ? (
                // eslint-disable-next-line @next/next/no-img-element -- รูปอาหารตัวอย่างใน public/food
                <img
                  src={s.photo}
                  alt=""
                  className="absolute -right-4 top-1/2 size-[132px] -translate-y-1/2 rounded-full object-cover shadow-[0_14px_22px_-10px_rgb(31_42_74/0.45)] ring-4 ring-white"
                />
              ) : (
                <ArtIcon emoji={s.emoji ?? "✨"} className="absolute right-3 top-1/2 size-[112px] -translate-y-1/2 drop-shadow-[0_14px_12px_rgb(31_42_74/0.14)]" />
              )}
            </Link>
          </li>
        ))}
      </ul>
      <div className="flex items-center justify-center gap-1" aria-hidden>
        {SLIDES.map((s, i) => (
          <span key={s.id} className={cn("block h-1.5 rounded-full transition-all duration-300", i === active ? "w-5 bg-orange-500" : "w-1.5 bg-ink/20")} />
        ))}
      </div>
    </section>
  );
}
