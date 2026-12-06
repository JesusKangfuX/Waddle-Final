-- Waddle · ข้อมูลตัวอย่าง (สร้างอัตโนมัติ — อย่าแก้ด้วยมือ)
-- ต้นฉบับ: lib/data/mock/seed.ts (DB_VERSION 11) · สร้างใหม่: TZ=Asia/Bangkok npx tsx supabase/seed/generate-seed.ts > supabase/seed.sql
-- ⚠ ไฟล์รีเซ็ตเดโม: ล้างข้อมูลแอปทุกตารางใน public ยกเว้น profiles/accounts/user_prefs แล้วโหลดข้อมูลตัวอย่างใหม่ (เวลาสดตาม now())
--   บัญชีผู้ใช้ทุกคน (auth.users) อยู่ครบ · บัญชีตัวอย่างกลับเป็นค่าเริ่มต้น · ไฟล์ใน Storage ไม่ถูกลบ
--   ใช้ก่อนนำเสนอ: วางทั้งไฟล์ใน Supabase Dashboard → SQL Editor แล้วกด Run (ทั้งไฟล์เป็น transaction เดียว ล้มก็ไม่เสียอะไร)
--   สร้างใหม่: TZ=Asia/Bangkok npx tsx supabase/seed/generate-seed.ts --reset > supabase/reset-demo.sql
--
-- id ผู้ใช้ใน mock → uuid
--   u-me     00000000-0000-4000-8000-000000000001  ฟ้า
--   u-ton    00000000-0000-4000-8000-000000000002  ต้น
--   u-may    00000000-0000-4000-8000-000000000003  เมย์
--   u-bank   00000000-0000-4000-8000-000000000004  แบงก์
--   u-ploy   00000000-0000-4000-8000-000000000005  พลอย
--   u-nut    00000000-0000-4000-8000-000000000006  นัท
--   u-mew    00000000-0000-4000-8000-000000000007  มิว
--   u-pun    00000000-0000-4000-8000-000000000008  ปั้น
--   u-june   00000000-0000-4000-8000-000000000009  จูน
--   u-admin  00000000-0000-4000-8000-000000000010  แอดมิน ModHiw
--   u-x1     00000000-0000-4000-8000-000000000011  ผู้ใช้ตัวอย่าง x1 (ผู้ใช้ประกอบฉาก)
--   u-x2     00000000-0000-4000-8000-000000000012  ผู้ใช้ตัวอย่าง x2 (ผู้ใช้ประกอบฉาก)
--   u-x3     00000000-0000-4000-8000-000000000013  ผู้ใช้ตัวอย่าง x3 (ผู้ใช้ประกอบฉาก)
--   u-x4     00000000-0000-4000-8000-000000000014  ผู้ใช้ตัวอย่าง x4 (ผู้ใช้ประกอบฉาก)
--   u-x7     00000000-0000-4000-8000-000000000017  ผู้ใช้ตัวอย่าง x7 (ผู้ใช้ประกอบฉาก)
--   u-x8     00000000-0000-4000-8000-000000000018  ผู้ใช้ตัวอย่าง x8 (ผู้ใช้ประกอบฉาก)
--   u-x9     00000000-0000-4000-8000-000000000019  ผู้ใช้ตัวอย่าง x9 (ผู้ใช้ประกอบฉาก)
--
-- งานประวัติตัวอย่างที่เพิ่มเพื่อให้ FK ครบ (mock อ้างถึงใน reviews/wallet แต่ไม่มีตัวงาน):
--   t-x1  ฝากซื้อข้าวกล่อง (ประวัติ) · released
--   t-x2  ฝากซื้อชาไทย (ประวัติ) · released
--   t-x3  ฝากซื้อขนม (ประวัติ) · released
--   t-x4  ฝากซื้อน้ำดื่ม (ประวัติ) · released
--   t-x5  ส่งพัสดุให้นัท · released
--   t-x6  ข้าวมันไก่ 2 กล่อง · released
--   t-x7  งานที่ถูกยกเลิก (ประวัติ) · cancelled

begin;

-- ล้างข้อมูลแอป (ทุกตารางใน public ยกเว้นบัญชีผู้ใช้) — หาเองจาก catalog ตารางใหม่ที่เพิ่มทีหลังจึงโดนล้างด้วย
do $reset$
declare v_tables text;
begin
  select string_agg(format('public.%I', c.relname), ', ' order by c.relname) into v_tables
  from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relkind in ('r', 'p') and c.relname not in ('profiles', 'accounts', 'user_prefs');
  execute 'truncate table ' || v_tables || ' restart identity cascade';
end $reset$;
update public.user_prefs set pinned_thread_ids = '{}' where pinned_thread_ids <> '{}';

-- ผู้ใช้ (auth.users ก่อน แล้ว upsert profiles/accounts/user_prefs ทับค่าที่ trigger สร้าง)
insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data, raw_app_meta_data, created_at) values
  ('00000000-0000-4000-8000-000000000001'::uuid, 'fah.example@mail.kmutt.ac.th', ((date_trunc('day', now() at time zone 'Asia/Bangkok') + interval '-120 days 9 hours 0 minutes') at time zone 'Asia/Bangkok'), '{"name":"ฟ้า"}'::jsonb, '{"provider":"email","providers":["email"]}'::jsonb, ((date_trunc('day', now() at time zone 'Asia/Bangkok') + interval '-120 days 9 hours 0 minutes') at time zone 'Asia/Bangkok')),
  ('00000000-0000-4000-8000-000000000002'::uuid, 'ton.demo@mail.kmutt.ac.th', ((date_trunc('day', now() at time zone 'Asia/Bangkok') + interval '-300 days 10 hours 0 minutes') at time zone 'Asia/Bangkok'), '{"name":"ต้น"}'::jsonb, '{"provider":"email","providers":["email"]}'::jsonb, ((date_trunc('day', now() at time zone 'Asia/Bangkok') + interval '-300 days 10 hours 0 minutes') at time zone 'Asia/Bangkok')),
  ('00000000-0000-4000-8000-000000000003'::uuid, 'may.demo@mail.kmutt.ac.th', ((date_trunc('day', now() at time zone 'Asia/Bangkok') + interval '-500 days 13 hours 0 minutes') at time zone 'Asia/Bangkok'), '{"name":"เมย์"}'::jsonb, '{"provider":"email","providers":["email"]}'::jsonb, ((date_trunc('day', now() at time zone 'Asia/Bangkok') + interval '-500 days 13 hours 0 minutes') at time zone 'Asia/Bangkok')),
  ('00000000-0000-4000-8000-000000000004'::uuid, 'bank.demo@mail.kmutt.ac.th', ((date_trunc('day', now() at time zone 'Asia/Bangkok') + interval '-410 days 8 hours 0 minutes') at time zone 'Asia/Bangkok'), '{"name":"แบงก์"}'::jsonb, '{"provider":"email","providers":["email"]}'::jsonb, ((date_trunc('day', now() at time zone 'Asia/Bangkok') + interval '-410 days 8 hours 0 minutes') at time zone 'Asia/Bangkok')),
  ('00000000-0000-4000-8000-000000000005'::uuid, 'ploy.demo@mail.kmutt.ac.th', ((date_trunc('day', now() at time zone 'Asia/Bangkok') + interval '-30 days 16 hours 0 minutes') at time zone 'Asia/Bangkok'), '{"name":"พลอย"}'::jsonb, '{"provider":"email","providers":["email"]}'::jsonb, ((date_trunc('day', now() at time zone 'Asia/Bangkok') + interval '-30 days 16 hours 0 minutes') at time zone 'Asia/Bangkok')),
  ('00000000-0000-4000-8000-000000000006'::uuid, 'nut.demo@mail.kmutt.ac.th', ((date_trunc('day', now() at time zone 'Asia/Bangkok') + interval '-200 days 11 hours 0 minutes') at time zone 'Asia/Bangkok'), '{"name":"นัท"}'::jsonb, '{"provider":"email","providers":["email"]}'::jsonb, ((date_trunc('day', now() at time zone 'Asia/Bangkok') + interval '-200 days 11 hours 0 minutes') at time zone 'Asia/Bangkok')),
  ('00000000-0000-4000-8000-000000000007'::uuid, 'mew.demo@mail.kmutt.ac.th', ((date_trunc('day', now() at time zone 'Asia/Bangkok') + interval '-12 days 10 hours 0 minutes') at time zone 'Asia/Bangkok'), '{"name":"มิว"}'::jsonb, '{"provider":"email","providers":["email"]}'::jsonb, ((date_trunc('day', now() at time zone 'Asia/Bangkok') + interval '-12 days 10 hours 0 minutes') at time zone 'Asia/Bangkok')),
  ('00000000-0000-4000-8000-000000000008'::uuid, 'pun.demo@mail.kmutt.ac.th', ((date_trunc('day', now() at time zone 'Asia/Bangkok') + interval '-6 days 9 hours 0 minutes') at time zone 'Asia/Bangkok'), '{"name":"ปั้น"}'::jsonb, '{"provider":"email","providers":["email"]}'::jsonb, ((date_trunc('day', now() at time zone 'Asia/Bangkok') + interval '-6 days 9 hours 0 minutes') at time zone 'Asia/Bangkok')),
  ('00000000-0000-4000-8000-000000000009'::uuid, 'june.demo@mail.kmutt.ac.th', ((date_trunc('day', now() at time zone 'Asia/Bangkok') + interval '-25 days 15 hours 0 minutes') at time zone 'Asia/Bangkok'), '{"name":"จูน"}'::jsonb, '{"provider":"email","providers":["email"]}'::jsonb, ((date_trunc('day', now() at time zone 'Asia/Bangkok') + interval '-25 days 15 hours 0 minutes') at time zone 'Asia/Bangkok')),
  ('00000000-0000-4000-8000-000000000010'::uuid, 'admin.demo@mail.kmutt.ac.th', ((date_trunc('day', now() at time zone 'Asia/Bangkok') + interval '-365 days 9 hours 0 minutes') at time zone 'Asia/Bangkok'), '{"name":"แอดมิน ModHiw"}'::jsonb, '{"provider":"email","providers":["email"]}'::jsonb, ((date_trunc('day', now() at time zone 'Asia/Bangkok') + interval '-365 days 9 hours 0 minutes') at time zone 'Asia/Bangkok')),
  ('00000000-0000-4000-8000-000000000011'::uuid, 'x1.demo@example.com', null, '{"name":"ผู้ใช้ตัวอย่าง x1"}'::jsonb, '{"provider":"email","providers":["email"]}'::jsonb, (now() + interval '-2592000 seconds')),
  ('00000000-0000-4000-8000-000000000012'::uuid, 'x2.demo@example.com', null, '{"name":"ผู้ใช้ตัวอย่าง x2"}'::jsonb, '{"provider":"email","providers":["email"]}'::jsonb, (now() + interval '-2592000 seconds')),
  ('00000000-0000-4000-8000-000000000013'::uuid, 'x3.demo@example.com', null, '{"name":"ผู้ใช้ตัวอย่าง x3"}'::jsonb, '{"provider":"email","providers":["email"]}'::jsonb, (now() + interval '-2592000 seconds')),
  ('00000000-0000-4000-8000-000000000014'::uuid, 'x4.demo@example.com', null, '{"name":"ผู้ใช้ตัวอย่าง x4"}'::jsonb, '{"provider":"email","providers":["email"]}'::jsonb, (now() + interval '-2592000 seconds')),
  ('00000000-0000-4000-8000-000000000017'::uuid, 'x7.demo@example.com', null, '{"name":"ผู้ใช้ตัวอย่าง x7"}'::jsonb, '{"provider":"email","providers":["email"]}'::jsonb, (now() + interval '-2592000 seconds')),
  ('00000000-0000-4000-8000-000000000018'::uuid, 'x8.demo@example.com', null, '{"name":"ผู้ใช้ตัวอย่าง x8"}'::jsonb, '{"provider":"email","providers":["email"]}'::jsonb, (now() + interval '-2592000 seconds')),
  ('00000000-0000-4000-8000-000000000019'::uuid, 'x9.demo@example.com', null, '{"name":"ผู้ใช้ตัวอย่าง x9"}'::jsonb, '{"provider":"email","providers":["email"]}'::jsonb, (now() + interval '-2592000 seconds'))
on conflict (id) do nothing;

