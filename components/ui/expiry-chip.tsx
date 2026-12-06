"use client";

import { Hourglass } from "lucide-react";
import { countdownText, useNow } from "@/lib/use-now";
import { cn } from "@/lib/utils";

/** ป้ายนับถอยหลังเวลารอคนรับงาน — ใกล้หมด (≤ 5 นาที) เปลี่ยนเป็นสีแดง */
export function ExpiryChip({ expiresAt, className, prefix = "ปิดใน" }: { expiresAt: string; className?: string; prefix?: string }) {
  const now = useNow(1000);
  if (now === null) return null;
  const left = new Date(expiresAt).getTime() - now;
  const urgent = left <= 5 * 60_000;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums",
        urgent ? "bg-red-100 text-red-700" : "bg-sky-100 text-sky-700",
        className,
      )}
    >
      <Hourglass className="size-3.5 shrink-0" aria-hidden />
      {left > 0 ? `${prefix} ${countdownText(expiresAt, now)}` : "หมดเวลาแล้ว"}
    </span>
  );
}
