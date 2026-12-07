-- ทดสอบ migration 8970: public.demo_reset() ล้างข้อมูลแอปแล้วโหลดข้อมูลตัวอย่างใหม่ (ทั้งไฟล์อยู่ใน transaction แล้ว rollback ไม่กระทบไฟล์ทดสอบอื่น)
-- ต้องโหลด seed — รันผ่าน supabase/tests/run.sh
\set ON_ERROR_STOP 1

begin;

create function pg_temp.ok(cond boolean, msg text) returns void language plpgsql as $$
begin
  if not coalesce(cond, false) then raise exception 'ASSERT FAILED: %', msg; end if;
end $$;

-- 1) เรียกได้เฉพาะ service role (ฝั่งเซิร์ฟเวอร์/สคริปต์) — ผู้ใช้ที่ล็อกอินและคนทั่วไปเรียกไม่ได้
select pg_temp.ok(not has_function_privilege('anon', 'public.demo_reset()', 'execute'), 'anon เรียก demo_reset ไม่ได้');
select pg_temp.ok(not has_function_privilege('authenticated', 'public.demo_reset()', 'execute'), 'authenticated เรียก demo_reset ไม่ได้');
select pg_temp.ok(has_function_privilege('service_role', 'public.demo_reset()', 'execute'), 'service_role เรียก demo_reset ได้');

-- 2) ไฟล์ทดสอบก่อนหน้าทิ้งข้อมูลไว้ จึงรีเซ็ตหนึ่งครั้งแล้วจำจำนวนแถวไว้ จากนั้นทำให้ข้อมูลเลอะ: x9 ยืนยันบัตรแล้ว + ลบรีวิว + คำขอค้าง
select public.demo_reset();
create temp table seed_counts as
  select (select count(*) from public.tasks) tasks, (select count(*) from public.messages) messages,
         (select count(*) from public.reviews) reviews, (select count(*) from public.wallet_entries) wallet;

update public.accounts set id_card = 'approved', consent_at = now() where user_id = '00000000-0000-4000-8000-000000000019';
update public.profiles set verified = true where id = '00000000-0000-4000-8000-000000000019';
update public.user_prefs set evolution = '{"level":3}'::jsonb where user_id = '00000000-0000-4000-8000-000000000001';
delete from public.reviews;
insert into public.verification_requests (user_id, kind, status) values ('00000000-0000-4000-8000-000000000019', 'id_card', 'pending');

select public.demo_reset();

-- 3) กลับเป็นข้อมูลตัวอย่าง
select pg_temp.ok((select count(*) from public.tasks) = (select tasks from seed_counts), 'จำนวนงานกลับเท่า seed');
select pg_temp.ok((select count(*) from public.messages) = (select messages from seed_counts), 'จำนวนข้อความกลับเท่า seed');
select pg_temp.ok((select count(*) from public.reviews) = (select reviews from seed_counts), 'รีวิวกลับมาครบ');
select pg_temp.ok((select count(*) from public.wallet_entries) = (select wallet from seed_counts), 'กระเป๋าเงินกลับเท่า seed');
select pg_temp.ok((select count(*) from public.verification_requests) = 0, 'คำขอยืนยันตัวตนถูกล้าง');
select pg_temp.ok((select id_card = 'none' and consent_at is null from public.accounts where user_id = '00000000-0000-4000-8000-000000000019'), 'x9 กลับเป็นคนนอกที่ยังไม่ยืนยันบัตร');
select pg_temp.ok((select not verified from public.profiles where id = '00000000-0000-4000-8000-000000000019'), 'x9 ไม่มีเครื่องหมายยืนยันแล้ว');
select pg_temp.ok((select evolution is null from public.user_prefs where user_id = '00000000-0000-4000-8000-000000000001'), 'ฉากห่านกลายร่างถูกล้าง');
-- เวลาในข้อมูลตัวอย่างเทียบกับตอนรีเซ็ต (งานล่าสุดไม่เก่ากว่า 1 วัน)
select pg_temp.ok((select max(created_at) > now() - interval '1 day' from public.tasks), 'เวลาของงานตัวอย่างสดตามตอนรีเซ็ต');

select 'demo_reset: all assertions passed' as result;

rollback;