insert into public.profiles (id, name, faculty, year, tone, bio, avatar, rating, review_count, ant_jobs_done, requests_done, verified, is_admin, joined_at) values
  ('00000000-0000-4000-8000-000000000001'::uuid, 'ฟ้า', 'คณะวิศวกรรมศาสตร์', 2, 'sky', 'ติดแล็บบ่อย ชอบข้าวแกง รับหิ้วช่วงเย็น ๆ', null, 4.9, 23, 24, 9, true, false, ((date_trunc('day', now() at time zone 'Asia/Bangkok') + interval '-120 days 9 hours 0 minutes') at time zone 'Asia/Bangkok')),
  ('00000000-0000-4000-8000-000000000002'::uuid, 'ต้น', 'คณะสถาปัตยกรรมศาสตร์และการออกแบบ', 3, 'grass', 'เดินผ่านโรงอาหารทุกเที่ยง ฝากได้', 'preset:goose-sky', 4.8, 96, 128, 0, true, false, ((date_trunc('day', now() at time zone 'Asia/Bangkok') + interval '-300 days 10 hours 0 minutes') at time zone 'Asia/Bangkok')),
  ('00000000-0000-4000-8000-000000000003'::uuid, 'เมย์', 'คณะวิทยาศาสตร์ (ป.โท)', null, 'orange', 'ขายหนังสือมือสองสภาพดี', null, 4.9, 41, 8, 0, true, false, ((date_trunc('day', now() at time zone 'Asia/Bangkok') + interval '-500 days 13 hours 0 minutes') at time zone 'Asia/Bangkok')),
  ('00000000-0000-4000-8000-000000000004'::uuid, 'แบงก์', 'คณะวิศวกรรมศาสตร์', 4, 'sun', null, null, 4.6, 57, 74, 0, true, false, ((date_trunc('day', now() at time zone 'Asia/Bangkok') + interval '-410 days 8 hours 0 minutes') at time zone 'Asia/Bangkok')),
  ('00000000-0000-4000-8000-000000000005'::uuid, 'พลอย', 'คณะครุศาสตร์อุตสาหกรรมและเทคโนโลยี', 1, 'red', null, 'preset:goose-pink', 5, 4, 0, 0, true, false, ((date_trunc('day', now() at time zone 'Asia/Bangkok') + interval '-30 days 16 hours 0 minutes') at time zone 'Asia/Bangkok')),
  ('00000000-0000-4000-8000-000000000006'::uuid, 'นัท', 'คณะเทคโนโลยีสารสนเทศ', 3, 'sky', null, null, 4.7, 19, 21, 0, true, false, ((date_trunc('day', now() at time zone 'Asia/Bangkok') + interval '-200 days 11 hours 0 minutes') at time zone 'Asia/Bangkok')),
  ('00000000-0000-4000-8000-000000000007'::uuid, 'มิว', 'คณะศิลปศาสตร์', 1, 'red', 'วาดสติกเกอร์ห่าน ๆ ขายเอง', 'preset:goose-grape', 5, 6, 0, 0, true, false, ((date_trunc('day', now() at time zone 'Asia/Bangkok') + interval '-12 days 10 hours 0 minutes') at time zone 'Asia/Bangkok')),
  ('00000000-0000-4000-8000-000000000008'::uuid, 'ปั้น', 'คณะพลังงานสิ่งแวดล้อมและวัสดุ', 2, 'sun', 'ชงชาไทยขวดทุกเช้า', 'preset:goose-sun', 4.9, 18, 2, 0, true, false, ((date_trunc('day', now() at time zone 'Asia/Bangkok') + interval '-6 days 9 hours 0 minutes') at time zone 'Asia/Bangkok')),
  ('00000000-0000-4000-8000-000000000009'::uuid, 'จูน', 'คณะวิทยาศาสตร์', 3, 'grass', 'ทำสมุดโน้ตทำมือ', null, 4.8, 9, 1, 0, true, false, ((date_trunc('day', now() at time zone 'Asia/Bangkok') + interval '-25 days 15 hours 0 minutes') at time zone 'Asia/Bangkok')),
  ('00000000-0000-4000-8000-000000000010'::uuid, 'แอดมิน ModHiw', 'ทีมโครงงาน', null, 'ink', null, null, 5, 0, 0, 0, true, true, ((date_trunc('day', now() at time zone 'Asia/Bangkok') + interval '-365 days 9 hours 0 minutes') at time zone 'Asia/Bangkok')),
  ('00000000-0000-4000-8000-000000000011'::uuid, 'ผู้ใช้ตัวอย่าง x1', '', null, 'ink', null, null, 0, 0, 0, 0, false, false, (now() + interval '-2592000 seconds')),
  ('00000000-0000-4000-8000-000000000012'::uuid, 'ผู้ใช้ตัวอย่าง x2', '', null, 'ink', null, null, 0, 0, 0, 0, false, false, (now() + interval '-2592000 seconds')),
  ('00000000-0000-4000-8000-000000000013'::uuid, 'ผู้ใช้ตัวอย่าง x3', '', null, 'ink', null, null, 0, 0, 0, 0, false, false, (now() + interval '-2592000 seconds')),
  ('00000000-0000-4000-8000-000000000014'::uuid, 'ผู้ใช้ตัวอย่าง x4', '', null, 'ink', null, null, 0, 0, 0, 0, false, false, (now() + interval '-2592000 seconds')),
  ('00000000-0000-4000-8000-000000000017'::uuid, 'ผู้ใช้ตัวอย่าง x7', '', null, 'ink', null, null, 0, 0, 0, 0, false, false, (now() + interval '-2592000 seconds')),
  ('00000000-0000-4000-8000-000000000018'::uuid, 'ผู้ใช้ตัวอย่าง x8', '', null, 'ink', null, null, 0, 0, 0, 0, false, false, (now() + interval '-2592000 seconds')),
  ('00000000-0000-4000-8000-000000000019'::uuid, 'ผู้ใช้ตัวอย่าง x9', '', null, 'ink', null, null, 0, 0, 0, 0, false, false, (now() + interval '-2592000 seconds'))
on conflict (id) do update set name = excluded.name, faculty = excluded.faculty, year = excluded.year, tone = excluded.tone, bio = excluded.bio,
  avatar = excluded.avatar, rating = excluded.rating, review_count = excluded.review_count, ant_jobs_done = excluded.ant_jobs_done,
  requests_done = excluded.requests_done, verified = excluded.verified, is_admin = excluded.is_admin, joined_at = excluded.joined_at;

insert into public.accounts (user_id, type, email, email_verified, phone, student_id, student_card, id_card, linked_google, linked_facebook, consent_at) values
  ('00000000-0000-4000-8000-000000000001'::uuid, 'kmutt', 'fah.example@mail.kmutt.ac.th', true, '08x-xxx-2468 (ตัวอย่าง)', '66070500001', 'approved', 'none', false, false, null),
  ('00000000-0000-4000-8000-000000000002'::uuid, 'kmutt', 'ton.demo@mail.kmutt.ac.th', true, '08x-xxx-1123 (ตัวอย่าง)', '66070500002', 'approved', 'none', false, false, null),
  ('00000000-0000-4000-8000-000000000003'::uuid, 'kmutt', 'may.demo@mail.kmutt.ac.th', true, '09x-xxx-4410 (ตัวอย่าง)', '66070500003', 'approved', 'none', false, false, null),
  ('00000000-0000-4000-8000-000000000004'::uuid, 'kmutt', 'bank.demo@mail.kmutt.ac.th', true, '06x-xxx-7788 (ตัวอย่าง)', '66070500004', 'approved', 'none', false, false, null),
  ('00000000-0000-4000-8000-000000000005'::uuid, 'kmutt', 'ploy.demo@mail.kmutt.ac.th', true, '09x-xxx-1357 (ตัวอย่าง)', '66070500005', 'approved', 'none', false, false, null),
  ('00000000-0000-4000-8000-000000000006'::uuid, 'kmutt', 'nut.demo@mail.kmutt.ac.th', true, '06x-xxx-8080 (ตัวอย่าง)', '66070500006', 'approved', 'none', false, false, null),
  ('00000000-0000-4000-8000-000000000007'::uuid, 'kmutt', 'mew.demo@mail.kmutt.ac.th', true, '08x-xxx-5521 (ตัวอย่าง)', '66070500007', 'approved', 'none', false, false, null),
  ('00000000-0000-4000-8000-000000000008'::uuid, 'kmutt', 'pun.demo@mail.kmutt.ac.th', true, '09x-xxx-3390 (ตัวอย่าง)', '66070500008', 'approved', 'none', false, false, null),
  ('00000000-0000-4000-8000-000000000009'::uuid, 'kmutt', 'june.demo@mail.kmutt.ac.th', true, '06x-xxx-7015 (ตัวอย่าง)', '66070500009', 'approved', 'none', false, false, null),
  ('00000000-0000-4000-8000-000000000010'::uuid, 'kmutt', 'admin.demo@mail.kmutt.ac.th', true, '02x-xxx-0000 (ตัวอย่าง)', null, 'approved', 'none', false, false, null),
  ('00000000-0000-4000-8000-000000000011'::uuid, 'external', 'x1.demo@example.com', false, null, null, 'none', 'none', false, false, null),
  ('00000000-0000-4000-8000-000000000012'::uuid, 'external', 'x2.demo@example.com', false, null, null, 'none', 'none', false, false, null),
  ('00000000-0000-4000-8000-000000000013'::uuid, 'external', 'x3.demo@example.com', false, null, null, 'none', 'none', false, false, null),
  ('00000000-0000-4000-8000-000000000014'::uuid, 'external', 'x4.demo@example.com', false, null, null, 'none', 'none', false, false, null),
  ('00000000-0000-4000-8000-000000000017'::uuid, 'external', 'x7.demo@example.com', false, null, null, 'none', 'none', false, false, null),
  ('00000000-0000-4000-8000-000000000018'::uuid, 'external', 'x8.demo@example.com', false, null, null, 'none', 'none', false, false, null),
  ('00000000-0000-4000-8000-000000000019'::uuid, 'external', 'x9.demo@example.com', false, null, null, 'none', 'none', false, false, null)
on conflict (user_id) do update set type = excluded.type, email = excluded.email, email_verified = excluded.email_verified, phone = excluded.phone,
  student_id = excluded.student_id, student_card = excluded.student_card, id_card = excluded.id_card, linked_google = excluded.linked_google,
  linked_facebook = excluded.linked_facebook, consent_at = excluded.consent_at;

insert into public.user_prefs (user_id, role, ant_online, pinned_thread_ids, nicknames, evolution) values
  ('00000000-0000-4000-8000-000000000001'::uuid, 'user', true, array['th-1']::text[], '{"00000000-0000-4000-8000-000000000006":"นัท ลูกค้าประจำชาเย็น"}'::jsonb, null),
  ('00000000-0000-4000-8000-000000000002'::uuid, 'user', false, '{}'::text[], '{}'::jsonb, null),
  ('00000000-0000-4000-8000-000000000003'::uuid, 'user', false, '{}'::text[], '{}'::jsonb, null),
  ('00000000-0000-4000-8000-000000000004'::uuid, 'user', false, '{}'::text[], '{}'::jsonb, null),
  ('00000000-0000-4000-8000-000000000005'::uuid, 'user', false, '{}'::text[], '{}'::jsonb, null),
  ('00000000-0000-4000-8000-000000000006'::uuid, 'user', false, '{}'::text[], '{}'::jsonb, null),
  ('00000000-0000-4000-8000-000000000007'::uuid, 'user', false, '{}'::text[], '{}'::jsonb, null),
  ('00000000-0000-4000-8000-000000000008'::uuid, 'user', false, '{}'::text[], '{}'::jsonb, null),
  ('00000000-0000-4000-8000-000000000009'::uuid, 'user', false, '{}'::text[], '{}'::jsonb, null),
  ('00000000-0000-4000-8000-000000000010'::uuid, 'user', false, '{}'::text[], '{}'::jsonb, null),
  ('00000000-0000-4000-8000-000000000011'::uuid, 'user', false, '{}'::text[], '{}'::jsonb, null),
  ('00000000-0000-4000-8000-000000000012'::uuid, 'user', false, '{}'::text[], '{}'::jsonb, null),
  ('00000000-0000-4000-8000-000000000013'::uuid, 'user', false, '{}'::text[], '{}'::jsonb, null),
  ('00000000-0000-4000-8000-000000000014'::uuid, 'user', false, '{}'::text[], '{}'::jsonb, null),
  ('00000000-0000-4000-8000-000000000017'::uuid, 'user', false, '{}'::text[], '{}'::jsonb, null),
  ('00000000-0000-4000-8000-000000000018'::uuid, 'user', false, '{}'::text[], '{}'::jsonb, null),
  ('00000000-0000-4000-8000-000000000019'::uuid, 'user', false, '{}'::text[], '{}'::jsonb, null)
