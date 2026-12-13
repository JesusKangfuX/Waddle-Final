-- ทดสอบแก้บัคระดับสำคัญ (migration 20261213000100_important_fixes.sql · D-131) · ทั้งไฟล์ rollback
\set ON_ERROR_STOP 1

begin;
select public.demo_reset();
-- R-02: ทดสอบไม่ขึ้นกับเวลา — ร้านตัวอย่างเปิดตามเวลาจริง (09:00–20:00) แล้ว
update stores set open_hours = '00:00–00:00 น.' where id = 'st-ploy-cookie';
-- เปิดทุกร้านไว้ตลอด ผลทดสอบไม่ขึ้นกับเวลาที่รัน (ส่วนเช็กเวลาร้านทดสอบแยกด้านล่าง)
update stores set open_hours = '00:00–00:00', is_open = true;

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
  perform set_config('request.jwt.claim.sub', p::text, true);
  perform set_config('role', 'authenticated', true);
end $$;

\set FAH '''00000000-0000-4000-8000-000000000001'''
\set TON '''00000000-0000-4000-8000-000000000002'''
\set BANK '''00000000-0000-4000-8000-000000000003'''
\set PLOY '''00000000-0000-4000-8000-000000000005'''
\set NUT '''00000000-0000-4000-8000-000000000006'''
\set ADM '''00000000-0000-4000-8000-000000000010'''
create temp table ids (k text primary key, v text);
grant all on ids to authenticated;

/* ---------- B-45 เวลาเปิดร้าน (เวลาไทย) บังคับทุกร้าน ---------- */
update stores set open_hours = to_char((now() at time zone 'Asia/Bangkok') + interval '2 hours', 'HH24:MI') || '–'
  || to_char((now() at time zone 'Asia/Bangkok') + interval '3 hours', 'HH24:MI') || ' น.' where id = 'st-ploy-cookie';
select pg_temp.fails(format('select cart_add(%L, %L, %L, %L, 1, %L)', :FAH, 'st-ploy-cookie', 'm-ck2', '[]', ''), 'ร้านปิดอยู่ตอนนี้');
update stores set open_hours = '00:00–00:00' where id = 'st-ploy-cookie';

/* ---------- B-09 คืนสต็อกเมื่อยกเลิก · คืนที่นั่งรอบเมื่อยกเลิก ---------- */
select cart_add(:FAH, 'st-ploy-cookie', 'm-ck2', '[]', 3, '');
insert into ids values ('shop', checkout_cart(:FAH, null));
select pg_temp.ok((select stock = 5 from menu_items where id = 'm-ck2'), 'stock taken at checkout');
-- B-97: ออเดอร์ร้านนักศึกษาเปลี่ยนคนรับงานไม่ได้
select pg_temp.fails(format('select replace_runner(%L, %L)', :FAH, (select v from ids where k = 'shop')), 'ออเดอร์ร้าน/รอบสั่งรวม');
select cancel_task(:FAH, (select v from ids where k = 'shop'));
select pg_temp.ok((select stock = 8 from menu_items where id = 'm-ck2'), 'stock returned on cancel');
-- ร้านยกเลิกเอง (withdraw_job) คืนสต็อกครั้งเดียว
select cart_add(:FAH, 'st-ploy-cookie', 'm-ck2', '[]', 2, '');
insert into ids values ('shop2', checkout_cart(:FAH, null));
select withdraw_job(:PLOY, (select v from ids where k = 'shop2'), 'emergency', 'ของหมด');
select pg_temp.ok((select stock = 8 from menu_items where id = 'm-ck2'), 'shop cancel restocks once');
-- ปุ่มจำลองถอนตัวในออเดอร์ร้าน = ร้านยกเลิก ไม่ขึ้นบอร์ด
select cart_add(:FAH, 'st-ploy-cookie', 'm-ck2', '[]', 1, '');
insert into ids values ('shop3', checkout_cart(:FAH, null));
select demo_runner_withdraw(:FAH, (select v from ids where k = 'shop3'));
select pg_temp.ok((select status = 'cancelled' and ant_id = :PLOY from tasks where id = (select v from ids where k = 'shop3')), 'demo withdraw on shop order = shop cancels');
select pg_temp.ok((select stock = 8 from menu_items where id = 'm-ck2'), 'stock back after demo withdraw');

