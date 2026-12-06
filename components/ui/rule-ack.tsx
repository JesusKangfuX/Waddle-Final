"use client";

import Link from "next/link";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";

/** ช่องยืนยันกฎ (สินค้าต้องห้าม / งานทุจริตการศึกษา ฯลฯ) ก่อนโพสต์หรือฝากงาน */
export function RuleAck({
  id,
  checked,
  onChange,
  children,
  error,
  className,
}: {
  id: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  children: React.ReactNode;
  error?: string;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col gap-1", className)}>
      {/* ลิงก์ "อ่านกฎ" อยู่นอก label — แตะข้อความแล้วติ๊กเท่านั้น ไม่เด้งออกจากฟอร์มจนข้อมูลที่กรอกหาย */}
      <label htmlFor={id} className="flex cursor-pointer items-start gap-3 text-sm text-ink-soft">
        <Checkbox id={id} checked={checked} onCheckedChange={(v) => onChange(v === true)} aria-invalid={Boolean(error) || undefined} className="mt-0.5" />
        <span>{children}</span>
      </label>
      <Link href="/safety" className="ml-9 w-fit text-sm font-semibold text-orange-700 underline underline-offset-2">
        อ่านกฎทั้งหมด
      </Link>
      {error ? (
        <p role="alert" className="pl-9 text-sm font-medium text-red-700">
          {error}
        </p>
      ) : null}
    </div>
  );
}
