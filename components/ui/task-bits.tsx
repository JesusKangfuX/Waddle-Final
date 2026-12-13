import { EyeOff, Phone } from "lucide-react";
import { StarGlyph } from "@/components/ui/task-art";
import { cn } from "@/lib/utils";
import { ratingLabel } from "@/lib/rating";

/** เบอร์/เลขห้อง — ซ่อนจนกว่าคนรับงาน */
export function MaskedContact({ revealed, phone, detail, className }: { revealed: boolean; phone?: string; detail?: string; className?: string }) {
  if (!revealed) {
    return (
      <p className={cn("flex items-center gap-2 text-sm text-ink-muted", className)}>
        <EyeOff className="size-4 shrink-0" aria-hidden />
        เบอร์และเลขห้องแสดงหลังคนฝากชำระเงิน
      </p>
    );
  }
  return (
    <div className={cn("flex flex-col gap-1 text-sm text-ink", className)}>
      {phone ? (
        <p className="flex items-center gap-2">
          <Phone className="size-4 shrink-0" aria-hidden />
          {phone}
        </p>
      ) : null}
      {detail ? <p className="pl-6 text-ink-soft">{detail}</p> : null}
    </div>
  );
}

export function RatingStars({ value, className, size = "sm" }: { value: number; className?: string; size?: "sm" | "md" }) {
  return (
    <span className={cn("inline-flex items-center gap-1 font-semibold text-ink", className)}>
      <StarGlyph className={size === "sm" ? "text-[14px]" : "text-[18px]"} />
      <span>{ratingLabel(value)}</span>
      {value > 0 ? <span className="sr-only">ดาว จาก 5</span> : <span className="sr-only">ยังไม่มีรีวิว</span>}
    </span>
  );
}
