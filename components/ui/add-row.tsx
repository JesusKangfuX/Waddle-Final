import Link from "next/link";
import { Plus } from "lucide-react";

/**
 * ปุ่มเพิ่มแบบเส้นประเต็มความกว้าง วางในรายการ (D-097)
 * สิ่งที่สร้างไม่บ่อย (บริการ · โพสต์ของฉัน) อยู่ในรายการที่มันจะไปต่อ ไม่ใช่ปุ่มส้มขวาบน — เอื้อมง่าย บอกชัดว่าเพิ่มอะไร ไม่แย่งความเด่นจากเนื้อหา
 */
export function AddRow({ href, label }: { href: string; label: string }) {
  return (
    <Link
      href={href}
      className="press flex min-h-14 items-center justify-center gap-2 rounded-[22px] border-2 border-dashed border-line-strong px-4 text-sm font-semibold text-ink-soft outline-none hover:border-orange-500 hover:text-orange-700 focus-visible:ring-4 focus-visible:ring-orange-500/30"
    >
      <Plus className="size-5" aria-hidden /> {label}
    </Link>
  );
}
