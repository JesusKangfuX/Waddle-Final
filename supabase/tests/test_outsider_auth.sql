-- ทดสอบ bucket + สิทธิ์ไฟล์ + ยืนยันตัวตน + realtime (รันผ่าน supabase/tests/run.sh)
-- ผู้ใช้ทดสอบของตัวเอง (33333333-…) ไม่พึ่งข้อมูลตัวอย่าง
\set ON_ERROR_STOP 1

create function pg_temp.ok(cond boolean, msg text) returns void language plpgsql as $$
begin
  if not coalesce(cond, false) then raise exception 'ASSERT FAILED: %', msg; end if;
end $$;

create function pg_temp.fails(cmd text, needle text) returns void language plpgsql as $$
begin
  execute cmd;
  raise exception 'ASSERT FAILED: expected error containing "%" from: %', needle, cmd;
exception when others then
  if position('ASSERT FAILED' in sqlerrm) > 0 then raise; end if;
  if position(needle in sqlerrm) = 0 then
    raise exception 'ASSERT FAILED: expected "%" but got "%" from: %', needle, sqlerrm, cmd;
  end if;
end $$;

create function pg_temp.as_user(p uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', p::text, false);
  perform set_config('role', 'authenticated', false);
end $$;
create function pg_temp.as_db() returns void language plpgsql as $$
begin
  perform set_config('role', 'postgres', false);
  perform set_config('request.jwt.claim.sub', '', false);
end $$;

-- อัปโหลดไฟล์แบบผู้ใช้ (ผ่าน RLS) · คืน true ถ้าสำเร็จ
create function pg_temp.upload(p uuid, p_bucket text, p_name text) returns boolean language plpgsql as $$
begin
  perform pg_temp.as_user(p);
  insert into storage.objects (bucket_id, name, owner) values (p_bucket, p_name, p);
  perform pg_temp.as_db();
  return true;
exception when insufficient_privilege then
  perform pg_temp.as_db();
  return false;
end $$;


-- D-122 บุคคลทั่วไป: สมัครด้วยรหัสผ่าน/Google + ยืนยันด้วยพาสปอร์ต
-- P1 = คนนอกสมัครด้วยอีเมล (provider email) · G1 = คนนอกเข้าด้วย Google · GK = อีเมล มจธ. ผ่าน Google
insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data, raw_app_meta_data) values
  ('66666666-0000-4000-8000-000000000001', 'p1.test@example.com', now(), '{"name":"พีหนึ่ง"}', '{"provider":"email"}'),
  ('66666666-0000-4000-8000-000000000002', 'g1.test@gmail.com', now(), '{"full_name":"Gee One"}', '{"provider":"google"}'),
  ('66666666-0000-4000-8000-000000000003', 'gk.test@mail.kmutt.ac.th', now(), '{"full_name":"GK"}', '{"provider":"google"}');
\set P1 '''66666666-0000-4000-8000-000000000001'''
\set G1 '''66666666-0000-4000-8000-000000000002'''
\set GK '''66666666-0000-4000-8000-000000000003'''

select pg_temp.ok((select type = 'external' and not linked_google and id_card = 'none' from accounts where user_id = :P1), 'password signup = external, view only');
select pg_temp.ok((select name = 'พีหนึ่ง' from profiles where id = :P1), 'display name from signup');
select pg_temp.ok((select type = 'external' and linked_google from accounts where user_id = :G1), 'google outsider linked');
select pg_temp.ok((select name = 'Gee One' from profiles where id = :G1), 'google full_name used');
select pg_temp.ok((select type = 'kmutt' and email_verified from accounts where user_id = :GK), 'kmutt email via google = kmutt verified');
select pg_temp.ok(can_request(:P1) and can_request(:G1) and not can_run(:P1) and not can_run(:G1), 'outsiders hire right after signup, never run (D-123)');
select pg_temp.ok(not (select verified from profiles where id = :P1), 'no verified badge without document');

select pg_temp.ok(pg_temp.upload(:P1, 'id-docs', '66666666-0000-4000-8000-000000000001/pp.jpg'), 'p1 passport photo');
select pg_temp.ok(pg_temp.upload(:P1, 'id-docs', '66666666-0000-4000-8000-000000000001/selfie.jpg'), 'p1 selfie');
\set PP '''66666666-0000-4000-8000-000000000001/pp.jpg'''
\set PS '''66666666-0000-4000-8000-000000000001/selfie.jpg'''

