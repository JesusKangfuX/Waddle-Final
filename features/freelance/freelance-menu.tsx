"use client";

import Link from "next/link";
import { useState } from "react";
import { ChevronRight } from "lucide-react";
import { data, useQuery, type Gig, type SkillCategory } from "@/lib/data";
import type { Tone } from "@/lib/data/types";
import { TONE_SOFT_BG } from "@/lib/services";
import { inSubcategory } from "@/lib/search";
import { SKILL_CATEGORIES, SKILL_EMOJI, SUBCATEGORIES, skillOf } from "@/lib/skills";
import { ArtIcon } from "@/components/ui/art-icon";
import { EmojiArt } from "@/components/ui/market-art";
import { BoardEntry } from "@/features/freelance/board-entry";
import { coverPhoto } from "@/features/freelance/freelance-bits";
import { cn } from "@/lib/utils";

/**
 * เมนูจ้างฟรีแลนซ์แบบ Fastwork (D-053) — ใช้ทั้งหน้าแรกและหน้าจ้างฟรีแลนซ์
 * แถบแท็บ: ยอดนิยม + หมวดหลัก (ไม่มีปุ่ม "ทุกหมวด" / "อื่น ๆ" ซ้ำซ้อน)
 * ใต้แท็บ = การ์ดหมวดย่อยของแท็บนั้น → หน้าหมวดที่กรองหมวดย่อยไว้
 * "ดูทั้งหมด" ปุ่มเดียวตรงหัวข้อ = บริการทั้งหมดของแท็บที่เลือก (ยอดนิยม → ทุกหมวด)
 * ท้ายกล่อง = เมนู "บอร์ดงาน": ผู้จ้างโพสต์ ผู้ให้บริการส่งราคาเสนอในโพสต์ (แบบ Jobboard ของ Fastwork)
 * บริการประเภทที่ฟรีแลนซ์ตั้งเอง (หมวดอื่น ๆ) ขึ้นเป็นการ์ดหมวดย่อยของตัวเอง เช่น "แต่งหน้า/ทำผม"
 */
type Tab = SkillCategory | "popular";
type Tile = { key: string; label: string; hint: string; emoji: string; tone: Tone; href: string; count: number; score: number; photo?: string };

const score = (list: Gig[]) => list.reduce((n, g) => n + g.ordersDone * g.rating, 0);
/** รูปของการ์ด = ปกของบริการที่จ้างบ่อยที่สุดในหมวดย่อยนั้น */
const tilePhoto = (list: Gig[]) =>
  [...list]
    .sort((a, b) => b.ordersDone * b.rating - a.ordersDone * a.rating)
    .map((g) => coverPhoto(g))
    .find(Boolean);

/** การ์ดหมวดย่อยของหมวด — นับจากบริการที่เปิดอยู่ ซ่อนหมวดย่อยที่ยังไม่มีบริการ */
export function subcategoryTiles(cat: SkillCategory, gigs: Gig[]): Tile[] {
  const inCat = gigs.filter((g) => g.category === cat);
  if (cat === "other") {
    const byType = new Map<string, Gig[]>();
    for (const g of inCat) if (g.customType) byType.set(g.customType, [...(byType.get(g.customType) ?? []), g]);
    return [...byType.entries()].map(([t, list]) => ({
      key: `other:${t}`,
      label: t,
      hint: (list[0].tags ?? []).slice(0, 2).join(" · "),
      emoji: list[0].emoji,
      tone: list[0].tone,
      href: `/freelance/category/other?type=${encodeURIComponent(t)}`,
      count: list.length,
      score: score(list),
      photo: tilePhoto(list),
    }));
  }
  const tone = skillOf(cat).tone;
  return (SUBCATEGORIES[cat] ?? [])
    .map((s) => {
      const list = inCat.filter((g) => inSubcategory(g, s.q));
      return {
        key: `${cat}:${s.key}`,
        label: s.label,
        hint: s.hint,
        emoji: s.emoji,
        tone,
        href: `/freelance/category/${cat}?sub=${s.key}`,
        count: list.length,
        score: score(list),
        photo: tilePhoto(list),
      };
    })
    .filter((t) => t.count > 0);
}

/** ยอดนิยม = หมวดย่อยที่จ้างบ่อย × คะแนนดี หมวดละไม่เกิน 1 ใบก่อน (ให้เห็นหลายแบบ) แล้วค่อยเติมจนครบ 6 */
export function popularTiles(all: Tile[], n = 6) {
  const ranked = [...all].sort((a, b) => b.score - a.score);
  const seen = new Set<string>();
  const first = ranked.filter((t) => {
    const cat = t.key.split(":")[0];
    if (seen.has(cat)) return false;
    seen.add(cat);
    return true;
  });
  return [...first, ...ranked.filter((t) => !first.includes(t))].slice(0, n);
}