select cart_add(:FAH, 'mh-female-dorm-05', 'mh-female-dorm-05-m1', '[]', 1, '');
select cart_set_round(:FAH, 'r-1');
insert into ids values ('round', checkout_cart(:FAH, null));
select pg_temp.ok((select slots_left = 2 from order_rounds where id = 'r-1'), 'round slot used');
select pg_temp.fails(format('select replace_runner(%L, %L)', :FAH, (select v from ids where k = 'round')), 'ออเดอร์ร้าน/รอบสั่งรวม');
-- B-54: คนหิ้วรอบถอนตัว → ออเดอร์ยกเลิก (ไม่ขึ้นบอร์ดเป็นงานค่าหิ้ว ฿5) และคืนที่นั่ง
select pay_task(:FAH, (select v from ids where k = 'round'), 'credit', null);
select withdraw_job(:TON, (select v from ids where k = 'round'), 'emergency', null);
select pg_temp.ok((select status = 'cancelled' and ant_id = :TON from tasks where id = (select v from ids where k = 'round')), 'round order cancelled, not reopened');
select pg_temp.ok((select slots_left = 3 from order_rounds where id = 'r-1'), 'round slot returned');
select pg_temp.ok((select count(*) = 1 from credit_entries where task_id = (select v from ids where k = 'round') and amount > 0), 'round order refunded');

/* ---------- B-12 จ่ายแล้วเปลี่ยนคนรับงานเองไม่ได้ ---------- */
insert into ids values ('t1', create_task(:FAH, 'custom', 'ฝากซื้อปากกา', '{"label":"สหกรณ์"}', '{"label":"ตึกเรียนรวม"}', '[]', 20));
select accept_job(:TON, (select v from ids where k = 't1'));
select pay_task(:FAH, (select v from ids where k = 't1'), 'demo', null);
select pg_temp.fails(format('select replace_runner(%L, %L)', :FAH, (select v from ids where k = 't1')), 'จ่ายเงินแล้วเปลี่ยนคนรับงานเองไม่ได้');

/* ---------- B-84 B-101 ข้อมูลที่คนอื่นไม่ควรเห็นใน task_view ---------- */
insert into ids values ('pc', create_task(:FAH, 'parcel', 'รับพัสดุ', '{"label":"ไปรษณีย์"}', '{"label":"หอ"}', '[]', 25,
  null, null, null, null, null, '{"size":"M","labelName":"สมชาย ใจดี","tracking":"TH123456789","photo":"https://x/p.jpg"}'));
select withdraw_job(:TON, (select v from ids where k = 't1'), 'unsafe', 'คนฝากพูดจาไม่ดี');
select pg_temp.as_user(:BANK);
select pg_temp.ok((select parcel->>'labelName' is null and parcel->>'tracking' is null and parcel->>'photo' is null and parcel->>'size' = 'M'
  from task_view where id = (select v from ids where k = 'pc')), 'other users do not see parcel label/tracking/photo');
select pg_temp.ok((select runner_history->0->>'note' is null from task_view where id = (select v from ids where k = 't1')), 'withdraw note hidden from board');
select pg_temp.as_user(:FAH);
select pg_temp.ok((select parcel->>'labelName' = 'สมชาย ใจดี' from task_view where id = (select v from ids where k = 'pc')), 'requester sees own parcel label');
select pg_temp.ok((select runner_history->0->>'note' is null from task_view where id = (select v from ids where k = 't1')), 'withdraw note hidden from requester');
select pg_temp.as_user(:ADM);
select pg_temp.ok((select runner_history->0->>'note' = 'คนฝากพูดจาไม่ดี' from task_view where id = (select v from ids where k = 't1')), 'admin sees withdraw note');
reset role;
select accept_job(:BANK, (select v from ids where k = 'pc'));
select pg_temp.as_user(:BANK);
select pg_temp.ok((select parcel->>'labelName' is null from task_view where id = (select v from ids where k = 'pc')), 'runner before payment: still hidden');
reset role;
select pay_task(:FAH, (select v from ids where k = 'pc'), 'demo', null);
select pg_temp.as_user(:BANK);
select pg_temp.ok((select parcel->>'tracking' = 'TH123456789' from task_view where id = (select v from ids where k = 'pc')), 'paid runner sees tracking');
reset role;

/* ---------- B-10 โพสต์ซ้ำ = ห้องแชทใหม่ ไม่มีใบเสร็จเก่า ---------- */
insert into ids values ('rp', create_task(:FAH, 'custom', 'ฝากซื้อสมุด', '{"label":"สหกรณ์"}', '{"label":"ตึกเรียนรวม"}', '[{"name":"สมุด","qty":1,"price":50}]', 20));
select accept_job(:TON, (select v from ids where k = 'rp'));
update tasks set receipt = '{"amount":40,"budget":50,"refund":10}', items_total = 40 where id = (select v from ids where k = 'rp');
select cancel_task(:FAH, (select v from ids where k = 'rp'));
select repost_task(:FAH, (select v from ids where k = 'rp'));
select pg_temp.ok((select status = 'open' and thread_id is null and receipt is null and items_total = 50 and total = 70
  from tasks where id = (select v from ids where k = 'rp')), 'repost starts fresh');
