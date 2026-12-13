-- ทดสอบแก้บัคร้ายแรง (migration 20261212000600_critical_fixes.sql · D-130) · ทั้งไฟล์ rollback
\set ON_ERROR_STOP 1

begin;
select public.demo_reset();
-- R-02: ทดสอบไม่ขึ้นกับเวลา — ร้านตัวอย่างเปิดตามเวลาจริง (09:00–20:00) แล้ว
update stores set open_hours = '00:00–00:00 น.' where id = 'st-ploy-cookie';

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

\set FAH '''00000000-0000-4000-8000-000000000001'''
\set TON '''00000000-0000-4000-8000-000000000002'''
\set PLOY '''00000000-0000-4000-8000-000000000005'''
-- R = ผู้ใช้จริง (ไม่ใช่บัญชีตัวอย่าง) คน มจธ. ยืนยันแล้ว
insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data) values
  ('66666666-0000-4000-8000-000000000001', 'real.c1@mail.kmutt.ac.th', now(), '{"name":"ผู้ใช้จริงทดสอบ"}');
update accounts set student_card = 'approved' where user_id = '66666666-0000-4000-8000-000000000001';
update profiles set verified = true where id = '66666666-0000-4000-8000-000000000001';
\set R '''66666666-0000-4000-8000-000000000001'''
create temp table ids (k text primary key, v text);

/* ---------- B-03/B-04: บอทตัวอย่างทำแทนผู้ใช้จริงไม่ได้ ---------- */
-- (1) งานของผู้ใช้จริง R · บอทต้นรับ → ต้นจำลอง "คนฝากจ่าย/ได้รับของ" แทน R ไม่ได้
insert into ids values ('rt', create_task(:R, 'custom', 'ฝากซื้อน้ำเปล่า', '{"label":"เซเว่น"}', '{"label":"ตึก 1"}', '[]', 20));
select accept_job(:TON, (select v from ids where k = 'rt'));
select pg_temp.fails(format('select demo_simulate_next(%L, %L)', :TON, (select v from ids where k = 'rt')), 'บัญชีตัวอย่าง');
select pg_temp.ok((select status = 'awaiting_payment' from tasks where id = (select v from ids where k = 'rt')), 'real task not paid by simulation');
select pay_task(:R, (select v from ids where k = 'rt'));
select start_job(:TON, (select v from ids where k = 'rt'));
select deliver_job(:TON, (select v from ids where k = 'rt'));
select pg_temp.fails(format('select demo_auto_release(%L, %L)', :TON, (select v from ids where k = 'rt')), 'บัญชีตัวอย่าง');
select pg_temp.fails(format('select demo_simulate_next(%L, %L)', :TON, (select v from ids where k = 'rt')), 'บัญชีตัวอย่าง');
select pg_temp.ok((select status = 'delivered' from tasks where id = (select v from ids where k = 'rt')), 'real task still waits for the requester');
-- ผู้ใช้จริงยังกดจำลองในงานของตัวเองได้ (บอทเป็นคนรับงาน)
select demo_auto_release(:R, (select v from ids where k = 'rt'));
select pg_temp.ok((select status = 'released' from tasks where id = (select v from ids where k = 'rt')), 'owner may fast-forward own task with a bot runner');
insert into ids values ('rt2', create_task(:R, 'custom', 'ฝากซื้อสมุด', '{"label":"สหกรณ์"}', '{"label":"ตึก 1"}', '[]', 20));
select demo_simulate_next(:R, (select v from ids where k = 'rt2'));
select pg_temp.ok((select status = 'awaiting_payment' and _is_demo_user(ant_id) from tasks where id = (select v from ids where k = 'rt2')), 'real requester: bot accepts');

