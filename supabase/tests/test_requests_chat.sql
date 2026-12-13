-- ทดสอบประกาศขอยืม + ข้อเสนอราคา + แชท + ค่าส่วนตัว + รายงาน (รันผ่าน supabase/tests/run.sh)
-- ใช้ผู้ใช้ทดสอบของตัวเอง (22222222-…) ไม่พึ่งข้อมูลตัวอย่าง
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
create function pg_temp.as_admin_db() returns void language plpgsql as $$
begin
  perform set_config('role', 'postgres', false);
  perform set_config('request.jwt.claim.sub', '', false);
end $$;

-- R = ผู้ฝาก (คน มจธ. ยืนยันอีเมล) · A,B = มด · O = คนนอก · M = แอดมิน
insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data) values
  ('22222222-0000-4000-8000-000000000001', 'req2.test@mail.kmutt.ac.th', now(), '{"name":"ผู้ขอยืม"}'),
  ('22222222-0000-4000-8000-000000000002', 'ant2a.test@mail.kmutt.ac.th', now(), '{"name":"มดสอง"}'),
  ('22222222-0000-4000-8000-000000000003', 'ant2b.test@mail.kmutt.ac.th', now(), '{"name":"มดสาม"}'),
  ('22222222-0000-4000-8000-000000000004', 'outsider2@gmail.com', now(), '{"name":"คนนอกสอง"}'),
  ('22222222-0000-4000-8000-000000000005', 'admin2.test@kmutt.ac.th', now(), '{"name":"แอดมินสอง"}');
update accounts set student_card = 'approved'
  where user_id in ('22222222-0000-4000-8000-000000000002', '22222222-0000-4000-8000-000000000003');
update accounts set phone = '0899999999' where user_id = '22222222-0000-4000-8000-000000000001';
update profiles set is_admin = true where id = '22222222-0000-4000-8000-000000000005';

\set R '''22222222-0000-4000-8000-000000000001'''
\set A '''22222222-0000-4000-8000-000000000002'''
\set B '''22222222-0000-4000-8000-000000000003'''
\set O '''22222222-0000-4000-8000-000000000004'''
\set M '''22222222-0000-4000-8000-000000000005'''

create temp table ids (k text primary key, v text);
grant all on ids to authenticated;

/* ---------- ประกาศขอยืม: เฉพาะ borrow ---------- */
select pg_temp.fails($$select create_request('22222222-0000-4000-8000-000000000001', 'buy', 'ฝากซื้อปากกา', '',
  '{"label":"หน้าหอสมุด"}', '30m', 30)$$, 'ขอยืมของเท่านั้น');
select pg_temp.fails($$select create_request('22222222-0000-4000-8000-000000000001', 'borrow', 'ยืม', '',
  '{"label":"หน้าหอสมุด"}', '30m', 30)$$, 'อย่างน้อย 4 ตัวอักษร');
select pg_temp.fails($$select create_request('22222222-0000-4000-8000-000000000001', 'borrow', 'ขอยืมร่ม', '',
  '{"label":"หน้าหอสมุด"}', '30m', 600)$$, '฿5–500');
-- B-135: ชื่อสถานที่ยาวเกิน 80 ตัวอักษร
select pg_temp.fails(format($$select create_request('22222222-0000-4000-8000-000000000001', 'borrow', 'ขอยืมร่ม', '',
  %L, '30m', 30)$$, jsonb_build_object('label', repeat('ก', 81))), 'ยาวเกิน 80');
-- D-123: คนนอกจ้างได้ทันที → ทดสอบด่านด้วยคน มจธ. ที่ยังไม่ยืนยันอีเมล
insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data) values ('22222222-0000-4000-8000-000000000099', 'unverified.22222222@mail.kmutt.ac.th', null, '{"name":"ยังไม่ยืนยัน"}');
select pg_temp.fails($$select create_request('22222222-0000-4000-8000-000000000099', 'borrow', 'ขอยืมร่มหน่อย', '',
  '{"label":"หน้าหอสมุด"}', '30m', 30)$$, 'ยืนยันตัวตนก่อนฝากงาน');

insert into ids values ('rq1', create_request(:R, 'borrow', 'ขอยืมเครื่องคิดเลข fx-991', 'ใช้สอบบ่ายนี้',
  '{"label":"หน้าหอสมุด"}', '30m', 30));
select pg_temp.ok((select status = 'open' and opened_at is not null
  and expires_at between now() + interval '29 minutes' and now() + interval '31 minutes'
  and moderation->>'level' = 'ok' from service_requests where id = (select v from ids where k = 'rq1')), 'request created');