select pg_temp.fails(format('select repost_task(%L, %L)', :FAH, (select v from ids where k = 'shop')), 'ฝากซ้ำไม่ได้');

/* ---------- B-11 B-125 ฟรีแลนซ์: ถอนตัว/ยกเลิก ไม่ขึ้นบอร์ดงานในมอ · โพสต์เปิดกลับ ---------- */
select accept_proposal(:FAH, 'pp-1');
insert into ids values ('fl', (select task_id from job_posts where id = 'jp-1'));
select pg_temp.ok((select status = 'hired' from job_posts where id = 'jp-1'), 'post hired');
select pg_temp.ok((select status = 'closed' from proposals where id = 'pp-2'), 'other proposal closed');
select replace_runner(:FAH, (select v from ids where k = 'fl'));
select pg_temp.ok((select status = 'cancelled' and kind = 'freelance' from tasks where id = (select v from ids where k = 'fl')), 'freelance replace = cancel, not reopened on campus board');
select pg_temp.ok((select status = 'open' and task_id is null from job_posts where id = 'jp-1'), 'job post reopened');
select pg_temp.ok((select bool_and(status = 'active') from proposals where id in ('pp-1', 'pp-2')), 'proposals restored');
select accept_proposal(:FAH, 'pp-2');
update ids set v = (select task_id from job_posts where id = 'jp-1') where k = 'fl';
select pay_task(:FAH, (select v from ids where k = 'fl'), 'demo', null);
select pg_temp.fails(format('select replace_runner(%L, %L)', :FAH, (select v from ids where k = 'fl')), 'ทักแชทให้ฟรีแลนซ์');
select withdraw_job((select ant_id from tasks where id = (select v from ids where k = 'fl')), (select v from ids where k = 'fl'), 'emergency', null);
select pg_temp.ok((select status = 'cancelled' from tasks where id = (select v from ids where k = 'fl')), 'freelancer withdraw = cancel');
select pg_temp.ok((select status = 'open' from job_posts where id = 'jp-1'), 'post reopened after paid cancel');
select pg_temp.ok((select status = 'closed' from proposals where id = 'pp-2') and (select status = 'active' from proposals where id = 'pp-1'),
  'paid-then-cancelled proposal closed, others back');

/* ---------- B-41 B-48 ตลาด: ค่าของเป็นของผู้ขาย · แบ่งเงินหักค่าของก่อน ---------- */
insert into ids values ('mk', create_task(:FAH, 'market', 'หนังสือมือสอง', '{"label":"หอสมุด"}', '{"label":"ตึกเรียนรวม"}', '[]', 15, null, null, 'l-1'));
select accept_job(:TON, (select v from ids where k = 'mk'));
select pay_task(:FAH, (select v from ids where k = 'mk'), 'credit', null);
select start_job(:TON, (select v from ids where k = 'mk'));
select deliver_job(:TON, (select v from ids where k = 'mk'), null, 'hand');
select open_dispute(:FAH, (select v from ids where k = 'mk'), 'damaged', 'ปกขาด', '{}');
select resolve_dispute(:ADM, (select v from ids where k = 'mk'), 'split', 100, 'ปกขาด');
select pg_temp.ok((select amount = 15 from wallet_entries where task_id = (select v from ids where k = 'mk') and user_id = :TON), 'runner keeps fee');
select pg_temp.ok((select amount = 80 from wallet_entries where task_id = (select v from ids where k = 'mk') and user_id = :BANK), 'seller gets item price minus refund');
select pg_temp.ok((select amount = 100 from credit_entries where task_id = (select v from ids where k = 'mk') and amount > 0), 'buyer refunded');
select pg_temp.ok(not exists (select 1 from messages m join tasks t on t.thread_id = m.thread_id
  where t.id = (select v from ids where k = 'mk') and m.text like 'คนฝากกด%'), 'no "requester pressed received" message');