on conflict (user_id) do update set role = excluded.role, ant_online = excluded.ant_online, pinned_thread_ids = excluded.pinned_thread_ids,
  nicknames = excluded.nicknames, evolution = excluded.evolution;

-- จุดนัดรับ ร้าน เมนู รอบสั่งรวม ตะกร้า
insert into public.pickup_points (id, name, area, hint, map_x, map_y, is_example) values
  ('pp-canteen', 'หน้าโรงอาหารกลาง', 'โซนกลาง', 'ข้างตู้น้ำดื่ม', 48, 46, true),
  ('pp-lecture', 'ใต้อาคารเรียนรวม', 'โซนเรียน', 'ม้านั่งหน้าลิฟต์', 30, 30, true),
  ('pp-library', 'หน้าหอสมุด', 'โซนกลาง', 'ใต้ต้นไม้ใหญ่', 62, 26, true),
  ('pp-dorm', 'ล็อบบี้หอพักนักศึกษา', 'โซนหอพัก', 'เคาน์เตอร์ รปภ.', 78, 70, true),
  ('pp-gate', 'ประตูหน้ามหาวิทยาลัย', 'ทางเข้า', 'ป้อม รปภ.', 14, 78, true),
  ('pp-gym', 'หน้าโรงยิม', 'โซนกีฬา', 'ลานจอดจักรยาน', 70, 48, true);

insert into public.stores (id, name, category, tagline, location, rating, rating_count, eta_min, fee, distance_m, is_open, open_hours, tone, is_example, owner_id, homemade, preorder, delivery, pickup_point_id, allergens, created_at) values
  ('st-padaeng', 'ข้าวแกงป้าแดง', 'rice', 'ข้าวแกง 2 อย่าง ราดจุใจ', 'โรงอาหารกลาง', 4.7, 212, 15, 10, 180, true, '07:00–14:00 น.', 'orange', true, null, false, false, null, null, null, (now() + interval '-34560000 seconds')),
  ('st-boat', 'ก๋วยเตี๋ยวเรือลุงหมี', 'noodle', 'น้ำตกเข้มข้น เส้นเหนียวนุ่ม', 'โรงอาหารกลาง', 4.6, 158, 18, 10, 200, true, '08:00–15:00 น.', 'red', true, null, false, false, null, null, null, (now() + interval '-34560000 seconds')),
  ('st-cha', 'ชาเย็นมดแดง', 'drink', 'ชาไทย นมสด ไข่มุกนุ่ม', 'ใต้อาคารเรียนรวม', 4.8, 320, 10, 8, 90, true, '08:00–18:00 น.', 'sun', true, null, false, false, null, null, null, (now() + interval '-34560000 seconds')),
  ('st-salad', 'สลัดบ้านสวน', 'healthy', 'ผักสดทุกเช้า น้ำสลัดทำเอง', 'โซนหอพัก', 4.5, 76, 20, 12, 650, true, '10:00–19:00 น.', 'grass', true, null, false, false, null, null, null, (now() + interval '-34560000 seconds')),
  ('st-sweet', 'ขนมหวานแม่มด', 'dessert', 'บิงซู เค้กกล้วยหอม', 'หน้าหอสมุด', 4.9, 98, 14, 10, 320, true, '11:00–20:00 น.', 'sky', true, null, false, false, null, null, null, (now() + interval '-34560000 seconds')),
  ('st-ploy-cookie', 'คุกกี้บ้านพลอย', 'dessert', 'คุกกี้โฮมเมด อบสดทุกเช้า', 'ร้านนักศึกษา · รับที่หน้าหอสมุด', 4.9, 37, 10, 0, 320, true, 'สั่งล่วงหน้าได้ถึง 20:00 น.', 'sun', true, '00000000-0000-4000-8000-000000000005'::uuid, true, true, 'pickup', 'pp-library', 'แป้งสาลี นม ไข่ ถั่ว', ((date_trunc('day', now() at time zone 'Asia/Bangkok') + interval '-20 days 9 hours 0 minutes') at time zone 'Asia/Bangkok')),
  ('st-ping', 'ลูกชิ้นปิ้งหน้าหอ', 'snack', 'ไม้ละ 10 น้ำจิ้มสูตรเด็ด', 'หน้าหอพัก', 4.4, 64, 12, 8, 700, false, '16:00–22:00 น.', 'orange', true, null, false, false, null, null, null, (now() + interval '-34560000 seconds'));

insert into public.menu_items (id, store_id, name, description, price, section, art, popular, sold_out, option_groups, stock, allergens, sold_count, created_at) values
  ('m-1', 'st-padaeng', 'ข้าวแกง 2 อย่าง', 'เลือกกับข้าว 2 อย่างจากหน้าร้าน', 40, 'ขายดี', 'rice', true, false, '[{"id":"spicy","name":"ระดับความเผ็ด","required":true,"max":1,"options":[{"id":"none","name":"ไม่เผ็ด","price":0},{"id":"mild","name":"เผ็ดน้อย","price":0},{"id":"hot","name":"เผ็ดมาก","price":0}]},{"id":"egg","name":"ท็อปปิ้ง","required":false,"max":2,"options":[{"id":"fried","name":"ไข่ดาว","price":10},{"id":"omelet","name":"ไข่เจียว","price":10},{"id":"extra","name":"เพิ่มข้าว","price":5}]}]'::jsonb, null, null, 0, (now() + interval '-34560000 seconds')),
  ('m-2', 'st-padaeng', 'ข้าวกะเพราหมูสับ', 'กะเพราใบเยอะ ผัดแห้ง ๆ', 45, 'ขายดี', 'rice', true, false, '[{"id":"spicy","name":"ระดับความเผ็ด","required":true,"max":1,"options":[{"id":"none","name":"ไม่เผ็ด","price":0},{"id":"mild","name":"เผ็ดน้อย","price":0},{"id":"hot","name":"เผ็ดมาก","price":0}]},{"id":"egg","name":"ท็อปปิ้ง","required":false,"max":2,"options":[{"id":"fried","name":"ไข่ดาว","price":10},{"id":"omelet","name":"ไข่เจียว","price":10},{"id":"extra","name":"เพิ่มข้าว","price":5}]}]'::jsonb, null, null, 0, (now() + interval '-34560000 seconds')),
  ('m-3', 'st-padaeng', 'ข้าวผัดต้มยำ', 'หอมเครื่องต้มยำ', 50, 'จานเดียว', 'rice', false, false, '[{"id":"spicy","name":"ระดับความเผ็ด","required":true,"max":1,"options":[{"id":"none","name":"ไม่เผ็ด","price":0},{"id":"mild","name":"เผ็ดน้อย","price":0},{"id":"hot","name":"เผ็ดมาก","price":0}]},{"id":"egg","name":"ท็อปปิ้ง","required":false,"max":2,"options":[{"id":"fried","name":"ไข่ดาว","price":10},{"id":"omelet","name":"ไข่เจียว","price":10},{"id":"extra","name":"เพิ่มข้าว","price":5}]}]'::jsonb, null, null, 0, (now() + interval '-34560000 seconds')),
  ('m-4', 'st-padaeng', 'ข้าวไข่เจียวหมูสับ', 'ไข่เจียวฟูกรอบ', 35, 'จานเดียว', 'rice', false, false, '[{"id":"egg","name":"ท็อปปิ้ง","required":false,"max":2,"options":[{"id":"fried","name":"ไข่ดาว","price":10},{"id":"omelet","name":"ไข่เจียว","price":10},{"id":"extra","name":"เพิ่มข้าว","price":5}]}]'::jsonb, null, null, 0, (now() + interval '-34560000 seconds')),
  ('m-5', 'st-padaeng', 'แกงเขียวหวานไก่ (ถุง)', 'สำหรับกินกับข้าวที่ห้อง', 40, 'กับข้าว', 'rice', false, true, '[]'::jsonb, null, null, 0, (now() + interval '-34560000 seconds')),
  ('m-6', 'st-boat', 'ก๋วยเตี๋ยวเรือหมู', 'น้ำตก เส้นเล็ก', 45, 'ขายดี', 'noodle', true, false, '[{"id":"size","name":"ขนาด","required":true,"max":1,"options":[{"id":"reg","name":"ธรรมดา","price":0},{"id":"big","name":"พิเศษ","price":10}]},{"id":"spicy","name":"ระดับความเผ็ด","required":true,"max":1,"options":[{"id":"none","name":"ไม่เผ็ด","price":0},{"id":"mild","name":"เผ็ดน้อย","price":0},{"id":"hot","name":"เผ็ดมาก","price":0}]}]'::jsonb, null, null, 0, (now() + interval '-34560000 seconds')),
  ('m-7', 'st-boat', 'เกาเหลาเนื้อ', 'ไม่มีเส้น เนื้อเปื่อย', 55, 'เมนูอื่น', 'noodle', false, false, '[{"id":"size","name":"ขนาด","required":true,"max":1,"options":[{"id":"reg","name":"ธรรมดา","price":0},{"id":"big","name":"พิเศษ","price":10}]}]'::jsonb, null, null, 0, (now() + interval '-34560000 seconds')),
  ('m-8', 'st-cha', 'ชาไทยเย็น', 'ชาเข้ม นมสด', 30, 'ขายดี', 'drink', true, false, '[{"id":"sweet","name":"ความหวาน","required":true,"max":1,"options":[{"id":"0","name":"ไม่หวาน","price":0},{"id":"50","name":"หวานน้อย","price":0},{"id":"100","name":"หวานปกติ","price":0}]},{"id":"pearl","name":"เพิ่ม","required":false,"max":2,"options":[{"id":"pearl","name":"ไข่มุก","price":10},{"id":"jelly","name":"บุก","price":10}]}]'::jsonb, null, null, 0, (now() + interval '-34560000 seconds')),
  ('m-9', 'st-cha', 'ชาเขียวมะลิ', 'หอมมะลิ สดชื่น', 30, 'ชา', 'drink', false, false, '[{"id":"sweet","name":"ความหวาน","required":true,"max":1,"options":[{"id":"0","name":"ไม่หวาน","price":0},{"id":"50","name":"หวานน้อย","price":0},{"id":"100","name":"หวานปกติ","price":0}]},{"id":"pearl","name":"เพิ่ม","required":false,"max":2,"options":[{"id":"pearl","name":"ไข่มุก","price":10},{"id":"jelly","name":"บุก","price":10}]}]'::jsonb, null, null, 0, (now() + interval '-34560000 seconds')),
  ('m-10', 'st-cha', 'โกโก้เย็น', 'โกโก้เข้มข้น', 35, 'อื่น ๆ', 'drink', false, false, '[{"id":"sweet","name":"ความหวาน","required":true,"max":1,"options":[{"id":"0","name":"ไม่หวาน","price":0},{"id":"50","name":"หวานน้อย","price":0},{"id":"100","name":"หวานปกติ","price":0}]}]'::jsonb, null, null, 0, (now() + interval '-34560000 seconds')),
  ('m-11', 'st-salad', 'สลัดอกไก่', 'อกไก่ย่าง น้ำสลัดงา', 69, 'ขายดี', 'healthy', true, false, '[]'::jsonb, null, null, 0, (now() + interval '-34560000 seconds')),
  ('m-12', 'st-salad', 'โยเกิร์ตผลไม้', 'กราโนล่าโฮมเมด', 49, 'ของว่าง', 'healthy', false, false, '[]'::jsonb, null, null, 0, (now() + interval '-34560000 seconds')),
  ('m-13', 'st-sweet', 'บิงซูมะม่วง', 'น้ำแข็งไสนม มะม่วงสด', 79, 'ขายดี', 'dessert', true, false, '[]'::jsonb, null, null, 0, (now() + interval '-34560000 seconds')),
  ('m-14', 'st-sweet', 'เค้กกล้วยหอม', 'ชิ้นใหญ่ นุ่มชุ่ม', 35, 'เค้ก', 'dessert', false, false, '[]'::jsonb, null, null, 0, (now() + interval '-34560000 seconds')),
  ('m-ck1', 'st-ploy-cookie', 'คุกกี้ช็อกชิป (กล่อง 6 ชิ้น)', 'ช็อกชิปเยอะ ขอบกรอบ กลางนุ่ม', 59, 'คุกกี้', 'dessert', true, false, '[]'::jsonb, 12, 'แป้งสาลี นม ไข่', 142, ((date_trunc('day', now() at time zone 'Asia/Bangkok') + interval '-18 days 9 hours 0 minutes') at time zone 'Asia/Bangkok')),
  ('m-ck2', 'st-ploy-cookie', 'บราวนี่หนึบ', 'ช็อกโกแลตเข้มข้น ชิ้นใหญ่', 45, 'บราวนี่', 'dessert', false, false, '[]'::jsonb, 8, 'แป้งสาลี นม ไข่ ถั่ว', 97, ((date_trunc('day', now() at time zone 'Asia/Bangkok') + interval '-9 days 9 hours 0 minutes') at time zone 'Asia/Bangkok')),
  ('m-ck3', 'st-ploy-cookie', 'คุกกี้เนยสด (กล่อง 6 ชิ้น)', 'หอมเนย ละลายในปาก', 55, 'คุกกี้', 'dessert', false, false, '[]'::jsonb, 0, 'แป้งสาลี นม ไข่', 40, ((date_trunc('day', now() at time zone 'Asia/Bangkok') + interval '-3 days 9 hours 0 minutes') at time zone 'Asia/Bangkok')),
  ('m-15', 'st-ping', 'ลูกชิ้นปิ้ง 5 ไม้', 'หมู/เนื้อ คละได้', 50, 'ขายดี', 'snack', true, false, '[{"id":"spicy","name":"ระดับความเผ็ด","required":true,"max":1,"options":[{"id":"none","name":"ไม่เผ็ด","price":0},{"id":"mild","name":"เผ็ดน้อย","price":0},{"id":"hot","name":"เผ็ดมาก","price":0}]}]'::jsonb, null, null, 0, (now() + interval '-34560000 seconds'));