select pg_temp.ok(not exists (select 1 from notifications where user_id = :R and title = 'โพสต์คำขอแล้ว'), 'no self notification on request');

/* ---------- ข้อเสนอ: แทนที่ของเดิม + active ได้ 1 อันต่อคน ---------- */
select pg_temp.fails(format('select send_offer(%L, %L, 20, 15, %L)', :O, (select v from ids where k = 'rq1'), 'ได้'), 'รับงานได้เฉพาะคน มจธ.');
select pg_temp.fails(format('select send_offer(%L, %L, 2, 15, %L)', :A, (select v from ids where k = 'rq1'), 'ได้'), '฿5–500');
select pg_temp.fails(format('select send_offer(%L, %L, 20, 2, %L)', :A, (select v from ids where k = 'rq1'), 'ได้'), 'ระบุเวลา');
insert into ids values ('thA', send_offer(:A, (select v from ids where k = 'rq1'), 25, 15, 'มีเครื่องครับ'));
insert into ids values ('thA2', send_offer(:A, (select v from ids where k = 'rq1'), 20, 10, 'ลดให้'));
select pg_temp.ok((select v from ids where k = 'thA') = (select v from ids where k = 'thA2'), 'same thread reused');
select pg_temp.ok((select count(*) = 1 from offers where request_id = (select v from ids where k = 'rq1') and ant_id = :A and status = 'active'), 'one active per ant');
select pg_temp.ok((select count(*) = 1 from offers where request_id = (select v from ids where k = 'rq1') and ant_id = :A and status = 'superseded'), 'old offer superseded');
select pg_temp.fails(format($f$insert into offers (request_id, ant_id, price, eta_min, thread_id) values (%L, %L, 30, 10, %L)$f$,
  (select v from ids where k = 'rq1'), :A, (select v from ids where k = 'thA')), 'offers_one_active');
select pg_temp.ok((select count(*) = 2 from thread_members where thread_id = (select v from ids where k = 'thA')), 'request thread members');
select pg_temp.ok((select count(*) = 2 from messages where thread_id = (select v from ids where k = 'thA') and offer_id is not null), 'offer cards in chat');
select pg_temp.ok(exists (select 1 from notifications where user_id = :R and title = 'มีข้อเสนอใหม่'), 'offer notification');
insert into ids values ('thB', send_offer(:B, (select v from ids where k = 'rq1'), 30, 20, 'มีเหมือนกัน'));
select pg_temp.ok((select v from ids where k = 'thA') <> (select v from ids where k = 'thB'), 'separate thread per ant');
select pg_temp.fails(format('select decline_offer(%L, %L)', :A,
  (select id from offers where ant_id = :B and status = 'active' and request_id = (select v from ids where k = 'rq1'))), 'คำขอของคุณ');

/* ---------- ยอมรับ → งานรอจ่าย ---------- */
insert into ids values ('offA', (select id from offers where ant_id = :A and status = 'active' and request_id = (select v from ids where k = 'rq1')));
select pg_temp.fails(format('select accept_offer(%L, %L)', :B, (select v from ids where k = 'offA')), 'ยอมรับได้เฉพาะคำขอของคุณ');
insert into ids values ('task1', accept_offer(:R, (select v from ids where k = 'offA')));
select pg_temp.ok((select kind = 'custom' and status = 'awaiting_payment' and ant_id = :A and fee = 20 and total = 20
  and items_total = 0 and eta_min = 10 and thread_id = (select v from ids where k = 'thA')
  and request_id = (select v from ids where k = 'rq1') and offer_id = (select v from ids where k = 'offA')
  from tasks where id = (select v from ids where k = 'task1')), 'task from offer');
select pg_temp.ok((select name = 'ขอยืมเครื่องคิดเลข fx-991' and detail = 'ขอยืมของ' from task_items
  where task_id = (select v from ids where k = 'task1')), 'task item');
select pg_temp.ok((select contact_phone = '0899999999' from task_private where task_id = (select v from ids where k = 'task1')), 'contact copied');
select pg_temp.ok((select array_agg(status order by at, id) from task_events where task_id = (select v from ids where k = 'task1'))
  = array['open','awaiting_payment'], 'timeline open → awaiting_payment');
select pg_temp.ok((select task_id = (select v from ids where k = 'task1') from chat_threads where id = (select v from ids where k = 'thA')), 'thread linked to task');
select pg_temp.ok((select status = 'matched' and accepted_offer_id = (select v from ids where k = 'offA')
  and task_id = (select v from ids where k = 'task1') from service_requests where id = (select v from ids where k = 'rq1')), 'request matched');