-- โอนปกติ: ผู้ขายได้ค่าของ
insert into ids values ('mk2', create_task(:FAH, 'market', 'กล่องดินสอ', '{"label":"หอสมุด"}', '{"label":"ตึกเรียนรวม"}', '[]', 15, null, null, 'l-3'));
select accept_job(:TON, (select v from ids where k = 'mk2'));
select pay_task(:FAH, (select v from ids where k = 'mk2'), 'demo', null);
select start_job(:TON, (select v from ids where k = 'mk2'));
select deliver_job(:TON, (select v from ids where k = 'mk2'), null, 'hand');
select release_task(:FAH, (select v from ids where k = 'mk2'));
select pg_temp.ok((select amount = 15 from wallet_entries where task_id = (select v from ids where k = 'mk2') and user_id = :TON)
  and (select amount = 250 from wallet_entries where task_id = (select v from ids where k = 'mk2') and user_id = '00000000-0000-4000-8000-000000000004'),
  'market release splits fee/item');

/* ---------- B-95 เพดานราคา ฿5,000 · กด "ขายแล้ว" ยกเลิกออเดอร์อื่น ---------- */
select pg_temp.fails(format('select create_listing(%L, %L, 6000, %L, %L, %L, %L)', :TON, 'โน้ตบุ๊ก', 'good', 'other', '', 'pp-library'), '฿5–5,000');
insert into ids values ('o1', create_task(:FAH, 'market', 'ของ', '{"label":"หอสมุด"}', '{"label":"ตึก"}', '[]', 15, null, null, 'l-4'));
insert into ids values ('o2', create_task('00000000-0000-4000-8000-000000000004', 'market', 'ของ', '{"label":"หอสมุด"}', '{"label":"ตึก"}', '[]', 15, null, null, 'l-4'));
select accept_job(:TON, (select v from ids where k = 'o2'));
-- R-03: ยังไม่จ่าย = ยกเลิกเมื่อกดขายแล้ว · จ่ายแล้ว = กดขายแล้วไม่ได้ (ต้องส่งของให้ผู้ซื้อก่อน)
select set_listing_status(:PLOY, 'l-4', 'sold');
select pg_temp.ok((select bool_and(status = 'cancelled') from tasks where id in ((select v from ids where k = 'o1'), (select v from ids where k = 'o2'))), 'unpaid orders cancelled when sold');
select set_listing_status(:PLOY, 'l-4', 'available');
insert into ids values ('o3', create_task('00000000-0000-4000-8000-000000000004', 'market', 'ของ', '{"label":"หอสมุด"}', '{"label":"ตึก"}', '[]', 15, null, null, 'l-4'));
select accept_job(:TON, (select v from ids where k = 'o3'));
select pay_task('00000000-0000-4000-8000-000000000004', (select v from ids where k = 'o3'), 'demo', null);
select pg_temp.fails(format('select set_listing_status(%L, %L, %L)', :PLOY, 'l-4', 'sold'), 'มีผู้ซื้อจ่ายเงินแล้ว');
select pg_temp.ok((select status = 'paid' from tasks where id = (select v from ids where k = 'o3')), 'paid order kept');

/* ---------- B-44 ค่าหิ้ว 0 = ค่าหิ้วที่แนะนำ ---------- */
insert into ids values ('op', create_task(:FAH, 'custom', 'ฝากซื้อกาแฟ', '{"label":"ร้านกาแฟ"}', '{"label":"ตึก"}', '[]', 0, null, null, null, null, null, null, null, 25));
select pg_temp.ok((select fee = 25 and not open_price from tasks where id = (select v from ids where k = 'op')), 'no open-price tasks');
select pg_temp.ok(not exists (select 1 from tasks where open_price and status = 'open'), 'no open-price tasks left on the board');

/* ---------- B-57 เมนูอื่น ๆ ต้องส่งใบเสร็จ ---------- */
select pg_temp.ok((select not _needs_receipt(t) from tasks t where id = (select v from ids where k = 'round')), 'plain canteen order: no receipt');
update task_items set name = 'เมนูอื่น ๆ (เขียนเอง)' where task_id = (select v from ids where k = 'round');
select pg_temp.ok((select _needs_receipt(t) from tasks t where id = (select v from ids where k = 'round')), 'custom menu needs receipt');

/* ---------- B-105 หัวใจของในตลาด ---------- */
select toggle_favorite(:FAH, 'item', 'l-5');
select pg_temp.fails(format('select toggle_favorite(%L, %L, %L)', :FAH, 'item', 'nope'), 'ไม่พบสินค้านี้');

/* ---------- B-68 เบอร์โทร ---------- */
select pg_temp.fails(format('select set_my_phone(%L, %L)', :FAH, '12345'), 'เบอร์มือถือ 10 หลัก');
select set_my_phone(:FAH, '081-234-5678');
select pg_temp.ok((select phone = '0812345678' from accounts where user_id = :FAH), 'phone saved');

