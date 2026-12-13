"use client";

import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Dialog } from "radix-ui";
import {
  ArrowRight,
  ArrowUpDown,
  BadgeCheck,
  Check,
  ChevronRight,
  Clock3,
  Flag,
  History,
  Laptop,
  MapPin,
  MessageCircle,
  PauseCircle,
  PencilLine,
  RotateCcw,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Wallet,
  X,
} from "lucide-react";
import { ReviewFilter, type StarFilter } from "@/components/ui/review-filter";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { StarGlyph } from "@/components/ui/task-art";
import { data, useMutation, useQuery, type Gig, type GigReview, type PortfolioItem, type SkillCategory } from "@/lib/data";
import { baht, timeAgo } from "@/lib/format";
import { ALL_SKILLS, FREELANCE_RULE, isSkillCategory, ONSITE_RULE, priceHistory, SKILL_CATEGORIES, skillOf, SUBCATEGORIES, subcategoryOf, typeLabel, WORK_MODE } from "@/lib/skills";
import { inSubcategory } from "@/lib/search";
import { GateSheet, useCapabilities } from "@/components/ui/access";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button, IconButton } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { EmptyState } from "@/components/ui/empty-state";
import { StickyAction } from "@/components/ui/mobile-frame";
import { Notice } from "@/components/ui/notice";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { ListSkeleton, PageSkeleton } from "@/components/ui/skeleton";
import { say } from "@/lib/i18n/say";
import { TopBar } from "@/components/ui/top-bar";
import { GigCard, GigCover, GigTags, HireSteps, PostJobHint, SkillTag, WorkModeTag } from "@/features/freelance/freelance-bits";
import { FreelanceCategoryGrid, FreelancePopular } from "@/features/freelance/freelance-menu";
import { cn } from "@/lib/utils";

/* ================================================================== */
/* ลิงก์หน้าหมวด: /freelance/category/<หมวด|all>?q=&type=&sort=&mode=      */
/* ================================================================== */

type GigSort = "popular" | "price-asc" | "price-desc" | "rating" | "new";

const SORTS: { key: GigSort; label: string }[] = [
  { key: "popular", label: "ความนิยม" },
  { key: "price-asc", label: "ราคา ต่ำ → สูง" },
  { key: "price-desc", label: "ราคา สูง → ต่ำ" },
  { key: "rating", label: "คะแนนรีวิว" },
  { key: "new", label: "มาใหม่" },
];

/**
 * ตัวกรองในแผงล่าง (แบบ Fastwork) — ราคา = ราคาเริ่มต้นของบริการ · เวลา = แพ็กเกจที่เร็วที่สุด
 * "ทำออนไลน์" รวมบริการที่ทำได้ทั้งสองแบบ (นัดเจอก็เช่นกัน)
 */
type Filters = { mode: "all" | "online" | "onsite" | "both"; price: string; rating: "all" | "45" };
type FilterKey = keyof Filters;
const FILTER_KEYS: FilterKey[] = ["mode", "price", "rating"];
const NO_FILTERS: Filters = { mode: "all", price: "all", rating: "all" };
const FILTER_GROUPS: Record<FilterKey, { label: string; options: { key: string; label: string; pill?: string }[] }> = {
  mode: {
    label: "วิธีทำงาน",
    options: [
      { key: "all", label: "ทั้งหมด" },
      { key: "online", label: "ทำออนไลน์" },
      { key: "onsite", label: "นัดเจอ" },
      { key: "both", label: "ออนไลน์/นัดเจอ" },
    ],
  },
  price: {
    label: "ราคาเริ่มต้น",
    options: [
      { key: "all", label: "ทุกราคา" },
      { key: "lt500", label: "ไม่เกิน ฿500" },
      { key: "lt1000", label: "ไม่เกิน ฿1,000" },
      { key: "lt3000", label: "ไม่เกิน ฿3,000" },
      { key: "lt5000", label: "ไม่เกิน ฿5,000" },
      { key: "gt5000", label: "มากกว่า ฿5,000" },
    ],
  },
  rating: {
    label: "คะแนนรีวิว",
    options: [
      { key: "all", label: "ทั้งหมด" },
      { key: "45", label: "4.5 ดาวขึ้นไป" },
    ],
  },
};
const PRICE_PRESET: Record<string, [number, number]> = {
  all: [0, Infinity],
  lt500: [0, 500],
  lt1000: [0, 1000],
  lt3000: [0, 3000],
  lt5000: [0, 5000],
  gt5000: [5001, Infinity],
};
const PRICE_SLIDER_MAX = 10000;
const priceRange = (v: string): [number, number] => {
  const m = /^r(\d+)-(\d+)$/.exec(v);
  if (m) return [Number(m[1]), Number(m[2]) >= PRICE_SLIDER_MAX ? Infinity : Number(m[2])];
  return PRICE_PRESET[v] ?? [0, Infinity];
};

function readFilters(get: (k: string) => string | null): Filters {
  const f = { ...NO_FILTERS } as Record<FilterKey, string>;
  for (const k of FILTER_KEYS) {
    const v = get(k);
    if (!v) continue;
    const custom = k === "price" && /^r\d+-\d+$/.test(v);
    if (custom || FILTER_GROUPS[k].options.some((o) => o.key === v)) f[k] = v;
  }
  return f as Filters;
}

function passesFilters(g: Gig, f: Filters) {
  const start = g.minPrice;
  const [lo, hi] = priceRange(f.price);
  return (f.mode === "all" || g.mode === f.mode || (g.mode === "both" && f.mode !== "both")) && start >= lo && start <= hi && (f.rating === "all" || (g.reviews.length > 0 && g.rating >= 4.5));
}

const activeFilters = (f: Filters) => FILTER_KEYS.filter((k) => f[k] !== "all");
const filterPill = (k: FilterKey, v: string) => {
  if (k === "price" && /^r\d+-\d+$/.test(v)) {
    const [lo, hi] = priceRange(v);
    return Number.isFinite(hi) ? `฿${lo.toLocaleString("en-US")}–${hi.toLocaleString("en-US")}` : `฿${lo.toLocaleString("en-US")} ขึ้นไป`;
  }
  const o = FILTER_GROUPS[k].options.find((x) => x.key === v);
  return o?.pill ?? o?.label ?? v;
};

type CategoryQuery = { cat: SkillCategory | "all"; q?: string; type?: string; sub?: string; sort?: GigSort } & Partial<Filters>;

function categoryHref({ cat, q, type, sub, sort, ...f }: CategoryQuery) {
  const sp = new URLSearchParams();
  if (q) sp.set("q", q);
  if (cat === "other" && type) sp.set("type", type);
  if (sub && cat !== "all" && cat !== "other") sp.set("sub", sub);
  if (sort && sort !== "popular") sp.set("sort", sort);
  for (const k of FILTER_KEYS) {
    const v = f[k];
    if (v && v !== "all") sp.set(k, v);
  }
  return `/freelance/category/${cat}${sp.size ? `?${sp}` : ""}`;
}

