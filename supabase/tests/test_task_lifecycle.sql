-- ทดสอบวงจรงาน + เงินพักกลาง + RLS (รันผ่าน supabase/tests/run.sh)
-- ใช้ผู้ใช้ทดสอบของตัวเอง ไม่พึ่งข้อมูลตัวอย่าง
\set ON_ERROR_STOP 1

create function pg_temp.ok(cond boolean, msg text) returns void language plpgsql as $$
begin
  if not coalesce(cond, false) then raise exception 'ASSERT FAILED: %', msg; end if;
end $$;

-- รันคำสั่งแล้วต้อง error ที่มีข้อความ needle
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

-- อ่านแบบผู้ใช้คนหนึ่ง (role authenticated + JWT sub)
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

-- ผู้ใช้ทดสอบ: R = คน มจธ. ยืนยันอีเมล (ฝากงานได้) · A,B = มด (บัตรนักศึกษาผ่าน) · O = คนนอกยังไม่ยืนยัน · M = แอดมิน
insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data) values
  ('11111111-0000-4000-8000-000000000001', 'req.test@mail.kmutt.ac.th', now(), '{"name":"ผู้ฝากทดสอบ"}'),
  ('11111111-0000-4000-8000-000000000002', 'anta.test@kmutt.ac.th', now(), '{"name":"มดเอ"}'),
  ('11111111-0000-4000-8000-000000000003', 'antb.test@mail.kmutt.ac.th', now(), '{"name":"มดบี"}'),
  ('11111111-0000-4000-8000-000000000004', 'outsider@gmail.com', now(), '{"name":"คนนอก"}'),
  ('11111111-0000-4000-8000-000000000005', 'admin.test@kmutt.ac.th', now(), '{"name":"แอดมินทดสอบ"}');
update accounts set student_card = 'approved'
  where user_id in ('11111111-0000-4000-8000-000000000002', '11111111-0000-4000-8000-000000000003');
update accounts set phone = '0812345678' where user_id = '11111111-0000-4000-8000-000000000001';
update profiles set is_admin = true where id = '11111111-0000-4000-8000-000000000005';

\set R '''11111111-0000-4000-8000-000000000001'''
\set A '''11111111-0000-4000-8000-000000000002'''
\set B '''11111111-0000-4000-8000-000000000003'''
\set O '''11111111-0000-4000-8000-000000000004'''
\set M '''11111111-0000-4000-8000-000000000005'''

-- trigger สร้างโปรไฟล์และประเภทบัญชีถูกต้อง
select pg_temp.ok((select count(*) from profiles where id::text like '11111111-%') = 5, 'trigger creates profiles');
select pg_temp.ok((select type from accounts where user_id = :O) = 'external', 'gmail = external');
select pg_temp.ok((select type from accounts where user_id = :A) = 'kmutt', 'kmutt.ac.th (no subdomain) = kmutt');
select pg_temp.ok(can_request(:R) and not can_run(:R), 'R can request, cannot run');
select pg_temp.ok(can_run(:A) and can_sell(:A), 'A can run and sell');
select pg_temp.ok(can_request(:O) and not can_run(:O), 'outsider can hire without ID (D-123), never run');

-- สิทธิ์ฝากงาน
-- D-123: คนนอกจ้างได้ทันที → ทดสอบด่านด้วยคน มจธ. ที่ยังไม่ยืนยันอีเมล
insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data) values ('11111111-0000-4000-8000-000000000099', 'unverified.11111111@mail.kmutt.ac.th', null, '{"name":"ยังไม่ยืนยัน"}');
select pg_temp.fails($$select create_task('11111111-0000-4000-8000-000000000099', 'custom', 'ซื้อปากกา',
  '{"label":"หน้าหอสมุด","pointId":null}', '{"label":"หน้าหอสมุด"}', '[]', 30)$$, 'ยืนยันตัวตนก่อนฝากงาน');
select pg_temp.fails($$select create_task('11111111-0000-4000-8000-000000000001', 'custom', 'ซื้อปากกา',
  '{"label":"หน้าหอสมุด"}', '{"label":"หน้าหอสมุด"}', '[]', 1000)$$, 'ค่าหิ้วต้องอยู่ระหว่าง ฿10–500');

