"use client";

import { useRef, useState } from "react";
import { ImagePlus, X } from "lucide-react";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";

/** ย่อรูปให้กว้างไม่เกิน 900px (JPEG) เพื่อเก็บในเครื่อง */
export async function fileToImage(file: File, maxPx = 900, quality = 0.8): Promise<string> {
  if (!file.type.startsWith("image/")) throw new Error("เลือกไฟล์รูปภาพเท่านั้น");
  if (file.size > 12 * 1024 * 1024) throw new Error("รูปใหญ่เกิน 12MB");
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const scale = Math.min(1, maxPx / img.width);
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(img.width * scale);
    canvas.height = Math.round(img.height * scale);
    canvas.getContext("2d")?.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", quality);
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** ช่องอัปโหลดโปสเตอร์/รูปรายการ พร้อมตัวอย่างรูป */
export function PosterPicker({
  id,
  label,
  value,
  onChange,
  hint,
  className,
  buttonLabel = "เพิ่มโปสเตอร์ / รูปรายการ",
  required = false,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  hint?: string;
  className?: string;
  buttonLabel?: string;
  /** true = ต้องแนบรูป (ไม่ขึ้นป้าย "ไม่บังคับ" · B-47) */
  required?: boolean;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <span className="text-base font-semibold text-ink" id={`${id}-label`}>
        {label}
        {required ? <span className="ml-1 text-sm font-normal text-ink-muted">(ต้องแนบ)</span> : <span className="ml-1 text-sm font-normal text-ink-muted">(ไม่บังคับ)</span>}
      </span>
      <input
        ref={ref}
        id={id}
        type="file"
        accept="image/*"
        className="sr-only"
        aria-labelledby={`${id}-label`}
        onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (!f) return;
          setBusy(true);
          try {
            onChange(await fileToImage(f));
          } catch (err) {
            toast(err instanceof Error ? err.message : "อัปโหลดรูปไม่สำเร็จ", "error");
          } finally {
            setBusy(false);
          }
        }}
      />
      {value ? (
        <div className="relative overflow-hidden rounded-2xl bg-cream-deep">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={value} alt={label} className="max-h-72 w-full object-contain" />
          <button type="button" aria-label="ลบรูป" onClick={() => onChange("")} className="absolute right-2 top-2 grid size-9 place-items-center rounded-full bg-white/95 shadow-soft">
            <X className="size-5" aria-hidden />
          </button>
        </div>
      ) : (
        <button
          type="button"
          disabled={busy}
          onClick={() => ref.current?.click()}
          className="flex min-h-24 flex-col items-center justify-center gap-1 rounded-2xl border border-dashed border-line-strong bg-white text-sm font-semibold text-ink outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30"
        >
          <ImagePlus className="size-6 text-ink-muted" aria-hidden />
          {busy ? "กำลังประมวลผลรูป…" : buttonLabel}
          {hint ? <span className="text-xs font-normal text-ink-muted">{hint}</span> : null}
        </button>
      )}
    </div>
  );
}
