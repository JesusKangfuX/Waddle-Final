import Link from "next/link";
import type { ServiceEntry } from "@/lib/services";
import { TONE_SOFT_BG } from "@/lib/services";
import { cn } from "@/lib/utils";

/** ปุ่มบริการ: ไอคอนในกล่องมนสีอ่อน + ชื่อใต้ไอคอน */
const TONE_ICON: Record<string, string> = { orange: "text-orange-700", sky: "text-sky-700", grass: "text-grass-700", sun: "text-sun-700", red: "text-red-700", ink: "text-ink" };

export function ServiceIcon({ service, className, colored = false }: { service: ServiceEntry; className?: string; colored?: boolean }) {
  const Icon = service.icon;
  return (
    <Link
      href={service.href}
      className={cn("group flex flex-col items-center gap-1.5 rounded-2xl py-1 outline-none", className)}
      aria-label={service.label}
    >
      <span
        className={cn(
          "press grid size-14 place-items-center rounded-2xl group-active:scale-95",
          colored ? TONE_ICON[service.tone] : "text-ink",
          TONE_SOFT_BG[service.tone],
        )}
      >
        <Icon className="size-6" strokeWidth={1.9} aria-hidden />
      </span>
      <span className="text-center text-xs font-medium leading-tight text-ink-soft">{service.short}</span>
    </Link>
  );
}
