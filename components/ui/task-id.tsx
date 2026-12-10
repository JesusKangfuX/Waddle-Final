"use client";

import { Check, Copy } from "lucide-react";
import { useState } from "react";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";

/** รหัสงานเต็ม (ใช้ให้แอดมินค้นหา/ติดตามเวลามีปัญหา) + ปุ่มคัดลอก */
export function TaskId({ id, className, compact = false }: { id: string; className?: string; compact?: boolean }) {
  const [done, setDone] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(id);
      setDone(true);
      toast("คัดลอกรหัสงานแล้ว", "success");
      setTimeout(() => setDone(false), 1500);
    } catch {
      toast("คัดลอกไม่สำเร็จ", "error");
    }
  };
  return (
    <button
      type="button"
      onClick={() => void copy()}
      aria-label="คัดลอกรหัสงาน"
      className={cn(
        "flex w-full items-center gap-2 text-left outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30",
        compact ? "text-xs" : "rounded-xl bg-ink/5 px-3.5 py-2.5",
        className,
      )}
    >
      <span className="text-xs text-ink-muted">รหัสงาน</span>
      <span className={cn("min-w-0 flex-1 truncate font-mono tracking-wide", compact ? "text-xs font-semibold text-ink-soft" : "text-sm font-bold text-ink")}>#{id.replace(/^[a-z]+-/i, "")}</span>
      <span className="flex shrink-0 items-center gap-1 text-xs font-semibold text-orange-700">
        {done ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
        {done ? "คัดลอกแล้ว" : "คัดลอก"}
      </span>
    </button>
  );
}