select pg_temp.ok((select status = 'closed' from offers where ant_id = :B and request_id = (select v from ids where k = 'rq1')), 'other offers closed');
select pg_temp.ok(exists (select 1 from messages where thread_id = (select v from ids where k = 'thB') and text like 'คนฝากเลือกข้อเสนออื่นแล้ว%'), 'closed offer gets system message');
select pg_temp.fails(format('select accept_offer(%L, %L)', :R, (select v from ids where k = 'offA')), 'ใช้ไม่ได้แล้ว');
select pg_temp.fails(format('select cancel_request(%L, %L)', :R, (select v from ids where k = 'rq1')), 'ยังไม่ได้เลือกข้อเสนอ');

/* ---------- มดถอนตัวจากงานของประกาศ → ประกาศกลับขึ้นบอร์ด ---------- */
select withdraw_job(:A, (select v from ids where k = 'task1'), 'busy', null);
select pg_temp.ok((select status = 'cancelled' from tasks where id = (select v from ids where k = 'task1')), 'offer task cancelled on withdraw');
select pg_temp.ok((select status = 'open' and accepted_offer_id is null and task_id is null and expires_at > now()
  from service_requests where id = (select v from ids where k = 'rq1')), 'request reopened');
select pg_temp.ok((select status = 'withdrawn' from offers where id = (select v from ids where k = 'offA')), 'accepted offer withdrawn');

/* ---------- หมดเวลา → ข้อเสนอปิด ---------- */
select send_offer(:B, (select v from ids where k = 'rq1'), 35, 20, 'ยังว่างครับ');
update service_requests set expires_at = now() - interval '1 minute' where id = (select v from ids where k = 'rq1');
select pg_temp.ok(_sweep_expired(), 'sweep changed');
select pg_temp.ok((select status = 'expired' from service_requests where id = (select v from ids where k = 'rq1')), 'request expired');
select pg_temp.ok(not exists (select 1 from offers where request_id = (select v from ids where k = 'rq1') and status = 'active'), 'active offers closed on expiry');
select extend_request(:R, (select v from ids where k = 'rq1'));
select pg_temp.ok((select status = 'open' and expires_at > now() from service_requests where id = (select v from ids where k = 'rq1')), 'extended');
select cancel_request(:R, (select v from ids where k = 'rq1'));
select pg_temp.ok((select status = 'removed' from service_requests where id = (select v from ids where k = 'rq1')), 'request removed');

/* ---------- แชท: สมาชิกเท่านั้น · unread · แจ้งเตือนรวมต่อห้อง ---------- */
select pg_temp.fails(format('select send_message(%L, %L, %L)', :O, (select v from ids where k = 'thA'), 'แอบส่ง'), 'ไม่พบห้องแชทนี้');
select send_message(:A, (select v from ids where k = 'thA'), 'ยังว่างอยู่นะครับ โทร 0812345678 ได้');
select send_message(:A, (select v from ids where k = 'thA'), 'ข้อความที่สอง');
select pg_temp.ok((select count(*) = 1 from notifications where user_id = :R and kind = 'chat'
  and href = '/chat/' || (select v from ids where k = 'thA') and not read), 'one unread chat notification per thread');
select pg_temp.ok((select last_message = 'ข้อความที่สอง' from chat_threads where id = (select v from ids where k = 'thA')), 'last message updated');
select pg_temp.as_user(:O);
select pg_temp.ok((select count(*) from thread_view where id = (select v from ids where k = 'thA')) = 0, 'non-member cannot see thread');
select pg_temp.ok((select count(*) from messages where thread_id = (select v from ids where k = 'thA')) = 0, 'non-member cannot read messages');
select pg_temp.as_user(:A);
select pg_temp.ok((select unread = 0 from thread_view where id = (select v from ids where k = 'thA')), 'sender has no unread');
select pg_temp.as_user(:R);
select pg_temp.ok((select unread > 0 and participant_ids @> array[:R::uuid, :A::uuid] from thread_view where id = (select v from ids where k = 'thA')), 'requester has unread');
select pg_temp.as_admin_db();
select mark_thread_read(:R, (select v from ids where k = 'thA'));
select pg_temp.as_user(:R);
select pg_temp.ok((select unread = 0 from thread_view where id = (select v from ids where k = 'thA')), 'unread cleared');
select pg_temp.ok((select count(*) = 0 from notifications where kind = 'chat' and href = '/chat/' || (select v from ids where k = 'thA') and not read), 'chat notification read');
select pg_temp.as_admin_db();

