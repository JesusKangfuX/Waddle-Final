"use client";

import { useState } from "react";
import { baht } from "@/lib/format";
import { PRICE_CAP } from "@/lib/moderation";
import { Chip } from "@/components/ui/chip";
import { Field } from "@/components/ui/field";
import { BahtInput } from "@/components/ui/baht-input";
export { sanitizeBaht } from "@/lib/money";

export const FEE_MIN = 10;

/** ข้อความปุ่มโพสต์ตอนตั้งราคาเองแต่ค่าหิ้วยังว่าง/ไม่ถูก — ยังกดได้ (กดแล้วพาไปช่องที่ต้องแก้) */
export const FEE_MISSING_LABEL = `ใส่ค่าหิ้วก่อน (ขั้นต่ำ ฿${FEE_MIN})`;
/** ค่าหิ้วเกินเพดาน (B-62) */
export const FEE_OVER_LABEL = `ค่าหิ้วสูงสุด ฿${PRICE_CAP}`;

/**
 * ค่าหิ้วของงานในมอ: คนฝากตั้งเอง (ค่าเริ่มต้น = ราคาที่แนะนำ) → คนรับงานกดรับได้ทันทีในราคานี้ (฿10–PRICE_CAP จำนวนเต็มบาท)
 * ระบบ "ให้คนรับงานเสนอราคา" (D-057) ถอดหน้าจอออกแล้ว และฐานแปลงค่าหิ้ว 0 เป็นราคาที่แนะนำ (B-44 · D-131)
 */
export function useRunnerFee(suggested: number, init?: { fixed: boolean; value?: number }) {
  const [raw, setRaw] = useState<string | null>(init?.value !== undefined ? String(init.value) : null);
  const [fixed, setFixed] = useState(init?.fixed ?? true);
  const value = raw ?? String(suggested);
  const n = Number(value);
  const valid = value !== "" && Number.isInteger(n) && n >= FEE_MIN && n <= PRICE_CAP;
  const open = false;
  const fee = open ? 0 : valid ? n : 0;
  const over = value !== "" && n > PRICE_CAP;
  return {
    /** ใส่เกินเพดาน (ใช้แสดงข้อความให้ถูก แทน "ขั้นต่ำ") */
    over,
    value,
    setValue: setRaw,
    suggested,
    touched: raw !== null,
    fixed,
    setFixed,
    /** ระบบเสนอราคาถอดออกแล้ว — false เสมอ (คงไว้ให้หน้าจอเดิมอ่านได้) */
    open,
    /** ค่าหิ้วที่ส่งตอนสร้างงาน */
    fee,
    ok: open || valid,
    /** ใส่ในข้อมูลตอนสร้างงาน */
    input: { fee, suggestedFee: suggested },
    /** แถว "ค่าหิ้ว" ในสรุปยอด */
    row: (open ? "รอข้อเสนอ" : valid ? n : null) as number | string | null,
    /** ยอดรวม = ค่าของ + ค่าหิ้ว (รอข้อเสนอ = ยังไม่รู้ค่าหิ้ว) */
    total: (items: number): number | string | null => (open ? (items ? `${baht(items)} + ค่าหิ้ว` : "ตามข้อเสนอ") : valid ? items + n : null),
    /** ข้อความปุ่มโพสต์ */
    postLabel: (items: number) => (open ? "โพสต์งาน · รอคนเสนอราคา" : valid ? `โพสต์งาน · ${baht(items + n)}` : over ? FEE_OVER_LABEL : FEE_MISSING_LABEL),
  };
}

export type RunnerFee = ReturnType<typeof useRunnerFee>;

/** ค่าหิ้วที่คนฝากตั้งเอง — ใช้กับงานในมอทุกฟอร์ม (ค่าของ/ค่าร้านคิดแยก) */
export function RunnerFeeField({
  id,
  fee,
  basis,
  tried = false,
  wage = false,
}: {
  id: string;
  fee: RunnerFee;
  basis?: string;
  tried?: boolean;
  /** true = เรียกว่า "ค่าจ้าง" (งานอื่น ๆ) แทน "ค่าหิ้ว" */ wage?: boolean;
}) {
  const noun = wage ? "ค่าจ้าง" : "ค่าหิ้ว";
  const { suggested } = fee;
  const options = [suggested, suggested + 10, suggested + 20].filter((v) => v >= FEE_MIN && v <= PRICE_CAP);
  const error = fee.fixed && (tried || fee.touched) && !fee.ok ? (fee.over ? `${noun}สูงสุด ฿${PRICE_CAP} ต่องาน` : `${noun}ขั้นต่ำ ฿${FEE_MIN} (จำนวนเต็มบาท)`) : undefined;
  return (
    <div className="flex flex-col gap-2.5">
      {fee.fixed ? (
        <>
          <Field label={`จะให้${noun}เท่าไร`} htmlFor={id} error={error} hint={`฿${FEE_MIN}–${PRICE_CAP} · คนแรกที่กดรับได้งานในราคานี้`}>
            <BahtInput id={id} value={fee.value} onChange={fee.setValue} aria-invalid={Boolean(error) || undefined} />
          </Field>
          <div className="flex flex-wrap gap-2" role="group" aria-label={`${noun}ที่แนะนำ`}>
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
