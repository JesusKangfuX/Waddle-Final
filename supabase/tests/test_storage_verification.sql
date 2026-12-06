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

-- K1 = คน มจธ. ยืนยันอีเมล · K2 = คน มจธ. ยังไม่ยืนยันอีเมล · K3 = มด (บัตรผ่าน)
-- E1, E2 = คนนอก · AD = แอดมิน
insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data) values
  ('33333333-0000-4000-8000-000000000001', 'k1.test@mail.kmutt.ac.th', now(), '{"name":"เคหนึ่ง"}'),
  ('33333333-0000-4000-8000-000000000002', 'k2.test@mail.kmutt.ac.th', null, '{"name":"เคสอง"}'),
  ('33333333-0000-4000-8000-000000000003', 'k3.test@mail.kmutt.ac.th', now(), '{"name":"มดเคสาม"}'),
  ('33333333-0000-4000-8000-000000000004', 'e1.test@gmail.com', now(), '{"name":"อีหนึ่ง"}'),
  ('33333333-0000-4000-8000-000000000005', 'e2.test@gmail.com', now(), '{"name":"อีสอง"}'),
  ('33333333-0000-4000-8000-000000000006', 'ad.test@kmutt.ac.th', now(), '{"name":"แอดมินสาม"}');
update accounts set student_card = 'approved' where user_id = '33333333-0000-4000-8000-000000000003';
update profiles set is_admin = true where id = '33333333-0000-4000-8000-000000000006';

\set K1 '''33333333-0000-4000-8000-000000000001'''
\set K2 '''33333333-0000-4000-8000-000000000002'''
\set K3 '''33333333-0000-4000-8000-000000000003'''
\set E1 '''33333333-0000-4000-8000-000000000004'''
\set E2 '''33333333-0000-4000-8000-000000000005'''
\set AD '''33333333-0000-4000-8000-000000000006'''

/* ---------- buckets ---------- */
select pg_temp.ok((select count(*) = 5 from storage.buckets where id in ('avatars','banners','handoff','voice','id-docs')), '5 buckets');
select pg_temp.ok((select public from storage.buckets where id = 'avatars') and (select public from storage.buckets where id = 'banners'), 'avatars/banners public');
select pg_temp.ok(not (select public from storage.buckets where id = 'id-docs') and not (select public from storage.buckets where id = 'handoff')
  and not (select public from storage.buckets where id = 'voice'), 'private buckets');
select pg_temp.ok((select file_size_limit = 1048576 and 'audio/webm' = any(allowed_mime_types) from storage.buckets where id = 'voice'), 'voice limits');

/* ---------- avatars / banners: โฟลเดอร์ตัวเองเท่านั้น ---------- */
select pg_temp.ok(pg_temp.upload(:K1, 'avatars', '33333333-0000-4000-8000-000000000001/me.png'), 'own avatar upload');
select pg_temp.ok(not pg_temp.upload(:K1, 'avatars', '33333333-0000-4000-8000-000000000004/x.png'), 'cannot upload into other user avatar folder');
select pg_temp.ok(not pg_temp.upload(:K1, 'avatars', 'me.png'), 'cannot upload outside a folder');
select pg_temp.ok(pg_temp.upload(:E1, 'banners', '33333333-0000-4000-8000-000000000004/b.jpg'), 'own banner upload');

/* ---------- id-docs ---------- */
select pg_temp.ok(pg_temp.upload(:K1, 'id-docs', '33333333-0000-4000-8000-000000000001/card.jpg'), 'own id-doc upload');
select pg_temp.ok(not pg_temp.upload(:K1, 'id-docs', '33333333-0000-4000-8000-000000000004/card.jpg'), 'cannot upload id-doc for another user');
select pg_temp.as_user(:K1);
select pg_temp.ok((select count(*) from storage.objects where bucket_id = 'id-docs') = 1, 'owner sees own id-doc');
delete from storage.objects where bucket_id = 'id-docs';
select pg_temp.as_user(:E1);
select pg_temp.ok((select count(*) from storage.objects where bucket_id = 'id-docs') = 0, 'others cannot see id-docs');
select pg_temp.as_user(:AD);
select pg_temp.ok((select count(*) from storage.objects where bucket_id = 'id-docs') = 1, 'admin sees id-docs; owner delete had no effect');
select pg_temp.as_db();

