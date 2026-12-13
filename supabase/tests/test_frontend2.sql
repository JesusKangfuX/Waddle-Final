-- ทดสอบส่วนที่เพิ่มตาม frontend2 (migration 20261210002600) · ทั้งไฟล์ rollback
\set ON_ERROR_STOP 1

begin;
select public.demo_reset();
-- R-02: ทดสอบไม่ขึ้นกับเวลา — ร้านตัวอย่างเปิดตามเวลาจริง (09:00–20:00) แล้ว
update stores set open_hours = '00:00–00:00 น.' where id = 'st-ploy-cookie';
-- D-131: ฐานบังคับเวลาเปิดร้าน → เปิดทุกร้านไว้ตลอด ผลทดสอบไม่ขึ้นกับเวลาที่รัน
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

\set FAH '''00000000-0000-4000-8000-000000000001'''
\set TON '''00000000-0000-4000-8000-000000000002'''
\set BANK '''00000000-0000-4000-8000-000000000004'''
create temp table ids (k text primary key, v text);

/* ---------- 1. เหรียญ: โบนัสต้อนรับ · เช็กอิน · โฆษณา · ภารกิจ ---------- */
select pg_temp.ok(_coins(:FAH) = 420, 'seed welcome coins');
select pg_temp.ok((select (r->>'streak')::int = 0 and not (r->>'checkedInToday')::boolean and (r->>'adsWatched')::int = 0
  and jsonb_array_length(r->'quests') = 3 and jsonb_array_length(r->'log') = 1 from (select get_rewards(:FAH) r) x), 'initial rewards view');
select pg_temp.ok(check_in(:FAH) = 10, 'day 1 = 10 coins');
select pg_temp.fails($$select check_in('00000000-0000-4000-8000-000000000001')$$, 'วันนี้เช็กอินแล้ว');
-- เช็กอินเมื่อวาน (streak 6) → วันนี้วันที่ 7 ได้ 60
delete from coin_entries where user_id = :FAH and kind = 'checkin';
insert into coin_entries (user_id, label, amount, kind, day, streak) values (:FAH, 'เช็กอินวันที่ 6', 30, 'checkin', _bkk_today() - 1, 6);
select pg_temp.ok((select (r->>'streak')::int = 6 and (r->>'cycleDone')::int = 6 from (select get_rewards(:FAH) r) x), 'streak continues from yesterday');
select pg_temp.ok(check_in(:FAH) = 60, 'day 7 = 60 coins');
select pg_temp.ok((select (r->>'streak')::int = 7 and (r->>'cycleDone')::int = 7 and (r->>'checkedInToday')::boolean from (select get_rewards(:FAH) r) x), 'cycle done 7');
-- ขาดไป 2 วัน → นับใหม่
update coin_entries set day = _bkk_today() - 3 - (7 - streak) where user_id = :FAH and kind = 'checkin';
select pg_temp.ok((select (get_rewards(:FAH)->>'streak')::int = 0), 'streak resets after a gap');
select pg_temp.ok(watch_ad(:FAH) = 15, 'ad 15 coins');
select watch_ad(:FAH); select watch_ad(:FAH); select watch_ad(:FAH); select watch_ad(:FAH);
select pg_temp.fails($$select watch_ad('00000000-0000-4000-8000-000000000001')$$, 'ดูโฆษณาครบแล้ว');
select pg_temp.fails($$select claim_quest('00000000-0000-4000-8000-000000000001', 'nope')$$, 'ไม่พบภารกิจ');
select pg_temp.fails($$select claim_quest('00000000-0000-4000-8000-000000000001', 'listing')$$, 'ยังทำภารกิจไม่ครบ');
-- B-64: ภารกิจไม่นับของตัวอย่าง → ใช้ของชิ้นหนึ่งของฟ้าเป็นของจริงที่เพิ่งลง
update listings set created_at = now(), is_example = false where id = (select id from listings where seller_id = :FAH limit 1);
select pg_temp.ok(claim_quest(:FAH, 'listing') = 10, 'listing quest');
select pg_temp.fails($$select claim_quest('00000000-0000-4000-8000-000000000001', 'listing')$$, 'รับเหรียญภารกิจนี้ไปแล้ว');
select pg_temp.ok(_coins(:FAH) = 420 + 30 + 60 + 75 + 10, 'coins add up');