insert into public.order_rounds (id, store_id, ant_id, depart_at, slots_left, pickup_point_id, fee_share) values
  ('r-1', 'st-padaeng', '00000000-0000-4000-8000-000000000002'::uuid, (now() + interval '1200 seconds'), 3, 'pp-lecture', 5),
  ('r-2', 'st-cha', '00000000-0000-4000-8000-000000000004'::uuid, (now() + interval '2100 seconds'), 2, 'pp-library', 4);

insert into public.carts (user_id, store_id, lines, pickup_point_id, round_id) values
  ('00000000-0000-4000-8000-000000000001'::uuid, null, '[]'::jsonb, 'pp-lecture', null);

-- ตลาด กิจกรรม ของหาย
insert into public.listings (id, seller_id, title, price, condition, category, description, pickup_point_id, tone, created_at, status, sold_count, art, is_example) values
  ('l-1', '00000000-0000-4000-8000-000000000003'::uuid, 'หนังสือแคลคูลัส 1 (มือสอง)', 180, 'good', 'book', 'มีไฮไลต์บางหน้า ไม่มีขาด เหมาะกับปี 1', 'pp-library', 'sky', (now() + interval '-2400 seconds'), 'available', 0, null, true),
  ('l-2', '00000000-0000-4000-8000-000000000006'::uuid, 'เครื่องคิดเลขวิทยาศาสตร์', 350, 'like_new', 'electronics', 'ใช้สอบไปเทอมเดียว มีฝาครอบ', 'pp-lecture', 'grass', (now() + interval '-12000 seconds'), 'sold', 0, null, true),
  ('l-3', '00000000-0000-4000-8000-000000000004'::uuid, 'พัดลมตั้งโต๊ะ 12 นิ้ว', 250, 'good', 'dorm', 'ลมแรง เสียงเบา ย้ายหอเลยขาย', 'pp-dorm', 'orange', (now() + interval '-18000 seconds'), 'available', 0, null, true),
  ('l-4', '00000000-0000-4000-8000-000000000005'::uuid, 'เสื้อช็อปไซซ์ M', 150, 'like_new', 'fashion', 'ใส่ 2 ครั้ง ซักรีดแล้ว', 'pp-gym', 'sun', (now() + interval '-36000 seconds'), 'available', 0, null, true),
  ('l-5', '00000000-0000-4000-8000-000000000002'::uuid, 'ไม้แบดมินตัน + ลูก 3 ลูก', 400, 'good', 'sport', 'ไม้ขึ้นเอ็นใหม่ ลูกขนไก่', 'pp-gym', 'red', (now() + interval '-54000 seconds'), 'available', 0, null, true),
  ('l-6', '00000000-0000-4000-8000-000000000001'::uuid, 'กล่องเก็บของพับได้ 2 ใบ', 90, 'new', 'dorm', 'ยังไม่แกะซีล ซื้อเกิน', 'pp-dorm', 'sky', (now() + interval '-90000 seconds'), 'reserved', 0, null, true),
  ('l-7', '00000000-0000-4000-8000-000000000007'::uuid, 'สติกเกอร์ห่านมดหิ้ว ชุด 6 ดวง', 39, 'new', 'sticker', 'กันน้ำ ไดคัทรอบตัว ติดโน้ตบุ๊ก/กระบอกน้ำได้', 'pp-lecture', 'sun', (now() + interval '-108000 seconds'), 'available', 54, null, true),
  ('l-8', '00000000-0000-4000-8000-000000000007'::uuid, 'พวงกุญแจไหมพรมรูปส้ม', 59, 'new', 'craft', 'ถักเองทีละชิ้น สีส้มสดใส ขนาด 5 ซม.', 'pp-library', 'orange', (now() + interval '-28800 seconds'), 'available', 12, null, true),
  ('l-9', '00000000-0000-4000-8000-000000000008'::uuid, 'ชาไทยบ้านปั้น ขวด 350 มล.', 35, 'new', 'drink', 'ชงสดทุกเช้า หวานน้อยได้ บอกในแชท', 'pp-canteen', 'orange', (now() + interval '-72000 seconds'), 'available', 88, 'drink', true),
  ('l-10', '00000000-0000-4000-8000-000000000008'::uuid, 'น้ำอัญชันมะนาว', 30, 'new', 'drink', 'สีม่วงสวย เปรี้ยวหวานสดชื่น ใส่น้ำแข็งแยก', 'pp-canteen', 'sky', (now() + interval '-10800 seconds'), 'available', 20, 'drink', true),
  ('l-11', '00000000-0000-4000-8000-000000000009'::uuid, 'สมุดโน้ตลายตาราง A5 ทำมือ', 45, 'new', 'stationery', 'กระดาษ 100 แกรม 80 แผ่น เย็บกี่ ปกผ้าแคนวาส', 'pp-library', 'grass', (now() + interval '-93600 seconds'), 'available', 15, null, true),
  ('l-12', '00000000-0000-4000-8000-000000000009'::uuid, 'สติกเกอร์ไดคัทเกียร์วิศวะ', 25, 'new', 'sticker', 'สีสด กันน้ำ ขนาด 6 ซม.', 'pp-lecture', 'red', (now() + interval '-18000 seconds'), 'available', 31, null, true),
  ('l-13', '00000000-0000-4000-8000-000000000002'::uuid, 'ข้าวกล่องกะเพราไก่ไข่ดาว (สั่งล่วงหน้า)', 45, 'new', 'food', 'ทำเช้า ส่งเที่ยง สั่งก่อน 10 โมง รับที่โรงอาหาร', 'pp-canteen', 'orange', (now() + interval '-864000 seconds'), 'available', 130, 'rice', true),
  ('l-14', '00000000-0000-4000-8000-000000000004'::uuid, 'ขนมปังกรอบเนยน้ำตาล', 25, 'new', 'snack', 'อบใหม่ทุกวัน กรอบหอมเนย ถุงละ 10 ชิ้น', 'pp-gym', 'sun', (now() + interval '-345600 seconds'), 'available', 76, 'snack', true),
  ('l-15', '00000000-0000-4000-8000-000000000003'::uuid, 'แซนด์วิชทูน่า', 35, 'new', 'food', 'ขนมปังโฮลวีต ทูน่า ผักสด ทำสดทุกเช้า', 'pp-library', 'grass', (now() + interval '-518400 seconds'), 'available', 64, 'healthy', true),
  ('l-16', '00000000-0000-4000-8000-000000000005'::uuid, 'เค้กกล้วยหอมชิ้นใหญ่', 30, 'new', 'snack', 'หอมกล้วย นุ่มชุ่ม ไม่ใส่สารกันบูด', 'pp-library', 'sky', (now() + interval '-32400 seconds'), 'available', 23, 'dessert', true);

insert into public.activities (id, host_id, title, category, start_at, place, capacity, description, is_example) values
  ('a-1', '00000000-0000-4000-8000-000000000002'::uuid, 'ค่ายอาสาสร้างฝายชะลอน้ำ', 'camp', ((date_trunc('day', now() at time zone 'Asia/Bangkok') + interval '9 days 7 hours 0 minutes') at time zone 'Asia/Bangkok'), 'จ.ราชบุรี (เดินทางรถมหาวิทยาลัย)', 30, 'ค่ายอาสา 2 วัน 1 คืน ฝึกทำฝาย ปลูกป่า มีพี่เลี้ยงดูแล ไม่มีค่าใช้จ่าย', true),
  ('a-2', '00000000-0000-4000-8000-000000000006'::uuid, 'หาเพื่อนร่วมทีม Hackathon', 'competition', ((date_trunc('day', now() at time zone 'Asia/Bangkok') + interval '14 days 9 hours 0 minutes') at time zone 'Asia/Bangkok'), 'ออนไลน์ + ห้องประชุมอาคารเรียนรวม', 4, 'ขาด designer 1 คน และ backend 1 คน หัวข้อเมืองอัจฉริยะ', true),
  ('a-3', '00000000-0000-4000-8000-000000000004'::uuid, 'ฟุตซอลเย็นวันพุธ', 'sport', ((date_trunc('day', now() at time zone 'Asia/Bangkok') + interval '2 days 17 hours 30 minutes') at time zone 'Asia/Bangkok'), 'สนามฟุตซอลในร่ม', 10, 'เล่นชิล ๆ ทุกระดับ ใส่รองเท้าพื้นยาง', true),
  ('a-4', '00000000-0000-4000-8000-000000000005'::uuid, 'วิ่งรอบมหาลัยตอนเช้า', 'exercise', ((date_trunc('day', now() at time zone 'Asia/Bangkok') + interval '1 days 6 hours 30 minutes') at time zone 'Asia/Bangkok'), 'หน้าโรงยิม', 15, 'วิ่งเบา ๆ 3 กม. แล้วไปกินข้าวเช้าด้วยกัน', true),
  ('a-5', '00000000-0000-4000-8000-000000000003'::uuid, 'บัดดี้อ่านหนังสือสอบไฟนอล', 'study_buddy', ((date_trunc('day', now() at time zone 'Asia/Bangkok') + interval '3 days 18 hours 0 minutes') at time zone 'Asia/Bangkok'), 'หอสมุด ชั้น 3 โซนกลุ่ม', 6, 'ต่างคนต่างอ่าน ช่วยกันตั้งใจ ไม่ลอกการบ้าน ไม่แชร์ข้อสอบ', true);

insert into public.activity_participants (activity_id, user_id) values
  ('a-1', '00000000-0000-4000-8000-000000000005'::uuid),
  ('a-1', '00000000-0000-4000-8000-000000000006'::uuid),
  ('a-1', '00000000-0000-4000-8000-000000000004'::uuid),
  ('a-2', '00000000-0000-4000-8000-000000000006'::uuid),
  ('a-2', '00000000-0000-4000-8000-000000000001'::uuid),
  ('a-3', '00000000-0000-4000-8000-000000000004'::uuid),
  ('a-3', '00000000-0000-4000-8000-000000000002'::uuid),
  ('a-3', '00000000-0000-4000-8000-000000000006'::uuid),
  ('a-3', '00000000-0000-4000-8000-000000000005'::uuid),
  ('a-3', '00000000-0000-4000-8000-000000000003'::uuid),
  ('a-3', '00000000-0000-4000-8000-000000000010'::uuid),
  ('a-3', '00000000-0000-4000-8000-000000000011'::uuid),
  ('a-3', '00000000-0000-4000-8000-000000000012'::uuid),
  ('a-3', '00000000-0000-4000-8000-000000000013'::uuid),
  ('a-3', '00000000-0000-4000-8000-000000000014'::uuid),
  ('a-4', '00000000-0000-4000-8000-000000000005'::uuid),
  ('a-5', '00000000-0000-4000-8000-000000000003'::uuid),
  ('a-5', '00000000-0000-4000-8000-000000000002'::uuid);

