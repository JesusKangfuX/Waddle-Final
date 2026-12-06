"use client";

import Link from "next/link";
import { useState } from "react";
import { Users } from "lucide-react";
import { data, useQuery, type StoreCategory } from "@/lib/data";
import { Chip } from "@/components/ui/chip";
import { EmptyState } from "@/components/ui/empty-state";
import { ExampleTag } from "@/components/ui/example-tag";
import { ListSkeleton } from "@/components/ui/skeleton";
import { TopBar } from "@/components/ui/top-bar";
import { StoreCard } from "@/features/food/store-card";
import { CartBar } from "@/features/food/cart-bar";

export const STORE_CATEGORIES: { key: StoreCategory | "all"; label: string }[] = [
  { key: "all", label: "ทั้งหมด" },
  { key: "rice", label: "ข้าว" },
  { key: "noodle", label: "เส้น" },
  { key: "drink", label: "เครื่องดื่ม" },
  { key: "healthy", label: "สุขภาพ" },
  { key: "dessert", label: "ของหวาน" },
  { key: "snack", label: "ของว่าง" },
];

export function FoodListScreen() {
  const [category, setCategory] = useState<StoreCategory | "all">("all");
  const { data: stores, loading } = useQuery(`stores:${category}`, () => data.listStores(category));
  const { data: rounds } = useQuery("rounds", () => data.listRounds());

  return (
    <>
      <TopBar title="ฝากซื้ออาหาร" subtitle={<ExampleTag label="ร้านและราคาเป็นตัวอย่าง" className="mt-0.5" />} />
      <div className="flex flex-col gap-4 px-4 pb-action">
        {rounds && rounds.length > 0 ? (
          <Link
            href="/food/rounds"
            className="flex items-center gap-3 rounded-xl border border-line bg-sky-100 p-3 shadow-pop-sm"
          >
            <span className="grid size-11 shrink-0 place-items-center rounded-full border border-line bg-sky-300">
              <Users className="size-5 text-ink" aria-hidden />
            </span>
            <span className="flex-1 text-sm text-ink-soft">
              <span className="block font-bold text-ink">สั่งรวมรอบ {rounds.length} รอบกำลังจะออก</span>
              ฝากไปกับมดที่ไปร้านอยู่แล้ว ค่าหิ้วถูกลง
            </span>
          </Link>
        ) : null}
        <div role="group" aria-label="หมวดร้าน" className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 py-1">
          {STORE_CATEGORIES.map((c) => (
            <Chip key={c.key} selected={category === c.key} onClick={() => setCategory(c.key)}>
              {c.label}
            </Chip>
          ))}
        </div>
        {loading && !stores ? (
          <ListSkeleton rows={4} />
        ) : stores && stores.length > 0 ? (
          <div className="flex flex-col gap-3">
            {stores.map((s) => (
              <StoreCard key={s.id} store={s} />
            ))}
          </div>
        ) : (
          <EmptyState goose="searching" title="ยังไม่มีร้านหมวดนี้" description="ลองเลือกหมวดอื่นดูนะ" />
        )}
      </div>
      <CartBar />
    </>
  );
}