-- งานทั่วไป: ค่าของ 2×15 + ค่าจ้าง 30 = 60
create temp table ids (k text primary key, v text);
grant all on ids to authenticated;
insert into ids values ('t1', create_task(:R, 'custom', 'ฝากซื้อปากกา',
  '{"label":"สหกรณ์"}', '{"label":"หน้าหอสมุด","privateDetail":"ห้อง 302"}',
  '[{"name":"ปากกา","qty":2,"price":15}]', 30, 'สีน้ำเงิน'));
select pg_temp.ok((select items_total = 30 and fee = 30 and total = 60 and status = 'open' and expires_at is null
  from tasks where id = (select v from ids where k = 't1')), 'custom task totals');
select pg_temp.ok((select dropoff_detail = 'ห้อง 302' and contact_phone = '0812345678'
  from task_private where task_id = (select v from ids where k = 't1')), 'private detail stored');

-- ค่าหิ้ว: คนฝากตั้งเองทุกฟอร์ม ฿5–500 (D-048) · 0 = ให้คนรับงานเสนอราคา (D-057)
insert into ids values ('parcel', create_task(:R, 'parcel', 'ส่งพัสดุ', '{"label":"หอ"}', '{"label":"ไปรษณีย์"}',
  '[{"name":"กล่อง","qty":1,"price":0}]', 25, null, null, null, null, null, '{"size":"M","fragile":false}'));
select pg_temp.ok((select fee = 25 and total = 25 and not open_price from tasks where id = (select v from ids where k = 'parcel')), 'parcel fee set by requester');
insert into ids values ('laundry', create_task(:R, 'laundry', 'ซักผ้า', '{"label":"หอ"}', '{"label":"หอ"}',
  '[{"name":"ซัก เครื่อง 9 กก.","qty":2,"price":40}]', 0, null, null, null, '{"loads":[{"kg":9,"qty":2}],"service":"wash"}',
  null, null, null, 30));
-- D-131 (B-44): ไม่มีระบบเสนอค่าหิ้วแล้ว → ค่าหิ้ว 0 ใช้ค่าหิ้วที่แนะนำแทน
select pg_temp.ok((select items_total = 80 and fee = 30 and total = 110 and not open_price and was_open_price and suggested_fee = 30 from tasks where id = (select v from ids where k = 'laundry')), 'fee 0 becomes suggested fee');
select pg_temp.fails($$select create_task('11111111-0000-4000-8000-000000000001', 'custom', 'ซื้อปากกา',
  '{"label":"หน้าหอสมุด"}', '{"label":"หน้าหอสมุด"}', '[]', 9)$$, 'ค่าหิ้วต้องอยู่ระหว่าง ฿10–500');

-- รับงาน
select pg_temp.fails(format('select accept_job(%L, %L)', :R, (select v from ids where k = 't1')), 'รับงานได้เฉพาะคน มจธ.');
select accept_job(:A, (select v from ids where k = 't1'));
select pg_temp.ok((select status = 'awaiting_payment' and ant_id = :A and thread_id is not null and expires_at is null
  from tasks where id = (select v from ids where k = 't1')), 'accepted');
select pg_temp.ok((select count(*) = 2 from thread_members m join tasks t on t.thread_id = m.thread_id
  where t.id = (select v from ids where k = 't1')), 'thread has both members');
select pg_temp.fails(format('select accept_job(%L, %L)', :B, (select v from ids where k = 't1')), 'มีคนรับไปแล้ว');
select pg_temp.fails(format('select start_job(%L, %L)', :A, (select v from ids where k = 't1')), 'รอคนฝากชำระเงินก่อน');

-- RLS: มดยังไม่เห็นเบอร์/เลขห้องก่อนผู้ฝากจ่าย
select pg_temp.as_user(:A);
select pg_temp.ok((select count(*) from task_private where task_id = (select v from ids where k = 't1')) = 0, 'ant cannot see contact before payment');
select pg_temp.ok((select contact_phone = '' and dropoff_detail is null from task_view where id = (select v from ids where k = 't1')), 'task_view hides contact');
select pg_temp.as_user(:R);
select pg_temp.ok((select contact_phone = '0812345678' from task_view where id = (select v from ids where k = 't1')), 'requester sees own contact');
select pg_temp.as_admin_db();