-- (2) ผู้ใช้จริง R เป็นคนรับงานของฟ้า → ฟ้าจำลองแทน R ไม่ได้ · R จำลองให้ฟ้าจ่ายเงินเข้าตัวเองก็ไม่ได้
insert into ids values ('ft1', create_task(:FAH, 'custom', 'ฝากซื้อน้ำส้ม', '{"label":"เซเว่น"}', '{"label":"ตึก 1"}', '[]', 20));
select accept_job(:R, (select v from ids where k = 'ft1'));
select pg_temp.fails(format('select demo_simulate_next(%L, %L)', :R, (select v from ids where k = 'ft1')), 'บัญชีตัวอย่าง');
select pg_temp.fails(format('select demo_simulate_next(%L, %L)', :FAH, (select v from ids where k = 'ft1')), 'บัญชีตัวอย่าง');
select pay_task(:FAH, (select v from ids where k = 'ft1'));
select pg_temp.fails(format('select demo_runner_withdraw(%L, %L)', :FAH, (select v from ids where k = 'ft1')), 'บัญชีตัวอย่าง');
select pg_temp.ok((select status = 'paid' and ant_id = :R from tasks where id = (select v from ids where k = 'ft1')), 'real runner not kicked out');
select start_job(:R, (select v from ids where k = 'ft1'));
select deliver_job(:R, (select v from ids where k = 'ft1'));
select pg_temp.fails(format('select demo_auto_release(%L, %L)', :R, (select v from ids where k = 'ft1')), 'บัญชีตัวอย่าง');
select pg_temp.fails(format('select demo_auto_release(%L, %L)', :FAH, (select v from ids where k = 'ft1')), 'บัญชีตัวอย่าง');
select pg_temp.ok((select status = 'delivered' from tasks where id = (select v from ids where k = 'ft1')), 'no simulated payout to a real account');

-- งานที่ทุกคนเป็นบัญชีตัวอย่าง ยังจำลองได้เหมือนเดิม
insert into ids values ('dt', create_task(:FAH, 'custom', 'ฝากซื้อขนม', '{"label":"เซเว่น"}', '{"label":"ตึก 1"}', '[]', 20));
select demo_simulate_next(:FAH, (select v from ids where k = 'dt'));
select pg_temp.ok((select status = 'awaiting_payment' and _is_demo_user(ant_id) from tasks where id = (select v from ids where k = 'dt')), 'demo task: simulated runner accepts');
select demo_simulate_next((select ant_id from tasks where id = (select v from ids where k = 'dt')), (select v from ids where k = 'dt'));
select pg_temp.ok((select status = 'paid' from tasks where id = (select v from ids where k = 'dt')), 'demo task: runner simulates payment');

/* ---------- B-05: ยอมรับข้อเสนอของตัวเองแทนผู้ใช้จริงไม่ได้ ---------- */
insert into ids values ('bt', create_task(:R, 'custom', 'ฝากซื้อปากกา', '{"label":"สหกรณ์"}', '{"label":"ตึก 1"}', '[]', 20));
select bid_job(:TON, (select v from ids where k = 'bt'), 500);
select pg_temp.fails(format('select demo_accept_my_bid(%L, %L)', :TON, (select v from ids where k = 'bt')), 'บัญชีตัวอย่าง');
select pg_temp.ok((select status = 'open' and ant_id is null and fee = 20 from tasks where id = (select v from ids where k = 'bt')), 'real task untouched');