/** ชิปประเภทในหน้าหมวด = หมวดย่อยเดียวกับการ์ดในเมนู (D-053) · หมวด "อื่น ๆ" = ประเภทที่ฟรีแลนซ์ตั้งเอง (D-049) · ซ่อนอันที่ยังไม่มีบริการ */
function subtypesOf(category: SkillCategory | "all", list?: Gig[]): { key: string; label: string; count: number }[] {
  if (category === "all" || !list) return [];
  if (category === "other") {
    const count = new Map<string, number>();
    for (const g of list) if (g.customType) count.set(g.customType, (count.get(g.customType) ?? 0) + 1);
    return [...count.entries()].sort((x, y) => y[1] - x[1]).map(([t, n]) => ({ key: t, label: t, count: n }));
  }
  return (SUBCATEGORIES[category] ?? []).map((s) => ({ key: s.key, label: s.label, count: list.filter((g) => inSubcategory(g, s.q)).length })).filter((s) => s.count > 0);
}

/** ลิงก์หน้าหมวดของบริการ (หมวด "อื่น ๆ" เปิดที่ประเภทของบริการนั้น) */
export function categoryHrefOf(gig: Pick<Gig, "category" | "customType">) {
  return categoryHref({ cat: gig.category, type: gig.customType });
}

/** ความนิยม = ลำดับจาก listGigs (จ้างบ่อย × คะแนน) · ราคา = ราคาเริ่มต้น (แพ็กเกจถูกสุด) */
function sortGigs(list: Gig[], sort: GigSort) {
  if (sort === "popular") return list;
  const out = [...list];
  if (sort === "price-asc") out.sort((a, b) => a.minPrice - b.minPrice);
  if (sort === "price-desc") out.sort((a, b) => b.minPrice - a.minPrice);
  if (sort === "rating") out.sort((a, b) => (b.reviews.length ? b.rating : -1) - (a.reviews.length ? a.rating : -1) || b.reviews.length - a.reviews.length);
  if (sort === "new") out.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return out;
}

/* ================================================================== */
/* F1 จ้างฟรีแลนซ์ (หน้ารวม): ค้นหา · หมวด → หน้าหมวด · ผลงาน · รีวิวล่าสุด   */
/* ================================================================== */

export function FreelanceScreen() {
  const router = useRouter();
  const params = useSearchParams();
  // ลิงก์เดิม /freelance?cat=…&q=…&type=… → หน้าหมวดใหม่ (แสดงหน้าหมวดทันทีระหว่างเปลี่ยน URL)
  const legacyCat = params.get("cat");
  const legacyQ = params.get("q") ?? "";
  const legacyType = params.get("type") ?? "";
  const legacy = legacyCat || legacyQ || legacyType ? categoryHref({ cat: isSkillCategory(legacyCat) ? legacyCat : "all", q: legacyQ, type: legacyType }) : null;
  useEffect(() => {
    if (legacy) router.replace(legacy, { scroll: false });
  }, [legacy, router]);
  if (legacy) return <FreelanceCategoryScreen cat={isSkillCategory(legacyCat) ? legacyCat : "all"} />;
  return <FreelanceHub />;
}