insert into public.lost_found (id, type, title, description, place, at, poster_id, valuable, category, status, is_example) values
  ('lf-1', 'lost', 'บัตรนักศึกษา ชื่อ นัท', 'น่าจะทำหล่นแถวโรงอาหารช่วงเที่ยง', 'โรงอาหารกลาง', (now() + interval '-10800 seconds'), '00000000-0000-4000-8000-000000000006'::uuid, true, 'card', 'open', true),
  ('lf-2', 'found', 'กระบอกน้ำสีฟ้า', 'มีสติกเกอร์แมวติดอยู่ ฝากไว้ที่เคาน์เตอร์หอสมุด', 'หอสมุด ชั้น 2', (now() + interval '-18000 seconds'), '00000000-0000-4000-8000-000000000003'::uuid, false, 'bottle', 'open', true),
  ('lf-3', 'lost', 'หูฟังไร้สาย กล่องขาว', 'ลืมไว้ในห้องเรียนรวม 301', 'อาคารเรียนรวม', (now() + interval '-72000 seconds'), '00000000-0000-4000-8000-000000000005'::uuid, true, 'electronics', 'open', true),
  ('lf-4', 'found', 'พวงกุญแจรูปห่าน', 'เจอที่ลานจอดจักรยาน', 'หน้าโรงยิม', (now() + interval '-18000 seconds'), '00000000-0000-4000-8000-000000000002'::uuid, false, 'key', 'open', true),
  ('lf-5', 'found', 'หนังสือฟิสิกส์ 1', 'มีชื่อเขียนหน้าปก ส่งคืนเจ้าของแล้ว', 'ใต้อาคารเรียนรวม', (now() + interval '-172800 seconds'), '00000000-0000-4000-8000-000000000004'::uuid, false, 'book', 'resolved', true);

-- งาน (thread/request/offer ใส่ทีหลัง เพราะอ้างถึงกันเป็นวง)
insert into public.tasks (id, kind, title, status, created_at, updated_at, requester_id, ant_id, store_id, listing_id, round_id, pickup_label, pickup_point_id, dropoff_label, dropoff_point_id, items_total, fee, handoff_photo, expires_at, closed_reason, note, eta_min, laundry, library, parcel, gift) values
  ('t-1001', 'food', 'ข้าวแกงป้าแดง', 'in_progress', (now() + interval '-1560 seconds'), (now() + interval '-480 seconds'), '00000000-0000-4000-8000-000000000001'::uuid, '00000000-0000-4000-8000-000000000002'::uuid, 'st-padaeng', null, null, 'ข้าวแกงป้าแดง · โรงอาหารกลาง', null, 'ใต้อาคารเรียนรวม', 'pp-lecture', 95, 10, null, null, null, null, 8, null, null, null, null),
  ('t-1002', 'parcel', 'ส่งชีทเลกเชอร์', 'open', (now() + interval '-360 seconds'), (now() + interval '-360 seconds'), '00000000-0000-4000-8000-000000000001'::uuid, null, null, null, null, 'ใต้อาคารเรียนรวม', 'pp-lecture', 'ล็อบบี้หอพักนักศึกษา', 'pp-dorm', 0, 15, null, (now() + interval '1440 seconds'), null, null, null, null, null, jsonb_build_object('size', to_jsonb('S'::text), 'fragile', to_jsonb(false)), null),
  ('t-1007', 'parcel', 'ส่งหนังสือคืนหอสมุด', 'expired', (now() + interval '-108000 seconds'), (now() + interval '-107640 seconds'), '00000000-0000-4000-8000-000000000001'::uuid, null, null, null, null, 'ล็อบบี้หอพักนักศึกษา', 'pp-dorm', 'หน้าหอสมุด', 'pp-library', 0, 15, null, (now() + interval '-106200 seconds'), 'ไม่มีคนรับงานภายในเวลาที่กำหนด งานปิดอัตโนมัติ', null, null, null, null, jsonb_build_object('size', to_jsonb('M'::text), 'fragile', to_jsonb(false)), null),
  ('t-1005', 'gift', 'ฝากเค้กวันเกิดให้พลอย', 'delivered', (now() + interval '-5400 seconds'), (now() + interval '-3960 seconds'), '00000000-0000-4000-8000-000000000001'::uuid, '00000000-0000-4000-8000-000000000004'::uuid, 'st-sweet', null, null, 'ขนมหวานแม่มด · หน้าหอสมุด', null, 'หน้าโรงยิม', 'pp-gym', 70, 10, 'demo-photo', null, null, null, null, null, null, null, jsonb_build_object('recipientName', to_jsonb('พลอย'::text), 'message', to_jsonb('สุขสันต์วันเกิดนะ!'::text))),
  ('t-1006', 'market', 'เครื่องคิดเลขวิทยาศาสตร์', 'disputed', (now() + interval '-93600 seconds'), (now() + interval '-91800 seconds'), '00000000-0000-4000-8000-000000000001'::uuid, '00000000-0000-4000-8000-000000000004'::uuid, null, 'l-2', null, 'หน้าหอสมุด', 'pp-library', 'ใต้อาคารเรียนรวม', 'pp-lecture', 350, 15, 'demo-photo', null, null, null, null, null, null, null, null),
  ('t-1003', 'laundry', 'ซักผ้า 2 ถุง', 'released', (now() + interval '-180000 seconds'), (now() + interval '-178200 seconds'), '00000000-0000-4000-8000-000000000001'::uuid, '00000000-0000-4000-8000-000000000002'::uuid, null, null, null, 'ล็อบบี้หอพักนักศึกษา', 'pp-dorm', 'ล็อบบี้หอพักนักศึกษา', 'pp-dorm', 120, 20, 'demo-photo', null, null, null, null, jsonb_build_object('bags', to_jsonb(2), 'service', to_jsonb('wash_dry'::text), 'returnBy', to_jsonb((now() + interval '-108000 seconds'))), null, null, null),
  ('t-1004', 'library', 'จองที่นั่งห้องสมุด', 'cancelled', (now() + interval '-252000 seconds'), (now() + interval '-251640 seconds'), '00000000-0000-4000-8000-000000000001'::uuid, null, null, null, null, 'หอสมุด', null, 'หน้าหอสมุด', 'pp-library', 0, 15, null, null, 'ผู้ฝากยกเลิกก่อนมีคนรับงาน', null, null, null, jsonb_build_object('date', to_jsonb(((date_trunc('day', now() at time zone 'Asia/Bangkok') + interval '-3 days 0 hours 0 minutes') at time zone 'Asia/Bangkok')), 'timeSlot', to_jsonb('13:00–16:00 น.'::text), 'seats', to_jsonb(2), 'zone', to_jsonb('โซนอ่านเงียบ'::text)), null, null),
  ('t-2001', 'food', 'ก๋วยเตี๋ยวเรือลุงหมี', 'open', (now() + interval '-240 seconds'), (now() + interval '-240 seconds'), '00000000-0000-4000-8000-000000000005'::uuid, null, 'st-boat', null, null, 'ก๋วยเตี๋ยวเรือลุงหมี · โรงอาหารกลาง', null, 'หน้าหอสมุด', 'pp-library', 90, 15, null, (now() + interval '960 seconds'), null, null, null, null, null, null, null),
  ('t-2002', 'parcel', 'พัสดุจากป้อม รปภ.', 'open', (now() + interval '-540 seconds'), (now() + interval '-540 seconds'), '00000000-0000-4000-8000-000000000006'::uuid, null, null, null, null, 'ประตูหน้ามหาวิทยาลัย', 'pp-gate', 'ล็อบบี้หอพักนักศึกษา', 'pp-dorm', 0, 20, null, (now() + interval '1260 seconds'), null, null, null, null, null, jsonb_build_object('size', to_jsonb('M'::text), 'fragile', to_jsonb(false)), null),
  ('t-2003', 'laundry', 'ซักผ้า 1 ถุง', 'open', (now() + interval '-900 seconds'), (now() + interval '-900 seconds'), '00000000-0000-4000-8000-000000000003'::uuid, null, null, null, null, 'ล็อบบี้หอพักนักศึกษา', 'pp-dorm', 'ล็อบบี้หอพักนักศึกษา', 'pp-dorm', 80, 20, null, (now() + interval '2700 seconds'), null, null, null, jsonb_build_object('bags', to_jsonb(1), 'service', to_jsonb('wash_dry_fold'::text), 'returnBy', to_jsonb((now() + interval '72000 seconds'))), null, null, null),
  ('t-2004', 'custom', 'หาคนช่วยถ่ายรูปวันรับปริญญาพี่สาว (2 ชม.)', 'open', (now() + interval '-360 seconds'), (now() + interval '-360 seconds'), '00000000-0000-4000-8000-000000000001'::uuid, null, null, null, null, 'ประตูหน้ามหาวิทยาลัย', 'pp-gate', 'ประตูหน้ามหาวิทยาลัย', 'pp-gate', 0, 300, null, (now() + interval '259200 seconds'), null, 'ใช้มือถือของเราเองก็ได้ ช่วงเช้าวันเสาร์ หน้าหอประชุม', null, null, null, null, null),
  ('t-2005', 'custom', 'ปริ้นสไลด์ 20 หน้า (สี) เย็บมุม', 'open', (now() + interval '-480 seconds'), (now() + interval '-480 seconds'), '00000000-0000-4000-8000-000000000005'::uuid, null, null, null, null, 'ใต้อาคารเรียนรวม', 'pp-lecture', 'ใต้อาคารเรียนรวม', 'pp-lecture', 60, 25, null, (now() + interval '21600 seconds'), null, 'ไฟล์ส่งในแชทหลังรับงาน ปริ้นร้านถ่ายเอกสารหน้ามอได้เลย', null, null, null, null, null),
  ('t-2006', 'custom', 'ช่วยยกกล่องหนังสือ 2 กล่อง ไปลานจอดรถ', 'open', (now() + interval '-180 seconds'), (now() + interval '-180 seconds'), '00000000-0000-4000-8000-000000000003'::uuid, null, null, null, null, 'หน้าหอสมุด', 'pp-library', 'หน้าหอสมุด', 'pp-library', 0, 40, null, (now() + interval '1620 seconds'), null, 'กล่องละประมาณ 5 กก. จากหน้าหอสมุดไปลานจอดรถ ใช้เวลาไม่เกิน 10 นาที', null, null, null, null, null),
  ('t-2007', 'custom', 'ต่อคิวรับเอกสารที่กองทะเบียนแทนช่วงบ่ายโมง', 'open', (now() + interval '-840 seconds'), (now() + interval '-840 seconds'), '00000000-0000-4000-8000-000000000006'::uuid, null, null, null, null, 'หน้าหอสมุด', 'pp-library', 'หน้าหอสมุด', 'pp-library', 0, 50, null, (now() + interval '10800 seconds'), null, 'แค่ต่อคิวให้ พอใกล้ถึงคิวทักมา เดี๋ยวเดินไปยื่นเอง (ใช้บัตรนักศึกษาตัวเอง)', null, null, null, null, null),
  ('t-3001', 'food', 'ชาเย็นมดแดง', 'paid', (now() + interval '-720 seconds'), (now() + interval '0 seconds'), '00000000-0000-4000-8000-000000000006'::uuid, '00000000-0000-4000-8000-000000000001'::uuid, 'st-cha', null, null, 'ชาเย็นมดแดง · ใต้อาคารเรียนรวม', null, 'หน้าโรงยิม', 'pp-gym', 80, 8, null, null, null, null, null, null, null, null, null),
  ('t-x1', 'custom', 'ฝากซื้อข้าวกล่อง (ประวัติ)', 'released', (now() + interval '-290100 seconds'), (now() + interval '-288300 seconds'), '00000000-0000-4000-8000-000000000005'::uuid, '00000000-0000-4000-8000-000000000002'::uuid, null, null, null, 'หน้าหอสมุด', 'pp-library', 'หน้าหอสมุด', 'pp-library', 0, 20, 'demo-photo', null, null, null, null, null, null, null, null),
  ('t-x2', 'custom', 'ฝากซื้อชาไทย (ประวัติ)', 'released', (now() + interval '-506100 seconds'), (now() + interval '-504300 seconds'), '00000000-0000-4000-8000-000000000006'::uuid, '00000000-0000-4000-8000-000000000002'::uuid, null, null, null, 'หน้าโรงยิม', 'pp-gym', 'หน้าโรงยิม', 'pp-gym', 0, 15, 'demo-photo', null, null, null, null, null, null, null, null),
  ('t-x3', 'custom', 'ฝากซื้อขนม (ประวัติ)', 'released', (now() + interval '-722100 seconds'), (now() + interval '-720300 seconds'), '00000000-0000-4000-8000-000000000006'::uuid, '00000000-0000-4000-8000-000000000001'::uuid, null, null, null, 'ใต้อาคารเรียนรวม', 'pp-lecture', 'ใต้อาคารเรียนรวม', 'pp-lecture', 0, 15, 'demo-photo', null, null, null, null, null, null, null, null),
  ('t-x4', 'custom', 'ฝากซื้อน้ำดื่ม (ประวัติ)', 'released', (now() + interval '-1082100 seconds'), (now() + interval '-1080300 seconds'), '00000000-0000-4000-8000-000000000004'::uuid, '00000000-0000-4000-8000-000000000001'::uuid, null, null, null, 'หน้าโรงอาหารกลาง', 'pp-canteen', 'หน้าโรงอาหารกลาง', 'pp-canteen', 0, 10, 'demo-photo', null, null, null, null, null, null, null, null),
  ('t-x5', 'parcel', 'ส่งพัสดุให้นัท', 'released', (now() + interval '-95400 seconds'), (now() + interval '-93600 seconds'), '00000000-0000-4000-8000-000000000006'::uuid, '00000000-0000-4000-8000-000000000001'::uuid, null, null, null, 'ล็อบบี้หอพักนักศึกษา', 'pp-dorm', 'ล็อบบี้หอพักนักศึกษา', 'pp-dorm', 0, 20, 'demo-photo', null, null, null, null, null, null, jsonb_build_object('size', to_jsonb('M'::text), 'fragile', to_jsonb(false)), null),
  ('t-x6', 'custom', 'ข้าวมันไก่ 2 กล่อง', 'released', (now() + interval '-181800 seconds'), (now() + interval '-180000 seconds'), '00000000-0000-4000-8000-000000000005'::uuid, '00000000-0000-4000-8000-000000000001'::uuid, null, null, null, 'หน้าหอสมุด', 'pp-library', 'หน้าหอสมุด', 'pp-library', 0, 12, 'demo-photo', null, null, null, null, null, null, null, null),
  ('t-x7', 'custom', 'งานที่ถูกยกเลิก (ประวัติ)', 'cancelled', (now() + interval '-260280 seconds'), (now() + interval '-259200 seconds'), '00000000-0000-4000-8000-000000000003'::uuid, '00000000-0000-4000-8000-000000000001'::uuid, null, null, null, 'หน้าหอสมุด', 'pp-library', 'หน้าหอสมุด', 'pp-library', 0, 10, null, null, 'ผู้ฝากยกเลิก · คืนเงินเต็มจำนวน (DEMO)', null, null, null, null, null, null);

