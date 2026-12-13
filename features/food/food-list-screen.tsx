"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useDeferredValue, useState } from "react";
import { ChevronLeft, ChevronRight, Heart, Search } from "lucide-react";
import { ArtTile } from "@/components/ui/task-art";
import { data, useQuery, type Canteen, type StoreCategory } from "@/lib/data";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import { goBack } from "@/lib/nav-history";
import { EmptyState } from "@/components/ui/empty-state";
import { ListSkeleton } from "@/components/ui/skeleton";
import { PickupPointPicker } from "@/components/ui/pickup-point-picker";
import { StoreCard } from "@/features/food/store-card";
import { BrandRow } from "@/features/home/brand-row";

export const STORE_CATEGORIES: { key: StoreCategory | "all"; label: string }[] = [
  { key: "all", label: "ทั้งหมด" },
  { key: "rice", label: "ข้าว" },
  { key: "noodle", label: "เส้น" },
  { key: "drink", label: "เครื่องดื่ม" },
  { key: "healthy", label: "สุขภาพ" },
  { key: "dessert", label: "ของหวาน" },
  { key: "snack", label: "ของว่าง" },
];

/** โรงอาหาร / ศูนย์อาหาร (D-088 · D-092 · D-114) — ข้อมูลร้านจากมดหิ้ว · N19 = ตึกแถว CB2–CB1 · S14 = KFC · S6 = หอหญิง · S5 = หอชาย */
const CANTEENS: { key: Canteen; label: string; place: string; same: boolean }[] = [
  { key: "girls", label: "หอหญิง", place: "โรงอาหารหอหญิง (S6)", same: true },
  { key: "boys", label: "หอชาย", place: "โรงอาหารหอชาย (S5)", same: true },
  { key: "kfc", label: "ศูนย์อาหาร KFC", place: "ศูนย์อาหาร KFC (S14)", same: true },
  { key: "cb", label: "N19", place: "N19", same: true },
  { key: "campus", label: "ร้านอื่นในมอ", place: "ร้านอื่นในมอ (KAMU KAMU · Café Amazon · Starbucks)", same: false },
];

