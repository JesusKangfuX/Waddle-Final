"use client";

import { CheckCircle2, Info, TriangleAlert } from "lucide-react";
import { useToasts, dismissToast } from "@/lib/toast";
import { cn } from "@/lib/utils";

const ICON = { info: Info, success: CheckCircle2, error: TriangleAlert } as const;
const TONE = {
  info: "bg-white",
  success: "bg-grass-100",
  error: "bg-red-100",
} as const;

/** ป๊อปอัปแจ้งผลอยู่ใต้แถบหัวหน้า (เดิมทับปุ่มย้อนกลับ/ชื่อร้าน) · แตะเพื่อปิด */
export function Toaster() {
  const toasts = useToasts();
  return (
    <div
      aria-live="polite"
      role="status"
      className="pointer-events-none fixed inset-x-0 top-[calc(env(safe-area-inset-top)+64px)] z-[60] mx-auto flex w-full max-w-[430px] flex-col items-center gap-2 px-4"
    >
      {toasts.map((t) => {
        const Icon = ICON[t.tone];
        return (
          <button
            key={t.id}
            type="button"
            onClick={() => dismissToast(t.id)}
            className={cn(
              "pointer-events-auto flex w-full items-center gap-3 rounded-2xl border border-line px-4 py-3 text-left text-sm font-semibold text-ink shadow-pop-sm",
              "animate-in fade-in-0 slide-in-from-top-4 duration-200",
              TONE[t.tone],
            )}
          >
            <Icon className="size-5 shrink-0" aria-hidden />
            <span className="flex-1">{t.message}</span>
          </button>
        );
      })}
    </div>
  );
}
