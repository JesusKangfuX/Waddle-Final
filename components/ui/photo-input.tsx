"use client";

import { useRef } from "react";
import { Camera, CheckCircle2, X } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * ช่องแนบรูป (เฟส 0–5 เก็บแค่ชื่อไฟล์ — เฟส 6 อัปโหลดเข้า Storage)
 * บนมือถือเปิดกล้องหลังได้ทันที (capture="environment")
 */
export function PhotoInput({
  id,
  label,
  value,
  onChange,
  optional,
  error,
  className,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  optional?: boolean;
  error?: string;
  className?: string;
}) {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <span className="text-sm font-semibold text-ink" id={`${id}-label`}>
        {label}
        {optional ? <span className="ml-1 font-normal text-ink-muted">(ไม่บังคับ)</span> : null}
      </span>
      <input
        ref={ref}
        id={id}
        type="file"
        accept="image/*"
        capture="environment"
        className="sr-only"
        aria-labelledby={`${id}-label`}
        onChange={(e) => onChange(e.target.files?.[0]?.name ?? "")}
      />
      {value ? (
        <div className="flex min-h-14 items-center gap-3 rounded-md border border-grass-500 bg-grass-100 px-4">
          <CheckCircle2 className="size-5 shrink-0 text-grass-700" aria-hidden />
          <span className="flex-1 truncate text-sm font-semibold text-ink">{value}</span>
          <button type="button" aria-label="ลบรูป" onClick={() => onChange("")} className="grid size-11 place-items-center rounded-full">
            <X className="size-5" aria-hidden />
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => ref.current?.click()}
          aria-describedby={error ? `${id}-err` : undefined}
          className={cn(
            "flex min-h-20 flex-col items-center justify-center gap-1 rounded-md border border-dashed bg-white text-sm font-semibold text-ink",
            error ? "border-red-600" : "border-line-strong",
          )}
        >
          <Camera className="size-6" aria-hidden />
          ถ่ายรูป / เลือกรูป
        </button>
      )}
      {error ? (
        <p id={`${id}-err`} role="alert" className="text-sm font-medium text-red-700">
          {error}
        </p>
      ) : null}
    </div>
  );
}
