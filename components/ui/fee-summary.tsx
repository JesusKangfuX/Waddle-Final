import { baht } from "@/lib/format";
import { Card } from "@/components/ui/card";
import { ExampleTag } from "@/components/ui/example-tag";

/** สรุปยอดประมาณการ (ราคาตัวอย่าง — เฟส 6 คำนวณที่เซิร์ฟเวอร์) */
export function FeeSummary({ rows, total }: { rows: [string, number][]; total: number }) {
  return (
    <Card className="flex flex-col gap-2 p-4">
      <div className="flex items-center justify-between">
        <p className="font-bold">ยอดประมาณการ</p>
        <ExampleTag label="อัตราตัวอย่าง" />
      </div>
      {rows.map(([k, v]) => (
        <div key={k} className="flex justify-between text-ink-soft">
          <span>{k}</span>
          <span>{baht(v)}</span>
        </div>
      ))}
      <div className="flex justify-between border-t border-dashed border-line pt-2 text-lg font-bold">
        <span>รวม</span>
        <span>{baht(total)}</span>
      </div>
    </Card>
  );
}