-- จ่าย → เงินพักกลาง
select pg_temp.fails(format('select pay_task(%L, %L)', :A, (select v from ids where k = 't1')), 'ชำระได้เฉพาะงานของคุณ');
select pay_task(:R, (select v from ids where k = 't1'));
select pg_temp.ok((select kind = 'hold' and amount = 60 from wallet_entries
  where task_id = (select v from ids where k = 't1') and user_id = :A), 'hold created');
select pg_temp.as_user(:A);
select pg_temp.ok((select contact_phone = '0812345678' and dropoff_detail = 'ห้อง 302' from task_view
  where id = (select v from ids where k = 't1')), 'ant sees contact after payment');
select pg_temp.as_user(:B);
select pg_temp.ok((select count(*) from tasks where id = (select v from ids where k = 't1')) = 0, 'other ant cannot see paid task');
select pg_temp.ok((select count(*) from messages m join tasks t on t.thread_id = m.thread_id
  where t.id = (select v from ids where k = 't1')) = 0, 'outsider of thread cannot read messages');
select pg_temp.as_admin_db();

-- เริ่ม → ส่ง → ได้รับของ → โอน
select start_job(:A, (select v from ids where k = 't1'));
-- ฝากซื้อที่มีค่าของ: ส่งใบเสร็จก่อนแจ้งส่งของ · ยอดจริงน้อยกว่างบ → คืนส่วนต่าง (frontend2)
select pg_temp.fails(format('select deliver_job(%L, %L)', :A, (select v from ids where k = 't1')), 'ส่งรูปใบเสร็จค่าของก่อน');
select pg_temp.fails(format('select submit_receipt(%L, %L, %L, 25)', :B, (select v from ids where k = 't1'), 'x'), 'ไม่ใช่งานของคุณ');
select pg_temp.fails(format('select submit_receipt(%L, %L, %L, 25)', :A, (select v from ids where k = 't1'), (select v from ids where k = 't1') || '/nope.jpg'), 'แนบรูปใบเสร็จ');
insert into storage.objects (bucket_id, name, owner) values ('handoff', (select v from ids where k = 't1') || '/receipt.jpg', :A);
select pg_temp.fails(format('select submit_receipt(%L, %L, %L, 31)', :A, (select v from ids where k = 't1'), (select v from ids where k = 't1') || '/receipt.jpg'), 'ยอดเกินงบค่าของ ฿30');
select submit_receipt(:A, (select v from ids where k = 't1'), (select v from ids where k = 't1') || '/receipt.jpg', 26);
select pg_temp.ok((select items_total = 26 and total = 56 and (receipt->>'refund')::int = 4 and (receipt->>'budget')::int = 30
  from tasks where id = (select v from ids where k = 't1')), 'receipt adjusts totals');
select pg_temp.ok((select amount = 56 from wallet_entries where task_id = (select v from ids where k = 't1') and kind = 'hold'), 'hold follows receipt');
select pg_temp.fails(format('select submit_receipt(%L, %L, %L, 20)', :A, (select v from ids where k = 't1'), (select v from ids where k = 't1') || '/receipt.jpg'), 'ไม่มีค่าของที่ต้องส่งใบเสร็จ');
select pg_temp.fails(format('select release_task(%L, %L)', :A, (select v from ids where k = 't1')), 'ยืนยันได้เฉพาะงานของคุณ');
-- รูปส่งของต้องเป็นไฟล์ที่อัปโหลดจริงในโฟลเดอร์ของงาน
select pg_temp.fails(format('select deliver_job(%L, %L, %L)', :A, (select v from ids where k = 't1'), 'handoff.png'), 'รูปส่งของไม่ถูกต้อง');
select pg_temp.fails(format('select deliver_job(%L, %L, %L)', :A, (select v from ids where k = 't1'), (select v from ids where k = 't1') || '/missing.jpg'), 'รูปส่งของไม่ถูกต้อง');
select pg_temp.fails(format('select deliver_job(%L, %L, %L)', :A, (select v from ids where k = 't1'), 'other-task/a.jpg'), 'รูปส่งของไม่ถูกต้อง');
insert into storage.objects (bucket_id, name, owner) values ('handoff', (select v from ids where k = 't1') || '/a.jpg', :A);
select deliver_job(:A, (select v from ids where k = 't1'), (select v from ids where k = 't1') || '/a.jpg');
select release_task(:R, (select v from ids where k = 't1'));
select pg_temp.ok((select status = 'released' and handoff_photo = id || '/a.jpg' from tasks where id = (select v from ids where k = 't1')), 'released');
select pg_temp.ok((select kind = 'release' from wallet_entries where task_id = (select v from ids where k = 't1') and user_id = :A), 'funds released');
select pg_temp.ok((select ant_jobs_done = 1 from profiles where id = :A) and (select requests_done = 1 from profiles where id = :R), 'counters bumped');
select pg_temp.ok((select array_agg(status order by at, id) from task_events where task_id = (select v from ids where k = 't1'))
  = array['open','awaiting_payment','paid','in_progress','delivered','released'], 'timeline in order');

