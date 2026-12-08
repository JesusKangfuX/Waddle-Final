"use client";

import { useState } from "react";
import { Landmark, Plus, Wallet } from "lucide-react";
import { data, useMutation, useQuery } from "@/lib/data";
import { baht, clock } from "@/lib/format";
import { toast } from "@/lib/toast";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

const AMOUNTS = [50, 100, 200, 500, 1000];
/** ช่องทางเติมเงิน (DEMO · ไม่ตัดเงินจริง) */
export const BANKS = [
  { id: "K PLUS (กสิกรไทย)", label: "K PLUS · กสิกรไทย", dot: "bg-grass-500" },
  { id: "SCB EASY (ไทยพาณิชย์)", label: "SCB EASY · ไทยพาณิชย์", dot: "bg-orange-500" },
  { id: "Krungthai NEXT", label: "Krungthai NEXT · กรุงไทย", dot: "bg-sky-500" },
  { id: "Krungsri KMA", label: "KMA · กรุงศรี", dot: "bg-sun-400" },
  { id: "พร้อมเพย์ QR", label: "พร้อมเพย์ QR · ทุกธนาคาร", dot: "bg-ink" },
];

/** ยอดเงินในกระเป๋า Waddle บนหน้าแรก + เติมเงินได้ทันทีโดยไม่ต้องออกจากหน้านี้ (D-114) */
export function WalletCard({ className, large }: { className?: string; large?: boolean }) {
  const { data: credit } = useQuery("credit", () => data.getCredit());
  const [open, setOpen] = useState(false);
  return (
    <section aria-label="กระเป๋า Waddle" className={cn("mx-4 flex items-center gap-3 rounded-2xl bg-white px-3.5 py-3 shadow-soft", large && "gap-3.5 px-4 py-4", className)}>
      <span className={cn("grid size-10 shrink-0 place-items-center rounded-xl bg-orange-50 text-orange-600", large && "size-12 rounded-2xl")}>
        <Wallet className={cn("size-5", large && "size-6")} aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className={cn("block text-[13px] leading-tight text-ink-muted", large && "text-[13px]")}>กระเป๋า Waddle</span>
        <span className={cn("block text-base font-semibold leading-tight text-ink", large && "text-2xl font-bold")} data-testid="wallet-balance">
          {credit === undefined ? "—" : baht(credit)}
        </span>
      </span>
      <Button size="sm" className={cn("h-9 px-3.5 text-sm", large && "h-10 px-4 text-[15px]")} onClick={() => setOpen(true)}>
        <Plus aria-hidden /> เติมเงิน
      </Button>
      <TopUpSheet open={open} onOpenChange={setOpen} />
    </section>
  );
}

function TopUpSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const { data: credit } = useQuery("credit", () => data.getCredit());
  const { data: log } = useQuery("credit-log", () => data.listCreditLog());
  const [amount, setAmount] = useState(100);
  const [bank, setBank] = useState(BANKS[0].id);
  const topUp = useMutation(data.topUp);
  const submit = async () => {
    const res = await topUp.mutate(amount, bank);
    if (!res.ok) return;
    toast(`เติมเงิน ${baht(amount)} แล้ว · คงเหลือ ${baht(res.value)}`, "success");
    onOpenChange(false);
  };
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent>
        <SheetTitle>เติมเงินเข้ากระเป๋า Waddle</SheetTitle>
        <SheetDescription>ยอดคงเหลือ {credit === undefined ? "—" : baht(credit)} · จำลองการเติม (DEMO) ไม่ตัดเงินจริง</SheetDescription>
        <div className="flex flex-col gap-5 py-4">
          <div role="radiogroup" aria-label="จำนวนเงิน" className="grid grid-cols-5 gap-2">
            {AMOUNTS.map((a) => (
              <button
                key={a}
                type="button"
                role="radio"
                aria-checked={amount === a}
                onClick={() => setAmount(a)}
                className={cn("press h-12 rounded-xl border text-base font-semibold outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30", amount === a ? "border-orange-500 bg-orange-50 text-orange-700" : "border-line bg-white text-ink")}
              >
                {a}
              </button>
            ))}
          </div>
          <div role="radiogroup" aria-label="เติมผ่านธนาคาร" className="flex flex-col gap-2">
            {BANKS.map((b) => (
              <button
                key={b.id}
                type="button"
                role="radio"
                aria-checked={bank === b.id}
                onClick={() => setBank(b.id)}
                className={cn("press flex min-h-13 items-center gap-3 rounded-xl border px-3 text-left outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30", bank === b.id ? "border-orange-500 bg-orange-50" : "border-line bg-white")}
              >
                <span className={cn("grid size-9 place-items-center rounded-full text-white", b.dot)}>
                  <Landmark className="size-4" aria-hidden />
                </span>
                <span className="flex-1 font-medium text-ink">{b.label}</span>
                <span aria-hidden className={cn("size-5 rounded-full border-2", bank === b.id ? "border-orange-500 bg-orange-500 ring-2 ring-inset ring-white" : "border-line-strong")} />
              </button>
            ))}
          </div>
          <Button size="lg" onClick={submit} loading={topUp.pending}>
            เติมเงิน {baht(amount)}
          </Button>
          {log && log.length ? (
            <div>
              <h3 className="mb-1 text-sm font-semibold text-ink-muted">ประวัติล่าสุด</h3>
              <ul className="divide-y divide-ink/6 text-sm">
                {log.slice(0, 3).map((l) => (
                  <li key={l.id} className="flex items-center justify-between gap-3 py-2">
                    <span className="min-w-0 truncate text-ink-soft">
                      {l.label} · {clock(l.at)}
                    </span>
                    <span className={cn("shrink-0 font-semibold", l.amount >= 0 ? "text-grass-700" : "text-ink-soft")}>{l.amount >= 0 ? "+" : "−"}{baht(Math.abs(l.amount))}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      </SheetContent>
    </Sheet>
  );
}