insert into public.task_private (task_id, contact_phone, dropoff_detail) values
  ('t-1001', '08x-xxx-2468 (ตัวอย่าง)', 'ม้านั่งหน้าลิฟต์ ฝั่งซ้าย'),
  ('t-1002', '08x-xxx-2468 (ตัวอย่าง)', 'ห้อง 512 (ตัวอย่าง)'),
  ('t-1007', '08x-xxx-2468 (ตัวอย่าง)', null),
  ('t-1005', '08x-xxx-2468 (ตัวอย่าง)', null),
  ('t-1006', '08x-xxx-2468 (ตัวอย่าง)', null),
  ('t-1003', '08x-xxx-2468 (ตัวอย่าง)', null),
  ('t-1004', '08x-xxx-2468 (ตัวอย่าง)', null),
  ('t-2001', '09x-xxx-1357 (ตัวอย่าง)', 'โต๊ะหน้าประตูกระจก'),
  ('t-2002', '06x-xxx-8080 (ตัวอย่าง)', 'ห้อง 304 (ตัวอย่าง)'),
  ('t-2003', '08x-xxx-7777 (ตัวอย่าง)', null),
  ('t-2004', '08x-xxx-2468 (ตัวอย่าง)', null),
  ('t-2005', '09x-xxx-1357 (ตัวอย่าง)', null),
  ('t-2006', '09x-xxx-4410 (ตัวอย่าง)', null),
  ('t-2007', '06x-xxx-8080 (ตัวอย่าง)', null),
  ('t-3001', '06x-xxx-8080 (ตัวอย่าง)', 'ลานจอดจักรยาน แถวที่ 2'),
  ('t-x1', '09x-xxx-1357 (ตัวอย่าง)', null),
  ('t-x2', '06x-xxx-8080 (ตัวอย่าง)', null),
  ('t-x3', '06x-xxx-8080 (ตัวอย่าง)', null),
  ('t-x4', '06x-xxx-7788 (ตัวอย่าง)', null),
  ('t-x5', '06x-xxx-8080 (ตัวอย่าง)', null),
  ('t-x6', '09x-xxx-1357 (ตัวอย่าง)', null),
  ('t-x7', '09x-xxx-4410 (ตัวอย่าง)', null);

insert into public.task_items (task_id, position, name, qty, price, detail) values
  ('t-1001', 1, 'ข้าวกะเพราหมูสับ', 1, 55, 'เผ็ดน้อย · ไข่ดาว'),
  ('t-1001', 2, 'ข้าวแกง 2 อย่าง', 1, 40, 'ไม่เผ็ด'),
  ('t-1002', 1, 'ซองเอกสาร A4', 1, 0, null),
  ('t-1007', 1, 'หนังสือ 2 เล่ม', 1, 0, null),
  ('t-1005', 1, 'เค้กกล้วยหอม', 2, 35, null),
  ('t-1006', 1, 'เครื่องคิดเลขวิทยาศาสตร์', 1, 350, null),
  ('t-1003', 1, 'ซัก + อบ', 2, 60, null),
  ('t-2001', 1, 'ก๋วยเตี๋ยวเรือหมู', 2, 45, 'ธรรมดา · เผ็ดน้อย'),
  ('t-2002', 1, 'กล่องพัสดุขนาดกลาง', 1, 0, null),
  ('t-2003', 1, 'ซัก + อบ + พับ', 1, 80, null),
  ('t-2004', 1, 'หาคนช่วยถ่ายรูปวันรับปริญญาพี่สาว (2 ชม.)', 1, 0, 'อื่น ๆ'),
  ('t-2005', 1, 'ปริ้นสไลด์ 20 หน้า (สี) เย็บมุม', 1, 60, 'ฝากปริ้นงาน · ค่าปริ้นโดยประมาณ'),
  ('t-2006', 1, 'ช่วยยกกล่องหนังสือ 2 กล่อง ไปลานจอดรถ', 1, 0, 'ช่วยยกของ'),
  ('t-2007', 1, 'ต่อคิวรับเอกสารที่กองทะเบียนแทนช่วงบ่ายโมง', 1, 0, 'ต่อคิวแทน'),
  ('t-3001', 1, 'ชาไทยเย็น', 2, 40, 'หวานน้อย · ไข่มุก'),
  ('t-x1', 1, 'ฝากซื้อข้าวกล่อง', 1, 0, null),
  ('t-x2', 1, 'ฝากซื้อชาไทย', 1, 0, null),
  ('t-x3', 1, 'ฝากซื้อขนม', 1, 0, null),
  ('t-x4', 1, 'ฝากซื้อน้ำดื่ม', 1, 0, null),
  ('t-x5', 1, 'ส่งพัสดุให้นัท', 1, 0, null),
  ('t-x6', 1, 'ข้าวมันไก่ 2 กล่อง', 1, 0, null),
  ('t-x7', 1, 'งานที่ถูกยกเลิก', 1, 0, null);

insert into public.task_events (task_id, status, at) values
  ('t-1001', 'open', (now() + interval '-1560 seconds')),
  ('t-1001', 'awaiting_payment', (now() + interval '-1200 seconds')),
  ('t-1001', 'paid', (now() + interval '-840 seconds')),
  ('t-1001', 'in_progress', (now() + interval '-480 seconds')),
  ('t-1002', 'open', (now() + interval '-360 seconds')),
  ('t-1007', 'open', (now() + interval '-108000 seconds')),
  ('t-1007', 'expired', (now() + interval '-107640 seconds')),
  ('t-1005', 'open', (now() + interval '-5400 seconds')),
  ('t-1005', 'awaiting_payment', (now() + interval '-5040 seconds')),
  ('t-1005', 'paid', (now() + interval '-4680 seconds')),
  ('t-1005', 'in_progress', (now() + interval '-4320 seconds')),
  ('t-1005', 'delivered', (now() + interval '-3960 seconds')),
  ('t-1006', 'open', (now() + interval '-93600 seconds')),
  ('t-1006', 'awaiting_payment', (now() + interval '-93240 seconds')),
  ('t-1006', 'paid', (now() + interval '-92880 seconds')),
  ('t-1006', 'in_progress', (now() + interval '-92520 seconds')),
  ('t-1006', 'delivered', (now() + interval '-92160 seconds')),
  ('t-1006', 'disputed', (now() + interval '-91800 seconds')),
  ('t-1003', 'open', (now() + interval '-180000 seconds')),
  ('t-1003', 'awaiting_payment', (now() + interval '-179640 seconds')),
  ('t-1003', 'paid', (now() + interval '-179280 seconds')),
  ('t-1003', 'in_progress', (now() + interval '-178920 seconds')),
  ('t-1003', 'delivered', (now() + interval '-178560 seconds')),
  ('t-1003', 'released', (now() + interval '-178200 seconds')),
  ('t-1004', 'open', (now() + interval '-252000 seconds')),
  ('t-1004', 'cancelled', (now() + interval '-251640 seconds')),
  ('t-2001', 'open', (now() + interval '-240 seconds')),
  ('t-2002', 'open', (now() + interval '-540 seconds')),
  ('t-2003', 'open', (now() + interval '-900 seconds')),
  ('t-2004', 'open', (now() + interval '-360 seconds')),
  ('t-2005', 'open', (now() + interval '-480 seconds')),
  ('t-2006', 'open', (now() + interval '-180 seconds')),
  ('t-2007', 'open', (now() + interval '-840 seconds')),
  ('t-3001', 'open', (now() + interval '-720 seconds')),
  ('t-3001', 'awaiting_payment', (now() + interval '-360 seconds')),
  ('t-3001', 'paid', (now() + interval '0 seconds')),
  ('t-x1', 'open', (now() + interval '-290100 seconds')),
  ('t-x1', 'awaiting_payment', (now() + interval '-289740 seconds')),
  ('t-x1', 'paid', (now() + interval '-289380 seconds')),
  ('t-x1', 'in_progress', (now() + interval '-289020 seconds')),
  ('t-x1', 'delivered', (now() + interval '-288660 seconds')),
  ('t-x1', 'released', (now() + interval '-288300 seconds')),
  ('t-x2', 'open', (now() + interval '-506100 seconds')),
  ('t-x2', 'awaiting_payment', (now() + interval '-505740 seconds')),
  ('t-x2', 'paid', (now() + interval '-505380 seconds')),
  ('t-x2', 'in_progress', (now() + interval '-505020 seconds')),
  ('t-x2', 'delivered', (now() + interval '-504660 seconds')),
  ('t-x2', 'released', (now() + interval '-504300 seconds')),
  ('t-x3', 'open', (now() + interval '-722100 seconds')),
  ('t-x3', 'awaiting_payment', (now() + interval '-721740 seconds')),
  ('t-x3', 'paid', (now() + interval '-721380 seconds')),
  ('t-x3', 'in_progress', (now() + interval '-721020 seconds')),
  ('t-x3', 'delivered', (now() + interval '-720660 seconds')),
  ('t-x3', 'released', (now() + interval '-720300 seconds')),
  ('t-x4', 'open', (now() + interval '-1082100 seconds')),
  ('t-x4', 'awaiting_payment', (now() + interval '-1081740 seconds')),
  ('t-x4', 'paid', (now() + interval '-1081380 seconds')),
  ('t-x4', 'in_progress', (now() + interval '-1081020 seconds')),
  ('t-x4', 'delivered', (now() + interval '-1080660 seconds')),
  ('t-x4', 'released', (now() + interval '-1080300 seconds')),
  ('t-x5', 'open', (now() + interval '-95400 seconds')),
  ('t-x5', 'awaiting_payment', (now() + interval '-95040 seconds')),
  ('t-x5', 'paid', (now() + interval '-94680 seconds')),
  ('t-x5', 'in_progress', (now() + interval '-94320 seconds')),
  ('t-x5', 'delivered', (now() + interval '-93960 seconds')),
  ('t-x5', 'released', (now() + interval '-93600 seconds')),
  ('t-x6', 'open', (now() + interval '-181800 seconds')),
  ('t-x6', 'awaiting_payment', (now() + interval '-181440 seconds')),
  ('t-x6', 'paid', (now() + interval '-181080 seconds')),
  ('t-x6', 'in_progress', (now() + interval '-180720 seconds')),
  ('t-x6', 'delivered', (now() + interval '-180360 seconds')),
  ('t-x6', 'released', (now() + interval '-180000 seconds')),
  ('t-x7', 'open', (now() + interval '-260280 seconds')),
  ('t-x7', 'awaiting_payment', (now() + interval '-259920 seconds')),
  ('t-x7', 'paid', (now() + interval '-259560 seconds')),
  ('t-x7', 'cancelled', (now() + interval '-259200 seconds'));

