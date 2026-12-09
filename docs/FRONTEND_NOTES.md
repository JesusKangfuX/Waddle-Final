# สิ่งที่เปลี่ยนสำหรับ frontend เมื่อใช้ backend จริง (Supabase)

ค่าเริ่มต้นยังเป็น **mock** เหมือนเดิม หน้าจอไม่ต้องแก้อะไรจนกว่าจะเปิด `NEXT_PUBLIC_DATA_SOURCE=supabase`
(ตัวเลือกอยู่ที่ `lib/data/active.ts` · หน้าจอยัง import จาก `@/lib/data` ที่เดียวเหมือนเดิม)

## 1. ล็อกอินต้องเป็นของจริง
- หน้า `/login` ตอนนี้มีแค่ `demoSignInAs()` ในโหมด supabase ปุ่มนี้จะใช้ได้เฉพาะเมื่อเซิร์ฟเวอร์ตั้ง `ALLOW_DEMO_RPC=true` (เข้าบัญชีตัวอย่าง "ฟ้า" หรือคนนอก x9) — ปิดอยู่จะขึ้นข้อความให้ล็อกอินด้วยอีเมลหรือ Google
- ต้องมีปุ่ม/ช่องสำหรับล็อกอินจริง:
  - **คน มจธ.**: ช่องอีเมล → `data.startEmailOtp(email)` → ช่องรหัส 6 หลัก → `data.confirmEmailOtp(code)` (ใช้เมธอดเดิมได้ ถ้ายังไม่ล็อกอินจะสร้างบัญชีให้อัตโนมัติ)
  - **คนนอก**: ปุ่ม Google / Facebook → `data.linkSocial("google" | "facebook")` เบราว์เซอร์จะเด้งไปหน้าผู้ให้บริการแล้วกลับมาที่ `/auth/callback?next=/verify`
  - เบอร์โทร (`startPhoneOtp`) ใช้ได้เมื่อทีมตั้งผู้ให้บริการ SMS แล้วเท่านั้น
- ออกจากระบบ: `data.logout()` เหมือนเดิม

## 2. รหัส OTP ไม่แสดงบนจอแล้ว
- `startEmailOtp` / `startPhoneOtp` คืน `""` (ส่งรหัสทางอีเมล/SMS จริง) — ถ้าหน้า verify แสดงรหัสที่คืนมา ให้ซ่อนเมื่อค่าว่าง และเปลี่ยนข้อความเป็น "ส่งรหัสไปที่อีเมลแล้ว"
- อีเมล มจธ. ใช้ Microsoft 365 ซึ่งอาจสแกนลิงก์ในอีเมล จึงให้กรอก **รหัส 6 หลัก** ไม่ใช้ลิงก์

## 3. id ผู้ใช้เป็น uuid
- เช่น `00000000-0000-4000-8000-000000000001` แทน `u-me` — ห้ามเขียนโค้ดที่เทียบ id แบบ `"u-…"` หรือใช้ id เป็นข้อความโชว์
- id อื่น ๆ (งาน `t-…`, ห้องแชท `th-…`, ประกาศ `rq-…`) ยังขึ้นต้นแบบเดิม

## 4. ปุ่ม DEMO
- `simulateNext`, `demoExpire`, `demoRunnerWithdraw`, `tickRequest`, `simulateRequesterAccept`, `simulateShopOrder`, `demoSellerPostNew`, `bumpGoose`, `demoApproveVerification`, `demoSignInAs` ใช้ได้เฉพาะเมื่อเซิร์ฟเวอร์ตั้ง `ALLOW_DEMO_RPC=true` (เช่น วันนำเสนอ) — ปิดอยู่จะได้ข้อความ "ไม่พบคำสั่งนี้" (ยกเว้น `tickRequest` ที่เงียบไป)
- `resetDemo()` ใช้ไม่ได้ในโหมดนี้ (รีเซ็ตทำที่ Supabase ด้วย `supabase db reset`) — ควรซ่อนปุ่มรีเซ็ตใน "ตั้งค่า"
- ฉากห่านกลายร่าง (`session.evolution`) ขึ้นเองเมื่อจบงานจริงจนข้ามร่าง และเมื่อกดปุ่มห่านเดโม (`bumpGoose`)