/** ภาพวัตถุของแต่ละแท็บ (แบบไอคอน 3D ของ Fastwork) */
const TAB_ART: Record<Tab, string> = { popular: "🏆", ...SKILL_EMOJI };
const TABS: { key: Tab; label: string; short: string }[] = [{ key: "popular", label: "งานยอดนิยม", short: "ยอดนิยม" }, ...SKILL_CATEGORIES.filter((s) => s.key !== "other")];

export function FreelanceMenu({ id = "fl-menu", title, hint, className }: { id?: string; title: string; hint?: string; className?: string }) {
  const { data: gigs } = useQuery("gigs:all:", () => data.listGigs({ category: "all" }));
  const [tab, setTab] = useState<Tab>("popular");
  const current = TABS.find((t) => t.key === tab) ?? TABS[0];
  const tiles = !gigs ? undefined : tab === "popular" ? popularTiles(SKILL_CATEGORIES.flatMap((s) => subcategoryTiles(s.key, gigs))) : subcategoryTiles(tab, gigs).slice(0, 6);
  const moreHref = tab === "popular" ? "/freelance/category/all" : `/freelance/category/${tab}`;
  const moreWhere = tab === "popular" ? "ทุกหมวด" : `ใน${current.label}`;

  return (
    <section aria-labelledby={id} className={cn("flex flex-col gap-3", className)}>
      <div className="flex items-end justify-between gap-3">
        <div className="min-w-0">
          <h2 id={id} className="text-lg font-semibold text-ink">
            {title}
          </h2>
          {hint ? <p className="text-sm text-ink-muted">{hint}</p> : null}
        </div>
        <Link href={moreHref} className="inline-flex min-h-8 shrink-0 items-center text-sm font-semibold text-orange-700 hover:underline">
          ดูทั้งหมด<span className="sr-only"> {moreWhere}</span>
          <ChevronRight className="size-4" aria-hidden />
        </Link>
      </div>
      <div className="flex flex-col gap-3 rounded-[24px] bg-white p-3 shadow-soft">
        <div role="tablist" aria-label="หมวดฟรีแลนซ์" className="no-scrollbar -mx-3 flex overflow-x-auto px-1.5">
          {TABS.map((t) => {
            const on = t.key === tab;
            return (
              <button
                key={t.key}
                id={`${id}-tab-${t.key}`}
                type="button"
                role="tab"
                aria-selected={on}
                aria-controls={`${id}-panel`}
                aria-label={t.label}
                onClick={() => setTab(t.key)}
                className="group relative flex w-[70px] shrink-0 flex-col items-center gap-1 rounded-2xl pb-2.5 pt-1 outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30"
              >
                <span className="press grid size-12 place-items-center transition-transform group-active:scale-95">
                  <ArtIcon emoji={TAB_ART[t.key]} className={cn(on && "scale-110")} />
                </span>
                <span className={cn("text-center text-[11px] leading-tight", on ? "font-semibold text-ink" : "font-medium text-ink-muted")}>{t.short}</span>
                <span aria-hidden className={cn("absolute inset-x-3 bottom-0 h-[3px] rounded-full", on ? "bg-orange-500" : "bg-transparent")} />
              </button>
            );
          })}
        </div>

        <div id={`${id}-panel`} role="tabpanel" aria-labelledby={`${id}-tab-${tab}`} className="flex flex-col gap-2">
          {!tiles ? (
            <ul className="grid grid-cols-2 gap-2" aria-hidden>
              {Array.from({ length: 4 }, (_, i) => (
                <li key={i} className="h-[112px] animate-pulse rounded-[18px] bg-cream-deep" />
              ))}
            </ul>
          ) : tiles.length ? (
            <ul className="grid grid-cols-2 gap-2">
              {tiles.map((t) => (
                <li key={t.key} className="flex">
                  <Link
                    href={t.href}
                    className={cn(
                      "press relative flex h-full min-h-[112px] w-full flex-col gap-1 overflow-hidden rounded-[18px] p-3 outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30",
                      t.photo ? "justify-end bg-ink" : cn("justify-between", TONE_SOFT_BG[t.tone]),
                    )}
                  >
                    {t.photo ? (
                      <>
                        {/* eslint-disable-next-line @next/next/no-img-element -- รูปผลงานตัวอย่างใน public/freelance (CC0) */}
                        <img src={t.photo} alt="" loading="lazy" className="absolute inset-0 size-full object-cover" />
                        <span aria-hidden className="absolute inset-0 bg-gradient-to-t from-ink/90 via-ink/40 to-ink/0" />
                      </>
                    ) : (
                      <EmojiArt emoji={t.emoji} className="-mr-1 -mt-1 size-10 self-end" />
                    )}
                    <span className="relative min-w-0">
                      <span className={cn("line-clamp-2 text-sm font-semibold leading-tight", t.photo ? "text-white" : "text-ink")}>{t.label}</span>
                      <span className={cn("mt-0.5 block truncate text-[11px]", t.photo ? "text-[rgb(255_255_255/0.85)]" : "text-ink-soft")}>{t.hint}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="rounded-[18px] bg-cream-deep p-3 text-sm text-ink-muted">ยังไม่มีบริการในหมวดนี้ — โพสต์งานให้ฟรีแลนซ์มาเสนอราคาได้</p>
          )}
          <BoardEntry kind="freelance" />
        </div>
      </div>
    </section>
  );
}

/** หมวดฟรีแลนซ์เป็นรายการแยก (การ์ดเหมือนบริการหน้า Home) — แตะแล้วเข้าหน้าหมวดนั้น */
export function FreelanceCategoryGrid({ id = "fl-cats", title, hint, className }: { id?: string; title: string; hint?: string; className?: string }) {
  return (
    <section aria-labelledby={id} className={cn("flex flex-col gap-3", className)}>
      <div className="flex items-end justify-between gap-3">
        <div className="min-w-0">
          <h2 id={id} className="text-lg font-semibold text-ink">
            {title}
          </h2>
          {hint ? <p className="text-sm text-ink-muted">{hint}</p> : null}
        </div>
        <Link href="/freelance/category/all" className="inline-flex min-h-8 shrink-0 items-center text-sm font-semibold text-orange-700 hover:underline">
          ดูทั้งหมด
          <ChevronRight className="size-4" aria-hidden />
        </Link>
      </div>
      <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6" aria-label="หมวดฟรีแลนซ์">
        {[
          { key: "popular", short: "ยอดนิยม", hint: "บริการที่จ้างบ่อย รีวิวดี", href: "/freelance/category/all?sort=popular", emoji: "🏆" },
          ...SKILL_CATEGORIES.map((c) => ({ key: c.key as string, short: c.short, hint: c.hint, href: `/freelance/category/${c.key}`, emoji: SKILL_EMOJI[c.key] })),
        ].map((c) => (
          <li key={c.key}>
            <Link
              href={c.href}
              className="press relative flex min-h-[104px] flex-col justify-between overflow-hidden rounded-[22px] bg-white p-3.5 shadow-soft outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30"
            >
              <span className="relative z-10 flex max-w-[66%] flex-col gap-0.5">
                <span className="text-base font-semibold leading-tight text-ink">{c.short}</span>
                <span className="line-clamp-2 text-xs leading-snug text-ink-muted">{c.hint}</span>
              </span>
              <ArtIcon emoji={c.emoji} className="absolute -bottom-1 -right-1 size-[64px]" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** บริการยอดนิยม (การ์ดรูปผลงาน) + ทางเข้าบอร์ดงาน */
export function FreelancePopular({ id = "fl-popular", title, hint, className }: { id?: string; title: string; hint?: string; className?: string }) {
  const { data: gigs } = useQuery("gigs:all:", () => data.listGigs({ category: "all" }));
  const tiles = gigs ? popularTiles(SKILL_CATEGORIES.flatMap((s) => subcategoryTiles(s.key, gigs))) : undefined;
  return (
    <section aria-labelledby={id} className={cn("flex flex-col gap-3", className)}>
      <div className="min-w-0">
        <h2 id={id} className="text-lg font-semibold text-ink">
          {title}
        </h2>
        {hint ? <p className="text-sm text-ink-muted">{hint}</p> : null}
      </div>
      <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6">
        {(tiles ?? []).map((t) => (
          <li key={t.key} className="flex">
            <Link
              href={t.href}
              className={cn(
                "press relative flex h-full min-h-[112px] w-full flex-col gap-1 overflow-hidden rounded-[22px] p-3 outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30",
                t.photo ? "justify-end bg-ink" : cn("justify-between", TONE_SOFT_BG[t.tone]),
              )}
            >
              {t.photo ? (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element -- รูปผลงานตัวอย่างใน public/freelance (CC0) */}
                  <img src={t.photo} alt="" loading="lazy" className="absolute inset-0 size-full object-cover" />
                  <span aria-hidden className="absolute inset-0 bg-gradient-to-t from-ink/90 via-ink/40 to-ink/0" />
                </>
              ) : (
                <EmojiArt emoji={t.emoji} className="-mr-1 -mt-1 size-10 self-end" />
              )}
              <span className="relative min-w-0">
                <span className={cn("line-clamp-2 text-sm font-semibold leading-tight", t.photo ? "text-white" : "text-ink")}>{t.label}</span>
                <span className={cn("mt-0.5 block truncate text-[11px]", t.photo ? "text-[rgb(255_255_255/0.85)]" : "text-ink-soft")}>{t.hint}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <BoardEntry kind="freelance" />
    </section>
  );
}