function FreelanceHub() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const { data: gigs } = useQuery("gigs:all:", () => data.listGigs({ category: "all" }));
  const { data: users } = useQuery("users", () => data.listUsers());
  const { me } = useCapabilities();
  const userOf = (id: string) => users?.find((u) => u.id === id);
  const others = (gigs ?? []).filter((g) => g.ownerId !== me?.id);
  const works = portfolioMix(others, 8);
  const reviews = latestReviews(others, 4);

  return (
    <>
      <TopBar title="จ้างฟรีแลนซ์ มจธ." subtitle="เลือกคนจากผลงาน · ทำออนไลน์หรือนัดเจอ" backHref="/" />
      <div className="flex flex-col gap-7 pb-10">
        {/* หัวหน้า: ภาพประกอบเต็มกรอบ + ปุ่มหลัก 2 ทาง (โพสต์หางาน / บอร์ดงาน) */}
        <section aria-label="จ้างนักศึกษา มจธ." className="px-4">
          <div className="relative flex h-[188px] overflow-hidden rounded-[26px] bg-orange-100 p-5">
            {/* eslint-disable-next-line @next/next/no-img-element -- รูปประกอบ (Unsplash) ใน public/promo */}
            <img src="/promo/freelance.webp" alt="" draggable={false} className="pointer-events-none absolute inset-0 size-full object-cover" />
            <span aria-hidden className="pointer-events-none absolute inset-0 bg-gradient-to-r from-ink/90 via-ink/60 to-ink/10" />
            <span className="relative z-10 flex w-[82%] flex-col items-start justify-center gap-2">
              <span className="rounded-full bg-[rgb(255_255_255/0.2)] px-2.5 py-0.5 text-[11px] font-semibold tracking-wide text-white backdrop-blur-sm">ฟรีแลนซ์ · มจธ.</span>
              {/* P-12: text-balance กันคำว่า "คุณ" ตกบรรทัดเดียวโดด ๆ */}
              <span className="text-balance text-[21px] font-bold leading-tight text-white [text-shadow:0_1px_6px_rgba(0,0,0,.45)]">{"จ้างนักศึกษา มจธ. ทำงานให้คุณ"}</span>
              <span className="text-[13px] leading-snug text-[rgb(255_255_255/0.85)]">ดีไซน์ · โค้ด · ถ่ายรูป · เรียนพิเศษ</span>
              <span className="mt-1 flex flex-wrap gap-2">
                <Link
                  href="/freelance/post"
                  className="press inline-flex items-center gap-1 rounded-full bg-white py-1 pl-3.5 pr-2.5 text-sm font-semibold text-ink shadow-soft outline-none focus-visible:ring-4 focus-visible:ring-orange-500/40"
                >
                  โพสต์หางาน <ArrowRight className="size-3.5" aria-hidden />
                </Link>
                <Link
                  href="/freelance/jobs"
                  className="press inline-flex items-center rounded-full bg-[rgb(255_255_255/0.2)] px-3.5 py-1 text-sm font-semibold text-white backdrop-blur-sm outline-none focus-visible:ring-4 focus-visible:ring-white/40"
                >
                  บอร์ดงาน
                </Link>
              </span>
            </span>
          </div>
          <form
            role="search"
            onSubmit={(e) => {
              e.preventDefault();
              router.push(categoryHref({ cat: "all", q: query.trim() }));
            }}
            className="relative mt-3"
          >
            <label htmlFor="freelance-search" className="sr-only">
              ค้นหาบริการ
            </label>
            <Search className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-ink-muted" aria-hidden />
            <input
              id="freelance-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="อยากจ้างทำอะไร เช่น ทำเว็บ ถ่ายรูป"
              enterKeyHint="search"
              className="h-[52px] w-full rounded-2xl border border-ink/5 bg-white pl-12 pr-4 text-base shadow-soft outline-none placeholder:text-ink-muted focus-visible:border-orange-500 focus-visible:ring-4 focus-visible:ring-orange-500/20"
            />
          </form>
        </section>

        <FreelanceCategoryGrid id="hub-cats" title="หมวดหมู่" hint="แตะหมวดเพื่อดูบริการและประเภทงานย่อย" className="px-4" />

        <FreelancePopular id="hub-popular" title="บริการยอดนิยม" hint="ประเภทงานที่จ้างบ่อย" className="px-4" />

        <section aria-labelledby="hub-works" className="flex flex-col gap-3">
          <div className="flex items-end justify-between gap-3 px-4">
            <div className="min-w-0">
              <h2 id="hub-works" className="text-lg font-semibold text-ink">
                ผลงานจากฟรีแลนซ์ มจธ.
              </h2>
              <p className="text-sm text-ink-muted">งานที่นักศึกษาทำจริง · เลื่อนดูได้</p>
            </div>
            <Link href="/freelance/category/all" className="inline-flex min-h-8 shrink-0 items-center text-sm font-semibold text-orange-700 hover:underline">
              ดูทั้งหมด <ChevronRight className="size-4" aria-hidden />
            </Link>
          </div>
          {!gigs ? (
            <div className="px-4">
              <ListSkeleton rows={2} />
            </div>
          ) : (
            <ul className="no-scrollbar flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-1">
              {works.map(({ gig, item }) => {
                const owner = userOf(gig.ownerId);
                return (
                  <li key={`${gig.id}-${item.id}`} className="w-[58%] shrink-0 snap-start">
                    <Link
                      href={`/freelance/${gig.id}`}
                      className="press flex h-full flex-col overflow-hidden rounded-[22px] bg-white shadow-soft outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30"
                    >
                      <GigCover gig={item} className="h-32 w-full rounded-none" />
                      <span className="flex flex-1 flex-col gap-0.5 p-3">
                        <span className="line-clamp-1 text-sm font-semibold text-ink">{item.title}</span>
                        <span className="line-clamp-1 text-xs text-ink-muted">
                          {typeLabel(gig)} · {item.caption}
                        </span>
                        {owner ? (
                          <span className="mt-auto flex min-w-0 items-center gap-1.5 pt-2 text-xs text-ink-soft">
                            <Avatar name={owner.name} tone={owner.tone} src={owner.avatar} size="xs" />
                            <span className="truncate">{owner.name}</span>
                          </span>
                        ) : null}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {reviews.length ? (
          <section aria-labelledby="hub-reviews" className="flex flex-col gap-3">
            <h2 id="hub-reviews" className="px-4 text-lg font-semibold text-ink">
              รีวิวล่าสุดจากผู้จ้าง
            </h2>
            <ul className="no-scrollbar flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-1">
              {reviews.map(({ review: r, gig }) => {
                const from = userOf(r.fromId);
                return (
                  <li key={r.id} className="flex w-[78%] shrink-0 snap-start flex-col gap-1.5 rounded-[22px] bg-white p-3.5 shadow-soft">
                    <div className="flex items-center gap-2.5">
                      <Avatar name={from?.name ?? "?"} tone={from?.tone} src={from?.avatar} size="sm" />
                      <div className="min-w-0 flex-1">
                        <b className="block truncate text-sm text-ink">{from?.name ?? "ผู้จ้าง"}</b>
                        <Stars value={r.rating} />
                      </div>
                      <span className="shrink-0 text-xs text-ink-muted">{timeAgo(r.at)}</span>
                    </div>
                    <p className="line-clamp-3 text-sm text-ink" translate="no">
                      “{r.comment}”
                    </p>
                    <Link href={`/freelance/${gig.id}`} className="mt-auto inline-flex max-w-full items-center gap-1 text-xs font-semibold text-orange-700">
                      <span className="truncate">รีวิว {gig.title}</span> ›
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        ) : null}

        {/* ท้ายหน้า: ความมั่นใจ → วิธีจ้าง */}
        <section aria-labelledby="hub-why" className="flex flex-col gap-3 px-4">
          <h2 id="hub-why" className="text-lg font-semibold text-ink">
            ทำไมต้องจ้างผ่าน Waddle
          </h2>
          <ul className="grid grid-cols-3 gap-2" aria-label="จุดเด่นของการจ้างผ่าน Waddle">
            {[
              { icon: BadgeCheck, title: "ยืนยันตัวตน", body: "นักศึกษา มจธ. จริง" },
              { icon: Wallet, title: "จ่ายผ่านระบบ", body: "ระบบถือเงินไว้ก่อน" },
              { icon: Laptop, title: "ออนไลน์/นัดเจอ", body: "เลือกวิธีทำงานได้" },
            ].map((f) => (
              <li key={f.title} className="flex flex-col items-center gap-1 rounded-[20px] bg-white px-2 py-3 text-center shadow-soft">
                <span className="grid size-9 place-items-center rounded-full bg-orange-100 text-orange-700">
                  <f.icon className="size-[18px]" aria-hidden />
                </span>
                <span className="text-[13px] font-semibold leading-tight text-ink">{f.title}</span>
                <span className="text-[11px] leading-tight text-ink-muted">{f.body}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}

/** ผลงานคละหมวด: หยิบผลงานชิ้นแรกของบริการอันดับต้นในแต่ละหมวดวนไปเรื่อย ๆ */
function portfolioMix(gigs: Gig[], n: number) {
  const byCat = SKILL_CATEGORIES.map((s) => gigs.filter((g) => g.category === s.key && g.portfolio.length));
  const out: { gig: Gig; item: PortfolioItem }[] = [];
  for (let round = 0; out.length < n && byCat.some((list) => list.length > round); round++) {
    for (const list of byCat) {
      const gig = list[round];
      if (gig && out.length < n) out.push({ gig, item: gig.portfolio[0] });
    }
  }
  return out;
}

function latestReviews(gigs: Gig[], n: number) {
  return gigs
    .flatMap((gig) => gig.reviews.map((review: GigReview) => ({ review, gig })))
    .sort((a, b) => b.review.at.localeCompare(a.review.at))
    .slice(0, n);
}

/** เลื่อนแถบรูปไปตำแหน่งใหม่แบบนุ่ม ๆ เหมือนคนปัด (ease-in-out ~0.7 วิ) — ทำเองเพราะ scroll-behavior ของเบราว์เซอร์เร็วไป/ถูกปิดเมื่อตั้งลดการเคลื่อนไหว */
function glideTo(el: HTMLElement, left: number, ms = 700) {
  const from = el.scrollLeft;
  const dist = left - from;
  if (!dist) return;
  const t0 = performance.now();
  const token = String(t0);
  el.dataset.glide = token;
  el.style.scrollSnapType = "none";
  const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const step = (now: number) => {
    if (el.dataset.glide !== token) return; // ผู้ใช้จับ/ปัดเอง → เลิกเลื่อนอัตโนมัติ
    const k = Math.min(1, (now - t0) / ms);
    el.scrollLeft = from + dist * ease(k);
    if (k < 1) requestAnimationFrame(step);
    else {
      el.style.scrollSnapType = "";
      delete el.dataset.glide;
    }
  };
  requestAnimationFrame(step);
}

/** แกลเลอรีบนสุดของหน้าบริการ: รูปหลักใหญ่ + แถบรูปย่อ · กดรูปแล้วขยายเต็มจอ ปัดดู/ปิดได้ */
function GigGallery({ gig }: { gig: Gig }) {
  const cover = { id: "cover", emoji: gig.emoji, tone: gig.tone };
  const slides: { id: string; title?: string; client?: string; caption?: string; emoji: string; tone: Gig["tone"]; photo?: string; price?: number }[] = gig.portfolio.some((p) => p.photo)
    ? gig.portfolio
    : [cover, ...gig.portfolio];
  const n = slides.length;
  const loop = n > 1;
  // วนลูป: เติมสำเนารูปสุดท้ายไว้หน้าสุด และรูปแรกไว้ท้ายสุด → ปัดจากรูปท้ายสุดแล้วกลับไปรูปแรกได้ (แล้วแอบเด้งกลับตำแหน่งจริงตอนหยุดเลื่อน)
  const track = loop ? [slides[n - 1], ...slides, slides[0]] : slides;
  const off = loop ? 1 : 0;
  const [at, setAt] = useState(0);
  const [open, setOpen] = useState(false);
  const [lbAt, setLbAt] = useState(0);
  const scroller = useRef<HTMLUListElement>(null);
  const settle = useRef<number | undefined>(undefined);
  const width = () => scroller.current?.clientWidth ?? 0;
  const jump = (el: HTMLElement, idx: number) => {
    el.style.scrollSnapType = "none";
    el.scrollLeft = idx * el.clientWidth;
    requestAnimationFrame(() => (el.style.scrollSnapType = ""));
  };
  // เริ่มที่รูปแรกจริง (ข้ามสำเนาหน้าสุด)
  useEffect(() => {
    if (scroller.current && loop) jump(scroller.current, 1);
  }, [loop]);
  // เลื่อนอัตโนมัติทุก 15 วิ · ผู้ใช้เลื่อน/แตะ/ลากค้าง → นับ 0 ใหม่ · หยุดตอนเปิดดูเต็มจอ
  const [touchTick, setTouchTick] = useState(0);
  const holding = useRef(false);
  const release = () => {
    holding.current = false;
    setTouchTick((t) => t + 1);
  };
  const grab = (el: HTMLElement) => {
    delete el.dataset.glide;
    el.style.scrollSnapType = "";
    holding.current = true;
    setTouchTick((t) => t + 1);
  };
  useEffect(() => {
    if (!loop || open) return;
    const timer = window.setTimeout(() => {
      const el = scroller.current;
      if (!el) return;
      if (holding.current) return setTouchTick((t) => t + 1);
      glideTo(el, (at + 1 + off) * el.clientWidth, 800);
    }, 15000);
    return () => window.clearTimeout(timer);
  }, [at, open, loop, off, touchTick]);
  const caption = (p: (typeof slides)[number]) => (
    <>
      <b className="text-ink">{p.title}</b>
      {p.client ? <span className="text-ink-muted"> · ทำให้ {p.client}</span> : null}
      {p.caption ? <span className="text-ink-muted"> · {p.caption}</span> : null}
      {p.price ? <span className="font-semibold text-ink"> · งานนี้ {baht(p.price)}</span> : null}
    </>
  );
  return (
    <section aria-label={`ภาพผลงาน ${n} ภาพ`} className="-mb-3 flex flex-col gap-0.5">
      <div className="relative -mx-4">
        <ul
          ref={scroller}
          onScroll={(e) => {
            const el = e.currentTarget;
            const raw = Math.round(el.scrollLeft / el.clientWidth);
            setAt(loop ? (raw - 1 + n) % n : raw);
            setTouchTick((t) => t + 1);
            if (loop) {
              window.clearTimeout(settle.current);
              // หยุดเลื่อนแล้ว ถ้าอยู่ที่สำเนา → เด้งไปรูปจริงแบบไม่เห็น
              settle.current = window.setTimeout(() => {
                if (el.dataset.glide) return;
                const i = Math.round(el.scrollLeft / el.clientWidth);
                if (i === 0) jump(el, n);
                else if (i === n + 1) jump(el, 1);
              }, 60);
            }
          }}
          onPointerDown={(e) => grab(e.currentTarget)}
          onPointerUp={release}
          onPointerCancel={release}
          onTouchStart={(e) => grab(e.currentTarget)}
          onTouchEnd={release}
          className="no-scrollbar flex snap-x snap-mandatory overflow-x-auto"
        >
          {track.map((p, k) => {
            const i = loop ? (k - 1 + n) % n : k;
            const clone = loop && (k === 0 || k === n + 1);
            return (
              <li key={`${p.id}-${k}`} aria-hidden={clone || undefined} aria-label={clone ? undefined : `ภาพ ${i + 1} จาก ${n}`} className="w-full shrink-0 snap-center px-4">
                <button
                  type="button"
                  tabIndex={clone ? -1 : undefined}
                  aria-label={`ขยายดูภาพ ${i + 1} จาก ${n}`}
                  onClick={() => {
                    setLbAt(i);
                    setOpen(true);
                  }}
                  className="relative block w-full text-left"
                >
                  <GigCover gig={p} eager className="aspect-[16/10] h-auto w-full rounded-[14px] md:aspect-[16/8] lg:max-h-[440px]" />
                </button>
              </li>
            );
          })}
        </ul>
        {loop ? (
          <span className="pointer-events-none absolute right-7 top-3 rounded-full bg-ink/70 px-2.5 py-1 text-xs font-semibold tabular-nums text-white" aria-hidden>
            {at + 1}/{n}
          </span>
        ) : null}
      </div>

      {loop ? (
        <div role="tablist" aria-label="เลื่อนดูภาพผลงาน" className="flex items-center justify-center gap-1.5">
          {slides.map((p, i) => (
            <button
              key={p.id}
              type="button"
              role="tab"
              aria-selected={i === at}
              aria-label={`ดูภาพ ${i + 1}`}
              onClick={() => scroller.current && glideTo(scroller.current, (i + off) * scroller.current.clientWidth)}
              className="relative grid h-5 min-w-5 place-items-center px-0.5 after:absolute after:-inset-y-3 after:inset-x-0 after:content-['']"
            >
              <span className={cn("block h-1.5 rounded-full transition-all", i === at ? "w-5 bg-orange-500" : "w-1.5 bg-ink/20")} />
            </button>
          ))}
        </div>
      ) : null}

      <Dialog.Root
        open={open}
        onOpenChange={(v) => {
          setOpen(v);
          if (!v) {
            setAt(lbAt);
            requestAnimationFrame(() => scroller.current?.scrollTo({ left: (lbAt + off) * width() }));
          }
        }}
      >
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-black/90" />
          <Dialog.Content aria-describedby={undefined} className="frame-fixed fixed inset-y-0 z-50 flex flex-col text-white outline-none">
            <Dialog.Title className="sr-only">ภาพผลงาน {gig.title}</Dialog.Title>
            <div className="flex items-center justify-between px-4 pb-2 pt-[calc(12px+env(safe-area-inset-top))]">
              <span className="rounded-full bg-[rgb(255_255_255/0.15)] px-3 py-1 text-sm font-semibold tabular-nums">
                {lbAt + 1}/{slides.length}
              </span>
              <Dialog.Close aria-label="ปิด" className="press grid size-10 place-items-center rounded-full bg-[rgb(255_255_255/0.15)]">
                <X className="size-5" aria-hidden />
              </Dialog.Close>
            </div>
            <ul
              ref={(el) => {
                if (el && el.dataset.init !== "1") {
                  el.dataset.init = "1";
                  el.scrollLeft = el.clientWidth * lbAt;
                }
              }}
              onScroll={(e) => setLbAt(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}
              className="no-scrollbar flex min-h-0 flex-1 snap-x snap-mandatory overflow-x-auto"
            >
              {slides.map((p, i) => (
                <li key={p.id} aria-label={`ภาพ ${i + 1} จาก ${slides.length}`} className="flex w-full shrink-0 snap-center items-center justify-center px-2">
                  <GigCover gig={p} className="aspect-[4/3] h-auto w-full rounded-2xl" />
                </li>
              ))}
            </ul>
            <div className="px-4 pb-[calc(20px+env(safe-area-inset-bottom))] pt-3 text-sm [&_b]:text-white [&_span]:!text-[rgb(255_255_255/0.8)]">
              {slides[Math.min(lbAt, slides.length - 1)].title ? caption(slides[Math.min(lbAt, slides.length - 1)]) : <span>ปัดซ้าย–ขวาเพื่อดูภาพถัดไป</span>}
              {slides.length > 1 ? <p className="mt-2 text-center text-xs text-[rgb(255_255_255/0.6)]">ปัดซ้าย–ขวาเพื่อดูภาพอื่น · กด ✕ เพื่อปิด</p> : null}
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </section>
  );
}

function Stars({ value }: { value: number }) {
  return (
    <p className="relative flex items-center gap-0.5">
      <span className="sr-only">{`${value} ดาว`}</span>
      {Array.from({ length: 5 }, (_, i) => (
        <StarGlyph key={i} on={i < value} className="text-[12px]" aria-hidden />
      ))}
    </p>
  );
}

/* ================================================================== */
/* F1b หน้าหมวด: ฟรีแลนซ์ทั้งหมดในหมวด · ค้นหา · กรองวิธีทำงาน · เรียงตาม     */
/* ================================================================== */

export function FreelanceCategoryScreen({ cat: catProp }: { cat?: string } = {}) {
  const router = useRouter();
  const routeParams = useParams<{ cat?: string }>();
  const params = useSearchParams();
  const raw = catProp ?? routeParams.cat ?? "all";
  const category: SkillCategory | "all" = isSkillCategory(raw) ? raw : "all";
  const isOther = category === "other";
  const q = params.get("q") ?? "";
  const type = isOther ? (params.get("type") ?? "") : "";
  const sub = isOther ? undefined : subcategoryOf(category, params.get("sub"));
  const sortParam = params.get("sort");
  const sort: GigSort = SORTS.find((s) => s.key === sortParam)?.key ?? "popular";
  const filters = readFilters((k) => params.get(k));
  const active = activeFilters(filters);
  // ช่องค้นหาตามคำใน URL เสมอ (หน้าที่เคยเปิดถูกเก็บไว้ จึงซิงก์ใหม่ทุกครั้งที่ URL เปลี่ยน)
  const [query, setQuery] = useState(q);
  const [lastQ, setLastQ] = useState(q);
  if (lastQ !== q) {
    setLastQ(q);
    setQuery(q);
  }
  const [sheet, setSheet] = useState(false);
  const [sortSheet, setSortSheet] = useState(false);
  const [draft, setDraft] = useState<Filters>(NO_FILTERS);
  const { data: gigs } = useQuery(`gigs:${category}:${q}`, () => data.listGigs({ category, query: q }));
  // ประเภทย่อยมาจากบริการทั้งหมดของหมวด (ไม่ขึ้นกับคำค้น จึงสลับประเภทได้ตลอด)
  const { data: allInCat } = useQuery(category === "all" ? null : `gigs:${category}:`, () => data.listGigs({ category }));
  const { data: users } = useQuery("users", () => data.listUsers());
  const ownerOf = (id: string) => users?.find((u) => u.id === id);
  const subtypes = subtypesOf(category, allInCat);
  const inType = gigs?.filter((g) => (!type || g.customType === type) && (!sub || inSubcategory(g, sub.q)));
  const shown = inType
    ? sortGigs(
        inType.filter((g) => passesFilters(g, filters)),
        sort,
      )
    : undefined;
  const draftCount = inType?.filter((g) => passesFilters(g, draft)).length;
  const catLabel = category === "all" ? ALL_SKILLS.label : skillOf(category).label;
  const label = type || sub?.label || catLabel;
  const go = (patch: Partial<CategoryQuery>) => router.replace(categoryHref({ cat: category, q, type, sub: sub?.key, sort, ...filters, ...patch }), { scroll: false });
  const openFilters = () => {
    setDraft(filters);
    setSheet(true);
  };
  return (
    <>
      <TopBar title={label} subtitle={shown ? `${sub ? `${catLabel} · ` : ""}${shown.length} บริการ${q ? ` · ค้นหา “${q}”` : ""}` : " "} backHref="/freelance" />
      <div className="flex flex-col gap-5 px-4 pb-10">
        {/* ค้นหา + ตัวกรอง อยู่แถวเดียว (ไม่ซ้อนหลายชั้นให้อึดอัด) */}
        <div className="flex items-center gap-2">
          <form
            role="search"
            onSubmit={(e) => {
              e.preventDefault();
              go({ q: query.trim() });
            }}
            className="relative min-w-0 flex-1"
          >
            <label htmlFor="cat-search" className="sr-only">
              ค้นหาใน{label}
            </label>
            <Search className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-ink-muted" aria-hidden />
            <input
              id="cat-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={category === "all" ? "ค้นหา เช่น โลโก้ ติวคณิต" : `ค้นหาใน${label}`}
              enterKeyHint="search"
              className="h-12 w-full rounded-2xl border border-ink/5 bg-white pl-12 pr-4 text-base shadow-soft outline-none placeholder:text-ink-muted focus-visible:border-orange-500 focus-visible:ring-4 focus-visible:ring-orange-500/20"
            />
          </form>
          <button
            type="button"
            onClick={openFilters}
            aria-haspopup="dialog"
            aria-label={active.length ? `ตัวกรอง (${active.length})` : "ตัวกรอง"}
            className={cn(
              "press relative grid size-12 shrink-0 place-items-center rounded-2xl shadow-soft outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30",
              active.length ? "bg-orange-500 text-ink" : "bg-white text-ink",
            )}
          >
            <SlidersHorizontal className="size-5" aria-hidden />
            {active.length ? <span className="absolute -right-1 -top-1 grid size-5 place-items-center rounded-full bg-red-600 text-[11px] font-bold text-white">{active.length}</span> : null}
          </button>
        </div>

        {/* ประเภทย่อยในหมวด */}
        {subtypes.length ? (
          <div role="radiogroup" aria-label={isOther ? "ประเภทงานในหมวดอื่น ๆ" : `ประเภทงานใน${catLabel}`} className="no-scrollbar -mx-4 -mt-1 flex gap-2 overflow-x-auto px-4 pb-1">
            <Chip role="radio" selected={isOther ? !type : !sub} onClick={() => go(isOther ? { type: "" } : { sub: "" })} className="h-9 px-3.5">
              ทุกประเภท
            </Chip>
            {subtypes.map((t) => (
              <Chip key={t.key} role="radio" selected={isOther ? type === t.key : sub?.key === t.key} onClick={() => go(isOther ? { type: t.key } : { sub: t.key })} className="h-9 px-3.5">
                {t.label} ({t.count})
              </Chip>
            ))}
          </div>
        ) : null}

        <section aria-labelledby="gig-list-title" className="flex flex-col gap-3">
          {active.length ? (
            <ul aria-label="ตัวกรองที่ใช้อยู่" className="-mt-1 flex flex-wrap items-center gap-2">
              {active.map((k) => (
                <li key={k}>
                  <button
                    type="button"
                    onClick={() => go({ ...filters, [k]: "all" } as Filters)}
                    aria-label={`เอาตัวกรอง ${filterPill(k, filters[k])} ออก`}
                    className="press inline-flex h-8 items-center gap-1 rounded-full bg-orange-50 px-3 text-xs font-semibold text-orange-700 outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30"
                  >
                    {filterPill(k, filters[k])}
                    <X className="size-3.5" aria-hidden />
                  </button>
                </li>
              ))}
              <li>
                <button type="button" onClick={() => go(NO_FILTERS)} className="h-8 px-1.5 text-xs font-semibold text-ink-muted underline-offset-2 hover:underline">
                  ล้างทั้งหมด
                </button>
              </li>
            </ul>
          ) : null}

          <div className="flex items-center justify-between gap-2">
            <h2 id="gig-list-title" className="min-w-0 truncate text-lg font-semibold text-ink">
              {q ? `ผลค้นหา “${q}”${category === "all" ? "" : ` ใน${label}`}` : category === "all" ? "บริการทุกหมวด" : sub ? `บริการ${sub.label}` : `บริการในหมวด${label}`}
            </h2>
            <button
              type="button"
              onClick={() => setSortSheet(true)}
              aria-haspopup="dialog"
              aria-label={`เรียงตาม: ${SORTS.find((o) => o.key === sort)?.label}`}
              className="press inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-white px-3 text-sm font-semibold text-ink shadow-soft outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30"
            >
              <ArrowUpDown className="size-4 text-ink-soft" aria-hidden />
              {SORTS.find((o) => o.key === sort)?.label}
            </button>
          </div>
          {!shown ? (
            <ListSkeleton rows={3} />
          ) : shown.length ? (
            <ul className="flex flex-col gap-2">
              {shown.map((g) => (
                <li key={g.id}>
                  <GigCard gig={g} owner={ownerOf(g.ownerId)} dense />
                </li>
              ))}
            </ul>
          ) : (
            <>
              <EmptyState
                goose="empty"
                title="ยังไม่มีบริการที่ตรงกัน"
                description={active.length ? "ลองเอาตัวกรองบางข้อออก หรือโพสต์งานให้ฟรีแลนซ์มาเสนอราคา" : q ? "ลองคำอื่น ดูทุกหมวด หรือโพสต์งานให้ฟรีแลนซ์มาเสนอราคา" : "ลองหมวดอื่น หรือโพสต์งานให้ฟรีแลนซ์มาเสนอราคา"}
              />
              {active.length ? (
                <Button variant="secondary" onClick={() => go(NO_FILTERS)}>
                  ล้างตัวกรอง
                </Button>
              ) : null}
            </>
          )}
        </section>

        {gigs ? <PostJobHint q={q} cat={category === "all" ? undefined : category} /> : null}

        <p className="flex items-start gap-2 text-xs text-ink-muted">
          <ShieldCheck className="mt-0.5 size-4 shrink-0 text-grass-700" aria-hidden />
          {FREELANCE_RULE}
        </p>
      </div>

      {/* แผงตัวกรอง: เลือกหลายข้อแล้วกดดูผลทีเดียว ปุ่มบอกจำนวนที่จะเจอ */}
      <Sheet open={sortSheet} onOpenChange={setSortSheet}>
        <SheetContent>
          <SheetTitle>เรียงตาม</SheetTitle>
          <SheetDescription>เลือกวิธีเรียงรายการบริการ</SheetDescription>
          <ul role="radiogroup" aria-label="เรียงตาม" className="mt-3 flex flex-col gap-2">
            {SORTS.map((o) => (
              <li key={o.key}>
                <button
                  type="button"
                  role="radio"
                  aria-checked={sort === o.key}
                  onClick={() => {
                    go({ sort: o.key });
                    setSortSheet(false);
                  }}
                  className={cn(
                    "press flex h-12 w-full items-center justify-between rounded-2xl px-4 text-left text-base font-semibold outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30",
                    sort === o.key ? "bg-orange-100 text-orange-700" : "bg-white text-ink shadow-soft",
                  )}
                >
                  {o.label}
                  {sort === o.key ? <Check className="size-5" aria-hidden /> : null}
                </button>
              </li>
            ))}
          </ul>
        </SheetContent>
      </Sheet>

      <Sheet open={sheet} onOpenChange={setSheet}>
        <SheetContent>
          <SheetTitle>ตัวกรอง</SheetTitle>
          <SheetDescription>ราคา = ราคาเริ่มต้น (ขั้นต่ำที่ฟรีแลนซ์รับงาน) · ราคาจริงตามใบเสนอราคา</SheetDescription>
          <div className="flex flex-col gap-5 py-4">
            {FILTER_KEYS.map((k) => (
              <div key={k} role="radiogroup" aria-label={FILTER_GROUPS[k].label} className="flex flex-col gap-2">
                <p className="text-sm font-semibold text-ink">{FILTER_GROUPS[k].label}</p>
                <div className={k === "price" ? "grid grid-cols-3 gap-2" : "flex flex-wrap gap-2"}>
                  {FILTER_GROUPS[k].options.map((o) => (
                    <Chip
                      key={o.key}
                      role="radio"
                      selected={draft[k] === o.key}
                      onClick={() => setDraft((d) => ({ ...d, [k]: o.key }) as Filters)}
                      className={k === "price" ? "justify-center whitespace-nowrap px-1.5 text-[13px]" : undefined}
                    >
                      {o.label}
                    </Chip>
                  ))}
                </div>
              </div>
            ))}
          </div>
          <div className="sticky bottom-0 -mx-4 grid grid-cols-[auto_1fr] gap-2 border-t border-line bg-white px-4 pt-3">
            <Button variant="secondary" size="lg" onClick={() => setDraft(NO_FILTERS)}>
              ล้าง
            </Button>
            <Button
              size="lg"
              disabled={draftCount === 0}
              onClick={() => {
                setSheet(false);
                go(draft);
              }}
            >
              {draftCount === undefined ? "ดูผลลัพธ์" : draftCount ? `ดู ${draftCount} บริการ` : "ไม่มีบริการที่ตรงกัน"}
            </Button>
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}

/* ================================================================== */
/* F2 หน้าบริการ: ผลงาน · ราคาเริ่มต้น · รีวิว · ขอใบเสนอราคา              */
/* ================================================================== */

export function GigScreen() {
  const router = useRouter();
  const { id } = useParams<{ id: string }>();
  const { data: gig, loading } = useQuery(`gig:${id}`, () => data.getGig(id));
  const ownerId = gig?.ownerId;
  const { data: owner } = useQuery(ownerId ? `user:${ownerId}` : null, () => data.getUser(ownerId ?? ""));
  const { data: users } = useQuery("users", () => data.listUsers());
  const { caps, me } = useCapabilities();
  const openThread = useMutation(data.openGigThread);
  const [gate, setGate] = useState(false);
  const [starFilter, setStarFilter] = useState<StarFilter>("all");

  if (loading && !gig) return <PageSkeleton />;
  if (!gig)
    return (
      <>
        <TopBar title="ไม่พบบริการ" backHref="/freelance" />
        <EmptyState
          goose="error"
          title="ไม่พบบริการนี้"
          description="อาจถูกปิดไปแล้ว ลองดูบริการอื่น"
          action={
            <Button asChild>
              <Link href="/freelance">ดูบริการทั้งหมด</Link>
            </Button>
          }
        />
      </>
    );

  const history = priceHistory(gig);
  const isMine = me?.id === gig.ownerId;
  const paused = gig.status === "paused";

  /** ทักถามก่อน (ยังไม่พร้อมส่งรายละเอียด) */
  const ask = async () => {
    if (!caps.canRequest) return setGate(true);
    const opener = say(`สวัสดี สนใจ “${gig.title}” ขอถามรายละเอียดก่อนหน่อย`); // B-14: ข้อความร่างตามภาษาที่ใช้
    // ไม่ส่งแทนผู้ใช้ → เติมข้อความไว้ในช่องพิมพ์ให้กดส่งเอง
    const res = await openThread.mutate(gig.id);
    if (res.ok) router.push(`/chat/${res.value}?draft=${encodeURIComponent(opener)}`);
  };

  return (
    <>
      <TopBar
        title={typeLabel(gig)}
        backHref={categoryHrefOf(gig)}
        right={isMine ? undefined : <IconButton aria-label="รายงานบริการนี้" size="icon-sm" icon={<Flag />} onClick={() => router.push(`/report?target=gig:${gig.id}`)} />}
      />
      <div className="flex flex-col gap-5 px-4 pb-36">
        {paused ? (
          isMine ? (
            <Notice tone="warn" title="บริการนี้พักไว้">
              ลูกค้าไม่เห็นในรายการ แต่ลิงก์เดิมยังเปิดได้ · เปิดรับงานอีกครั้งได้ที่ “จัดการบริการ”
            </Notice>
          ) : (
            <Notice tone="info" title="ฟรีแลนซ์พักบริการนี้ชั่วคราว">
              ยังทักถามได้ แต่อาจตอบช้ากว่าปกติ
            </Notice>
          )
        ) : null}
        <GigGallery gig={gig} />

        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <SkillTag gig={gig} />
            <WorkModeTag mode={gig.mode} className="px-2.5 py-1 text-xs" />
            {paused ? (
              <Badge size="sm">
                <PauseCircle aria-hidden /> พักไว้
              </Badge>
            ) : null}
          </div>
          <h2 className="text-2xl font-semibold leading-snug text-ink">{gig.title}</h2>
          <p className="text-ink-soft">{gig.summary}</p>
          <GigTags tags={gig.tags} />
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-ink-muted">
            {gig.reviews.length ? (
              <span className="flex items-center gap-1">
                <StarGlyph className="text-[13px]" />
                <b className="text-ink">{(gig.reviews.reduce((s, r) => s + r.rating, 0) / gig.reviews.length).toFixed(1)}</b> {` (${gig.reviews.length} รีวิว)`}
              </span>
            ) : gig.ordersDone ? null : (
              <Badge tone="sky" size="sm">
                บริการใหม่
              </Badge>
            )}
            {gig.ordersDone ? <span>จ้างแล้ว {gig.ordersDone} ครั้ง</span> : null}
            <span className="flex items-center gap-1">
              <Clock3 className="size-4" aria-hidden />
              ตอบใน ~{gig.responseHours} ชม.
            </span>
          </p>
        </div>

        {/* คนรับทำ */}
        {owner ? (
          <Link href={`/users/${owner.id}`} className="press flex items-center gap-3 rounded-[22px] bg-white p-3 shadow-soft outline-none">
            <Avatar name={owner.name} tone={owner.tone} src={owner.avatar} verified={owner.verified} />
            <span className="min-w-0 flex-1">
              <span className="block font-semibold text-ink">{owner.name}</span>
              <span className="block truncate text-sm text-ink-muted">
                {owner.faculty}
                {owner.year ? ` ปี ${owner.year}` : ""}
              </span>
              <Badge tone="grass" size="sm" className="mt-1">
                <ShieldCheck aria-hidden /> นักศึกษา มจธ. ยืนยันแล้ว
              </Badge>
            </span>
            <span className="shrink-0 text-sm font-semibold text-orange-700">ดูโปรไฟล์</span>
          </Link>
        ) : null}

        <Tabs defaultValue="price" className="gap-3">
          <TabsList className="gap-0.5 rounded-xl p-0.5 [&>button]:h-9 [&>button]:rounded-lg [&>button]:text-[13px]">
            <TabsTrigger value="price">ราคา</TabsTrigger>
            <TabsTrigger value="detail">รายละเอียด</TabsTrigger>
            <TabsTrigger value="reviews">{`รีวิว (${gig.reviews.length})`}</TabsTrigger>
            {isMine ? null : <TabsTrigger value="how">วิธีจ้าง</TabsTrigger>}
          </TabsList>
          <TabsContent value="price" className="flex flex-col gap-4">
            {/* ราคาเริ่มต้น + ขอบเขต (D-094 แทนแพ็กเกจ) */}
            <section aria-label="ราคาและขอบเขตงาน" className="flex flex-col gap-3">
              <div className="flex flex-col gap-3 rounded-[22px] bg-white p-4 shadow-soft">
                <p className="font-semibold text-ink">เรื่องราคา (ราคาเริ่มต้นดูที่แถบล่าง)</p>
                <p className="-mt-2 text-sm text-ink-muted">
                  {isMine
                    ? "ราคาต่ำสุดที่คุณรับ · ลูกค้าทักแชทมาคุยกัน พอตกลงได้คุณส่งข้อเสนอ (ไม่ต่ำกว่านี้ ไม่มีเพดาน)"
                    : "ราคาต่ำสุดที่รับงาน · ราคาจริงขึ้นกับรายละเอียด — ทักแชทคุยกันก่อน พอตกลงได้ฟรีแลนซ์จะส่งข้อเสนอ (รายละเอียด ราคา กำหนดส่ง) ให้คุณกดรับหรือปฏิเสธ"}
                </p>
                <p className="flex items-start gap-2 rounded-xl bg-cream px-3 py-2 text-sm text-ink-soft">
                  <History className="mt-0.5 size-4 shrink-0 text-ink-muted" aria-hidden />
                  {history ? (
                    <span>
                      งานที่รับจริงล่าสุด <b className="text-ink">{history.min === history.max ? baht(history.min) : `${baht(history.min)}–${history.max.toLocaleString("th-TH")}`}</b> ({history.count} งาน)
                    </span>
                  ) : gig.portfolio.some((p) => p.price) ? (
                    <span>ยังไม่มีประวัติงานในแอป · ดูราคาจริงของผลงานตัวอย่างในภาพด้านบน</span>
                  ) : (
                    <span>บริการใหม่ ยังไม่มีประวัติราคา</span>
                  )}
                </p>
                <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-ink-soft">
                  <span className="flex items-center gap-1">
                    <Clock3 className="size-4" aria-hidden />
                    {gig.mode === "onsite" ? `นัดได้ภายใน ~${gig.days} วัน` : `ส่งงานโดยทั่วไป ~${gig.days} วัน`}
                  </span>
                  <span className="flex items-center gap-1">
                    <RotateCcw className="size-4" aria-hidden />
                    ขอแก้ได้ไม่จำกัด
                  </span>
                </p>
                <div>
                  <p className="text-xs font-semibold text-ink-muted">ทำอะไรได้บ้าง</p>
                  <ul className="mt-1 flex flex-col gap-1.5">
                    {gig.includes.map((x) => (
                      <li key={x} className="flex items-start gap-2 text-sm text-ink">
                        <Check className="mt-0.5 size-4 shrink-0 text-grass-700" aria-hidden />
                        {x}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </section>
          </TabsContent>
          <TabsContent value="detail" className="flex flex-col gap-4">
            {/* วิธีทำงาน */}
            <div className="flex items-start gap-3 rounded-[22px] bg-white p-4 shadow-soft">
              <span className={cn("grid size-10 shrink-0 place-items-center rounded-xl", gig.mode === "online" ? "bg-sky-100 text-sky-700" : "bg-sun-100 text-sun-700")}>
                {gig.mode === "online" ? <Laptop className="size-5" aria-hidden /> : <MapPin className="size-5" aria-hidden />}
              </span>
              <div className="min-w-0 text-sm">
                <p className="font-semibold text-ink">{WORK_MODE[gig.mode].label}</p>
                <p className="text-ink-soft">{gig.mode === "online" ? WORK_MODE.online.hint : `รับนัดเจอ: ${gig.area ?? "ตกลงกันในแชท"}`}</p>
                {gig.mode !== "online" ? <p className="mt-1 text-xs text-ink-muted">{ONSITE_RULE}</p> : null}
              </div>
            </div>

            {/* รายละเอียด */}
            {gig.description ? (
              <section aria-labelledby="gig-detail" className="flex flex-col gap-2">
                <div className="rounded-[22px] bg-white p-4 shadow-soft">
                  <p className="mb-1.5 text-xs font-semibold text-ink-muted">เกี่ยวกับบริการนี้</p>
                  <p className="whitespace-pre-line text-[15px] leading-relaxed text-ink-soft">{gig.description}</p>
                </div>
              </section>
            ) : null}
          </TabsContent>
          {isMine ? null : (
            <TabsContent value="how" className="flex flex-col gap-3">
              <section aria-labelledby="gig-steps" className="flex flex-col gap-3">
                <HireSteps />
              </section>
            </TabsContent>
          )}
          <TabsContent value="reviews" className="flex flex-col gap-3">
            {/* รีวิว */}
            <section aria-label="รีวิวจากผู้จ้าง" className="flex flex-col gap-3">
              {gig.reviews.length ? (
                <div className="flex items-center gap-4 rounded-[22px] bg-white p-4 shadow-soft">
                  <p className="text-4xl font-bold tabular-nums text-ink">{gig.rating.toFixed(1)}</p>
                  <div className="min-w-0 text-sm text-ink-muted">
                    <Stars value={Math.round(gig.rating)} />
                    <p className="mt-1">
                      จาก {gig.reviews.length} รีวิว{gig.ordersDone ? ` · จ้างแล้ว ${gig.ordersDone} ครั้ง` : ""}
                    </p>
                  </div>
                </div>
              ) : null}
              <ReviewFilter ratings={gig.reviews.map((r) => r.rating)} value={starFilter} onChange={setStarFilter} />
              {gig.reviews.length ? (
                <ul className="flex flex-col gap-2.5">
                  {gig.reviews.filter((r) => starFilter === "all" || Math.round(r.rating) === starFilter).length === 0 ? (
                    <li className="py-4 text-center text-sm text-ink-muted">{`ยังไม่มีรีวิว ${starFilter} ดาว`}</li>
                  ) : null}
                  {gig.reviews
                    .filter((r) => starFilter === "all" || Math.round(r.rating) === starFilter)
                    .map((r) => {
                      const from = users?.find((u) => u.id === r.fromId);
                      return (
                        <li key={r.id} className="flex gap-3 rounded-[22px] bg-white p-3.5 shadow-soft">
                          <Avatar name={from?.name ?? "?"} tone={from?.tone} src={from?.avatar} size="sm" />
                          <div className="min-w-0 flex-1">
                            <p className="flex items-center justify-between gap-2 text-sm">
                              <b className="truncate text-ink">{from?.name ?? "ผู้จ้าง"}</b>
                              <span className="shrink-0 text-xs text-ink-muted">{timeAgo(r.at)}</span>
                            </p>
                            <Stars value={r.rating} />
                            <p className="mt-1 text-sm text-ink" translate="no">
                              {r.comment}
                            </p>
                            {from?.faculty.startsWith("บุคคลทั่วไป") ? <p className="mt-1 text-xs text-ink-muted">{from.faculty}</p> : null}
                          </div>
                        </li>
                      );
                    })}
                </ul>
              ) : (
                <p className="rounded-[22px] bg-white p-4 text-center text-sm text-ink-muted shadow-soft">{isMine ? "ยังไม่มีรีวิว — รีวิวขึ้นที่นี่หลังลูกค้าอนุมัติงาน" : "ยังไม่มีรีวิว — เป็นผู้จ้างคนแรกได้เลย"}</p>
              )}
            </section>
          </TabsContent>
        </Tabs>

        <p className="flex items-start gap-2 text-xs text-ink-muted">
          <ShieldCheck className="mt-0.5 size-4 shrink-0 text-grass-700" aria-hidden />
          {FREELANCE_RULE} · จ่ายผ่านแอปเท่านั้น ระบบถือเงินไว้จน{isMine ? "ผู้จ้าง" : "คุณ"}อนุมัติงาน
        </p>
      </div>

      <StickyAction>
        {isMine ? (
          <div className="flex flex-col gap-1">
            <div className="grid grid-cols-2 gap-2">
              <Button asChild size="lg" variant="secondary">
                <Link href="/ant/services">จัดการบริการ</Link>
              </Button>
              <Button asChild size="lg">
                <Link href={`/ant/services/${gig.id}`}>
                  <PencilLine aria-hidden /> แก้ไขบริการ
                </Link>
              </Button>
            </div>
            <p className="text-center text-xs text-ink-muted">นี่คือบริการของคุณ · ลูกค้าจะทักมาที่แชท</p>
          </div>
        ) : (
          <div className="flex items-center gap-3">
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs text-ink-muted">ราคาเริ่มต้น</p>
              <p className="text-xl font-bold tabular-nums leading-tight text-ink">{baht(gig.minPrice)}</p>
              <p className="truncate text-[11px] text-ink-muted">คุยก่อน ตกลงแล้วค่อยจ่าย · ตอบใน ~{gig.responseHours} ชม.</p>
            </div>
            <Button size="lg" className="shrink-0 px-6" loading={openThread.pending} onClick={ask}>
              <MessageCircle aria-hidden /> ทักแชทก่อน
            </Button>
          </div>
        )}
      </StickyAction>

      <GateSheet need="request" open={gate} onOpenChange={setGate} />
    </>
  );
}