## 5. รูปและเสียงอัปโหลดจริง
- รูปบัตรนักศึกษา/บัตรประชาชน/เซลฟี่, รูปตอนส่งของ, ข้อความเสียง, รูปโปรไฟล์/แบนเนอร์ ต้องส่งเป็น **data URL** ตัวต่อข้อมูลจะอัปขึ้น Supabase Storage ให้
- ⚠ **backend แก้ `components/ui/photo-input.tsx` ให้แล้ว (7 ธ.ค.)**: เดิมช่องนี้ส่งแค่ชื่อไฟล์ ทำให้ในโหมด supabase ส่งตรวจบัตรไม่ได้และรูปส่งของไม่ถูกเก็บ ตอนนี้ `value` เป็น data URL (ย่อด้านยาว ≤ 1280px เป็น JPEG) และแสดงรูปย่อ + ชื่อไฟล์ · API ของ component เหมือนเดิม (`value`/`onChange(string)`) · ทดสอบโหมด mock 7 flow ผ่าน · ถ้าทีมแก้ไฟล์นี้อยู่ด้วย ให้เก็บพฤติกรรม "ส่ง data URL" ไว้
- เซิร์ฟเวอร์ตรวจแล้วว่าไฟล์ต้องอยู่ในโฟลเดอร์ของงาน/ห้อง/เจ้าของจริง ชื่อไฟล์ลอย ๆ จะถูกปฏิเสธ
- ขนาดสูงสุด: รูปโปรไฟล์ 2 MB · แบนเนอร์/รูปบัตร/รูปส่งของ 5 MB · เสียง 1 MB — ใหญ่กว่านี้จะได้ข้อความ "ไฟล์ใหญ่เกินไป"
- `task.handoffPhoto` เป็น path ในที่เก็บไฟล์ส่วนตัว (ไม่ใช่ URL) ถ้าจะแสดงรูปจริงต้องขอ URL ชั่วคราวจาก backend · ค่า `"demo-photo"` (ข้อมูลตัวอย่าง/บอทเดโม) ไม่มีไฟล์จริง ให้แสดงภาพจำลองเหมือนเดิม

### ต้องตัดสินใจ: คนนอกที่สมัครด้วยอีเมล ทำ "ขั้น 1 เชื่อมบัญชี" ไม่ได้
- หน้า `/verify` เปิดปุ่ม "ส่งตรวจ" บัตรประชาชนเฉพาะเมื่อเชื่อม Google / Facebook / เบอร์โทรแล้ว (`account.linked`)
- โหมด supabase ตอนนี้: Google/Facebook ยังไม่ได้ตั้งค่า (ชีตข้อ 24) และ OTP เบอร์โทรยังไม่มี (ข้อ 25) → คนนอกจริงที่สมัครด้วยอีเมลจะติดที่ขั้น 1 และยืนยันบัตรไม่ได้
- ทางเลือก: (ก) นับ "ล็อกอินด้วยอีเมลที่ยืนยันแล้ว" เป็นการเชื่อมบัญชี (แก้ที่ verify-screen) หรือ (ข) เปิด Google/Facebook ให้ทันวันนำเสนอ
- บัญชีเดโม "คนนอก" (x9) ตั้งเป็นเชื่อม Facebook แล้วในข้อมูลตัวอย่าง จึงโชว์ขั้นยืนยันบัตรได้ตามปกติ

## 6. ข้อผิดพลาดและความเร็ว
- ทุกการเขียนข้อมูลผ่านเซิร์ฟเวอร์ (`/api/rpc/…`) — ข้อความ error เป็นภาษาไทยพร้อมแสดงใน toast ผ่าน `useMutation` เหมือนเดิม
- การเขียนแต่ละครั้งใช้เวลามากกว่า mock เล็กน้อย (มีการคัดกรองโพสต์ด้วย LLM ไม่เกิน 3 วินาที) — ปุ่มควรแสดงสถานะ `pending` ระหว่างรอ
- ข้อมูลอัปเดตเองเมื่อคนอื่นเปลี่ยน (Realtime) ไม่ต้องรีเฟรชหน้า

