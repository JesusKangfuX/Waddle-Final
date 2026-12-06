"use client";

import { useRef, useState } from "react";
import { Camera, CheckCircle2, X } from "lucide-react";
import { cn } from "@/lib/utils";

/** ด้านยาวสูงสุดของรูปที่ส่งต่อ (px) — รูปบัตร/รูปส่งของยังอ่านออกชัด และไฟล์เล็กพอเก็บใน mock (localStorage) */
const MAX_SIDE = 1280;

/**
 * แปลงไฟล์รูปเป็น data URL (ย่อด้านยาวไม่เกิน MAX_SIDE แล้วเป็น JPEG)
 * โหมด supabase: ตัวต่อข้อมูลอัปโหลด data URL นี้เข้า Storage เอง · โหมด mock: เก็บไว้ตามเดิม
 * ถ้าเบราว์เซอร์เปิดไฟล์ไม่ได้ (เช่น HEIC บน Chrome) ส่งไฟล์เดิมไป — server ตรวจชนิด/ขนาดให้
 */
async function toDataUrl(file: File): Promise<string> {
  const raw = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("decode"));
      el.src = raw;
    });
    const scale = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight, 1));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) return raw;
    ctx.fillStyle = "#ffffff"; // PNG โปร่งใส → พื้นขาว
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.82);
  } catch {
    return raw;
  }
}

/**
 * ช่องแนบรูป · ค่า (value) เป็น data URL ของรูป (ค่าว่าง = ยังไม่แนบ)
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
  const [fileName, setFileName] = useState("");
  const [busy, setBusy] = useState(false);
  const isImage = value.startsWith("data:image/");

  const pick = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    try {
      onChange(await toDataUrl(file));
      setFileName(file.name);
    } finally {
      setBusy(false);
      if (ref.current) ref.current.value = ""; // เลือกไฟล์เดิมซ้ำได้
    }
  };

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
        onChange={(e) => void pick(e.target.files?.[0])}
      />
      {value ? (
        <div className="flex min-h-14 items-center gap-3 rounded-md border border-grass-500 bg-grass-100 px-4">
          {isImage ? (
            <span
              aria-hidden
              className="size-10 shrink-0 rounded border border-line bg-white bg-cover bg-center"
              style={{ backgroundImage: `url("${value}")` }}
            />
          ) : (
            <CheckCircle2 className="size-5 shrink-0 text-grass-700" aria-hidden />
          )}
          <span className="flex-1 truncate text-sm font-semibold text-ink">{isImage ? fileName || "แนบรูปแล้ว" : value}</span>
          <button
            type="button"
            aria-label="ลบรูป"
            onClick={() => {
              onChange("");
              setFileName("");
            }}
            className="grid size-11 place-items-center rounded-full"
          >
            <X className="size-5" aria-hidden />
          </button>
        </div>
      ) : (
        <button
          type="button"
          disabled={busy}
          onClick={() => ref.current?.click()}
          aria-describedby={error ? `${id}-err` : undefined}
          className={cn(
            "flex min-h-20 flex-col items-center justify-center gap-1 rounded-md border border-dashed bg-white text-sm font-semibold text-ink",
            error ? "border-red-600" : "border-line-strong",
          )}
        >
          <Camera className="size-6" aria-hidden />
          {busy ? "กำลังเตรียมรูป…" : "ถ่ายรูป / เลือกรูป"}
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