/* ---------- handoff + voice (ผูกกับงาน) ---------- */
create temp table ids (k text primary key, v text);
grant select on ids to authenticated;
insert into ids values ('t', create_task(:K1, 'custom', 'ฝากซื้อข้าว', '{"label":"โรงอาหาร"}', '{"label":"หอ"}', '[]', 30));
select accept_job(:K3, (select v from ids where k = 't'));
select pay_task(:K1, (select v from ids where k = 't'));
select pg_temp.ok(not pg_temp.upload(:K3, 'handoff', (select v from ids where k = 't') || '/p.jpg'), 'no handoff upload before start');
select start_job(:K3, (select v from ids where k = 't'));
select pg_temp.ok(not pg_temp.upload(:K1, 'handoff', (select v from ids where k = 't') || '/p.jpg'), 'requester cannot upload handoff');
select pg_temp.ok(pg_temp.upload(:K3, 'handoff', (select v from ids where k = 't') || '/p.jpg'), 'ant uploads handoff while in progress');
select pg_temp.as_user(:K1);
select pg_temp.ok((select count(*) from storage.objects where bucket_id = 'handoff') = 1, 'requester sees handoff photo');
select pg_temp.as_user(:E1);
select pg_temp.ok((select count(*) from storage.objects where bucket_id = 'handoff') = 0, 'outsider cannot see handoff photo');
select pg_temp.as_db();
insert into ids values ('th', (select thread_id from tasks where id = (select v from ids where k = 't')));
select pg_temp.ok(pg_temp.upload(:K3, 'voice', (select v from ids where k = 'th') || '/v1.webm'), 'thread member uploads voice');
select pg_temp.ok(not pg_temp.upload(:E1, 'voice', (select v from ids where k = 'th') || '/v2.webm'), 'non-member cannot upload voice');
select pg_temp.as_user(:E1);
select pg_temp.ok((select count(*) from storage.objects where bucket_id = 'voice') = 0, 'non-member cannot read voice');
select pg_temp.as_user(:K1);
select pg_temp.ok((select count(*) from storage.objects where bucket_id = 'voice') = 1, 'member reads voice');
select pg_temp.as_db();

/* ---------- บัตรนักศึกษา (FR-26) ---------- */
select pg_temp.fails(format('select submit_student_card(%L, %L, %L)', :K2, '66070500001', 'x/card.jpg'), 'ยืนยันอีเมล มจธ. ก่อน');
select pg_temp.fails(format('select submit_student_card(%L, %L, %L)', :E1, '66070500001', 'x/card.jpg'), 'ยืนยันอีเมล มจธ. ก่อน');
select pg_temp.fails(format('select submit_student_card(%L, %L, %L)', :K1, '1234', '33333333-0000-4000-8000-000000000001/card.jpg'), 'ตัวเลข 11 หลัก');
select pg_temp.fails(format('select submit_student_card(%L, %L, %L)', :K1, '66070511111', ''), 'แนบรูปบัตรนักศึกษา');
select pg_temp.fails(format('select submit_student_card(%L, %L, %L)', :K1, '66070511111', '33333333-0000-4000-8000-000000000004/card.jpg'), 'ไฟล์เอกสารไม่ถูกต้อง');
select pg_temp.fails(format('select submit_student_card(%L, %L, %L)', :K1, '66070511111', '33333333-0000-4000-8000-000000000001/nope.jpg'), 'ไม่พบไฟล์เอกสาร');
select pg_temp.fails(format('select submit_student_card(%L, %L, %L)', :K1, '66070511111', '33333333-0000-4000-8000-000000000001/../x.jpg'), 'ไฟล์เอกสารไม่ถูกต้อง');
insert into ids values ('vr1', submit_student_card(:K1, '66070511111', 'id-docs/33333333-0000-4000-8000-000000000001/card.jpg'));
select pg_temp.ok((select status = 'pending' and kind = 'student_card' and student_id = '66070511111'
  and doc_paths = array['33333333-0000-4000-8000-000000000001/card.jpg'] from verification_requests where id = (select v from ids where k = 'vr1')),
  'student card request pending (bucket prefix stripped)');