## 7. สคริปต์ flow ทดสอบ (`scripts/*-flow.mjs`) รันกับ Supabase ได้แล้ว
- backend แก้ทั้ง 7 ไฟล์ไฟล์ละไม่กี่บรรทัด: เพิ่ม `import { freshStart } from "./flow-start.mjs"` และใช้ `await freshStart(page, base)` แทนชุด `goto("/") → localStorage.clear() → reload` ตอนเริ่ม
  - โหมด mock: ทำเหมือนเดิมทุกอย่าง (ล้าง localStorage)
  - โหมด supabase (`FLOW_DATA_SOURCE=supabase` หรือ `NEXT_PUBLIC_DATA_SOURCE=supabase` ใน `.env.local`): รีเซ็ตข้อมูลเดโมบนฐานจริงแล้วล็อกอินเป็นฟ้าผ่านหน้า `/login`
  - flow ที่ล้มกลางทางจะมีภาพหน้าจอตอนล้มที่ `artifacts/fail-<ชื่อ>.png`
- flow ใหม่ที่เขียนเพิ่ม ให้เริ่มด้วย `freshStart(page, base, { persona, path })` จะรันได้ทั้งสองโหมด
- ตัวช่วยอื่นใน `flow-start.mjs`: `slow(ms)` (โหมด supabase รอนานขึ้น 2.5 เท่า — `wait` ทุกไฟล์ใช้ตัวนี้แล้ว) · `isNoise(text)` (ไม่นับ 422 จากการคัดกรองเป็น error คอนโซล) · `uid("u-ploy")` (id ผู้ใช้ mock → uuid ในฐานจริง ใช้กับลิงก์ `/users/...`)
- `npm run test:flows:report` รันครบ 7 ชุดไม่หยุดที่ชุดแรกที่ล้ม แล้วสรุปผล (อุ่นทุกหน้าก่อน เพราะ dev server คอมไพล์หน้าแรกช้าจนปุ่มยังกดไม่ติด)
- ถ้าแก้ข้อความบนจอที่ flow ใช้หา (ชื่อปุ่ม หัวข้อ) ให้แก้ใน flow ด้วยเหมือนเดิม
- ผลล่าสุด (7 ธ.ค.): 7 ชุดผ่านครบทั้งโหมด mock และ supabase
- **ฝากดู (หน้าจอ):** `/shop/manage` หลังเปิดร้านใหม่ (`router.replace` จาก `/shop/new`) กด "เพิ่มสินค้า" ครั้งแรกแล้วฟอร์มไม่เปิด ต้องกดครั้งที่ 2 — เกิดทุกครั้งในโหมด supabase และในโหมด mock ตอน dev server เพิ่งเปิด · `access-flow` กดซ้ำให้และพิมพ์ `⚠ กด เพิ่มสินค้า ครั้งที่ 1 ฟอร์มไม่เปิด` ไว้ ถ้าแก้แล้วบรรทัดนี้จะหายไป

## 8. เบอร์โทรของอีกฝ่ายในแชท
- `UserSummary.phone` (จาก `getUser`/`listUsers`) มีค่า **เฉพาะคู่ผู้ฝาก↔มดของงานที่จ่ายแล้ว** (จ่ายแล้ว/กำลังทำ/ส่งแล้ว/ข้อพิพาท) นอกนั้นเป็น `undefined` — ปุ่ม "โทรหา" ในแชทใช้ได้เหมือน mock โดยไม่ต้องแก้หน้าจอ
- mock เดิมให้เบอร์ทุกคนในรายชื่อผู้ใช้ ฝั่งจริงไม่ให้ (NFR-05) ถ้ามีหน้าจอไหนแสดงเบอร์คนอื่นนอกงานที่จ่ายแล้ว จะขึ้นว่าไม่มีเบอร์