-- รีวิว
select submit_review(:R, (select v from ids where k = 't1'), 5, 'ส่งไวมาก');
select pg_temp.ok((select rating = 5.0 and review_count = 1 from profiles where id = :A), 'rating updated');
select pg_temp.fails(format('select submit_review(%L, %L, 4, %L)', :R, (select v from ids where k = 't1'), 'อีกครั้ง'), 'รีวิวงานนี้ไปแล้ว');
select pg_temp.ok((select review->>'comment' = 'ส่งไวมาก' from task_view where id = (select v from ids where k = 't1')), 'review in task_view');

-- มดถอนตัวหลังจ่าย → คืนเงิน + รายงาน + งานกลับขึ้นบอร์ด
insert into ids values ('t2', create_task(:R, 'custom', 'ช่วยยกของ', '{"label":"ตึก 1"}', '{"label":"ตึก 1"}', '[]', 50));
select accept_job(:A, (select v from ids where k = 't2'));
select pay_task(:R, (select v from ids where k = 't2'));
select withdraw_job(:A, (select v from ids where k = 't2'), 'emergency', 'ไม่สบาย');
select pg_temp.ok((select status = 'open' and ant_id is null and thread_id is null and expires_at is null
  from tasks where id = (select v from ids where k = 't2')), 'task back on board');
select pg_temp.ok((select kind = 'refund' from wallet_entries where task_id = (select v from ids where k = 't2')), 'refunded');
select pg_temp.ok(exists (select 1 from reports where target_id = (select v from ids where k = 't2') and reason = 'unsafe'), 'emergency creates report');
select pg_temp.ok((select count(*) = 1 from runner_changes where task_id = (select v from ids where k = 't2')), 'runner history');

-- ผู้ฝากขอเปลี่ยนคน
select accept_job(:B, (select v from ids where k = 't2'));
select replace_runner(:R, (select v from ids where k = 't2'));
select pg_temp.ok((select status = 'open' and ant_id is null from tasks where id = (select v from ids where k = 't2')), 'replaced runner');

-- หลังจ่าย คนฝากยกเลิกเองไม่ได้ → คนรับงานกดยกเลิกให้ (คืนเต็ม) · frontend2
select accept_job(:A, (select v from ids where k = 't2'));
select pay_task(:R, (select v from ids where k = 't2'));
select pg_temp.fails(format('select cancel_task(%L, %L)', :R, (select v from ids where k = 't2')), 'จ่ายเงินแล้ว ยกเลิกเองไม่ได้');
select pg_temp.fails(format('select runner_cancel_job(%L, %L)', :B, (select v from ids where k = 't2')), 'เฉพาะงานที่คุณรับไว้');
select runner_cancel_job(:A, (select v from ids where k = 't2'), 'คนฝากขอยกเลิก');
select pg_temp.ok((select status = 'cancelled' and closed_reason like 'คนรับงานยกเลิกตามที่คนฝากขอ: คนฝากขอยกเลิก%คืนเงินเต็มจำนวน%'
  from tasks where id = (select v from ids where k = 't2')), 'cancelled by runner');
select pg_temp.ok((select kind = 'refund' from wallet_entries where task_id = (select v from ids where k = 't2') and user_id = :A), 'runner cancel refunds');
insert into ids values ('t3', create_task(:R, 'custom', 'ต่อคิวแทน', '{"label":"ตึก 2"}', '{"label":"ตึก 2"}', '[]', 40));
select accept_job(:A, (select v from ids where k = 't3'));
select pay_task(:R, (select v from ids where k = 't3'));
select start_job(:A, (select v from ids where k = 't3'));
select pg_temp.fails(format('select cancel_task(%L, %L)', :R, (select v from ids where k = 't3')), 'จ่ายเงินแล้ว ยกเลิกเองไม่ได้');