export function FoodListScreen() {
  const router = useRouter();
  const params = useSearchParams();
  const initial = CANTEENS.find((c) => c.key === params.get("c"))?.key ?? "girls";
  const [canteen, setCanteen] = useState<Canteen>(initial);
  const [query, setQuery] = useState("");
  const q = useDeferredValue(query.trim().toLowerCase());
  const { data: all, loading } = useQuery("stores:all", () => data.listStores("all"));
  const { data: rounds } = useQuery("rounds", () => data.listRounds());
  const { data: cart } = useQuery("cart", () => data.getCart());
  const { data: points } = useQuery("pickup-points", () => data.listPickupPoints());
  const cur = CANTEENS.find((c) => c.key === canteen);
  // ค้นหา = ค้นทุกโรงอาหาร · ไม่ค้นหา = เฉพาะโรงอาหารที่เลือก
  const stores = (all ?? []).filter((s) => (q ? s.canteen && `${s.name} ${s.tagline}`.toLowerCase().includes(q) : s.canteen === canteen));
  const shown = stores;
  const place = q ? "ผลการค้นหา" : (cur?.place ?? "");

  return (
    <>
      {/* P-17: หัวข้อหลักของหน้า (หัวหน้าเป็นที่อยู่จัดส่ง ไม่มีชื่อหน้า) */}
      <h1 className="sr-only">สั่งอาหารในมอ</h1>
      <header className="sticky top-0 z-30 flex items-center gap-1 bg-cream/95 px-2 py-2 backdrop-blur">
        <button
          type="button"
          aria-label="ย้อนกลับ"
          onClick={() => goBack(router, "/")}
          className="press grid size-11 place-items-center rounded-full outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30"
        >
          <ChevronLeft className="size-6" aria-hidden />
        </button>
        <div className="min-w-0 flex-1">
          <p className="px-2 text-xs text-ink-muted">ส่งที่</p>
          <PickupPointPicker
            variant="chip"
            id="food-location"
            label="ส่งที่"
            value={cart?.pickupPointId ?? "pp-lecture"}
            onChange={(id) => {
              void data.setCartPickup(id);
              const name = points?.find((p) => p.id === id)?.name;
              if (name) toast(`ส่งที่ “${name}” แล้ว`, "success");
            }}
          />
        </div>
        <Link href="/favorites" aria-label="ที่ชื่นชอบ" className="press grid size-11 place-items-center rounded-full outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30">
          <Heart className="size-6" aria-hidden />
        </Link>
      </header>
      <div className="flex flex-col gap-5 px-4 pb-24">
        <label className="relative block">
          <span className="sr-only">ค้นหาร้านหรือเมนู</span>
          <Search className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-ink-muted" aria-hidden />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="ค้นหาร้านอาหาร"
            className="h-12 w-full rounded-2xl border border-ink/5 bg-white pl-12 pr-4 text-base shadow-soft outline-none placeholder:text-ink-muted focus-visible:border-orange-500 focus-visible:ring-4 focus-visible:ring-orange-500/20"
          />
        </label>

        <section aria-labelledby="food-brands" className="flex flex-col gap-3">
          <h2 id="food-brands" className="text-lg font-semibold text-ink">
            แบรนด์แนะนำ
          </h2>
          <BrandRow />
        </section>

        {rounds && rounds.length > 0 ? (
          <Link href="/food/rounds" className="flex items-center gap-3 rounded-2xl bg-sky-100 p-3 outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30">
            <ArtTile emoji="🛵" className="rounded-full bg-white" />
            <span className="flex-1 text-sm text-ink-soft">
              <span className="block font-semibold text-ink">สั่งรวมรอบ {rounds.length} รอบกำลังจะออก</span>
              ฝากไปกับคนรับงานที่ไปร้านอยู่แล้ว ค่าหิ้วถูกลง
            </span>
            <ChevronRight className="size-5 shrink-0 text-ink-muted" aria-hidden />
          </Link>
        ) : null}

        <section aria-labelledby="food-zone" className="flex flex-col gap-3">
          <h2 id="food-zone" className="text-lg font-semibold text-ink">
            ร้านในมอ
          </h2>
          <div role="radiogroup" aria-label="โรงอาหาร" className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
            {CANTEENS.map((c) => (
              <button
                key={c.key}
                type="button"
                role="radio"
                aria-checked={canteen === c.key}
                onClick={() => (setQuery(""), setCanteen(c.key))}
                className={cn(
                  "press h-10 shrink-0 rounded-full px-4 text-sm font-semibold outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30",
                  canteen === c.key ? "bg-orange-500 text-white" : "bg-white text-ink-soft shadow-soft",
                )}
              >
                {c.label}
              </button>
            ))}
          </div>
          <p className="text-sm text-ink-muted">
            {place} · {loading && !all ? "กำลังโหลดร้าน…" : `${shown.length} ร้าน`}
            {!q && cur?.same ? <> · สั่งหลายร้านในที่เดียวกันรวมตะกร้า ค่าหิ้วครั้งเดียว</> : null}
          </p>
          {loading && !all ? (
            <ListSkeleton rows={4} />
          ) : shown.length ? (
            <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6">
              {shown.map((s) => (
                <StoreCard key={s.id} store={s} variant="tile" />
              ))}
            </div>
          ) : (
            <EmptyState goose="searching" title="ยังไม่มีร้านที่ตรงกัน" description="ลองเปลี่ยนหมวด โรงอาหาร หรือคำค้นหา" />
          )}
          {/* อื่น ๆ: อยากได้ของที่ไม่มีในรายการ → ฝากซื้อแบบเขียนเอง (D-088) */}
          {stores.length ? (
            <Link
              href="/request/new?category=buy"
              className="press flex items-center gap-3 rounded-2xl border-2 border-dashed border-orange-100 bg-white p-3 outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30"
            >
              <ArtTile emoji="✨" className="size-14 rounded-2xl" artClassName="size-9" />
              <span className="min-w-0 flex-1">
                <span className="block font-bold text-ink">อื่น ๆ</span>
                <span className="block text-sm text-ink-muted">อยากได้อย่างอื่นนอกเมนู หรือร้านที่ไม่มีในรายการ เขียนบอกได้เลย</span>
              </span>
              <ChevronRight className="size-5 shrink-0 text-ink-muted" aria-hidden />
            </Link>
          ) : null}
        </section>
      </div>
    </>
  );
}
