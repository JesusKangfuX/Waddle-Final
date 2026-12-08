"use client";

import Link from "next/link";
import { useState } from "react";
import { Check, ChevronDown, Map as MapIcon, MapPin, PencilLine, ShieldCheck, Trash2 } from "lucide-react";
import { data, useMutation, useQuery } from "@/lib/data";
import { toast } from "@/lib/toast";
import { Button, IconButton } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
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
  // กรอกสถานที่นัดรับเอง (D-082) → บันทึกเป็น "จุดของฉัน" แล้วเลือกให้ทันที
  const [custom, setCustom] = useState(false);
  const [placeName, setPlaceName] = useState("");
  const [placeHint, setPlaceHint] = useState("");
  const add = useMutation(data.addPickupPoint);
  const remove = useMutation(data.deletePickupPoint);
  const current = points?.find((p) => p.id === value);
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        {variant === "chip" ? (
          <button
            id={id}
            type="button"
            aria-label={`${label}: ${current?.name ?? "ยังไม่ได้เลือก"} — แตะเพื่อเปลี่ยน`}
            className="inline-flex min-h-8 max-w-full items-center gap-1.5 rounded-full px-2 text-sm font-semibold text-ink outline-none hover:bg-ink/5 focus-visible:ring-4 focus-visible:ring-orange-500/30"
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
            className="press group flex w-full items-center gap-3 rounded-2xl border border-orange-100 bg-white p-3 text-left shadow-soft outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30"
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
            className="flex min-h-14 w-full items-center gap-3 rounded-2xl border border-ink/10 bg-white px-4 py-2 text-left outline-none focus-visible:border-ink focus-visible:ring-4 focus-visible:ring-orange-500/30"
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
              <li key={p.id} className={p.ownerId ? "flex items-center gap-1.5" : undefined}>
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
                {p.ownerId ? (
                  <IconButton
                    size="icon-sm"
                    variant="ghost"
                    aria-label={`ลบสถานที่ ${p.name}`}
                    icon={<Trash2 className="text-red-700" />}
                    onClick={async () => {
                      if ((await remove.mutate(p.id)).ok) {
                        if (p.id === value) onChange("pp-lecture");
                        toast(`ลบ “${p.name}” แล้ว`, "info");
                      }
                    }}
                  />
                ) : null}
              </li>
            );
          })}
        </ul>
        {custom ? (
          <form
            className="mb-3 flex flex-col gap-3 rounded-2xl bg-cream p-3"
            onSubmit={async (e) => {
              e.preventDefault();
              // ชีตอยู่ใน portal แต่ event ของ React ยังไหลไปถึงฟอร์มหลัก (เช่น ฟอร์มฝากงาน) → กันไม่ให้ฟอร์มหลักส่งตาม
              e.stopPropagation();
              const res = await add.mutate({ name: placeName, hint: placeHint });
              if (!res.ok) return;
              onChange(res.value.id);
              toast(`นัดรับที่ “${res.value.name}” แล้ว`, "success");
              setPlaceName("");
              setPlaceHint("");
              setCustom(false);
              setOpen(false);
            }}
          >
            <Field label="สถานที่นัดรับ" htmlFor={`${id ?? "pp"}-custom-name`}>
              <Input id={`${id ?? "pp"}-custom-name`} value={placeName} onChange={(e) => setPlaceName(e.target.value)} maxLength={60} placeholder="เช่น หน้าตึก CB2 ชั้น 1" autoFocus />
            </Field>
            <Field label="จุดสังเกต" htmlFor={`${id ?? "pp"}-custom-hint`} optional>
              <Input id={`${id ?? "pp"}-custom-hint`} value={placeHint} onChange={(e) => setPlaceHint(e.target.value)} maxLength={60} placeholder="เช่น ข้างตู้ ATM / ม้านั่งสีฟ้า" />
            </Field>
            <p className="flex items-start gap-1.5 text-xs text-ink-muted">
              <ShieldCheck className="mt-0.5 size-3.5 shrink-0 text-grass-700" aria-hidden />
              นัดในที่สาธารณะ ไม่ต้องใส่เลขห้องหรือที่อยู่บ้าน · บันทึกไว้เป็น “จุดของฉัน” ใช้ซ้ำได้
            </p>
            <div className="grid grid-cols-2 gap-2">
              <Button type="button" variant="ghost" onClick={() => setCustom(false)}>
                ยกเลิก
              </Button>
              <Button type="submit" loading={add.pending} disabled={placeName.trim().length < 3}>
                ใช้สถานที่นี้
              </Button>
            </div>
          </form>
        ) : (
          <Button type="button" variant="soft" className="mb-2 w-full" onClick={() => setCustom(true)}>
            <PencilLine aria-hidden /> กรอกสถานที่นัดรับเอง
          </Button>
        )}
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