-- ข้อพิพาท → แอดมินตัดสินคืนเงิน
select open_dispute(:R, (select v from ids where k = 't3'), 'not_received', 'ไม่ได้ของ');
select pg_temp.ok((select status = 'disputed' from tasks where id = (select v from ids where k = 't3')), 'disputed');
select pg_temp.fails(format('select resolve_dispute(%L, %L, %L)', :R, (select v from ids where k = 't3'), 'refund_user'), 'เฉพาะแอดมิน');
select resolve_dispute(:M, (select v from ids where k = 't3'), 'refund_user');
select pg_temp.ok((select status = 'cancelled' from tasks where id = (select v from ids where k = 't3')), 'admin refund');
select pg_temp.ok((select kind = 'refund' from wallet_entries where task_id = (select v from ids where k = 't3')), 'dispute refund wallet');

-- งานรอคนรับไม่ปิดเองแล้ว · รับแล้วไม่จ่ายใน 15 นาที → กลับขึ้นบอร์ด · ยกเลิกแล้วโพสต์ซ้ำได้ (frontend2)
insert into ids values ('t4', create_task(:R, 'custom', 'ปริ้นงาน', '{"label":"ตึก 3"}', '{"label":"ตึก 3"}', '[]', 20));
update tasks set expires_at = now() - interval '1 minute' where id = (select v from ids where k = 't4');
select pg_temp.ok((select status = 'open' and expires_at is null from tasks where id = (select v from ids where k = 't4')), 'open tasks never expire');
select accept_job(:A, (select v from ids where k = 't4'));
select pg_temp.ok(not _sweep_expired(), 'not yet 15 min');
update task_events set at = now() - interval '16 minutes' where task_id = (select v from ids where k = 't4') and status = 'awaiting_payment';
select pg_temp.ok(_sweep_expired(), 'sweep reports change');
select pg_temp.ok((select status = 'open' and ant_id is null from tasks where id = (select v from ids where k = 't4')), 'unpaid → back on board');
select pg_temp.ok((select reason = 'unpaid' and by = 'requester' from runner_changes where task_id = (select v from ids where k = 't4')), 'unpaid recorded');
select cancel_task(:R, (select v from ids where k = 't4'));
select pg_temp.fails(format('select accept_job(%L, %L)', :A, (select v from ids where k = 't4')), 'มีคนรับไปแล้ว');
select repost_task(:R, (select v from ids where k = 't4'));
select pg_temp.ok((select status = 'open' and closed_reason is null from tasks where id = (select v from ids where k = 't4')), 'reposted');

-- บล็อกกันแล้วรับงานกันไม่ได้
insert into user_blocks (user_id, blocked_id) values (:R, :B);
select pg_temp.fails(format('select accept_job(%L, %L)', :B, (select v from ids where k = 't4')), 'รับงานนี้ไม่ได้');

-- browser (authenticated) เรียกฟังก์ชันเขียนตรง ๆ ไม่ได้ และเขียนตารางตรง ๆ ไม่ได้
select pg_temp.as_user(:R);
select pg_temp.fails($$select create_task('11111111-0000-4000-8000-000000000001', 'custom', 'แอบโพสต์', '{"label":"x"}', '{"label":"x"}', '[]', 30)$$, 'permission denied');
select pg_temp.fails($$update tasks set fee = 0$$, 'permission denied');
select pg_temp.fails($$insert into notifications (user_id, title) values ('11111111-0000-4000-8000-000000000001', 'x')$$, 'permission denied');
-- แจ้งเตือนเห็นเฉพาะของตัวเอง · unread ในห้องแชท
select pg_temp.ok((select count(*) > 0 from notifications) and (select bool_and(user_id = :R) from notifications), 'own notifications only');
select pg_temp.ok((select count(*) >= 1 from thread_view), 'requester sees own threads');
select pg_temp.as_user(:O);
select pg_temp.ok((select count(*) from wallet_entries) = 0 and (select count(*) from thread_view) = 0, 'outsider sees nothing private');
select pg_temp.as_admin_db();

select 'task lifecycle: all assertions passed' as result;
