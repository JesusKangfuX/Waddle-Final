"use client";

import { useState } from "react";
import { baht } from "@/lib/format";
import { PRICE_CAP } from "@/lib/moderation";
import { Chip } from "@/components/ui/chip";
import { Field } from "@/components/ui/field";
import { BahtInput } from "@/components/ui/baht-input";
import { RadioGroup, RadioRow } from "@/components/ui/radio-group";
export { sanitizeBaht } from "@/lib/money";

export const FEE_MIN = 5;

/** ข้อความปุ่มโพสต์ตอนตั้งราคาเองแต่ค่าหิ้วยังว่าง/ไม่ถูก — ยังกดได้ (กดแล้วพาไปช่องที่ต้องแก้) */
export const FEE_MISSING_LABEL = `ใส่ค่าหิ้วก่อน (฿${FEE_MIN}–${PRICE_CAP})`;

/**
 * ค่าหิ้วของงานในมอ (D-057 · แทน D-048)
 * ค่าเริ่มต้น = ให้คนรับงานเสนอราคา (คนฝากไม่ต้องกรอก · ส่ง fee 0 + ราคาทั่วไปไว้เป็นแนวทาง) → คนฝากเลือกข้อเสนอ
 * เลือก "ตั้งราคาเอง" ได้ (งานรีบ) → คนรับงานกดรับได้ทันทีในราคานี้ (฿5–PRICE_CAP จำนวนเต็มบาท)
 */
export function useRunnerFee(suggested: number, init?: { fixed: boolean; value?: number }) {
  const [raw, setRaw] = useState<string | null>(init?.value !== undefined ? String(init.value) : null);
  const [fixed, setFixed] = useState(init?.fixed ?? false);
  const value = raw ?? String(suggested);
  const n = Number(value);
  const valid = value !== "" && Number.isInteger(n) && n >= FEE_MIN && n <= PRICE_CAP;
  const open = !fixed;
  const fee = open ? 0 : valid ? n : 0;
  return {
    value,
    setValue: setRaw,
    suggested,
    touched: raw !== null,
    fixed,
    setFixed,
    /** true = รอคนรับงานเสนอราคา */
    open,
    /** ค่าหิ้วที่ส่งตอนสร้างงาน (0 = ให้คนรับงานเสนอ) */
    fee,
    ok: open || valid,
    /** ใส่ในข้อมูลตอนสร้างงาน */
    input: { fee, suggestedFee: suggested },
    /** แถว "ค่าหิ้ว" ในสรุปยอด */
    row: (open ? "รอข้อเสนอ" : valid ? n : null) as number | string | null,
    /** ยอดรวม = ค่าของ + ค่าหิ้ว (รอข้อเสนอ = ยังไม่รู้ค่าหิ้ว) */
    total: (items: number): number | string | null => (open ? (items ? `${baht(items)} + ค่าหิ้ว` : "ตามข้อเสนอ") : valid ? items + n : null),
    /** ข้อความปุ่มโพสต์ */
    postLabel: (items: number) => (open ? "โพสต์งาน · รอคนเสนอราคา" : valid ? `โพสต์งาน · ${baht(items + n)}` : FEE_MISSING_LABEL),
  };
}

export type RunnerFee = ReturnType<typeof useRunnerFee>;

/** ค่าหิ้ว: ให้คนรับงานเสนอราคา (ค่าเริ่มต้น) หรือตั้งราคาเอง — ใช้กับงานในมอทุกฟอร์ม (ค่าของ/ค่าร้านคิดแยก) */
export function RunnerFeeField({ id, fee, basis, tried = false }: { id: string; fee: RunnerFee; basis?: string; tried?: boolean }) {
  const { suggested } = fee;
  const options = [suggested, suggested + 10, suggested + 20].filter((v) => v >= FEE_MIN && v <= PRICE_CAP);
  const error = fee.fixed && (tried || fee.touched) && !fee.ok ? `ใส่ค่าหิ้ว ฿${FEE_MIN}–${PRICE_CAP} (จำนวนเต็มบาท)` : undefined;
  return (
    <div className="flex flex-col gap-2.5">
      <RadioGroup value={fee.fixed ? "fixed" : "open"} onValueChange={(v) => fee.setFixed(v === "fixed")} aria-label="ค่าหิ้ว">
        <RadioRow
          id={`${id}-open`}
          value="open"
          title="ให้คนรับงานเสนอราคา"
          description={`ไม่ต้องกรอก · คนรับงานส่งค่าหิ้วมาให้เลือก แล้วคุณกดรับข้อเสนอที่ชอบ · ราคาทั่วไป ~${baht(suggested)}`}
        />
        <RadioRow id={`${id}-fixed`} value="fixed" title="ตั้งราคาเอง" description="คนรับงานกดรับได้ทันทีในราคานี้ — เหมาะกับงานรีบ" />
      </RadioGroup>
      {fee.fixed ? (
        <>
          <Field label="จะให้ค่าหิ้วเท่าไร" htmlFor={id} error={error} hint={`฿${FEE_MIN}–${PRICE_CAP} · คนแรกที่กดรับได้งานในราคานี้`}>
            <BahtInput id={id} value={fee.value} onChange={fee.setValue} aria-invalid={Boolean(error) || undefined} />
          </Field>
          <div className="flex flex-wrap gap-2" role="group" aria-label="ค่าหิ้วที่แนะนำ">
            {options.map((v, i) => (
              <Chip key={v} selected={fee.value === String(v)} onClick={() => fee.setValue(String(v))}>
                {i === 0 ? `แนะนำ ${baht(v)}` : baht(v)}
              </Chip>
            ))}
          </div>
        </>
      ) : null}
      {basis ? <p className="text-xs text-ink-muted">ราคาทั่วไป: {basis}</p> : null}
    </div>
  );
}
