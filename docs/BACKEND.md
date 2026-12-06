# Waddle backend (Supabase) — ข้อตกลงกลาง

ไฟล์นี้คือข้อตกลงที่ทุกส่วนของ backend ใช้ร่วมกัน อ่านก่อนแก้โค้ดฝั่ง backend ทุกครั้ง

## 1. โฟลเดอร์ที่ backend เป็นเจ้าของ
frontend ไม่ต้องแตะโฟลเดอร์เหล่านี้ และ backend ไม่แก้ `features/`, `components/`, หน้าใน `app/(…)`
| โฟลเดอร์/ไฟล์ | ใช้ทำอะไร |
|---|---|
| `supabase/migrations/` | SQL ทั้งหมด (ตาราง, RLS, ฟังก์ชัน) เรียงตามชื่อไฟล์ |
| `supabase/seed.sql` | ข้อมูลตัวอย่าง (แปลงจาก `lib/data/mock/seed.ts`) |
| `supabase/templates/` | template อีเมล OTP |
| `supabase/tests/` | ชุดทดสอบ SQL (รันกับ Postgres จริง) |
| `lib/supabase/` | สร้าง Supabase client (browser / server / admin) |
| `lib/server/` | โค้ดฝั่งเซิร์ฟเวอร์เท่านั้น (คัดกรองโพสต์, รายชื่อ RPC) |
| `lib/data/supabase/` | ตัวต่อข้อมูลที่ implement `DataSource` (`lib/data/source.ts`) |
| `app/api/`, `app/auth/`, `proxy.ts` | API route, รับผลล็อกอิน, รีเฟรช session |

`lib/data/types.ts` และ `lib/data/source.ts` เป็นสัญญากลางกับ frontend — **ห้ามแก้โดยไม่คุยกันก่อน**

## 2. ตัวแปรแวดล้อม (`.env.local` และ Vercel)
| ชื่อ | ฝั่ง | หมายเหตุ |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | browser + server | |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | browser + server | anon / publishable key |
| `SUPABASE_SERVICE_ROLE_KEY` | server เท่านั้น | ห้ามขึ้นต้นด้วย `NEXT_PUBLIC_` |
| `TYPHOON_API_KEY`, `TYPHOON_MODEL` | server เท่านั้น | LLM คัดกรองหลัก |
| `GEMINI_API_KEY`, `GEMINI_MODEL` | server เท่านั้น | LLM สำรอง |
| `NEXT_PUBLIC_DATA_SOURCE` | browser | `mock` (ค่าเริ่มต้น) หรือ `supabase` |

ไม่มีค่า Supabase = แอปทำงานแบบ mock เหมือนเดิม (proxy และ route ต้องไม่พัง)

## 3. สถาปัตยกรรม
- **อ่านข้อมูล**: browser ใช้ supabase-js อ่านตาราง/วิวโดยตรง ถูกคุมด้วย RLS (ข้อมูลอ่อนไหว เช่น เบอร์/เลขห้อง อยู่ตารางแยกที่ RLS เข้ม)
- **เขียนข้อมูล**: ทุกการเขียนผ่าน `POST /api/rpc/<ชื่อฟังก์ชัน>` เท่านั้น
  1. route อ่านผู้ใช้จาก session (`supabase.auth.getUser()`) — ไม่มี = 401
  2. ถ้าฟังก์ชันนั้นมีข้อความที่คนอื่นเห็น → คัดกรองด้วย `moderateServer()` ไม่ผ่าน = 422 + บันทึก `moderation_log`
  3. เรียกฟังก์ชัน Postgres ด้วย service role โดยส่ง `p_actor` = id ผู้ใช้
  4. error จาก Postgres (`raise exception … errcode 'P0001'`) → 400 `{ "error": "<ข้อความไทย>" }` · `42501` → 403
- ฟังก์ชันเขียนทุกตัวใน Postgres: พารามิเตอร์แรก `p_actor uuid`, `security definer`, `set search_path = public`, **revoke execute จาก public/anon/authenticated และ grant ให้ service_role เท่านั้น** → เรียกตรงจาก browser ไม่ได้ จึงข้ามการคัดกรองไม่ได้
- ฟังก์ชันที่เรียกผ่าน route ได้ต้องอยู่ใน `lib/server/rpc-registry.ts` (ไม่อยู่ = 404)
- เงินทุกจำนวนคำนวณในฟังก์ชัน Postgres (NFR-06) ค่าจากหน้าจอเป็นแค่ข้อเสนอ
- สถานะงานเปลี่ยนได้เฉพาะในฟังก์ชัน (D-019): open → awaiting_payment → paid → in_progress → delivered → released · นอกลำดับ: disputed, cancelled, expired

## 4. รูปแบบข้อมูล
- id ผู้ใช้ = `uuid` (จาก `auth.users`) · id อื่นเป็น `text` มีคำนำหน้าแบบ mock (`t-…`, `rq-…`, `of-…`, `th-…`, `msg-…`) สร้างด้วย `gen_id('t')`
- เวลาเป็น `timestamptz` ส่งออกเป็น ISO string
- เงินเป็นบาทเต็ม (`integer`)
- ชื่อคอลัมน์ snake_case · ตัวต่อข้อมูลแปลงเป็น camelCase ตาม `lib/data/types.ts`

## 5. การคัดกรองโพสต์ (FR-07, NFR-10, D-023)
`moderateServer(texts, { where, allowContact?, what? })` ใน `lib/server/moderation.ts`
1. กฎคำ `lib/moderation.ts` ก่อน — ไม่ผ่าน = ปฏิเสธทันที ไม่เรียก LLM
2. ผ่านกฎคำ → ถาม Typhoon → ล้ม/ช้า → Gemini → ล้ม/ช้า → ใช้ผลกฎคำ · รวมไม่เกิน 3 วินาที
3. ส่งเฉพาะข้อความโพสต์ไป LLM (NFR-05)
คืน `ModerationVerdict` + `source: "rules" | "typhoon" | "gemini"`

## 6. Realtime
ตารางที่อยู่ใน publication `supabase_realtime`: `messages`, `chat_threads`, `tasks`, `notifications`, `offers`