/* ---------- 2. แลกคูปอง ---------- */
select pg_temp.fails($$select redeem_coupon('00000000-0000-4000-8000-000000000001', 'x1')$$, 'ไม่พบคูปอง');
select pg_temp.fails($$select redeem_coupon('00000000-0000-4000-8000-000000000001', 'f40')$$, 'เหรียญไม่พอ');
insert into coin_entries (user_id, label, amount, kind) values (:FAH, 'เติมเหรียญทดสอบ', 2000, 'seed');
insert into ids values ('d5', redeem_coupon(:FAH, 'd5')->>'id');
select pg_temp.ok(_coins(:FAH) = 595 + 2000 - 600, 'coins spent');
select pg_temp.ok((select kind = 'discount' and amount = 5 and expires_at > now() + interval '13 days' from user_coupons where id = (select v from ids where k = 'd5')), 'coupon issued for 14 days');
insert into ids values ('f10', redeem_coupon(:FAH, 'f10')->>'id');
select pg_temp.ok(jsonb_array_length(list_my_coupons(:FAH)) = 2, 'two live coupons');

/* ---------- 3. จ่ายด้วยคูปอง (t-1008 อาหาร ค่าของ 80 + ค่าหิ้ว 10) ---------- */
select pg_temp.fails(format('select pay_task(%L, %L, %L, %L)', :FAH, 't-1008', 'credit', 'cp-nope'), 'ใช้คูปองนี้กับงานนี้ไม่ได้');
select pg_temp.fails(format('select pay_task(%L, %L, %L, %L)', :TON, 't-1008', 'credit', (select v from ids where k = 'f10')), 'ชำระได้เฉพาะงานของคุณ');
select pay_task(:FAH, 't-1008', 'credit', (select v from ids where k = 'f10'));
select pg_temp.ok((select coupon_amount = 10 and coupon_label = 'ส่งฟรี ฿10' and payable = 80 and total = 90 from tasks where id = 't-1008'), 'freeship covers the fee');
select pg_temp.ok(_credit_balance(:FAH) = 250 - 80, 'charged payable');
select pg_temp.ok((select amount = 90 from wallet_entries where task_id = 't-1008' and kind = 'hold'), 'runner hold = full total');
select pg_temp.ok((select used_at is not null and task_id = 't-1008' from user_coupons where id = (select v from ids where k = 'f10')), 'coupon used');
select pg_temp.ok(jsonb_array_length(list_my_coupons(:FAH)) = 1, 'used coupon hidden');
select pg_temp.ok((select coupon_amount = 10 and payable = 80 from task_view where id = 't-1008'), 'task_view coupon');
-- คนรับงานยกเลิกให้ (คืนเต็ม) → คืนเท่าที่จ่าย + คืนคูปอง
select runner_cancel_job(:BANK, 't-1008');
select pg_temp.ok(_credit_balance(:FAH) = 250, 'refund only what was paid');
select pg_temp.ok((select used_at is null and task_id is null from user_coupons where id = (select v from ids where k = 'f10')), 'coupon returned');
select pg_temp.ok((select coupon_id is null and coupon_amount = 0 from tasks where id = 't-1008'), 'task coupon cleared');
-- ส่งฟรีใช้กับงานให้เสนอราคา/ตลาด/ฟรีแลนซ์ไม่ได้ · ส่วนลดใช้ได้ทุกบริการ
update tasks set status = 'awaiting_payment', open_price = true where id = 't-1008';
delete from wallet_entries where task_id = 't-1008';
select pg_temp.fails(format('select pay_task(%L, %L, %L, %L)', :FAH, 't-1008', 'demo', (select v from ids where k = 'f10')), 'ใช้คูปองนี้กับงานนี้ไม่ได้');
select pay_task(:FAH, 't-1008', 'demo', (select v from ids where k = 'd5'));
select pg_temp.ok((select coupon_amount = 5 and payable = 85 from tasks where id = 't-1008'), 'discount on total');
-- คูปองหมดอายุใช้ไม่ได้
update user_coupons set expires_at = now() - interval '1 minute' where id = (select v from ids where k = 'f10');
select pg_temp.ok(jsonb_array_length(list_my_coupons(:FAH)) = 0, 'expired coupon hidden');

