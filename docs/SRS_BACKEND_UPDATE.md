# ข้อเสนอแก้ SRS ให้ตรงกับ backend ที่ทำจริง (ชีตงานข้อ 42)

ไฟล์ SRS ต้นฉบับ: `docs/spec/srs-body.template.html` (สร้าง PDF ด้วย `docs/spec/build_srs.py`)
ไฟล์นี้**ยังไม่ได้แก้ SRS** เพราะเป็นไฟล์กลางของทีมและต้องตกลงกันก่อน ข้อความภาษาอังกฤษในตารางวางแทนของเดิมได้ทันที

แบ่งเป็น 2 กลุ่ม:
- **ก. แก้ได้เลย**: เรื่องที่ backend ทำไปแล้วและไม่ขัดกับใคร
- **ข. ต้องตัดสินใจร่วมกัน**: SRS ยังเขียนตามแบบเดิมที่ DECISIONS เปลี่ยนไปแล้ว backend ทำตาม DECISIONS

## ก. แก้ได้เลย

| ส่วน | ของเดิม (ย่อ) | เสนอแก้เป็น |
|---|---|---|
| 1.2 Product summary | …the runner completes the job with a 4-digit handoff code. | …the runner delivers the item and the requester confirms receipt, which releases the payment. |
| 1.4 Scope (แถว 158) | Task tracking, demo escrow, handoff code and photo, reviews, disputes | Task tracking, demo escrow, delivery photo, receipt confirmation, reviews, disputes |
| 1.5 Definitions | Handoff code: A 4-digit code… | ลบแถวนี้ |
| 2.2 Product functions (แถว 212) | Demo escrow; status tracking; handoff code + photo; … | Demo escrow; status tracking; delivery photo; receipt confirmation; release; reviews; disputes |
| 2.4 Server | Node.js 20 or later running the Next.js application. | Node.js 22 or later running the Next.js application on Vercel. |
| 2.4 Data | Browser storage in release 1; PostgreSQL (Supabase) in release 2. | PostgreSQL on Supabase (Singapore region), protected by row-level security. A mock data source remains for offline development. |
| 2.5 Users (ประโยคท้าย) | In release 1 the codes are shown on screen and an admin approval is simulated with a “DEMO” button. | Sign-in uses one-time email codes; KMUTT addresses become KMUTT accounts. Admins approve or reject ID checks, and the ID images are deleted after the decision. Sample-account sign-in and “DEMO” buttons exist only for the presentation and are switched off on the server by default. |
| 2.5 Demo data | Data lives in one browser; … are samples. | All users share one database. Sample users, shops, menus and pickup points are loaded by a seed script, which can restore the demo data before a presentation. |
| FR-15 | Take a demo payment into escrow… AC: …status is Paid (or Accepted for an accepted offer). | Take a demo payment into escrow after a runner has accepted the task, and label every payment screen “DEMO”. · AC: After payment the task status is Paid and the escrow holds the item cost plus the fee. |
| FR-16 | …hide the requester’s phone number and room until a runner accepts. AC: masked in Paid and visible from Accepted. | Track task status with timestamps, and hide the requester’s phone number and room from the runner until the requester has paid. · AC: The database does not return contact details to the runner before Paid; they are visible from Paid. |
| FR-17 | Allow a runner to mark a task delivered only with the requester’s 4-digit code and a photo. | Allow the assigned runner to mark a task delivered once it is in progress, with an optional photo. · AC: Marking delivery before the task has started is rejected; the photo is stored privately for the two parties only. |
| FR-34 | …through the same escrow and handoff code. | …through the same escrow and receipt confirmation. |
| 5 · S9 caption | Handoff code and status timeline after payment. | Status timeline and receipt after payment. |
| 7.2 Handoff | 4-digit code must equal the task’s code; a photo is required | Delivery: only the assigned runner, only from In progress; photo optional, stored in a private bucket. |
| NFR-05 | Phone number and room are hidden until a runner accepts; … | Phone number and room are hidden until the requester pays; … (ที่เหลือเหมือนเดิม) |
| NFR-06 | …amounts are recalculated by the server in release 2. | Task status only changes along the defined lifecycle, and amounts are calculated in the database, never taken from the client. · Measure: SQL tests and end-to-end tests |
| NFR-07 | Demo data survives page reloads and can be reset from Settings. | Data is stored in PostgreSQL, and the demo dataset can be restored with a reset script. |
| NFR-11 | …enforced in the data layer (the server in release 2)… | Access levels are enforced in the database (row-level security and server functions), not only by hiding buttons. |
| 9.1 Definition of done (ข้อ 3) | …be accepted and deliver with the correct code and a photo. | A runner can browse the board, accept a job, start it after payment and mark it delivered; the requester confirms receipt. |

### 8.2 ตารางเทคโนโลยี (ใหม่)

แถวเดิมที่ยังถูกต้องเก็บไว้ ยกเว้นแถวฟอนต์ ปรับแถว Supabase และเพิ่มแถวใหม่:

