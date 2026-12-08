"use client";

import { useRouter } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { IconButton } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** แถบบน: ปุ่มย้อนกลับ + ชื่อหน้า + ช่องขวา */
export function TopBar({
  title,
  backHref,
  hideBack = false,
  right,
  className,
  subtitle,
}: {
  title: string;
  backHref?: string;
  hideBack?: boolean;
  right?: React.ReactNode;
  className?: string;
  subtitle?: React.ReactNode;
}) {
  const router = useRouter();
  return (
    <div
      className={cn(
        "sticky top-0 z-30 flex min-h-14 items-center gap-2 bg-cream/90 px-2 pb-2.5 pt-1.5 backdrop-blur supports-[backdrop-filter]:bg-cream/80",
        hideBack && "px-4",
        className,
      )}
    >
      {hideBack ? null : (
        <IconButton
          aria-label="ย้อนกลับ"
          size="icon"
          icon={<ChevronLeft className="size-6" strokeWidth={2.2} />}
          onClick={() => {
            if (window.history.length > 1) router.back();
            else router.push(backHref ?? "/");
          }}
        />
      )}
      <div className="min-w-0 flex-1">
        <h1 className="truncate text-lg font-semibold leading-tight text-ink">{title}</h1>
        {subtitle ? <div className="truncate text-sm text-ink-muted">{subtitle}</div> : null}
      </div>
      {right ? <div className="flex shrink-0 items-center gap-1 pr-2">{right}</div> : null}
    </div>
  );
}
