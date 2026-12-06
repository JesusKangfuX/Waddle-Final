import Link from "next/link";
import type { ServiceEntry } from "@/lib/services";
import { TONE_ICON, TONE_SOFT_BG } from "@/lib/services";
import { cn } from "@/lib/utils";

/** ปุ่มบริการ: ไอคอนสีในกล่องมนสีพาสเทล (ไม่มีขอบ) + ชื่อใต้ไอคอน · กดแล้วเด้งนิด ๆ */
export function ServiceIcon({ service, className }: { service: ServiceEntry; className?: string }) {
  const Icon = service.icon;
  return (
    <Link
      href={service.href}
      className={cn("group flex flex-col items-center gap-1.5 rounded-2xl py-1 outline-none", className)}
      aria-label={service.label}
    >
      <span
        className={cn(
          "press grid size-14 place-items-center rounded-[20px] transition-transform group-hover:-rotate-3 group-active:scale-95",
          TONE_SOFT_BG[service.tone],
          TONE_ICON[service.tone],
        )}
      >
        <Icon className="size-6" strokeWidth={2.2} aria-hidden />
      </span>
      <span className="text-center text-xs font-medium leading-tight text-ink">{service.short}</span>
    </Link>
  );
}