insert into public.disputes (task_id, reason, detail, opened_at, opened_by, resolution, resolved_at) values
  ('t-1006', 'wrong_item', 'ได้รุ่นที่ไม่ตรงกับในประกาศ หน้าจอมีรอยร้าว', (now() + interval '-90000 seconds'), '00000000-0000-4000-8000-000000000001'::uuid, null, null);

insert into public.reviews (id, task_id, from_id, to_id, rating, comment, at) values
  ('rv-1', 't-1003', '00000000-0000-4000-8000-000000000001'::uuid, '00000000-0000-4000-8000-000000000002'::uuid, 5, 'พับผ้าเรียบร้อยมาก ขอบคุณค่ะ', (now() + interval '-104400 seconds')),
  ('rv-2', 't-x1', '00000000-0000-4000-8000-000000000005'::uuid, '00000000-0000-4000-8000-000000000002'::uuid, 5, 'มาเร็วมาก ใจดี', (now() + interval '-288000 seconds')),
  ('rv-3', 't-x2', '00000000-0000-4000-8000-000000000006'::uuid, '00000000-0000-4000-8000-000000000002'::uuid, 4, 'ของครบ ช้านิดหน่อยเพราะคิวยาว', (now() + interval '-504000 seconds')),
  ('rv-4', 't-x3', '00000000-0000-4000-8000-000000000006'::uuid, '00000000-0000-4000-8000-000000000001'::uuid, 5, 'สื่อสารดี ส่งตรงจุดนัด', (now() + interval '-720000 seconds')),
  ('rv-5', 't-x4', '00000000-0000-4000-8000-000000000004'::uuid, '00000000-0000-4000-8000-000000000001'::uuid, 5, 'ผู้ฝากใจดี มารับตรงเวลา', (now() + interval '-1080000 seconds'));

insert into public.wallet_entries (id, user_id, task_id, label, amount, kind, at) values
  ('w-1', '00000000-0000-4000-8000-000000000001'::uuid, 't-3001', 'ชาเย็นมดแดง · เงินพักกลาง', 88, 'hold', (now() + interval '-60 seconds')),
  ('w-2', '00000000-0000-4000-8000-000000000001'::uuid, 't-x5', 'ส่งพัสดุให้นัท', 20, 'release', (now() + interval '-93600 seconds')),
  ('w-3', '00000000-0000-4000-8000-000000000001'::uuid, 't-x6', 'ข้าวมันไก่ 2 กล่อง', 12, 'release', (now() + interval '-180000 seconds')),
  ('w-4', '00000000-0000-4000-8000-000000000001'::uuid, 't-x7', 'งานถูกยกเลิก (คืนผู้ฝาก)', 10, 'refund', (now() + interval '-259200 seconds'));

-- ประกาศขอยืม ห้องแชท ข้อเสนอ ข้อความ
insert into public.service_requests (id, requester_id, category, title, detail, place_label, place_point_id, urgency, created_at, opened_at, expires_at, budget, status, moderation, task_id) values
  ('rq-1', '00000000-0000-4000-8000-000000000001'::uuid, 'borrow', 'ขอยืมเครื่องคิดเลข fx-991 ใช้สอบบ่ายนี้', 'สอบ 13:00 ที่อาคารเรียนรวม คืนให้ทันทีหลังสอบ (ประมาณ 16:00) มีค่าน้ำใจให้', 'ใต้อาคารเรียนรวม', 'pp-lecture', 'today', (now() + interval '-1500 seconds'), (now() + interval '-1500 seconds'), (now() + interval '18000 seconds'), 40, 'open', '{"level":"ok","reasons":[],"matched":[],"categories":[]}'::jsonb, null),
  ('rq-7', '00000000-0000-4000-8000-000000000006'::uuid, 'borrow', 'ขอยืมเสื้อกาวน์ไซซ์ M ใช้แล็บเช้าพรุ่งนี้', 'แล็บเคมี 8 โมง คืนหลังเลิกแล็บเที่ยง ซักรีดให้ก่อนคืน', 'ใต้อาคารเรียนรวม', 'pp-lecture', 'today', (now() + interval '-1080 seconds'), (now() + interval '-1080 seconds'), (now() + interval '28800 seconds'), 30, 'open', '{"level":"ok","reasons":[],"matched":[],"categories":[]}'::jsonb, null),
  ('rq-8', '00000000-0000-4000-8000-000000000003'::uuid, 'borrow', 'ขอยืมร่ม 1 คัน ฝนตกหนักมาก', 'อยู่หอสมุด จะเดินไปตึกเรียนรวม คืนที่หน้าหอสมุดเย็นนี้', 'หน้าหอสมุด', 'pp-library', '30m', (now() + interval '-300 seconds'), (now() + interval '-300 seconds'), (now() + interval '1500 seconds'), 15, 'open', '{"level":"ok","reasons":[],"matched":[],"categories":[]}'::jsonb, null),
  ('rq-6', '00000000-0000-4000-8000-000000000004'::uuid, 'borrow', 'ขอยืมสายชาร์จ USB-C 1 ชม.', 'นั่งอยู่โรงอาหารกลาง โต๊ะริมหน้าต่าง คืนตรงจุดนัดรับ', 'หน้าโรงอาหารกลาง', 'pp-canteen', '30m', (now() + interval '-60 seconds'), (now() + interval '-60 seconds'), (now() + interval '1740 seconds'), 20, 'open', '{"level":"ok","reasons":[],"matched":[],"categories":[]}'::jsonb, null);

insert into public.chat_threads (id, task_id, listing_id, request_id, lost_found_id, title, created_at, last_message, last_at) values
  ('th-rq1-ton', null, null, 'rq-1', null, 'ขอยืมเครื่องคิดเลข fx-991', (now() + interval '-1201 seconds'), 'ข้อเสนอ ฿30 · ถึงใน 15 นาที', (now() + interval '-1200 seconds')),
  ('th-rq1-bank', null, null, 'rq-1', null, 'ขอยืมเครื่องคิดเลข fx-991', (now() + interval '-721 seconds'), 'ข้อเสนอ ฿25 · ถึงใน 25 นาที', (now() + interval '-720 seconds')),
  ('th-1', 't-1001', null, null, null, 'ข้าวแกงป้าแดง', (now() + interval '-1200 seconds'), 'ต่อคิวอยู่ อีก 5 นาทีได้ครับ', (now() + interval '-180 seconds')),
  ('th-4', 't-3001', null, null, null, 'ชาเย็นมดแดง (งานที่รับ)', (now() + interval '-660 seconds'), 'ขอหวานน้อยจริง ๆ นะ', (now() + interval '-600 seconds')),
  ('th-2', null, 'l-1', null, null, 'หนังสือแคลคูลัส 1 (มือสอง)', (now() + interval '-4800 seconds'), 'พรุ่งนี้บ่ายสองที่หน้าหอสมุดได้ไหมคะ', (now() + interval '-3300 seconds')),
  ('th-3', 't-1005', null, null, null, 'ฝากเค้กวันเกิดให้พลอย', (now() + interval '-4320 seconds'), 'ส่งให้พลอยเรียบร้อยครับ 🎂', (now() + interval '-4200 seconds'));

insert into public.thread_members (thread_id, user_id, last_read_at) values
  ('th-rq1-ton', '00000000-0000-4000-8000-000000000001'::uuid, (now() + interval '-1200.5 seconds')),
  ('th-rq1-ton', '00000000-0000-4000-8000-000000000002'::uuid, (now() + interval '-1200 seconds')),
  ('th-rq1-bank', '00000000-0000-4000-8000-000000000001'::uuid, (now() + interval '-720.5 seconds')),
  ('th-rq1-bank', '00000000-0000-4000-8000-000000000004'::uuid, (now() + interval '-720 seconds')),
  ('th-1', '00000000-0000-4000-8000-000000000001'::uuid, (now() + interval '-180.5 seconds')),
  ('th-1', '00000000-0000-4000-8000-000000000002'::uuid, (now() + interval '-180 seconds')),
  ('th-4', '00000000-0000-4000-8000-000000000001'::uuid, (now() + interval '-600.5 seconds')),
  ('th-4', '00000000-0000-4000-8000-000000000006'::uuid, (now() + interval '-600 seconds')),
  ('th-2', '00000000-0000-4000-8000-000000000001'::uuid, (now() + interval '-3300 seconds')),
  ('th-2', '00000000-0000-4000-8000-000000000003'::uuid, (now() + interval '-3300 seconds')),
  ('th-3', '00000000-0000-4000-8000-000000000001'::uuid, (now() + interval '-4200 seconds')),
  ('th-3', '00000000-0000-4000-8000-000000000004'::uuid, (now() + interval '-4200 seconds'));

insert into public.offers (id, request_id, ant_id, price, eta_min, message, status, created_at, thread_id) values
  ('of-1', 'rq-1', '00000000-0000-4000-8000-000000000002'::uuid, 30, 15, 'มีเครื่องเลยครับ เดินผ่านตึกเรียนรวมพอดี', 'active', (now() + interval '-1200 seconds'), 'th-rq1-ton'),
  ('of-2', 'rq-1', '00000000-0000-4000-8000-000000000004'::uuid, 25, 25, 'ยืมเพื่อนในห้องมาให้ได้ ใช้เวลานิดนึง', 'active', (now() + interval '-720 seconds'), 'th-rq1-bank');

