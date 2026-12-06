import { FlaskConical } from "lucide-react";
import { cn } from "@/lib/utils";

/** แถบบังคับทุกหน้าที่เกี่ยวกับเงิน (BRIEF: กฎความปลอดภัย) */
export function DemoBanner({ className }: { className?: string }) {
  return (
    <div
      role="note"
      data-demo-banner
      className={cn(
        "flex w-fit items-center justify-center gap-1.5 self-center rounded-full bg-sun-100 px-3 py-1 text-xs font-semibold text-sun-700",
        className,
      )}
    >
      <FlaskConical className="size-3.5 shrink-0" aria-hidden />
      DEMO – ไม่มีการเก็บเงินจริง
    </div>
  );
}
