"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

type ChipProps = React.ComponentProps<"button"> & {
  selected?: boolean;
  icon?: React.ReactNode;
};

/**
 * ตัวกรองแบบเม็ด เลือกแล้ว = ขอบส้ม พื้นส้มอ่อน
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
        "press inline-flex h-10 max-w-full shrink-0 items-center gap-1.5 rounded-full border-2 px-4 text-sm outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30",
        selected ? "border-orange-500 bg-orange-50 font-semibold text-orange-700" : "border-transparent bg-white font-medium text-ink-soft shadow-soft",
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