select pg_temp.ok((select student_card = 'pending' from accounts where user_id = :K1), 'account pending');
select pg_temp.ok(not can_run(:K1), 'still cannot run while pending');
select pg_temp.ok(exists (select 1 from notifications where user_id = :AD and title = 'มีเอกสารรอตรวจ'), 'admins notified');
select pg_temp.fails(format('select submit_student_card(%L, %L, %L)', :K1, '66070511111', '33333333-0000-4000-8000-000000000001/card.jpg'), 'รอตรวจอยู่');

-- ตรวจ: เฉพาะแอดมิน · ปฏิเสธต้องมีเหตุผล · อนุมัติแล้วคืนรายการไฟล์และล้างออกจากแถว (FR-30)
select pg_temp.fails(format('select review_verification(%L, %L, true)', :K3, (select v from ids where k = 'vr1')), 'เฉพาะแอดมิน');
select pg_temp.fails(format('select review_verification(%L, %L, false)', :AD, (select v from ids where k = 'vr1')), 'ระบุเหตุผล');
create temp table res (k text primary key, v jsonb);
insert into res values ('r1', review_verification(:AD, (select v from ids where k = 'vr1'), true));
select pg_temp.ok((select v->'docPaths' = '["33333333-0000-4000-8000-000000000001/card.jpg"]'::jsonb from res where k = 'r1'), 'review returns docPaths');
select pg_temp.ok((select status = 'approved' and doc_paths = '{}' and reviewed_by = :AD and reviewed_at is not null
  from verification_requests where id = (select v from ids where k = 'vr1')), 'request approved and paths cleared');
select pg_temp.ok(can_run(:K1) and can_sell(:K1), 'approved student can run and sell');
select pg_temp.ok((select verified from profiles where id = :K1), 'profile verified');
select pg_temp.ok(exists (select 1 from notifications where user_id = :K1 and title = 'ยืนยันตัวตนสำเร็จ'), 'user notified');
select pg_temp.fails(format('select review_verification(%L, %L, true)', :AD, (select v from ids where k = 'vr1')), 'ตรวจไปแล้ว');
-- รหัสนักศึกษาเดียวกันใช้ยืนยันอีกบัญชีไม่ได้
select pg_temp.ok(pg_temp.upload(:K3, 'id-docs', '33333333-0000-4000-8000-000000000003/c.jpg'), 'k3 doc');
update accounts set student_card = 'none' where user_id = :K3;
select pg_temp.fails(format('select submit_student_card(%L, %L, %L)', :K3, '66070511111', '33333333-0000-4000-8000-000000000003/c.jpg'), 'ใช้ยืนยันบัญชีอื่นไปแล้ว');
update accounts set student_card = 'approved' where user_id = :K3;

/* ---------- บัตรประชาชน (FR-27) ---------- */
select pg_temp.ok(_thai_id_valid('1101700230708') and _thai_id_valid('1-1017-00230-70-8') and not _thai_id_valid('1101700230706')
  and not _thai_id_valid('123'), 'thai id check digit');
select pg_temp.ok(pg_temp.upload(:E1, 'id-docs', '33333333-0000-4000-8000-000000000004/card.jpg'), 'e1 card');
select pg_temp.ok(pg_temp.upload(:E1, 'id-docs', '33333333-0000-4000-8000-000000000004/selfie.jpg'), 'e1 selfie');
select pg_temp.fails(format('select submit_id_card(%L, %L, %L, %L, false)', :E1, '1101700230708',
  '33333333-0000-4000-8000-000000000004/card.jpg', '33333333-0000-4000-8000-000000000004/selfie.jpg'), 'ต้องยินยอม');
select pg_temp.fails(format('select submit_id_card(%L, %L, %L, %L, true)', :E1, '1101700230706',
  '33333333-0000-4000-8000-000000000004/card.jpg', '33333333-0000-4000-8000-000000000004/selfie.jpg'), 'เลขบัตรประชาชนไม่ถูกต้อง');
select pg_temp.fails(format('select submit_id_card(%L, %L, %L, %L, true)', :E1, '1101700230708',
  '33333333-0000-4000-8000-000000000004/card.jpg', ''), 'แนบรูปบัตรและรูปถ่ายคู่บัตร');