/* ---------- 4. ตะกร้า: ค่าหิ้วขั้นต่ำตามจำนวนชิ้น · หลายสถานที่ ---------- */
select cart_set_pickup(:FAH, 'pp-library');
update carts set store_id = 'st-padaeng', round_id = null, lines = jsonb_build_array(
  jsonb_build_object('lineId', 'l1', 'itemId', 'm-4', 'qty', 4, 'options', '[]'::jsonb, 'note', '', 'storeId', 'st-padaeng', 'storeName', 'ข้าวแกงป้าแดง')) where user_id = :FAH;
select pg_temp.fails(format('select checkout_cart(%L, null, 10)', :FAH), 'ค่าหิ้วขั้นต่ำ ฿15 (ของ 4 ชิ้น)');
update carts set lines = jsonb_build_array(
  jsonb_build_object('lineId', 'l1', 'itemId', 'm-4', 'qty', 1, 'options', '[]'::jsonb, 'note', '', 'storeId', 'st-padaeng', 'storeName', 'ข้าวแกงป้าแดง'),
  jsonb_build_object('lineId', 'l2', 'itemId', 'm-7', 'qty', 1, 'options', '[{"groupId":"size","optionId":"reg"}]'::jsonb, 'note', '', 'storeId', 'st-boat', 'storeName', 'ก๋วยเตี๋ยวเรือลุงหมี'))
where user_id = :FAH;
create temp table cart_backup as select lines from carts where user_id = :FAH;
select pg_temp.fails(format('select checkout_cart(%L, null, 12, %L)', :FAH, 'zigzag'), 'เลือกวิธีส่ง');
-- together: งานเดียว ค่าหิ้ว × 2 สถานที่
insert into ids values ('tog', checkout_cart(:FAH, null, 12, 'together'));
select pg_temp.ok((select fee = 24 and title like '2 ร้าน · 2 สถานที่' and status = 'open' and expires_at is null from tasks where id = (select v from ids where k = 'tog')), 'together: fee × places');
-- split: แยกงานละสถานที่
update carts set store_id = 'st-padaeng', lines = (select lines from cart_backup) where user_id = :FAH;
insert into ids values ('split', checkout_cart(:FAH, null, 12, 'split'));
select pg_temp.ok((select count(*) = 2 from tasks where requester_id = :FAH and created_at = now() and fee = 12 and kind = 'food'
  and id <> (select v from ids where k = 'tog')), 'split: one task per place');
select pg_temp.ok((select jsonb_array_length(lines) = 0 from carts where user_id = :FAH), 'cart emptied');

/* ---------- 5. ร้านพร้อมให้รับ · ฟรีแลนซ์ขอเลื่อน ---------- */
update carts set store_id = 'st-ploy-cookie', round_id = null, lines = jsonb_build_array(
  jsonb_build_object('lineId', 'l9', 'itemId', 'm-ck2', 'name', 'คุกกี้', 'qty', 1, 'options', '[]'::jsonb, 'note', '', 'storeId', 'st-ploy-cookie', 'storeName', 'คุกกี้')) where user_id = :FAH;
insert into ids values ('so', checkout_cart(:FAH, null, null));
select pg_temp.ok((select status = 'awaiting_payment' and ant_id = (select owner_id from stores where id = 'st-ploy-cookie') from tasks where id = (select v from ids where k = 'so')), 'shop order pre-assigned');
select pay_task(:FAH, (select v from ids where k = 'so'));
select pg_temp.fails(format('select mark_order_ready(%L, %L)', (select ant_id from tasks where id = (select v from ids where k = 'so')), (select v from ids where k = 'so')), 'เริ่มเตรียมของก่อน');
select start_job((select ant_id from tasks where id = (select v from ids where k = 'so')), (select v from ids where k = 'so'));
select pg_temp.fails(format('select mark_order_ready(%L, %L)', :TON, (select v from ids where k = 'so')), 'เฉพาะออเดอร์ของร้านคุณ');
select mark_order_ready((select ant_id from tasks where id = (select v from ids where k = 'so')), (select v from ids where k = 'so'));
select pg_temp.ok((select ready_at is not null from task_view where id = (select v from ids where k = 'so')), 'order ready');

