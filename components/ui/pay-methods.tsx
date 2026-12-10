"use client";

import { CreditCard, QrCode, Wallet } from "lucide-react";
import { baht } from "@/lib/format";
import { cn } from "@/lib/utils";

export type PayMethod = "credit" | "promptpay" | "card";

/** วิธีชำระเงินแบบการ์ด (โลโก้ซ้าย · ชื่อ+เลขบัตรกลาง · วงกลมเลือกขวา) */
export function PayMethods({ value, onChange, credit, need, className }: { value: PayMethod; onChange: (v: PayMethod) => void; credit?: number; need?: number; className?: string }) {
  const rows: { id: PayMethod; title: string; sub: string; logo: React.ReactNode }[] = [
    {
      id: "credit",
      title: "กระเป๋า Waddle",
      sub: need !== undefined && (credit ?? 0) < need ? `คงเหลือ ${baht(credit ?? 0)} · ไม่พอ` : `คงเหลือ ${baht(credit ?? 0)}`,
      logo: (
        <span className="grid size-10 place-items-center rounded-xl bg-orange-500 text-white">
          <Wallet className="size-5" aria-hidden />
        </span>
      ),
    },
    {
      id: "promptpay",
      title: "พร้อมเพย์ QR",
      sub: "สแกนจ่าย (DEMO)",
      logo: (
        <span className="grid size-10 place-items-center rounded-xl bg-sky-700 text-white">
          <QrCode className="size-5" aria-hidden />
        </span>
      ),
    },
    {
      id: "card",
      title: "บัตรเครดิต / เดบิต",
      sub: "•••• •••• •••• 3546",
      logo: (
        <span className="relative grid size-10 place-items-center rounded-xl bg-ink text-white">
          <CreditCard className="size-5" aria-hidden />
        </span>
      ),
    },
  ];
  return (
    <div role="radiogroup" aria-label="วิธีชำระเงิน" className={cn("flex flex-col gap-2.5", className)}>
      {rows.map((r) => {
        const on = value === r.id;
        const off = r.id === "credit" && need !== undefined && (credit ?? 0) < need;
        return (
          <button
            key={r.id}
            type="button"
            role="radio"
            aria-checked={on}
            disabled={off}
            onClick={() => onChange(r.id)}
            className={cn("press flex items-center disabled:opacity-50 gap-3 rounded-2xl border bg-white p-3 text-left shadow-soft", on ? "border-orange-500 ring-1 ring-orange-500" : "border-ink/10")}
          >
            {r.logo}
            <span className="min-w-0 flex-1">
              <span className="block text-[15px] font-semibold text-ink">{r.title}</span>
              <span className="block text-xs text-ink-muted">{r.sub}</span>
            </span>
            <span className={cn("grid size-6 shrink-0 place-items-center rounded-full border-2", on ? "border-orange-500" : "border-ink-muted")}>
              {on ? <span className="size-3 rounded-full bg-orange-500" /> : null}
            </span>
          </button>
        );
      })}
    </div>
  );
}
