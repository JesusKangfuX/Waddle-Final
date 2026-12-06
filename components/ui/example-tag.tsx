import { FlaskConical } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * ป้าย "ตัวอย่าง" — ติดทุกข้อมูลสมมติ (เมนู ราคา พิกัด กฎ) ที่ยังรอข้อมูลจริงจากคน
 * ดู TODO(คน) ใน lib/data/mock/seed.ts
 */
export function ExampleTag({
  className,
  label = "ตัวอย่าง",
  compact = false,
}: {
  className?: string;
  label?: string;
  /** แสดงเฉพาะไอคอน (ยังอ่านออกเสียงได้) */
  compact?: boolean;
}) {
  return (
    <span
      title="ข้อมูลตัวอย่าง ยังไม่ใช่ข้อมูลจริง"
      className={cn(
        "inline-flex h-6 shrink-0 items-center gap-1 rounded-full border border-sun-700/30 bg-sun-100 text-xs font-semibold text-sun-700",
        compact ? "w-6 justify-center" : "px-2",
        className,
      )}
    >
      <FlaskConical className="size-3.5" aria-hidden />
      {compact ? <span className="sr-only">ข้อมูลตัวอย่าง</span> : label}
    </span>
  );
}
