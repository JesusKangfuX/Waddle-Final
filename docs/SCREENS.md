# รายการหน้าจอ + IA

## โครงนำทาง
- **บทบาทผู้ใช้** — bottom bar เม็ดยาวลอย: หน้าแรก `/` · งานของฉัน `/tasks` · แชท `/chat` · แจ้งเตือน `/notifications` · ฉัน `/profile`
- **บทบาทมด** — bottom bar: งานรอบตัว `/ant` · งานที่รับ `/ant/jobs` · แชท `/chat` · กระเป๋า `/ant/wallet` · ฉัน `/profile`
- หน้า flow (เมนู ตะกร้า ฟอร์ม ห้องแชท) ไม่มี bottom bar แต่มีปุ่มหลักติดล่าง
- Admin มี layout ของตัวเอง (`/admin/*`)

## หน้าจอทั้งหมด
| รหัส | หน้า | Route | Feature folder | ห่าน | หมายเหตุ |
|---|---|---|---|---|---|
| W1 | ต้อนรับ | `/welcome` | features/auth | idle (+มด) | ฉากการ์ตูนเต็ม |
| W2 | เข้าสู่ระบบ | `/login` | features/auth | idle | ปุ่ม "เข้าสู่ระบบด้วยบัญชี มจธ." (mock; Azure เฟส 6) |
| H1 | หน้าแรก | `/` | features/home | — (แบนเนอร์ใช้ภาพฉาก) | จุดนัดรับด้านบน ค้นหา แบนเนอร์ ไอคอนบริการ การ์ดร้าน งานที่กำลังทำ |
| H2 | ค้นหา | `/search` | features/home | searching (ตอนไม่พบ) | ร้าน เมนู สินค้า กิจกรรม |
| H3 | แจ้งเตือน | `/notifications` | features/notifications | empty (ตอนว่าง) | |
| F1 | ร้านอาหาร | `/food` | features/food | — | ชิปกรองหมวด |
| F2 | เมนูร้าน | `/food/[storeId]` | features/food | — | ตะกร้าลอยด้านล่าง |
| F3 | ตัวเลือกเมนู | `/food/[storeId]/[itemId]` | features/food | — | ตัวเลือก + ปุ่มใส่ตะกร้าติดล่าง |
| F4 | ตะกร้า | `/cart` | features/food | ordering | จุดนัดรับ, สั่งรวมรอบ, DEMO |
| F5 | สรุปยอด/ชำระ | `/checkout` | features/food | payment | DEMO, สถานะรอจ่าย |
| F6 | สั่งรวมรอบ | `/food/rounds` | features/food | — | รอบที่มดกำลังจะไปร้าน |
| P1 | ส่งพัสดุ | `/parcel` | features/parcel | delivering | ฟอร์ม A→B |
| G1 | ฝากของให้เพื่อน | `/gift` | features/gift | delivering | ซ่อนข้อมูลผู้รับจนมดรับงาน |
| L1 | ซักผ้า | `/laundry` | features/laundry | laundry | |
| B1 | จองที่นั่งห้องสมุด | `/library` | features/library | library | ป้าย "รอยืนยันกฎห้องสมุด", ห้ามขอรหัสผ่าน |
| LF1 | Lost & Found | `/lost-found` | features/lost-found | searching | แท็บ ของหาย/เจอของ |
| LF2 | ลงประกาศ LF | `/lost-found/new` | features/lost-found | — | ติ๊กของมีค่า → ห้ามมดถือ |
| LF3 | รายละเอียด LF | `/lost-found/[id]` | features/lost-found | — | |
| M1 | ตลาด | `/market` | features/market | market | ค้นหา + หมวด |
| M2 | รายละเอียดสินค้า | `/market/[id]` | features/market | — | นัดรับ / ให้มดส่ง, DEMO |
| M3 | ลงขาย | `/market/new` | features/market | — | ข้อตกลงสินค้าต้องห้าม |
| A1 | บอร์ดกิจกรรม | `/activities` | features/activities | activity | ไม่เกี่ยวกับเงิน |
| A2 | รายละเอียดกิจกรรม | `/activities/[id]` | features/activities | — | เข้าร่วม/ออก |
| A3 | สร้างกิจกรรม | `/activities/new` | features/activities | — | |
| T1 | งานของฉัน | `/tasks` | features/tasks | empty (ตอนว่าง) | กำลังดำเนินการ / ประวัติ |
| T2 | ติดตามงาน | `/tasks/[id]` | features/tasks | ตามสถานะ | tracker ขั้น, การ์ดมด, รหัสส่งมอบ, SafetyActions, DEMO |
| T3 | รีวิว | `/tasks/[id]/review` | features/tasks | success | |
| T4 | เปิดข้อพิพาท | `/tasks/[id]/dispute` | features/tasks | serious | |
| C1 | แชท | `/chat` | features/chat | empty (ตอนว่าง) | |
| C2 | ห้องแชท | `/chat/[threadId]` | features/chat | — | การ์ดงานด้านบน, SafetyActions |
| U1 | โปรไฟล์ฉัน | `/profile` | features/profile | idle | สลับบทบาท |
| U2 | โปรไฟล์คนอื่น | `/users/[id]` | features/profile | — | รีวิว, รายงาน/บล็อก |
| U3 | ตั้งค่า | `/settings` | features/profile | — | ลดการเคลื่อนไหว, ออกจากระบบ |
| U4 | จุดนัดรับ | `/pickup-points` | features/pickup | — | แผนที่ placeholder (MapLibre เฟส 7) |
| U5 | ผู้ใช้ที่บล็อก | `/settings/blocked` | features/profile | — | |
| N1 | งานรอบตัว (มด) | `/ant` | features/ant | delivering | ออนไลน์/ออฟไลน์ |
| N2 | งานที่รับ (มด) | `/ant/jobs` | features/ant | empty (ตอนว่าง) | |
| N3 | รายละเอียดงาน (มด) | `/ant/jobs/[id]` | features/ant | — | ซ่อนเบอร์ก่อนรับ, ใส่รหัส + รูปตอนส่งมอบ |
| N4 | กระเป๋า DEMO | `/ant/wallet` | features/ant | payment | DEMO |
| S1 | ศูนย์ความปลอดภัย | `/safety` | features/safety | serious | |
| S2 | รายงาน | `/report` | features/safety | serious | `?target=` |
| S3 | SOS | `/sos` | features/safety | serious | |
| AD1 | Admin แดชบอร์ด | `/admin` | features/admin | — | |
| AD2 | ข้อพิพาท | `/admin/disputes` | features/admin | — | |
| AD3 | รายละเอียดข้อพิพาท | `/admin/disputes/[id]` | features/admin | serious | |
| AD4 | รายงาน | `/admin/reports` | features/admin | — | |
| AD5 | ผู้ใช้ | `/admin/users` | features/admin | — | |
| AD6 | ประกาศ/สินค้า | `/admin/listings` | features/admin | — | |
| DEV1 | Design system | `/dev/design-system` | — | — | |
| DEV2 | แกลเลอรีห่าน | `/dev/goose` | — | ทุกสถานะ | ข้อยกเว้นกฎห่านตัวเดียว |

## Map บริการ → หน้าจอ
| บริการ (MASTER_PROMPT) | หน้าจอ |
|---|---|
| สั่งอาหาร (เมนู ตะกร้า สั่งรวมรอบ) | F1–F6 |
| ส่งพัสดุ | P1 → T2 |
| ฝากของให้เพื่อน | G1 → T2 |
| ซักผ้า | L1 → T2 |
| จองที่นั่งห้องสมุด | B1 → T2 |
| Lost & Found | LF1–LF3 |
| ตลาด (ลงขาย ค้นหา นัดรับ ให้มดส่ง) | M1–M3 → T2 |
| หาเพื่อนทำกิจกรรม | A1–A3 |
| แชทผูกงาน | C1–C2 |
| tracker / รีวิว / ข้อพิพาท | T1–T4 |
| โปรไฟล์ | U1–U5 |
| มด | N1–N4 |
| Admin | AD1–AD6 |
| ความปลอดภัย | S1–S3 + SafetyActions |