-- ข้อความเสียง: ตัดที่ 60 วินาที
select pg_temp.fails(format('select send_voice_message(%L, %L, 10, %L)', :A, (select v from ids where k = 'thA'), 'voice/x.webm'), 'ไฟล์เสียงไม่ถูกต้อง');
select send_voice_message(:A, (select v from ids where k = 'thA'), 3, null);
select pg_temp.ok((select count(*) = 1 from messages where thread_id = (select v from ids where k = 'thA') and voice_path is null and voice_duration = 3), 'voice without file still allowed');
insert into storage.objects (bucket_id, name, owner) values ('voice', (select v from ids where k = 'thA') || '/x.webm', :A);
select send_voice_message(:A, (select v from ids where k = 'thA'), 75, (select v from ids where k = 'thA') || '/x.webm');
select pg_temp.ok((select voice_duration = 60 and voice_path = (select v from ids where k = 'thA') || '/x.webm' and text = '' from messages
  where thread_id = (select v from ids where k = 'thA') order by at desc limit 1), 'voice message clamped');
select pg_temp.ok((select last_message = 'ข้อความเสียง 1:00' from chat_threads where id = (select v from ids where k = 'thA')), 'voice last message');

/* ---------- เปิดห้องคุยกับผู้ขาย: ใช้ห้องเดิมซ้ำ ---------- */
insert into listings (id, seller_id, title, price, condition, category) values ('l-test2', :A, 'หนังสือแคลคูลัส', 150, 'good', 'book');
insert into ids values ('thL', open_thread(:R, :A, 'หนังสือแคลคูลัส', 'l-test2'));
select pg_temp.ok(open_thread(:R, :A, 'หนังสือแคลคูลัส', 'l-test2') = (select v from ids where k = 'thL'), 'listing thread reused');
select pg_temp.ok((select last_message = 'เริ่มคุยกันได้เลย' and listing_id = 'l-test2' from chat_threads where id = (select v from ids where k = 'thL')), 'listing thread opened');
select pg_temp.fails(format('select open_thread(%L, %L, %L)', :R, :R, 'ตัวเอง'), 'คุยกับตัวเองไม่ได้');

/* ---------- ปักหมุด สูงสุด 5 ---------- */
select set_thread_pinned(:R, open_thread(:R, :A, 'คุยเรื่อง ' || n), true) from generate_series(1, 5) n;
select pg_temp.ok((select cardinality(pinned_thread_ids) = 5 from user_prefs where user_id = :R), '5 pinned');
select pg_temp.fails(format('select set_thread_pinned(%L, %L, true)', :R, (select v from ids where k = 'thL')), 'ปักหมุดได้สูงสุด 5');
select set_thread_pinned(:R, (select pinned_thread_ids[5] from user_prefs where user_id = :R), false);
select set_thread_pinned(:R, (select v from ids where k = 'thL'), true);
select pg_temp.ok((select pinned_thread_ids[1] = (select v from ids where k = 'thL') and cardinality(pinned_thread_ids) = 5
  from user_prefs where user_id = :R), 'newest pin first');
select pg_temp.fails(format('select set_thread_pinned(%L, %L, true)', :O, (select v from ids where k = 'thL')), 'ไม่พบห้องแชทนี้');

/* ---------- ชื่อเล่น ---------- */
select set_nickname(:R, :A, '  มด    ขยัน  ');
select pg_temp.ok((select nicknames->>(:A) = 'มด ขยัน' from user_prefs where user_id = :R), 'nickname normalized');
select pg_temp.fails(format('select set_nickname(%L, %L, %L)', :R, :A, repeat('ก', 21)), 'ไม่เกิน 20');
select set_nickname(:R, :A, '');
select pg_temp.ok((select not (nicknames ? (:A)) from user_prefs where user_id = :R), 'nickname removed');

/* ---------- บล็อก: เปิดห้อง/ส่งข้อความไม่ได้ ---------- */
select block_user(:R, :B);
select pg_temp.fails(format('select open_thread(%L, %L, %L)', :R, :B, 'คุยหน่อย'), 'คุยกับผู้ใช้นี้ไม่ได้');
select pg_temp.fails(format('select open_thread(%L, %L, %L)', :B, :R, 'คุยหน่อย'), 'คุยกับผู้ใช้นี้ไม่ได้');
select pg_temp.fails(format('select send_message(%L, %L, %L)', :B, (select v from ids where k = 'thB'), 'สวัสดี'), 'บล็อกกันอยู่');
select pg_temp.fails(format('select block_user(%L, %L)', :R, :R), 'บล็อกตัวเองไม่ได้');
select unblock_user(:R, :B);
select send_message(:B, (select v from ids where k = 'thB'), 'สวัสดีครับ');