select pg_temp.fails(format('select submit_id_card(%L, %L, %L, %L, true, %L, %L)', :P1, 'AB12', :PP, :PS, 'passport', 'Japan'), 'เลขพาสปอร์ต');
select pg_temp.fails(format('select submit_id_card(%L, %L, %L, %L, true, %L, %L)', :P1, 'AB1234567890', :PP, :PS, 'passport', 'Japan'), 'เลขพาสปอร์ต');
select pg_temp.fails(format('select submit_id_card(%L, %L, %L, %L, true, %L, null)', :P1, 'TZ1234567', :PP, :PS, 'passport'), 'ประเทศ');
select pg_temp.fails(format('select submit_id_card(%L, %L, %L, %L, true, %L, %L)', :P1, 'TZ1234567', :PP, :PS, 'driver', 'Japan'), 'ชนิดเอกสาร');
select pg_temp.fails(format('select submit_id_card(%L, %L, %L, %L, false, %L, %L)', :P1, 'TZ1234567', :PP, :PS, 'passport', 'Japan'), 'ยินยอม');
select pg_temp.fails(format('select submit_id_card(%L, %L, %L, %L, true, %L, %L)', :P1, 'TZ1234567', :PP, :PP, 'passport', 'Japan'), 'แยกกัน');

create temp table res (k text primary key, v jsonb);
insert into res values ('p', submit_id_card(:P1, ' tz-123 4567 ', :PP, :PS, true, 'passport', ' Japan '));
select pg_temp.ok((select jsonb_array_length(v->'docPaths') = 2 from res where k = 'p'), 'passport auto approve returns docPaths');
select pg_temp.ok((select status = 'approved' and id_last4 = '4567' and doc_type = 'passport' and doc_country = 'Japan' and doc_paths = '{}'
  from verification_requests where user_id = :P1 and kind = 'id_card'), 'passport approved, last4 + country only');
select pg_temp.ok((select id_card = 'approved' and id_doc_type = 'passport' and consent_at is not null from accounts where user_id = :P1), 'account approved via passport');
select pg_temp.ok(can_request(:P1) and not can_run(:P1), 'passport outsider can request but never run');
select pg_temp.fails(format('select submit_id_card(%L, %L, %L, %L, true, %L, %L)', :P1, 'TZ1234567', :PP, :PS, 'passport', 'Japan'), 'ผ่านแล้ว');

-- เลขพาสปอร์ตที่มีตัวอักษรท้าย
select pg_temp.ok(pg_temp.upload(:G1, 'id-docs', '66666666-0000-4000-8000-000000000002/pp.jpg'), 'g1 photo');
select pg_temp.ok(pg_temp.upload(:G1, 'id-docs', '66666666-0000-4000-8000-000000000002/s.jpg'), 'g1 selfie');
insert into res values ('g', submit_id_card(:G1, 'x1234abc', '66666666-0000-4000-8000-000000000002/pp.jpg', '66666666-0000-4000-8000-000000000002/s.jpg', true, 'passport', 'France'));
select pg_temp.ok((select id_last4 = '4ABC' from verification_requests where user_id = :G1 and kind = 'id_card'), 'passport last4 letters uppercased');

-- บัตรประชาชนเดิม (ไม่ส่งชนิดเอกสาร = thai_id) ยังใช้ได้
select pg_temp.ok((select id_doc_type is null from accounts where user_id = :GK), 'kmutt untouched');
select pg_temp.fails(format('select submit_id_card(%L, %L, %L, %L, true)', :GK, '1101700230708', 'a', 'b'), 'บัญชี มจธ.');

-- สิทธิ์: เรียกได้เฉพาะ service_role
select pg_temp.ok(not has_function_privilege('authenticated', 'public.submit_id_card(uuid,text,text,text,boolean,text,text)', 'execute')
  and not has_function_privilege('anon', 'public.submit_id_card(uuid,text,text,text,boolean,text,text)', 'execute')
  and has_function_privilege('service_role', 'public.submit_id_card(uuid,text,text,text,boolean,text,text)', 'execute'), 'submit_id_card service_role only');
select pg_temp.ok((select count(*) = 1 from pg_proc where proname = 'submit_id_card'), 'single submit_id_card signature');

-- เก็บกวาดไฟล์ทดสอบ (ไฟล์ทดสอบอื่นนับไฟล์ใน id-docs)
delete from storage.objects where name like '66666666-%';

select 'outsider auth: all assertions passed' as result;
