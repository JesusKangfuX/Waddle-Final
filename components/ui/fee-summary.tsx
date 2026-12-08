import { baht } from "@/lib/format";
import { Card } from "@/components/ui/card";
import { ExampleTag } from "@/components/ui/example-tag";
export { FEE_MISSING_LABEL } from "@/components/ui/fee-field";

/** ยอดที่ยังคิดไม่ได้ (เช่น ค่าหิ้วยังกรอกไม่ถูก) แสดงเป็น "—" แทน ฿0 */
const money = (v: number | string | null) => (v === null ? "—" : typeof v === "string" ? v : baht(v));

/**
 * สรุปยอดประมาณการ (ราคาตัวอย่าง — เฟส 6 คำนวณที่เซิร์ฟเวอร์)
 * แถว/ยอดรวมที่เป็น null = ยังคิดไม่ได้ (ค่าหิ้วยังกรอกไม่ถูก) → แสดง "—" พร้อมบอกว่าขาดอะไร
 */
export function FeeSummary({ rows, total, note }: { rows: [string, number | string | null][]; total: number | string | null; note?: string }) {
  const hint = note ?? (total === null ? "ใส่ค่าหิ้วด้านบนก่อน แล้วยอดรวมจะขึ้นที่นี่" : typeof total === "string" ? "ยอดจริงเท่ากับค่าของ + ค่าหิ้วของข้อเสนอที่คุณเลือก" : undefined);
  return (
    <Card className="flex flex-col gap-2 p-4">
      <div className="flex items-center justify-between">
        <p className="font-bold">ยอดประมาณการ</p>
        <ExampleTag label="อัตราตัวอย่าง" />
      </div>
      {rows.map(([k, v]) => (
        <div key={k} className="flex justify-between text-ink-soft">
          <span>{k}</span>
          <span>{money(v)}</span>
        </div>
      ))}
      <div className="flex justify-between border-t border-dashed border-line pt-2 text-lg font-bold">
        <span>รวม</span>
        <span>{money(total)}</span>
      </div>
      {hint ? <p className="text-sm text-ink-muted">{hint}</p> : null}
    </Card>
  );
}
