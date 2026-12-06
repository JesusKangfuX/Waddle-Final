"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

type ChipProps = React.ComponentProps<"button"> & {
  selected?: boolean;
  icon?: React.ReactNode;
};

/**
 * ตัวกรองแบบเม็ด เลือกแล้ว = พื้นส้มอ่อน ขอบส้ม (แบบเดียวกับหมวดบนหน้าแรก)
 * ปกติเป็นปุ่มสลับ (aria-pressed); ใส่ role="radio" เมื่อใช้ในกลุ่มเลือกได้ค่าเดียว
 */
function Chip({ selected = false, icon, className, children, role, ...props }: ChipProps) {
  const state = role === "radio" ? { "aria-checked": selected } : { "aria-pressed": selected };
  return (
    <button
      type="button"
      role={role}
      {...state}
      data-selected={selected}
      className={cn(
        "press inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full border-[1.5px] px-4 text-sm font-medium",
        selected
          ? "border-orange-500 bg-orange-50 font-semibold text-orange-700"
          : "border-line bg-white text-ink-soft hover:border-line-strong",
        "[&_svg]:size-4 [&_svg]:shrink-0",
        className,
      )}
      {...props}
    >
      {icon}
      {children}
    </button>
  );
}

export { Chip };
