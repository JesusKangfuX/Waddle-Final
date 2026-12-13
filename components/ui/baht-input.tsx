"use client";

import { useState } from "react";
import { Input } from "@/components/ui/field";
import { sanitizeBaht } from "@/lib/money";
import { cn } from "@/lib/utils";

type Props = Omit<React.ComponentProps<typeof Input>, "value" | "onChange" | "type" | "inputMode"> & {
  value: string;
  /** ได้รับเป็นจำนวนเต็มบาทเสมอ ("12.5" → "12") */
  onChange: (v: string) => void;
  maxDigits?: number;
  /** แสดง ฿ หน้าช่อง */
  currency?: boolean;
};

/**
 * ช่องเงินบาทแบบจำนวนเต็ม — พิมพ์ "12.5" ทีละตัวแล้วได้ ฿12 (ไม่ใช่ ฿125)
 * ถ้าตัดจุดทิ้งทุกครั้งที่พิมพ์ ตัวเลขหลังจุดจะไปต่อท้ายจำนวนเต็ม จึงเก็บข้อความที่กำลังพิมพ์ไว้แสดง
 * แต่ส่งค่าให้ฟอร์มเป็นจำนวนเต็มบาท · ออกจากช่องแล้วแสดงเป็นจำนวนเต็ม
 */
export function BahtInput({ value, onChange, maxDigits = 4, currency = true, className, onBlur, ...props }: Props) {
  const [draft, setDraft] = useState<string | null>(null);
  const input = (
    <Input
      {...props}
      inputMode="numeric"
      value={draft ?? value}
      onChange={(e) => {
        // เก็บเฉพาะตัวเลขกับจุด/จุลภาค · จำนวนเต็มไม่เกิน maxDigits หลัก
        // ตัวเลขหลังจุดไม่แสดง (P-06: เดิมช่องโชว์ 12.75 แต่ระบบคิด ฿12 → ดูเหมือนคิดเงินผิด) — เหลือ "12." ให้เห็นว่ารับแค่จำนวนเต็ม · "," ยังเป็นตัวคั่นหลักพัน
        const raw = e.target.value
          .replace(/[^\d.,]/g, "")
          .replace(new RegExp(`^(\\d{0,${maxDigits}})\\d*`), "$1")
          .replace(/\..*$/, ".");
        setDraft(raw);
        onChange(sanitizeBaht(raw, maxDigits));
      }}
      onBlur={(e) => {
        setDraft(null);
        onBlur?.(e);
      }}
      className={cn(currency && "pl-9", className)}
    />
  );
  if (!currency) return input;
  return (
    <div className="relative">
      <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink-muted">฿</span>
      {input}
    </div>
  );
}
