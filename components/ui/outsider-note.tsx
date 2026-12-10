import { UserRound } from "lucide-react";
import { cn } from "@/lib/utils";

/** บุคคลทั่วไปก็จ้างได้ (หน้าต้อนรับ + หน้าแรกของผู้เยี่ยมชม/บุคคลทั่วไป) */
export function OutsiderNote({ className }: { className?: string }) {
  return (
    <p className={cn("flex items-start gap-2 rounded-2xl bg-sky-100 px-3 py-2.5 text-sm text-ink-soft", className)}>
      <UserRound className="mt-0.5 size-4 shrink-0 text-sky-700" aria-hidden />
      <span>
        <span className="font-semibold text-ink">คนทั่วไปก็จ้างฟรีแลนซ์ได้</span> · สมัครด้วยอีเมลหรือ Google แล้วยืนยันบัตรประชาชน/พาสปอร์ต ระบบตรวจอัตโนมัติ ผ่านทันที
      </span>
    </p>
  );
}
