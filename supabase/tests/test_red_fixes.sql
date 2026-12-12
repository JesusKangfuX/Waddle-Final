-- ทดสอบแก้สีแดงรอบ 2 (migration 20261212000300_red_fixes.sql) · ทั้งไฟล์ rollback
\set ON_ERROR_STOP 1

begin;
select public.demo_reset();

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
\set ADM '''00000000-0000-4000-8000-000000000010'''
create temp table ids (k text primary key, v text);

/* ---------- task_view ยังเป็น security_invoker ---------- */
select pg_temp.ok((select reloptions @> array['security_invoker=true'] from pg_class where oid = 'public.task_view'::regclass), 'task_view keeps security_invoker');

/* ---------- 1) แอดมินอ่านแชทของงาน + 4) ตัดสินแบ่งเงิน ---------- */
select top_up(:FAH, 500, 'K PLUS');
insert into ids values ('t', create_task(:FAH, 'custom', 'ฝากซื้อข้าวกล่อง', '{"label":"ร้านข้าว"}', '{"label":"ตึก 1"}',
  '[{"name":"ข้าวกล่อง","qty":1,"price":40}]', 20));
select accept_job(:TON, (select v from ids where k = 't'));
select pay_task(:FAH, (select v from ids where k = 't'), 'credit');
select start_job(:TON, (select v from ids where k = 't'));
select send_message(:FAH, (select thread_id from tasks where id = (select v from ids where k = 't')), 'ขอไข่ดาวด้วยนะ');
update tasks set receipt = jsonb_build_object('photo', 'demo-photo', 'amount', 40, 'budget', 40, 'refund', 0, 'at', now())
  where id = (select v from ids where k = 't');
select deliver_job(:TON, (select v from ids where k = 't'));
select open_dispute(:FAH, (select v from ids where k = 't'), 'damaged', 'ข้าวหกครึ่งกล่อง');

select pg_temp.fails(format('select admin_task_messages(%L, %L)', :FAH, (select v from ids where k = 't')), 'แอดมิน');
select pg_temp.ok((select jsonb_array_length(admin_task_messages(:ADM, (select v from ids where k = 't'))) >= 2), 'admin reads task chat');
select pg_temp.ok((select bool_or(m->>'text' = 'ขอไข่ดาวด้วยนะ' and m->>'role' = 'requester' and m->>'senderName' is not null)
  from jsonb_array_elements(admin_task_messages(:ADM, (select v from ids where k = 't'))) m), 'requester message with role + name');
select pg_temp.ok((select bool_or(m->>'role' = 'system' and m->'senderName' is null)
  from jsonb_array_elements(admin_task_messages(:ADM, (select v from ids where k = 't'))) m), 'system messages included');

select pg_temp.fails(format('select resolve_dispute(%L, %L, %L, %s)', :FAH, (select v from ids where k = 't'), 'split', 10), 'แอดมิน');
select pg_temp.fails(format('select resolve_dispute(%L, %L, %L, %s)', :ADM, (select v from ids where k = 't'), 'split', 60), 'ยอดคืนต้องอยู่ระหว่าง ฿1 ถึง ฿59');
select pg_temp.fails(format('select resolve_dispute(%L, %L, %L)', :ADM, (select v from ids where k = 't'), 'split'), 'ยอดคืนต้องอยู่ระหว่าง');
insert into ids values ('credit0', (select coalesce(sum(amount), 0)::text from credit_entries where user_id = :FAH));
select resolve_dispute(:ADM, (select v from ids where k = 't'), 'split', 20, 'ของเสียครึ่งเดียว');
select pg_temp.ok((select status = 'released' and closed_reason like '%คืนคนฝาก ฿20%โอนคนรับงาน ฿40%' from tasks where id = (select v from ids where k = 't')), 'split → released with reason');
select pg_temp.ok((select resolution = 'split' and refund_amount = 20 and resolution_note = 'ของเสียครึ่งเดียว' from disputes where task_id = (select v from ids where k = 't')), 'dispute row');
select pg_temp.ok((select kind = 'release' and amount = 40 from wallet_entries where task_id = (select v from ids where k = 't') and user_id = :TON), 'runner gets the rest');
select pg_temp.ok((select coalesce(sum(amount), 0) = (select v::int + 20 from ids where k = 'credit0') from credit_entries where user_id = :FAH), 'buyer credited 20');
select pg_temp.ok((select dispute->>'resolution' = 'split' and (dispute->>'refundAmount')::int = 20 and dispute->>'note' = 'ของเสียครึ่งเดียว'
  from task_view where id = (select v from ids where k = 't')), 'task_view.dispute has refund + note');