/* ---------- โหมด ---------- */
select pg_temp.fails(format('select set_role(%L, %L)', :O, 'ant'), 'รับงานได้เฉพาะคน มจธ.');
select pg_temp.fails(format('select set_role(%L, %L)', :R, 'ant'), 'รับงานได้เฉพาะคน มจธ.');
select pg_temp.fails(format('select set_ant_online(%L, true)', :O), 'รับงานได้เฉพาะคน มจธ.');
select set_role(:A, 'ant');
select set_ant_online(:A, true);
select pg_temp.ok((select role = 'ant' and ant_online from user_prefs where user_id = :A), 'ant mode on');
select set_role(:O, 'user');

/* ---------- รายงาน + แจ้งเตือน ---------- */
insert into ids values ('rp', create_report(:R, 'user', :B::text, 'harassment', 'ส่งข้อความหยาบ'));
select pg_temp.ok((select status = 'open' and reporter_id = :R from reports where id = (select v from ids where k = 'rp')), 'report created');
select pg_temp.ok(exists (select 1 from notifications where user_id = :M and title = 'มีรายงานใหม่'), 'admins notified');
select pg_temp.fails(format('select set_report_status(%L, %L, %L)', :R, (select v from ids where k = 'rp'), 'closed'), 'เฉพาะแอดมิน');
select set_report_status(:M, (select v from ids where k = 'rp'), 'reviewing');
select pg_temp.ok((select status = 'reviewing' from reports where id = (select v from ids where k = 'rp')), 'report status set');
select pg_temp.fails(format('select create_report(%L, %L, %L, %L, %L)', :R, 'planet', 'x', 'other', ''), 'ไม่ถูกต้อง');
select mark_all_notifications_read(:R);
select pg_temp.ok(not exists (select 1 from notifications where user_id = :R and not read), 'all notifications read');

/* ---------- browser เรียกฟังก์ชันเหล่านี้ตรง ๆ ไม่ได้ ---------- */
select pg_temp.ok(not exists (
  select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public'
    and p.proname in ('create_request','cancel_request','extend_request','send_offer','accept_offer','decline_offer',
      'send_message','send_voice_message','mark_thread_read','open_thread','set_thread_pinned','set_nickname',
      'set_role','set_ant_online','block_user','unblock_user','create_report','set_report_status','mark_all_notifications_read')
    and (has_function_privilege('authenticated', p.oid, 'execute') or has_function_privilege('anon', p.oid, 'execute'))
), 'no execute for anon/authenticated');
select pg_temp.ok((select count(*) = 19 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public'
    and p.proname in ('create_request','cancel_request','extend_request','send_offer','accept_offer','decline_offer',
      'send_message','send_voice_message','mark_thread_read','open_thread','set_thread_pinned','set_nickname',
      'set_role','set_ant_online','block_user','unblock_user','create_report','set_report_status','mark_all_notifications_read')
    and has_function_privilege('service_role', p.oid, 'execute')), 'service_role can execute all 19');
select pg_temp.as_user(:R);
select pg_temp.fails($$select send_message('22222222-0000-4000-8000-000000000001', 'th-x', 'hi')$$, 'permission denied');
select pg_temp.fails($$select set_role('22222222-0000-4000-8000-000000000001', 'user')$$, 'permission denied');
select pg_temp.as_admin_db();

-- ยังไม่อ่าน: บรรทัดระบบธรรมดาไม่นับ · ข้อความจากอีกฝ่ายนับ (migration 2300)
update thread_members set last_read_at = now() where thread_id = (select v from ids where k = 'thA');
insert into messages (thread_id, sender_id, text, at) values ((select v from ids where k = 'thA'), null, 'ข้อความระบบทดสอบ', now() + interval '1 second');
select pg_temp.as_user(:R);
select pg_temp.ok((select unread = 0 from thread_view where id = (select v from ids where k = 'thA')), 'plain system line not unread');
select pg_temp.as_admin_db();
insert into messages (thread_id, sender_id, text, at) values ((select v from ids where k = 'thA'), :A, 'สวัสดีครับ', now() + interval '2 seconds');
select pg_temp.as_user(:R);
select pg_temp.ok((select unread = 1 from thread_view where id = (select v from ids where k = 'thA')), 'message from other side is unread');
select pg_temp.as_admin_db();

select 'requests + chat: all assertions passed' as result;