insert into public.messages (id, thread_id, sender_id, text, at, offer_id, voice_path, voice_duration) values
  ('msg-1', 'th-1', null, 'ต้น รับงานแล้ว · คุยกันได้เฉพาะเรื่องงานนี้', (now() + interval '-1200 seconds'), null, null, null),
  ('msg-2', 'th-1', '00000000-0000-4000-8000-000000000001'::uuid, 'กะเพราขอเผ็ดน้อยนะคะ', (now() + interval '-1080 seconds'), null, null, null),
  ('msg-3', 'th-1', '00000000-0000-4000-8000-000000000002'::uuid, 'ได้ครับ ไข่ดาวไม่สุกใช่ไหม', (now() + interval '-960 seconds'), null, null, null),
  ('msg-4', 'th-1', '00000000-0000-4000-8000-000000000001'::uuid, 'ใช่ค่ะ ขอบคุณมาก', (now() + interval '-900 seconds'), null, null, null),
  ('msg-5a', 'th-1', '00000000-0000-4000-8000-000000000002'::uuid, 'ถึงร้านแล้วครับ คิวยาวนิดนึง', (now() + interval '-300 seconds'), null, null, null),
  ('msg-5b', 'th-1', '00000000-0000-4000-8000-000000000002'::uuid, 'กะเพราหมดไข่ดาวพอดี เปลี่ยนเป็นไข่เจียวได้ไหมครับ', (now() + interval '-240 seconds'), null, null, null),
  ('msg-5', 'th-1', '00000000-0000-4000-8000-000000000002'::uuid, 'ต่อคิวอยู่ อีก 5 นาทีได้ครับ', (now() + interval '-180 seconds'), null, null, null),
  ('msg-6', 'th-2', '00000000-0000-4000-8000-000000000001'::uuid, 'สนใจหนังสือแคลคูลัสค่ะ ยังอยู่ไหม', (now() + interval '-4800 seconds'), null, null, null),
  ('msg-7', 'th-2', '00000000-0000-4000-8000-000000000003'::uuid, 'พรุ่งนี้บ่ายสองที่หน้าหอสมุดได้ไหมคะ', (now() + interval '-3300 seconds'), null, null, null),
  ('msg-8', 'th-3', null, 'แบงก์ ส่งมอบแล้ว พร้อมรูปยืนยัน', (now() + interval '-4320 seconds'), null, null, null),
  ('msg-9', 'th-3', '00000000-0000-4000-8000-000000000004'::uuid, 'ส่งให้พลอยเรียบร้อยครับ 🎂', (now() + interval '-4200 seconds'), null, null, null),
  ('msg-10', 'th-4', null, 'คุณรับงานนี้แล้ว · ไปรับของที่ร้านได้เลย', (now() + interval '-660 seconds'), null, null, null),
  ('msg-11', 'th-4', '00000000-0000-4000-8000-000000000006'::uuid, 'ขอหวานน้อยจริง ๆ นะ', (now() + interval '-600 seconds'), null, null, null),
  ('msg-rq1-a', 'th-rq1-ton', null, 'ห้องนี้เปิดจากข้อเสนอราคา · ตกลงราคาผ่านการ์ดข้อเสนอเท่านั้น ห้ามโอนเงินนอกแอป', (now() + interval '-1201 seconds'), null, null, null),
  ('msg-rq1-b', 'th-rq1-ton', '00000000-0000-4000-8000-000000000002'::uuid, '', (now() + interval '-1200 seconds'), 'of-1', null, null),
  ('msg-rq1-c', 'th-rq1-bank', null, 'ห้องนี้เปิดจากข้อเสนอราคา · ตกลงราคาผ่านการ์ดข้อเสนอเท่านั้น ห้ามโอนเงินนอกแอป', (now() + interval '-721 seconds'), null, null, null),
  ('msg-rq1-d', 'th-rq1-bank', '00000000-0000-4000-8000-000000000004'::uuid, '', (now() + interval '-720 seconds'), 'of-2', null, null);

-- เชื่อมงาน ↔ ห้องแชท/คำขอ/ข้อเสนอ
update public.tasks set thread_id = 'th-1', request_id = null, offer_id = null where id = 't-1001';
update public.tasks set thread_id = 'th-3', request_id = null, offer_id = null where id = 't-1005';
update public.tasks set thread_id = 'th-4', request_id = null, offer_id = null where id = 't-3001';

-- แจ้งเตือน รายงาน บันทึกการคัดกรอง
insert into public.notifications (id, user_id, kind, title, body, at, read, href) values
  ('n-1', '00000000-0000-4000-8000-000000000001'::uuid, 'task', 'มดกำลังทำงานของคุณ', 'ต้นกำลังต่อคิวที่ข้าวแกงป้าแดง', (now() + interval '-480 seconds'), false, '/tasks/t-1001'),
  ('n-2', '00000000-0000-4000-8000-000000000001'::uuid, 'chat', 'ข้อความใหม่จากต้น', 'ต่อคิวอยู่ อีก 5 นาทีได้ครับ', (now() + interval '-180 seconds'), false, '/chat/th-1'),
  ('n-3', '00000000-0000-4000-8000-000000000001'::uuid, 'task', 'ส่งมอบแล้ว รอปล่อยเงิน', 'ฝากเค้กวันเกิดให้พลอย — ตรวจรูปแล้วกดยืนยัน', (now() + interval '-4200 seconds'), false, '/tasks/t-1005'),
  ('n-4', '00000000-0000-4000-8000-000000000001'::uuid, 'activity', 'มีคนเข้าร่วม Hackathon เพิ่ม', 'ทีมของคุณเหลืออีก 2 ที่', (now() + interval '-18000 seconds'), true, '/activities/a-2'),
  ('n-5', '00000000-0000-4000-8000-000000000001'::uuid, 'market', 'มีคนสนใจกล่องเก็บของ', 'จองไว้แล้ว นัดรับที่ล็อบบี้หอพัก', (now() + interval '-32400 seconds'), true, '/market/l-6'),
  ('n-6', '00000000-0000-4000-8000-000000000001'::uuid, 'system', 'ยินดีต้อนรับสู่ ModHiw', 'โครงงานรายวิชา · ทุกการชำระเงินเป็น DEMO', (now() + interval '-259200 seconds'), true, '/safety');

insert into public.reports (id, reporter_id, target_type, target_id, reason, detail, at, status) values
  ('rp-1', '00000000-0000-4000-8000-000000000005'::uuid, 'listing', 'l-3', 'scam', 'รูปไม่ตรงกับของจริง', (now() + interval '-21600 seconds'), 'open'),
  ('rp-2', '00000000-0000-4000-8000-000000000003'::uuid, 'user', '00000000-0000-4000-8000-000000000019', 'academic_dishonesty', 'ขอให้ช่วยทำการบ้านแลกเงินในแชท', (now() + interval '-108000 seconds'), 'reviewing');

insert into public.moderation_log (id, at, user_id, where_label, excerpt, reasons, categories, source) values
  ('ml-1', (now() + interval '-2700 seconds'), '00000000-0000-4000-8000-000000000019'::uuid, 'โพสต์คำขอ', 'รับทำการบ้านแคลคูลัส 1 ทั้งเล่ม ราคาคุยกันได้', array['งานทุจริตการศึกษา (รับทำการบ้าน/รายงาน/สอบแทน)']::text[], array['academic']::text[], 'rules'),
  ('ml-2', (now() + interval '-10800 seconds'), '00000000-0000-4000-8000-000000000018'::uuid, 'แชท', 'เหงาจัง คืนนี้มาหาที่ห้องหน่อย', array['หาคู่/หาเพื่อนแก้เหงา/นัดส่วนตัว (แอปนี้ใช้ฝากงานเท่านั้น)', 'นัดเข้าห้องพักหรือค้างคืน — นัดที่จุดนัดรับเท่านั้น']::text[], array['companionship', 'private_room']::text[], 'rules'),
  ('ml-3', (now() + interval '-72000 seconds'), '00000000-0000-4000-8000-000000000017'::uuid, 'ตลาด', 'ขายพอตกลิ่นมิกซ์เบอร์รี่ ส่งไว', array['สินค้าต้องห้าม (บุหรี่ แอลกอฮอล์ สารเสพติด ยาควบคุม)']::text[], array['substance']::text[], 'rules');

-- หน้าร้าน ผู้ติดตาม รีวิวโปรไฟล์
insert into public.storefronts (user_id, theme, banner_image, headline, pinned_ids, sections, base_followers, updated_at) values
  ('00000000-0000-4000-8000-000000000005'::uuid, 'pink', null, 'คุกกี้โฮมเมด อบสดทุกเช้า', array['m-ck1', 'm-ck2', 'l-16']::text[], '{"l-16":"เค้ก","l-4":"ของมือสอง"}'::jsonb, 128, null),
  ('00000000-0000-4000-8000-000000000007'::uuid, 'sun', null, 'สติกเกอร์ห่าน ๆ วาดเองทุกลาย', array['l-7', 'l-8']::text[], '{"l-7":"สติกเกอร์ลายห่าน","l-8":"ของถักไหมพรม"}'::jsonb, 46, null),
  ('00000000-0000-4000-8000-000000000008'::uuid, 'orange', null, 'ชาไทยขวด ชงสดทุกเช้า', array['l-9', 'l-10']::text[], '{}'::jsonb, 61, null),
  ('00000000-0000-4000-8000-000000000009'::uuid, 'grape', null, 'สมุดทำมือ & สติกเกอร์', array['l-11', 'l-12']::text[], '{"l-11":"สมุดทำมือ","l-12":"สติกเกอร์วิศวะ"}'::jsonb, 22, null),
  ('00000000-0000-4000-8000-000000000002'::uuid, 'sky', null, 'ข้าวกล่องสั่งล่วงหน้า + รับหิ้วของ', array['l-13']::text[], '{}'::jsonb, 210, null),
  ('00000000-0000-4000-8000-000000000001'::uuid, 'mint', null, 'ร้านเล็ก ๆ ของฟ้า', '{}'::text[], '{}'::jsonb, 0, null);

insert into public.follows (follower_id, followee_id) values
  ('00000000-0000-4000-8000-000000000001'::uuid, '00000000-0000-4000-8000-000000000005'::uuid),
  ('00000000-0000-4000-8000-000000000002'::uuid, '00000000-0000-4000-8000-000000000001'::uuid),
  ('00000000-0000-4000-8000-000000000005'::uuid, '00000000-0000-4000-8000-000000000001'::uuid),
  ('00000000-0000-4000-8000-000000000006'::uuid, '00000000-0000-4000-8000-000000000001'::uuid);

insert into public.profile_reviews (id, to_id, from_id, rating, comment, tags, at) values
  ('pr-1', '00000000-0000-4000-8000-000000000005'::uuid, '00000000-0000-4000-8000-000000000006'::uuid, 5, 'คุกกี้กรอบนอกนุ่มใน หอมเนยมาก ซื้อซ้ำแล้ว', array['อร่อย', 'ของดีตรงปก']::text[], (now() + interval '-72000 seconds')),
  ('pr-2', '00000000-0000-4000-8000-000000000005'::uuid, '00000000-0000-4000-8000-000000000003'::uuid, 5, 'แพ็กน่ารักมาก นัดรับตรงเวลา', array['แพ็กดี', 'น่ารัก เป็นกันเอง']::text[], (now() + interval '-180000 seconds')),
  ('pr-3', '00000000-0000-4000-8000-000000000008'::uuid, '00000000-0000-4000-8000-000000000003'::uuid, 5, 'ชาไทยหวานกำลังดี เข้มข้น', array['อร่อย']::text[], (now() + interval '-25200 seconds')),
  ('pr-4', '00000000-0000-4000-8000-000000000007'::uuid, '00000000-0000-4000-8000-000000000009'::uuid, 5, 'สติกเกอร์น่ารัก ติดกระบอกน้ำแล้วไม่ลอก', array['ของดีตรงปก']::text[], (now() + interval '-108000 seconds')),
  ('pr-5', '00000000-0000-4000-8000-000000000001'::uuid, '00000000-0000-4000-8000-000000000005'::uuid, 5, 'ฝากงานชัดเจน ใจดีมาก', array['ตอบแชทไว']::text[], (now() + interval '-324000 seconds'));

-- Supabase Auth (GoTrue) จริง: aud/role/instance_id + token ว่างแทน NULL + identity ของ email (ข้ามเองถ้าไม่มีคอลัมน์/ตาราง)
do $gotrue$
declare
  v_ids uuid[] := array['00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000004', '00000000-0000-4000-8000-000000000005', '00000000-0000-4000-8000-000000000006', '00000000-0000-4000-8000-000000000007', '00000000-0000-4000-8000-000000000008', '00000000-0000-4000-8000-000000000009', '00000000-0000-4000-8000-000000000010', '00000000-0000-4000-8000-000000000011', '00000000-0000-4000-8000-000000000012', '00000000-0000-4000-8000-000000000013', '00000000-0000-4000-8000-000000000014', '00000000-0000-4000-8000-000000000017', '00000000-0000-4000-8000-000000000018', '00000000-0000-4000-8000-000000000019']::uuid[];
  v_col text;
begin
  if exists (select 1 from information_schema.columns where table_schema = 'auth' and table_name = 'users' and column_name = 'aud') then
    update auth.users
      set instance_id = '00000000-0000-0000-0000-000000000000', aud = 'authenticated', role = 'authenticated',
          updated_at = coalesce(updated_at, created_at)
      where id = any(v_ids);
  end if;
  foreach v_col in array array['confirmation_token','recovery_token','email_change_token_new','email_change',
                               'email_change_token_current','phone_change','phone_change_token','reauthentication_token'] loop
    if exists (select 1 from information_schema.columns where table_schema = 'auth' and table_name = 'users' and column_name = v_col) then
      execute format('update auth.users set %I = coalesce(%I, %L) where id = any($1)', v_col, v_col, '') using v_ids;
    end if;
  end loop;
  if to_regclass('auth.identities') is not null then
    insert into auth.identities (provider_id, user_id, identity_data, provider, created_at, updated_at)
    select u.id::text, u.id,
           jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true, 'phone_verified', false),
           'email', u.created_at, u.created_at
    from auth.users u
    where u.id = any(v_ids)
    on conflict do nothing;
  end if;
end $gotrue$;
commit;