## 9. รวม frontend 7 ธ.ค. กับ backend จริง (9 ธ.ค.)
flow ที่ล้มเหมือนกันทั้งโหมด mock และ supabase (สคริปต์ตามหน้าจอใหม่ไม่ทัน) — backend แก้ให้แล้ว 9 ธ.ค. · ทีม frontend ตรวจทานได้:
- `home-flow`: /campus เช็กลิงก์ "รับ-ส่งพัสดุ"/"ปริ้นงาน" · /freelance เช็ก `a[href="/freelance/category/web"]` + `#hub-popular` · หน้าตลาดเช็กหมวด (radiogroup "หมวดสินค้า"), ร้านนักศึกษา, โปสเตอร์ และมุมมอง "ขายดีที่สุด" แทน `#home-student-shops-title` / `#home-popular-title` ที่หายไปตอนรีดีไซน์ (D-114) · ข้อโปสเตอร์วนกลับรอได้ 25 วิ (dev server ช้าบางครั้ง)
- `profile-flow`: เข้าหน้าร้านพลอยจาก /market/l-16 → "ดูหน้าร้าน" · เลือกธีมผ่านปุ่ม "เปลี่ยนพื้นหลังแบนเนอร์" → "ธีมองุ่น" → "เสร็จแล้ว"
- `access-flow`: เลิกเลื่อนหา `#home-student-shops-title` (ยังเช็ก "คุกกี้บ้านฟ้า" ในหน้าตลาด)
- `freelance-flow`: /freelance ไม่มีแท็บแล้ว → กดการ์ดหมวด `a[href="/freelance/category/web"]` · โหมด supabase ยืนยันบัตรของคนนอก x9 บนฐานด้วย `approveIdCard()` (`scripts/supabase-demo.mjs`) แทนการแก้ localStorage
- `lang-flow`: เพิ่มคำแปลใน `lib/i18n/en.json` — "ทำงานให้คุณ" → "to work for you", "จุดเด่นของการจ้างผ่าน Waddle" → "Why hire through Waddle"

ฝากซ้ำ (migration 20261210000800): `repost_task` รับงานที่ยกเลิกเองด้วย (เดิมเฉพาะหมดเวลา) · เช็กเวลานัดเหลือ ≥30 นาที · ของตลาดต้องยังว่างแล้วจองใหม่ · `cancel_task` คืนของตลาดที่ติดจองและปิดข้อเสนอค่าหิ้วที่ค้าง — ตรงกับ mock

คอนโซลใน flow (โหมด supabase): 403 จาก `/auth/v1/verify` ตอนตั้งใจกรอกรหัสผิดไม่นับเป็น error (`isNoise` ใน `scripts/flow-start.mjs`) · error "Failed to load resource" แสดง URL ต่อท้ายแล้ว

สะพาน mock (`lib/data/supabase/bridge.ts`): ตอนตั้งบัญชี mock ให้ตรงผู้ใช้ Supabase จะคัดสถานะบัตรนักศึกษา/บัตรประชาชนจากตาราง accounts มาใส่ด้วย (`mirrorAccountStatus` ใน `lib/data/mock/index.ts`) — เดิมคนนอกที่ยืนยันบัตรแล้ว หรือนักศึกษาที่บัตรผ่านแล้วแต่ล็อกอินด้วยรหัสอีเมล ถูก mock กันสิทธิ์จ้าง/เปิดบริการฟรีแลนซ์
- `account-flow`, `journey-flow` ล็อกอินด้วยอีเมล มจธ. ใหม่ (newbie.test@…, somchai.k@…) → บนฐานจริงต้องรับรหัสทางอีเมลจริง จึงรันได้เฉพาะโหมด mock (run-flows ข้ามให้เองในโหมด supabase)

ที่ backend เปลี่ยนในสคริปต์ทดสอบ (มีผลเฉพาะโหมด supabase):
- ทุก flow ใช้ `settleWait(page)` จาก `scripts/flow-start.mjs` แทน `page.waitForTimeout` — รอจนคำขอไป /api/rpc และ Supabase จบก่อนเช็ก (โหมด mock รอเท่าเดิม)
- flow ใหม่เรียก `supabaseStart(page, base)` ก่อน `localStorage.clear()` ตัวแรก: รีเซ็ตฐาน + ล็อกอินเป็นฟ้าผ่าน /dev/demo-login (ปุ่มมี `data-demo-persona`)
- `manage-flow` รอ URL โปรไฟล์ด้วย `uid("u-ton")` (uuid บนฐานจริง) แทน `/users/u-ton`
- `lang-flow` ข้อ toast: รอกล่อง toast ขึ้นจริง (สูงสุด 20 วิ) และอ่านเฉพาะกล่อง toast — เดิมอ่าน `getByRole("status")` ซึ่งชนกับโครงโหลด (skeleton) ที่มี role=status เหมือนกัน