select pg_temp.fails(format('select submit_id_card(%L, %L, %L, %L, true)', :K1, '1101700230708',
  '33333333-0000-4000-8000-000000000001/card.jpg', '33333333-0000-4000-8000-000000000001/card.jpg'), 'บัญชี มจธ.');
insert into ids values ('vr2', submit_id_card(:E1, '1-1017-00230-70-8',
  '33333333-0000-4000-8000-000000000004/card.jpg', '33333333-0000-4000-8000-000000000004/selfie.jpg', true));
select pg_temp.ok((select status = 'pending' and id_last4 = '0708' and student_id is null and cardinality(doc_paths) = 2
  from verification_requests where id = (select v from ids where k = 'vr2')), 'id card pending, last4 only');
select pg_temp.ok(not exists (select 1 from verification_requests v where v.user_id = :E1
  and (v.id_last4 like '%1101%' or array_to_string(v.doc_paths, ' ') like '%1101700230708%')), 'full national id not stored');
select pg_temp.ok((select id_card = 'pending' and consent_at is not null from accounts where user_id = :E1), 'consent recorded');
select pg_temp.ok(not can_request(:E1), 'outsider still view-only while pending');

-- E2 มีคำขอรอตรวจด้วย → DEMO อนุมัติได้เฉพาะของตัวเอง
select pg_temp.ok(pg_temp.upload(:E2, 'id-docs', '33333333-0000-4000-8000-000000000005/card.jpg'), 'e2 card');
select pg_temp.ok(pg_temp.upload(:E2, 'id-docs', '33333333-0000-4000-8000-000000000005/selfie.jpg'), 'e2 selfie');
insert into ids values ('vr3', submit_id_card(:E2, '3100500123458',
  '33333333-0000-4000-8000-000000000005/card.jpg', '33333333-0000-4000-8000-000000000005/selfie.jpg', true));
insert into res values ('d1', demo_approve_verification(:E1));
select pg_temp.ok((select (v->>'changed')::boolean and jsonb_array_length(v->'docPaths') = 2 from res where k = 'd1'), 'demo approve returns own docPaths');
select pg_temp.ok(can_request(:E1) and not can_run(:E1), 'approved outsider can request but never run');
select pg_temp.ok((select verified from profiles where id = :E1), 'outsider verified');
select pg_temp.ok((select status = 'pending' from verification_requests where id = (select v from ids where k = 'vr3')), 'demo did not touch other user');
select pg_temp.ok(not can_request(:E2), 'E2 still pending');
insert into res values ('d2', demo_approve_verification(:E1));
select pg_temp.ok((select not (v->>'changed')::boolean and v->'docPaths' = '[]'::jsonb from res where k = 'd2'), 'demo approve again = no-op');

-- แอดมินปฏิเสธพร้อมเหตุผล
insert into res values ('r3', review_verification(:AD, (select v from ids where k = 'vr3'), false, 'รูปบัตรไม่ชัด'));
select pg_temp.ok((select jsonb_array_length(v->'docPaths') = 2 from res where k = 'r3'), 'reject returns docPaths');
select pg_temp.ok((select id_card = 'rejected' from accounts where user_id = :E2) and not can_request(:E2), 'rejected outsider stays view-only');
select pg_temp.ok((select reason = 'รูปบัตรไม่ชัด' and doc_paths = '{}' from verification_requests where id = (select v from ids where k = 'vr3')), 'reason kept, paths cleared');
select pg_temp.ok(exists (select 1 from notifications where user_id = :E2 and title = 'เอกสารยืนยันตัวตนไม่ผ่าน' and body like 'รูปบัตรไม่ชัด%'), 'rejected user notified');

-- browser เรียกฟังก์ชันยืนยันตัวตนตรง ๆ ไม่ได้
select pg_temp.as_user(:E2);
select pg_temp.fails(format('select demo_approve_verification(%L)', :E2), 'permission denied');
select pg_temp.fails(format('select review_verification(%L, %L, true)', :E2, (select v from ids where k = 'vr3')), 'permission denied');
select pg_temp.as_db();

/* ---------- realtime ---------- */
select pg_temp.ok((select count(*) = 5 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public'
  and tablename in ('messages','chat_threads','tasks','notifications','offers')), 'realtime publication tables');

select 'storage + verification: all assertions passed' as result;
