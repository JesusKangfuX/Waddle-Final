"use client";

import { Star } from "lucide-react";
import { cn } from "@/lib/utils";

/** ตัวกรองรีวิวตามจำนวนดาว: ทั้งหมด / 1 / 2 / 3 / 4 / 5 ดาว พร้อมจำนวนรีวิวของแต่ละระดับ (แสดงครบทุกระดับเสมอ) */
export type StarFilter = "all" | 1 | 2 | 3 | 4 | 5;

export function ReviewFilter({ ratings, value, onChange }: { ratings: number[]; value: StarFilter; onChange: (v: StarFilter) => void }) {
  const count = (n: number) => ratings.filter((r) => Math.round(r) === n).length;
  const stars = [1, 2, 3, 4, 5] as const;
  const options: { key: StarFilter; label: React.ReactNode; n: number }[] = [
    { key: "all", label: "ทั้งหมด", n: ratings.length },
    ...stars.map((n) => ({
      key: n as StarFilter,
      n: count(n),
      label: (
        <>
          {n} <Star className="size-4 fill-sun-400 text-sun-400" aria-hidden />
        </>
      ),
    })),
  ];
  return (
    <div role="radiogroup" aria-label="กรองรีวิวตามดาว" className="grid grid-cols-[auto_repeat(5,minmax(0,1fr))] gap-1.5 py-0.5">
      {options.map((o) => (
        <button
          key={String(o.key)}
          type="button"
          role="radio"
          aria-checked={value === o.key}
          onClick={() => onChange(o.key)}
          className={cn(
            "press inline-flex h-8 shrink-0 items-center gap-1 rounded-full border-2 px-1 text-[13px] first:px-3 outline-none transition-colors focus-visible:ring-4 focus-visible:ring-orange-500/30",
            value === o.key ? "border-orange-500 bg-orange-50 font-semibold text-orange-700" : "border-transparent bg-white font-medium text-ink shadow-soft",
          )}
        >
          {o.label}
          <span className="text-xs text-ink-muted">{o.n}</span>
        </button>
      ))}
    </div>
  );
}