หน้าล็อกอินอีเมล มจธ. (`features/auth/auth-screens.tsx`): ถ้า `requestLoginCode` คืน "" (ส่งรหัสทางอีเมลจริง) จะไปหน้ากรอกรหัสโดยไม่แสดงรหัส · บัญชีตัวอย่างยังได้รหัสบนจอเหมือนเดิม (ต้อง ALLOW_DEMO_RPC=true)

ปุ่ม "รีเซ็ตข้อมูลเดโม" ในตั้งค่า (โหมด supabase): รีเซ็ตทั้งฐาน (demo_reset) แล้วตั้งโหมด · กดได้เฉพาะบัญชีตัวอย่าง และต้อง ALLOW_DEMO_RPC=true

## 10. ฟรีแลนซ์ขึ้นฐานจริง (ทีละส่วน · ชีต "Freelance")
- สวิตช์ `NEXT_PUBLIC_FREELANCE_DB=1` (ตั้งตอน build) → เมธอดที่ย้ายแล้วอ่าน/เขียนฐานจริง · ไม่ตั้ง = ใช้ mock ผ่านสะพานเหมือนเดิม
- ขั้นที่ 1 (10 ธ.ค.): ตาราง `gigs` (migration 20261210000900) + ข้อมูลตัวอย่าง 18 บริการใน demo_reset (20261210000910) · `listGigs`/`getGig` ใน `lib/data/supabase/freelance.ts` · id บริการตัวอย่างเหมือน mock ทุกตัว · รีวิวตัวอย่างใช้ uuid ผู้ใช้แทน `u-…`
- ขั้นที่ 2 (10 ธ.ค.): `create_gig` / `update_gig` / `set_gig_status` (migration 20261210001000) · กติกาเดียวกับ `validGig()` ใน mock · ข้อความบริการคัดกรองที่ server (`gigTexts` ใน rpc-registry) · เปิดบริการต้องมีสิทธิ์ run (นักศึกษา มจธ. ยืนยันบัตรแล้ว)
- ขั้นที่ 3 (10 ธ.ค.): ห้องสอบถามบริการเป็นห้องแชทจริง (`chat_threads.gig_id`, `thread_view.gig_id`) · `open_gig_thread` / `request_quote` + ตาราง `quote_requests` และการ์ดในแชท (`messages.quote_request_id`) — migration 20261210001100 · ฐานจริงไม่มีข้อความตอบอัตโนมัติจากฟรีแลนซ์แบบ mock (คนจริงตอบเอง) · เปิดสวิตช์แล้ว `bridgedThreads()` ไม่ดึงห้องสอบถามจาก mock ซ้ำ
- ขั้นที่ 4 (10 ธ.ค.): ใบเสนอราคา (`quotes`, `messages.quote_id`) · `send_quote` / `accept_quote` / `decline_quote` — migration 20261210001200 · ยอมรับแล้วเป็นงาน `kind = 'freelance'` ในตาราง tasks (คอลัมน์ `freelance` jsonb = FreelanceMeta · `task_view.freelance`) จ่ายด้วย `pay_task` เดิม · ราคาของใน task_items ขยายเป็น ≤ ฿100,000
- ขั้นที่ 5 (10 ธ.ค.): `deliver_work` / `request_revision` + อนุมัติทีละงวดใน `release_task` (migration 20261210001300) · กระเป๋าเงินมีแถวต่องวด (`wallet_entries.milestone`) · แถว hold ลดตามงวดที่โอน · งวดสุดท้ายโอนยอดที่เหลือ · บริการได้ `orders_done` + `recent_prices` เมื่อจบงาน
