"use client";

import { Minus, Plus } from "lucide-react";
import { cn } from "@/lib/utils";

export function QtyStepper({
  value,
  onChange,
  min = 1,
  max = 20,
  label = "จำนวน",
  className,
}: {
  value: number;
  onChange: (next: number) => void;
  min?: number;
  max?: number;
  label?: string;
  className?: string;
}) {
  const btn =
    "press grid size-11 place-items-center rounded-full border border-line bg-white text-ink shadow-pop-sm [--press-depth:3px] disabled:opacity-40 disabled:shadow-none";
  return (
    <div role="group" aria-label={label} className={cn("inline-flex items-center gap-3", className)}>
      <button type="button" className={btn} aria-label="ลดจำนวน" disabled={value <= min} onClick={() => onChange(Math.max(min, value - 1))}>
        <Minus className="size-5" strokeWidth={3} aria-hidden />
      </button>
      <output aria-live="polite" className="min-w-8 text-center font-display text-xl font-bold text-ink">
        {value}
      </output>
      <button type="button" className={btn} aria-label="เพิ่มจำนวน" disabled={value >= max} onClick={() => onChange(Math.min(max, value + 1))}>
        <Plus className="size-5" strokeWidth={3} aria-hidden />
      </button>
    </div>
  );
}
