"use client";

import Link from "next/link";
import { useState } from "react";
import { Check, ChevronDown, Map as MapIcon, MapPin, ShieldCheck } from "lucide-react";
import { data, useQuery } from "@/lib/data";
import { ExampleTag } from "@/components/ui/example-tag";
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

/**
 * เลือกจุดนัดรับ — ค่าเริ่มต้นของทุกฟอร์ม (กฎความปลอดภัย: ส่งที่จุดนัดรับก่อนเสมอ)
 */
export function PickupPointPicker({
  value,
  onChange,
  label = "จุดนัดรับ",
  id,
  variant = "field",
}: {
  value: string;
  onChange: (id: string) => void;
  label?: string;
  id?: string;
  /** hero = การ์ดเด่น (ส่งที่ไหน) · field = ช่องในฟอร์ม · chip = เม็ดเล็กบนหัวหน้าแรก */
  variant?: "field" | "hero" | "chip";
}) {
  const [open, setOpen] = useState(false);
  const { data: points } = useQuery("pickup-points", () => data.listPickupPoints());
  const current = points?.find((p) => p.id === value);
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        {variant === "chip" ? (
          <button
            id={id}
            type="button"
            aria-label={`${label}: ${current?.name ?? "ยังไม่ได้เลือก"} — แตะเพื่อเปลี่ยน`}
            className="inline-flex min-h-10 max-w-full items-center gap-1.5 rounded-full px-2 text-sm font-semibold text-ink outline-none hover:bg-ink/5 focus-visible:ring-4 focus-visible:ring-orange-500/30"
          >
            <MapPin className="size-[18px] shrink-0 fill-orange-100 text-orange-600" strokeWidth={2.4} aria-hidden />
            <span className="truncate">{current?.name ?? "เลือกจุดนัดรับ"}</span>
            <ChevronDown className="size-4 shrink-0 text-orange-600" strokeWidth={2.6} aria-hidden />
          </button>
        ) : variant === "hero" ? (
          <button
            id={id}
            type="button"
            aria-label={`${label}: ${current?.name ?? "ยังไม่ได้เลือก"} — แตะเพื่อเปลี่ยน`}
            className="press group flex w-full items-center gap-3 rounded-2xl border border-orange-100 bg-orange-50 p-3 text-left outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30"
          >
            <span className="relative grid size-12 shrink-0 place-items-center rounded-full bg-orange-500 text-ink">
              <MapPin className="size-6" strokeWidth={2.4} aria-hidden />
              <span aria-hidden className="absolute inset-0 -z-0 animate-ping rounded-full bg-orange-500/30 motion-reduce:hidden" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-xs font-bold text-orange-700">{label}</span>
              <span className="block truncate text-lg font-bold leading-snug text-ink">{current?.name ?? "เลือกจุดนัดรับ"}</span>
              {current ? (
                <span className="block truncate text-sm text-ink-muted">
                  {current.area} · {current.hint}
                </span>
              ) : null}
            </span>
            <span className="flex shrink-0 items-center gap-0.5 rounded-full bg-white px-3 py-2 text-sm font-semibold text-orange-700 shadow-pop-sm">
              เปลี่ยน
              <ChevronDown className="size-4" aria-hidden />
            </span>
          </button>
        ) : (
          <button
            id={id}
            type="button"
            className="flex min-h-14 w-full items-center gap-3 rounded-md border border-line-strong bg-white px-4 py-2 text-left outline-none focus-visible:border-ink focus-visible:ring-4 focus-visible:ring-orange-500/30"
          >
            <span className="grid size-9 shrink-0 place-items-center rounded-full border border-line bg-orange-100">
              <MapPin className="size-5 text-ink" aria-hidden />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-xs font-semibold text-ink-muted">{label}</span>
              <span className="block truncate font-semibold text-ink">{current?.name ?? "เลือกจุดนัดรับ"}</span>
            </span>
            <ChevronDown className="size-5 shrink-0 text-ink" aria-hidden />
          </button>
        )}
      </SheetTrigger>
      <SheetContent>
        <SheetTitle>{label}</SheetTitle>
        <SheetDescription className="flex items-center gap-1.5">
          <ShieldCheck className="size-4 shrink-0" aria-hidden />
          ส่งที่จุดนัดรับปลอดภัยกว่า ไม่ต้องบอกเลขห้อง
        </SheetDescription>
        <ExampleTag className="mt-2" label="จุดนัดรับตัวอย่าง" />
        <ul className="flex flex-col gap-2 py-4">
          {points?.map((p) => {
            const selected = p.id === value;
            return (
              <li key={p.id}>
                <button
                  type="button"
                  onClick={() => {
                    onChange(p.id);
                    setOpen(false);
                  }}
                  aria-pressed={selected}
                  className={cn(
                    "flex min-h-14 w-full items-center gap-3 rounded-lg border px-4 py-2 text-left",
                    selected ? "border-orange-500 bg-orange-50" : "border-line bg-white",
                  )}
                >
                  <MapPin className="size-5 shrink-0 text-ink" aria-hidden />
                  <span className="flex-1">
                    <span className="block font-semibold text-ink">{p.name}</span>
                    <span className="block text-sm text-ink-muted">
                      {p.area} · {p.hint}
                    </span>
                  </span>
                  {selected ? <Check className="size-5 text-ink" strokeWidth={3} aria-hidden /> : null}
                </button>
              </li>
            );
          })}
        </ul>
        <Link
          href="/pickup-points"
          onClick={() => setOpen(false)}
          className="mb-1 flex min-h-11 items-center justify-center gap-1.5 text-sm font-semibold text-orange-700"
        >
          <MapIcon className="size-4" aria-hidden />
          ดูจุดนัดรับบนแผนที่
        </Link>
      </SheetContent>
    </Sheet>
  );
}
