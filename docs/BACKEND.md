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
| `ALLOW_DEMO_RPC` | server เท่านั้น | `true` = เปิดฟังก์ชัน `[demo]` ใน `/api/rpc` · ค่าอื่น/ไม่ใส่ = 404 (เปิดเฉพาะตอนเดโม) |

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
2. ผ่านกฎคำ → ถาม Typhoon · ถ้า Typhoon ล้ม หรือ 1.2 วิแล้วยังไม่ตอบ → ถาม Gemini คู่ขนาน (Typhoon ยังรอต่อได้) ใครตอบใช้ได้ก่อนใช้คนนั้น → ล้ม/หมดเวลาทั้งคู่ → ใช้ผลกฎคำ · รวมไม่เกิน 3 วินาที · เช็ก key และเวลาตอบจริง: `npm run check:llm`
3. ส่งเฉพาะข้อความโพสต์ไป LLM (NFR-05)
คืน `ModerationVerdict` + `source: "rules" | "typhoon" | "gemini"`

## 6. Realtime
ตารางที่อยู่ใน publication `supabase_realtime`: `messages`, `chat_threads`, `tasks`, `notifications`, `offers`

## 7. รายชื่อฟังก์ชันเขียน (RPC) — ลายเซ็นตายตัว
ทุกตัวมี `p_actor uuid` เป็นพารามิเตอร์แรก (gateway ใส่ให้ หน้าจอไม่ต้องส่ง) · หน้าจอเรียกผ่าน `rpc("<ชื่อ>", { p_…: … })` ใน `lib/data/supabase/rpc.ts`
`[demo]` = เปิดเฉพาะเมื่อ `ALLOW_DEMO_RPC=true`

**งาน (migration 500)**
- `create_task(p_kind, p_title, p_pickup jsonb{label,pointId}, p_dropoff jsonb{label,pointId,privateDetail}, p_items jsonb[{name,qty,price,detail}], p_fee int, p_note, p_wait_minutes int, p_listing_id, p_laundry jsonb, p_library jsonb, p_parcel jsonb, p_gift jsonb) → text id`
- `pay_task(p_task)` · `cancel_task(p_task)` · `release_task(p_task)` · `replace_runner(p_task)` · `repost_task(p_task)`
- `open_dispute(p_task, p_reason, p_detail)` · `submit_review(p_task, p_rating int, p_comment)`
- `accept_job(p_task)` · `start_job(p_task)` · `deliver_job(p_task, p_photo text /*path ใน bucket handoff*/)` · `withdraw_job(p_task, p_reason, p_note)`
- `sweep_expired() → boolean` · `resolve_dispute(p_task, p_resolution)` (แอดมิน)

**ประกาศขอยืม แชท ค่าส่วนตัว รายงาน (migration 600)**
- `create_request(p_category, p_title, p_detail, p_place jsonb{label,pointId}, p_urgency, p_budget int) → text id` · `cancel_request(p_request)` · `extend_request(p_request)`
- `send_offer(p_request, p_price int, p_eta_min int, p_message) → text threadId` · `accept_offer(p_offer) → text taskId` · `decline_offer(p_offer)`
- `send_message(p_thread, p_text)` · `send_voice_message(p_thread, p_duration int, p_path text /*bucket voice*/)` · `mark_thread_read(p_thread)`
- `open_thread(p_user uuid, p_title, p_listing_id, p_lost_found_id) → text threadId`
- `set_thread_pinned(p_thread, p_pinned bool)` · `set_nickname(p_user uuid, p_nickname)`
- `set_role(p_role)` · `set_ant_online(p_online bool)` · `block_user(p_user uuid)` · `unblock_user(p_user uuid)`
- `create_report(p_target_type, p_target_id, p_reason, p_detail) → text id` · `set_report_status(p_report, p_status)` (แอดมิน) · `mark_all_notifications_read()`

**ร้าน ตะกร้า ตลาด (migration 650)**
- `cart_add(p_store, p_item, p_options jsonb[{groupId,optionId}], p_qty int, p_note) → jsonb {replacedStore}` (ราคา/ชื่อคิดจากเมนูในฐานข้อมูล)
- `cart_update_qty(p_line text, p_qty int)` · `cart_set_pickup(p_point)` · `cart_set_round(p_round /*null ได้*/)` · `cart_clear()`
- `checkout_cart(p_note) → text taskId`
- `create_shop(p_name, p_tagline, p_category, p_delivery, p_pickup_point, p_homemade bool, p_preorder bool, p_open_hours, p_allergens) → text storeId`
- `update_shop(p_patch jsonb{isOpen,tagline,openHours,preorder})`
- `add_product(p_name, p_description, p_price int, p_stock int, p_allergens) → text` · `update_product(p_product, p_patch jsonb{price,stock,name,description})` · `remove_product(p_product)`
- `create_listing(p_title, p_price int, p_condition, p_category, p_description, p_pickup_point) → text id`

**หน้าร้าน กิจกรรม ของหาย ห่าน และเดโม (migration 660)**
- `update_storefront(p_theme, p_banner_image, p_headline, p_pinned_ids text[], p_bio, p_sections jsonb)` · `set_follow(p_user uuid, p_follow bool)` · `set_my_avatar(p_avatar /*null ได้*/)`
- `submit_profile_review(p_user uuid, p_rating int, p_comment, p_tags text[])`
- `create_activity(p_title, p_category, p_start_at timestamptz, p_place, p_capacity int, p_description) → text id` · `join_activity(p_activity)` · `leave_activity(p_activity)`
- `create_lost_found(p_type, p_title, p_description, p_place, p_valuable bool, p_category) → text id` · `resolve_lost_found(p_id)`
- `[demo] bump_goose(p_track, p_by int)` · `clear_evolution()`
- `[demo] demo_simulate_next(p_task)` · `[demo] demo_runner_withdraw(p_task)` · `[demo] demo_expire(p_type /*task|request*/, p_id)`
- `[demo] demo_tick_request(p_request)` · `[demo] demo_simulate_requester_accept(p_offer) → text taskId` · `[demo] demo_simulate_shop_order() → text taskId` · `[demo] demo_seller_post_new(p_user uuid) → text`

**ยืนยันตัวตน (migration 700)**
- `submit_student_card(p_student_id, p_doc_path)` · `submit_id_card(p_id_number, p_card_path, p_selfie_path, p_consent bool)`
- `review_verification(p_request, p_approve bool, p_reason) → jsonb {docPaths}` (แอดมิน) · `[demo] demo_approve_verification()`

## 8. ไฟล์อัปโหลด (Supabase Storage)
| bucket | public | path |
|---|---|---|
| avatars | ✓ | `<userId>/<file>` |
| banners | ✓ | `<userId>/<file>` |
| handoff | | `<taskId>/<file>` (อัปได้เฉพาะมดของงานตอนกำลังทำ) |
| voice | | `<threadId>/<file>` (สมาชิกห้อง) |
| id-docs | | `<userId>/<file>` (เจ้าของ + แอดมิน · ลบหลังตรวจ) |