select pg_temp.ok(exists (select 1 from messages where thread_id = (select thread_id from tasks where id = (select v from ids where k = 't'))
  and text = 'แอดมินตัดสิน: คืนคนฝาก ฿20 · โอนให้คนรับงาน ฿40 (DEMO) · เหตุผล: ของเสียครึ่งเดียว'), 'split message in chat');
select pg_temp.fails(format('select resolve_dispute(%L, %L, %L)', :ADM, (select v from ids where k = 't'), 'refund_user'), 'ไม่มีข้อพิพาทที่รอตัดสิน');

-- คืนเต็ม + เหตุผล ยังทำงานเหมือนเดิม
insert into ids values ('t2', create_task(:FAH, 'custom', 'ฝากซื้อน้ำ', '{"label":"ร้านน้ำ"}', '{"label":"ตึก 1"}', '[]', 20));
select accept_job(:TON, (select v from ids where k = 't2'));
select pay_task(:FAH, (select v from ids where k = 't2'));
select start_job(:TON, (select v from ids where k = 't2'));
select deliver_job(:TON, (select v from ids where k = 't2'));
select open_dispute(:FAH, (select v from ids where k = 't2'), 'not_received', 'ไม่ได้ของเลย');
select resolve_dispute(:ADM, (select v from ids where k = 't2'), 'refund_user', null, 'ไม่มีรูปส่งของ');
select pg_temp.ok((select status = 'cancelled' from tasks where id = (select v from ids where k = 't2')), 'full refund still works');
select pg_temp.ok(exists (select 1 from messages where text = 'แอดมินตัดสิน: คืนเงินคนฝาก (DEMO) · เหตุผล: ไม่มีรูปส่งของ'), 'refund reason in chat');

/* ---------- 2) ฟรีแลนซ์ยกเลิกหลังได้งวดแรก: บอกยอดคืนจริง ---------- */
update gigs set owner_id = :TON where id = 'g-logo';
insert into ids values ('room', open_gig_thread(:FAH, 'g-logo', 'สวัสดีครับ อยากได้โลโก้'));
insert into ids values ('q', send_quote(:TON, (select v from ids where k = 'room'), '{"title":"โลโก้","scope":"ร่าง 2 แบบ","price":800,"days":4,"revisions":1,
  "milestones":[{"title":"แบบร่าง","percent":30},{"title":"งานเสร็จ","percent":70}]}'::jsonb));
insert into ids values ('ft', accept_quote(:FAH, (select v from ids where k = 'q')));
select pay_task(:FAH, (select v from ids where k = 'ft'));
select deliver_work(:TON, (select v from ids where k = 'ft'), 'ร่างโลโก้ 2 แบบ', 'https://drive.example.com/logo');
select release_task(:FAH, (select v from ids where k = 'ft'));
select runner_cancel_job(:TON, (select v from ids where k = 'ft'), null);
select pg_temp.ok((select status = 'cancelled' and closed_reason like '%คืนเงินส่วนที่ยังไม่โอน ฿560%งวดที่อนุมัติแล้ว ฿240%' from tasks where id = (select v from ids where k = 'ft')), 'cancel reason states real refund');
select pg_temp.ok(exists (select 1 from messages where thread_id = (select v from ids where k = 'room') and text like '%คืนเงินส่วนที่ยังไม่โอน ฿560 ให้คนฝาก · งวดที่อนุมัติแล้ว ฿240 เป็นของ%'), 'cancel chat message');
select pg_temp.ok((select kind = 'release' and amount = 240 from wallet_entries where task_id = (select v from ids where k = 'ft') and milestone = 0), 'milestone 1 stays with freelancer');
select pg_temp.ok((select kind = 'refund' and amount = 560 from wallet_entries where task_id = (select v from ids where k = 'ft') and milestone is null), 'rest refunded');

-- ยกเลิกงานที่ยังไม่โอนงวดไหน = คืนเต็ม (ข้อความเดิม)
insert into ids values ('t3', create_task(:FAH, 'custom', 'ฝากซื้อขนม', '{"label":"ร้าน"}', '{"label":"ตึก 1"}', '[]', 20));
select accept_job(:TON, (select v from ids where k = 't3'));
select pay_task(:FAH, (select v from ids where k = 't3'));
select runner_cancel_job(:TON, (select v from ids where k = 't3'), 'ของหมด');
select pg_temp.ok((select closed_reason = 'คนรับงานยกเลิกตามที่คนฝากขอ: ของหมด · คืนเงินเต็มจำนวนให้คนฝาก (DEMO)' from tasks where id = (select v from ids where k = 't3')), 'full refund text');

rollback;