/* ---------- B-118 B-120 บัญชีใหม่ ---------- */
insert into auth.users (id, email, email_confirmed_at) values
  ('77777777-0000-4000-8000-000000000001', 'somchai.jaidee@mail.kmutt.ac.th', now()),
  ('77777777-0000-4000-8000-000000000002', 'outsider@gmail.com', now());
select pg_temp.ok((select name = 'ผู้ใช้ใหม่' from profiles where id = '77777777-0000-4000-8000-000000000001'), 'kmutt email not used as display name');
select pg_temp.ok((select faculty = 'บุคคลทั่วไป' from profiles where id = '77777777-0000-4000-8000-000000000002'), 'outsider faculty');

/* ---------- B-76 บล็อกในแชทกลุ่ม ---------- */
insert into ids values ('gt', (select id from chat_threads where is_group limit 1));
select pg_temp.ok(not _thread_blocked(:FAH, (select v from ids where k = 'gt')) or (select v from ids where k = 'gt') is null, 'group thread never blocked');

/* ---------- B-102 SOS ---------- */
insert into ids values ('sos', create_report(:FAH, 'user', 'self', 'unsafe', 'กด SOS จากแอป'));
select pg_temp.ok((select target_id = :FAH::text from reports where id = (select v from ids where k = 'sos')), 'SOS target is the reporter');
select pg_temp.ok(exists (select 1 from notifications where user_id = :ADM and title like 'SOS ด่วน%'), 'admin gets urgent SOS notice');
select pg_temp.ok(not exists (select 1 from notifications where user_id = :ADM and body like '%unsafe%'), 'admin notice in Thai');

/* ---------- B-107 แอดมินลบเนื้อหา · ระงับบัญชี ---------- */
select pg_temp.fails(format('select admin_remove_content(%L, %L, %L)', :FAH, 'listing', 'l-5'), 'แอดมิน');
select admin_remove_content(:ADM, 'listing', 'l-5', 'ขายของต้องห้าม');
select pg_temp.ok(not exists (select 1 from listings where id = 'l-5'), 'listing removed');
select admin_set_suspended(:ADM, :BANK, true, 'หลอกลวง');
select pg_temp.fails(format('select create_task(%L, %L, %L, %L, %L)', :BANK, 'custom', 'ฝากซื้อ', '{"label":"a"}', '{"label":"b"}'), 'ถูกระงับ');
select admin_set_suspended(:ADM, :BANK, false);
select pg_temp.ok((select suspended_at is null from profiles where id = :BANK), 'unsuspended');

/* ---------- B-52 รูปหลักฐานข้อพิพาท ---------- */
insert into ids values ('dp', create_task(:FAH, 'custom', 'ฝากซื้อยางลบ', '{"label":"สหกรณ์"}', '{"label":"ตึก"}', '[]', 20));
select accept_job(:TON, (select v from ids where k = 'dp'));
select pay_task(:FAH, (select v from ids where k = 'dp'), 'demo', null);
select open_dispute(:FAH, (select v from ids where k = 'dp'), 'damaged', 'เสีย',
  array[(select v from ids where k = 'dp') || '/a.jpg', 'other-task/b.jpg']);
select pg_temp.ok((select photos = array[(select v from ids where k = 'dp') || '/a.jpg'] from disputes where task_id = (select v from ids where k = 'dp')), 'only own task photos kept');

/* ---------- B-21 ชื่อจุดรับ/ส่งยาว ---------- */
select pg_temp.fails(format('select create_task(%L, %L, %L, %L, %L)', :FAH, 'custom', 'ฝากซื้อ', json_build_object('label', repeat('ก', 130))::text, '{"label":"b"}'), 'ยาวเกิน 120');

/* ---------- B-33 B-40 ข้อมูลเดโม ---------- */
select pg_temp.ok((select bool_and(depart_at > now() + interval '110 minutes') from order_rounds where id in ('r-1', 'r-2')), 'demo rounds leave later');
select pg_temp.ok((select amount = 90 from wallet_entries where id = 'w-1'), 'seed hold matches task total');
update tasks set updated_at = now() - interval '1 hour' where id = 't-1008';
update task_events set at = now() - interval '1 hour' where task_id = 't-1008';
select _sweep_expired();
select pg_temp.ok((select status = 'awaiting_payment' from tasks where id = 't-1008'), 'seed unpaid sample survives the 15-minute rule');

rollback;
