# คูปองส่วนลด — คู่มือต่อหน้า UI (D-120)

Backend พร้อมแล้วทั้ง mock และฐานจริง เรียกผ่าน `data` เหมือนเมธอดอื่น ไม่ต้องรู้ว่าอยู่โหมดไหน

## เมธอด

```ts
import { data } from "@/lib/data";

data.listVouchers();               // หน้า "คูปองของฉัน": ใบที่เก็บแล้ว + ใบที่กดเก็บได้ (เรียงใบที่ใช้ได้ก่อน)
data.listVouchers(taskId);         // แผ่นเลือกคูปองในหน้าชำระเงิน: มี discount / usable / reason ของงานนั้น
data.claimVoucher(code);           // ปุ่ม "เก็บ" (ส่ง code ของใบนั้น) หรือช่องกรอกโค้ด · กดซ้ำได้
data.quoteVoucher(taskId, code);   // ก่อนกดจ่าย: { discount, total, payable } · ใช้ไม่ได้ = throw Error(เหตุผลภาษาไทย)
data.payTask(taskId, method, code) // จ่ายพร้อมคูปอง · ไม่ส่ง code = จ่ายเต็มเหมือนเดิม
```

Type อยู่ใน `lib/data/types.ts`: `Voucher`, `VoucherState`, `VoucherQuote`, `TaskVoucher`

## `Voucher.state` → ใช้แบ่งแท็บ/สีการ์ด

| state | ความหมาย | แนะนำ |
|---|---|---|
| `ready` | เก็บแล้ว ใช้ได้ | ปุ่ม "ใช้เลย" |
| `claimable` | ยังไม่เก็บ | ปุ่ม "เก็บ" → `claimVoucher(v.code)` |
| `upcoming` | ยังไม่ถึง `startsAt` | แสดง "เริ่ม 15 ธ.ค." ปุ่มเทา |
| `used` | ใช้ครบสิทธิ์แล้ว (`usedCount` = `perUserLimit`) | แท็บ "ใช้แล้ว" |
| `sold_out` | คนใช้ครบจำนวนแล้ว | แท็บ "หมดอายุ/ใช้ไม่ได้" |
| `expired` | หมดอายุหรือปิดใช้ | แท็บ "หมดอายุ/ใช้ไม่ได้" |

ข้อความบนการ์ด:
- `discountType === "fixed"` → "ลด ฿{amount}" · `"percent"` → "ลด {amount}%" (+ "สูงสุด ฿{maxDiscount}" ถ้ามี)
- `minSpend > 0` → "ขั้นต่ำ ฿{minSpend}"
- `kinds` (ไม่มี = ทุกบริการ) → ใช้ `KIND_LABEL[k]` จาก `lib/services`
- `endsAt` → "ใช้ได้ถึง …" · `remaining` (มีเมื่อจำกัดจำนวน) → "เหลือ N สิทธิ์"

## หน้าชำระเงิน (`features/tasks/checkout-screen.tsx`)

1. แถว "คูปอง" → เปิดแผ่นเลือก: `listVouchers(task.id)` (ซ่อนใบหมดอายุ/ใช้ครบให้แล้ว)
   - `usable === true` → เลือกได้ แสดง "−฿{discount}"
   - `usable === false` → ปุ่มเทา แสดง `reason` (เช่น "ยอดขั้นต่ำ ฿150 (ยอดนี้ ฿90)")
   - ช่องกรอกโค้ด → `quoteVoucher(task.id, code)` · error = แสดงข้อความของ error ใต้ช่อง
2. เลือกแล้ว: ใบเสร็จเพิ่มบรรทัด "ส่วนลดคูปอง −฿{discount}" และยอดจ่าย = `quote.payable`
3. ปุ่มจ่ายใช้ `payable` แทน `task.total` · เช็กเงินในกระเป๋าพอ (`credit >= payable`)
4. กดจ่าย → `payTask(task.id, method, code)` (ฐานตรวจซ้ำอีกรอบ ถ้าคูปองหมดระหว่างนั้นจะ error ไม่ตัดเงิน)

## หลังจ่าย

- `task.voucher` = `{ id, code, title?, discount }` (ไม่มี = ไม่ได้ใช้คูปอง) · ยอดที่คนฝากจ่ายจริง = `task.total − task.voucher.discount`
- ใบเสร็จฝั่งคนรับงาน/ร้านยังแสดง `total` เต็ม (Waddle ออกส่วนลดให้)
- ยกเลิก/คืนเงินเต็มก้อน → ฐานคืนเงินเท่าที่จ่ายจริง และคืนสิทธิ์คูปอง (`task.voucher` หายไป)

## คูปองตัวอย่าง (ข้อมูลเดโม)

| โค้ด | เงื่อนไข | สถานะของฟ้า |
|---|---|---|
| WELCOME20 | ลด ฿20 ทุกบริการ ขั้นต่ำ ฿50 | เก็บแล้ว |
| FOOD15 | อาหาร 15% สูงสุด ฿30 · ใช้ได้ 3 ครั้ง | กดเก็บได้ |
| HIRE100 | ฟรีแลนซ์ ลด ฿100 ขั้นต่ำ ฿1,000 | กดเก็บได้ |
| EXAMWEEK | ฝากอื่น ๆ/ห้องสมุด/พัสดุ 10% สูงสุด ฿25 | เริ่มอีก 5 วัน |
| KMUTT50 | โค้ดลับ (ไม่แสดงในรายการ) ลด ฿50 ขั้นต่ำ ฿150 | ต้องกรอกโค้ด |
| LOYKRATHONG | หมดอายุแล้ว | เก็บไว้ (แท็บหมดอายุ) |

ลองจ่าย: งาน t-1008 (ก๋วยเตี๋ยว ฿90 รอจ่าย) → FOOD15 ลด ฿13 / WELCOME20 ลด ฿20 / KMUTT50 ไม่ถึงขั้นต่ำ