-- ข้อมูลเดโมไม่มีงานฟรีแลนซ์ที่กำลังทำ → ใช้งานที่จ่ายแล้วจำลองเป็นงานฟรีแลนซ์
update tasks set kind = 'freelance', freelance = '{"days":5,"mode":"online"}' where id = 't-1009';
insert into ids values ('fl', 't-1009');
insert into ids values ('fl_days', (select (freelance->>'days') from tasks where id = (select v from ids where k = 'fl')));
select pg_temp.fails(format('select extend_freelance_deadline(%L, %L, 3, %L)', (select requester_id from tasks where id = (select v from ids where k = 'fl')), (select v from ids where k = 'fl'), 'ป่วย'), 'เฉพาะงานฟรีแลนซ์ที่คุณรับ');
select pg_temp.fails(format('select extend_freelance_deadline(%L, %L, 30, %L)', (select ant_id from tasks where id = (select v from ids where k = 'fl')), (select v from ids where k = 'fl'), 'ป่วยหนัก'), '1–14 วัน');
select pg_temp.fails(format('select extend_freelance_deadline(%L, %L, 3, %L)', (select ant_id from tasks where id = (select v from ids where k = 'fl')), (select v from ids where k = 'fl'), 'ป่'), 'บอกเหตุผล');
select extend_freelance_deadline((select ant_id from tasks where id = (select v from ids where k = 'fl')), (select v from ids where k = 'fl'), 3, 'ลูกค้าขอเพิ่มหน้า');
select pg_temp.ok((select (freelance->>'days')::int = (select v::int from ids where k = 'fl_days') + 3 from tasks where id = (select v from ids where k = 'fl')), 'deadline extended');

/* ---------- 6. สินค้ามีตัวเลือก · กิจกรรมมีรายละเอียดเพิ่ม ---------- */
insert into ids values ('p1', add_product((select owner_id from stores where id = 'st-ploy-cookie'), 'คุกกี้ช็อกชิพ', 'อบใหม่', 35, 20, 'แป้ง นม ไข่', null, 'คุกกี้',
  'ขนาด', array['ชิ้นเล็ก', ' ', 'ชิ้นใหญ่']));
select pg_temp.ok((select section = 'คุกกี้' and jsonb_array_length(option_groups) = 1 and option_groups->0->>'name' = 'ขนาด'
  and jsonb_array_length(option_groups->0->'options') = 2 and photo is null from menu_items where id = (select v from ids where k = 'p1')), 'product options + section');
select pg_temp.fails(format('select create_activity(%L, %L, %L, %L, %L, 10, %L, %L::jsonb)', :FAH, 'ค่ายอาสา', 'camp', (now() + interval '3 days')::text, 'ราชบุรี', '', '{"link":"example.com"}'), 'ลิงก์ต้องขึ้นต้นด้วย');
insert into ids values ('a1', create_activity(:FAH, 'แข่งเขียนโค้ด', 'competition', now() + interval '5 days', 'ออนไลน์', 4, 'หาทีม',
  '{"teamSize":4,"prize":"30,000 บาท","link":"https://example.com","deadline":"2030-01-01T10:00:00+07:00","level":"pro","bring":"โน้ตบุ๊ก"}'));
select pg_temp.ok((select team_size = 4 and prize = '30,000 บาท' and link = 'https://example.com' and level = 'pro' and bring = 'โน้ตบุ๊ก' and deadline is not null
  from activities where id = (select v from ids where k = 'a1')), 'activity extras');

/* ---------- 7. สิทธิ์ ---------- */
select pg_temp.ok(not has_function_privilege('authenticated', 'public.check_in(uuid)', 'execute'), 'check_in not for authenticated');
select pg_temp.ok(not has_function_privilege('authenticated', 'public.pay_task(uuid, text, text, text)', 'execute'), 'pay not for authenticated');
select pg_temp.ok(not has_function_privilege('authenticated', 'public.submit_receipt(uuid, text, text, integer)', 'execute'), 'receipt not for authenticated');
select pg_temp.ok(not has_table_privilege('authenticated', 'public.coin_entries', 'select'), 'coins table closed');
select pg_temp.ok(not has_table_privilege('authenticated', 'public.user_coupons', 'select'), 'coupons table closed');
select pg_temp.ok(not exists (select 1 from pg_class where relname in ('vouchers', 'user_vouchers', 'voucher_redemptions')), 'D-120 tables gone');

rollback;