| Technology | Used for | Release |
|---|---|---|
| Google Fonts (Prompt, Mali) | Thai typefaces ← ฝั่ง frontend เปลี่ยนจาก Anuphan เป็น Prompt แล้ว (D-030) | 1 |
| Supabase PostgreSQL | Database; row-level security; task, escrow and shop rules as database functions | 1 |
| Supabase Auth | One-time email codes; Google and Facebook sign-in once configured | 1 |
| Supabase Realtime | Live chat, task status and notifications | 1 |
| Supabase Storage | Profile images, delivery photos, voice messages, ID images (private) | 1 |
| pg_cron | Closes tasks that pass their waiting time, every minute | 1 |
| Vercel | Hosting and server functions | 1 |
| Microsoft Entra ID (KMUTT) | University single sign-on | 2 |
| SMS gateway, e-KYC service | Phone codes; national ID and face check | 2 |

### 8.1 รูปสถาปัตยกรรม (ต้องวาดใหม่ใน `build_srs.py` ตัวแปร `arch`)

ตอนนี้ Supabase อยู่ release 1 แล้ว องค์ประกอบที่ควรมีในรูป:
- **Browser (Next.js client)** → อ่านข้อมูลตรงจาก Supabase ผ่าน RLS · รับ Realtime ผ่าน WebSocket · อัปโหลดไฟล์เข้า Storage
- **Browser** → **Next.js server (Vercel)** `/api/rpc/<function>` สำหรับการเขียนทุกครั้ง: ตรวจ session → คัดกรองข้อความ (Typhoon → Gemini → กฎคำ ภายใน 3 วิ) → เรียกฟังก์ชันในฐานข้อมูล
- **Supabase**: PostgreSQL (ตาราง + ฟังก์ชัน + RLS) · Auth · Realtime · Storage · pg_cron
- **Release 2 (เส้นประ)**: Entra ID, SMS gateway, e-KYC

Figure caption: *Release 1 (solid) and release 2 (dashed) architecture. All writes pass through the server, which screens text and then calls database functions; reads go directly to the database under row-level security.*

### 9.2 แผนทดสอบ (เพิ่ม 3 แถว)

| Test | Method / tool | Covers | Pass condition |
|---|---|---|---|
| Database rules | SQL test scripts on PostgreSQL (`npm run test:sql`) | FR-15–19, 25–34, NFR-05, 06, 11 | All assertions pass |
| Server screening | Server-side screening tests (`npm run test:moderation:server`) | FR-02, 07, NFR-10 | Prohibited posts rejected at the server, with and without API keys |
| Live backend flow | Two-browser Playwright script against Supabase (`npm run test:supabase`) | FR-09, 15–18, NFR-11 | All steps pass; the other browser updates without a reload |

## ข. ต้องตัดสินใจร่วมกัน (SRS ขัดกับ DECISIONS)

| ส่วน SRS | SRS เขียนว่า | DECISIONS / backend ทำจริง | ทางเลือก |
|---|---|---|---|
| FR-02, 03, 04, 05, 06 และ 3.9 Risk scoring model, รูป 6.2 | คะแนนความเสี่ยง 0–100 · ป้าย “Under review” · มดที่ไว้ใจโหวต · คิวแอดมิน · ซ่อนเมื่อมี 2 รายงาน | D-023: ผ่าน/ไม่ผ่าน ไม่มีคิวแอดมิน · ไม่ผ่าน = บันทึกลง moderation_log ให้แอดมินดูย้อนหลัง | (1) เขียน 3.1 และ 3.9 ใหม่ตาม D-023 หรือ (2) ย้ายคะแนน/โหวตไป release 2 |
| FR-01, 10–13 | ทุกหมวดใช้การเสนอราคา | D-025: งานทั่วไปตั้งค่าจ้างเองแล้วใครว่างก็กดรับ · เสนอราคาเหลือเฉพาะ “ขอยืมของ” | เขียน 3.2 ใหม่ให้แยกสองแบบ |
| FR-19 | ยกเลิกได้ก่อนมีคนรับ | D-019/D-021: ผู้ฝากยกเลิกได้ถึงก่อนมดเริ่มงาน (จ่ายแล้วคืนเต็ม) · มดถอนตัวได้ · ผู้ฝากขอเปลี่ยนคนรับได้ | ขยาย FR-19 หรือเพิ่ม FR ใหม่สำหรับถอนตัว/เปลี่ยนคน |
| 6.5 Task lifecycle (รูป) | มีสถานะ Accepted | D-019: open → awaiting_payment → paid → in_progress → delivered → released (+ cancelled, expired, disputed) | วาดรูปใหม่ |
| 9.3 Open issues | — | D-020: ถ้าผู้ฝากไม่กดได้รับของเลย ควรโอนอัตโนมัติหลังกี่ชั่วโมง | เพิ่มเป็น open issue |