/* ---------- B-08: งานยกเลิกที่มีงวดโอนแล้ว ลบไม่ได้ ---------- */
update gigs set owner_id = :TON where id = 'g-logo';
insert into ids values ('room', open_gig_thread(:FAH, 'g-logo', 'สวัสดีครับ อยากได้โลโก้'));
insert into ids values ('q', send_quote(:TON, (select v from ids where k = 'room'), '{"title":"โลโก้","scope":"ร่าง 2 แบบ","price":800,"days":4,"revisions":1,
  "milestones":[{"title":"แบบร่าง","percent":30},{"title":"งานเสร็จ","percent":70}]}'::jsonb));
insert into ids values ('ft', accept_quote(:FAH, (select v from ids where k = 'q')));
select pay_task(:FAH, (select v from ids where k = 'ft'));
select deliver_work(:TON, (select v from ids where k = 'ft'), 'ร่างโลโก้ 2 แบบ', 'https://drive.example.com/logo');
select release_task(:FAH, (select v from ids where k = 'ft'));
select runner_cancel_job(:TON, (select v from ids where k = 'ft'), null);
select pg_temp.fails(format('select delete_task(%L, %L)', :FAH, (select v from ids where k = 'ft')), 'ลบไม่ได้');
select pg_temp.ok((select kind = 'release' and amount = 240 from wallet_entries where task_id = (select v from ids where k = 'ft') and milestone = 0), 'released milestone kept');
-- งานยกเลิกที่ไม่มีเงินโอน ลบได้เหมือนเดิม
insert into ids values ('ct', create_task(:FAH, 'custom', 'ฝากซื้อยางลบ', '{"label":"สหกรณ์"}', '{"label":"ตึก 1"}', '[]', 20));
select cancel_task(:FAH, (select v from ids where k = 'ct'));
select delete_task(:FAH, (select v from ids where k = 'ct'));
select pg_temp.ok(not exists (select 1 from tasks where id = (select v from ids where k = 'ct')), 'plain cancelled task deleted');

/* ---------- B-69: ร้านนักศึกษายกเลิกออเดอร์รับเองที่ร้าน ---------- */
select top_up(:FAH, 500, 'K PLUS');
select cart_clear(:FAH);
select cart_add(:FAH, 'st-ploy-cookie', 'm-ck1', '[]', 2, '');
insert into ids values ('stock0', (select stock::text from menu_items where id = 'm-ck1'));
insert into ids values ('so', checkout_cart(:FAH, null));
select pg_temp.ok((select stock = (select v::int - 2 from ids where k = 'stock0') from menu_items where id = 'm-ck1'), 'stock taken at checkout');
select pay_task(:FAH, (select v from ids where k = 'so'), 'credit');
insert into ids values ('credit0', (select coalesce(sum(amount), 0)::text from credit_entries where user_id = :FAH));
select withdraw_job(:PLOY, (select v from ids where k = 'so'), 'other', 'คุกกี้หมดก่อน ขอโทษนะ');
select pg_temp.ok((select status = 'cancelled' and ant_id = :PLOY and closed_reason = 'ร้านยกเลิกออเดอร์: คุกกี้หมดก่อน ขอโทษนะ · คืนเงินลูกค้าเต็มจำนวนแล้ว'
  from tasks where id = (select v from ids where k = 'so')), 'order cancelled, not back on the board');
select pg_temp.ok((select stock = (select v::int from ids where k = 'stock0') from menu_items where id = 'm-ck1'), 'stock restored');
select pg_temp.ok((select coalesce(sum(amount), 0) > (select v::int from ids where k = 'credit0') from credit_entries where user_id = :FAH), 'buyer refunded to wallet');
select pg_temp.ok(exists (select 1 from messages where thread_id = (select thread_id from tasks where id = (select v from ids where k = 'so'))
  and text like '%ยกเลิกออเดอร์นี้ (คุกกี้หมดก่อน ขอโทษนะ) · ระบบคืนเงินให้ลูกค้าเต็มจำนวนแล้ว'), 'reason shown to customer');
select pg_temp.ok(exists (select 1 from notifications where user_id = :FAH and title = 'ร้านยกเลิกออเดอร์'), 'customer notified');
select pg_temp.ok(not exists (select 1 from runner_changes where task_id = (select v from ids where k = 'so')), 'not recorded as runner leaving');

-- คนรับงานทั่วไปถอนตัว ยังกลับขึ้นบอร์ดเหมือนเดิม
insert into ids values ('wt', create_task(:FAH, 'custom', 'ฝากซื้อน้ำแข็ง', '{"label":"เซเว่น"}', '{"label":"ตึก 1"}', '[]', 20));
select accept_job(:TON, (select v from ids where k = 'wt'));
select withdraw_job(:TON, (select v from ids where k = 'wt'), 'busy', null);
select pg_temp.ok((select status = 'open' and ant_id is null from tasks where id = (select v from ids where k = 'wt')), 'normal withdraw reopens');

rollback;
