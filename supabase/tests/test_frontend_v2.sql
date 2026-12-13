-- ทดสอบ migration v2 (20261209000100–0400): กติกาใหม่ของ frontend 7 ธ.ค.
-- ค่าหิ้วเสนอราคา · แก้/ลบงาน · ส่งมอบแบบวางไว้ + โอนอัตโนมัติ · งานในมอเฉพาะ มจธ. · ตะกร้าหลายร้าน
-- จุดนัดรับของฉัน · ร้าน/เมนูโปรด · ชื่อผู้ใช้ · ผู้ช่วยร้าน · แก้ประกาศ · ห้องกลุ่มกิจกรรม
-- รันผ่าน supabase/tests/run.sh · ทั้งไฟล์ rollback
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
create function pg_temp.as_user(p uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', p::text, true);
  perform set_config('role', 'authenticated', true);
end $$;
create function pg_temp.plain_item(p_store text) returns text language sql as $$
  select m.id from menu_items m where m.store_id = p_store and not m.sold_out and coalesce(m.stock, 1) > 0
    and not exists (select 1 from jsonb_array_elements(m.option_groups) g where coalesce((g->>'required')::boolean, false))
  order by m.seed_order limit 1
$$;

\set FAH '''00000000-0000-4000-8000-000000000001'''
\set TON '''00000000-0000-4000-8000-000000000002'''
\set MAY '''00000000-0000-4000-8000-000000000003'''
\set PUN '''00000000-0000-4000-8000-000000000008'''
\set X9 '''00000000-0000-4000-8000-000000000019'''
create temp table ids (k text primary key, v text);
grant all on ids to authenticated;

/* ---------- D-050 → D-133 บุคคลทั่วไปฝากงานในมอและสั่งอาหารได้ (ละเอียดใน test_outsider_campus.sql) ---------- */
select pg_temp.ok(can_request(:X9), 'x9 ฝากงานได้');
select create_task(:X9, 'custom', 'ฝากซื้อน้ำ', '{"label":"หอ"}', '{"label":"หอ"}', '[]', 20);
select cart_add(:X9, 'mh-female-dorm-01', pg_temp.plain_item('mh-female-dorm-01'), '[]', 1, '');
select checkout_cart(:X9, null, 20);

/* ---------- D-057 ไม่ตั้งราคา → คนรับงานเสนอ ---------- */
insert into ids values ('t1', create_task(:FAH, 'custom', 'ฝากซื้อกาแฟ', '{"label":"ร้านกาแฟ"}', '{"label":"ตึกเรียนรวม"}',
  '[{"name":"ลาเต้","qty":1,"price":55}]', 0, null, null, null, null, null, null, null, 25, 'buy'));
-- D-131 (B-44): ไม่มีหน้าเสนอราคาแล้ว → ค่าหิ้ว 0 ใช้ค่าหิ้วที่แนะนำ (ข้อเสนอค่าหิ้วผ่าน API ยังใช้ได้)
select pg_temp.ok((select not open_price and was_open_price and fee = 25 and suggested_fee = 25 and request_category = 'buy' and items_total = 55
  from tasks where id = (select v from ids where k = 't1')), 'fee 0 becomes suggested fee');
select pg_temp.ok(not exists (select 1 from notifications where user_id = :FAH and title = 'โพสต์งานแล้ว รอคนเสนอราคา'), 'no self notification on post');
select pg_temp.fails(format('select bid_job(%L, %L, 3)', :TON, (select v from ids where k = 't1')), 'ค่าหิ้ว ฿10–500');
select pg_temp.fails(format('select bid_job(%L, %L, 30)', :FAH, (select v from ids where k = 't1')), 'ของตัวเองไม่ได้');
select bid_job(:TON, (select v from ids where k = 't1'), 30, 'ไปได้เลย');
select bid_job(:TON, (select v from ids where k = 't1'), 28, 'ลดให้');
select pg_temp.ok((select count(*) filter (where status = 'active') = 1 and count(*) filter (where status = 'withdrawn') = 1
  from task_bids where task_id = (select v from ids where k = 't1') and ant_id = :TON), 'rebid replaces old bid');
select demo_task_bid(:FAH, (select v from ids where k = 't1'));
select pg_temp.ok((select count(*) = 2 from task_bids where task_id = (select v from ids where k = 't1') and status = 'active'), 'demo bid added');
select pg_temp.ok((select jsonb_array_length(bids) = 3 from task_view where id = (select v from ids where k = 't1')), 'task_view.bids');

-- คนรับงานเห็นเฉพาะข้อเสนอของตัวเอง · คนฝากเห็นทั้งหมด
select pg_temp.as_user(:TON);
select pg_temp.ok((select count(*) = 2 from task_bids where task_id = (select v from ids where k = 't1')), 'bidder sees own bids only');
select pg_temp.as_user(:FAH);
select pg_temp.ok((select count(*) = 3 from task_bids where task_id = (select v from ids where k = 't1')), 'requester sees all bids');
reset role;

-- แก้งาน = ข้อเสนอเดิมปิดหมด (D-071)
select update_task(:FAH, (select v from ids where k = 't1'), 'ขอแบบหวานน้อย', 0, null);
select pg_temp.ok((select count(*) = 0 from task_bids where task_id = (select v from ids where k = 't1') and status = 'active'), 'edit closes bids');
select pg_temp.ok((select edited_at is not null and note = 'ขอแบบหวานน้อย' from tasks where id = (select v from ids where k = 't1')), 'edited');
select pg_temp.fails(format('select update_task(%L, %L, %L, 3)', :FAH, (select v from ids where k = 't1'), ''), 'ค่าหิ้วต้องอยู่ระหว่าง ฿10–500');
select pg_temp.fails(format('select update_task(%L, %L, %L, 20)', :TON, (select v from ids where k = 't1'), ''), 'เฉพาะงานของคุณ');

-- เลือกข้อเสนอ → มีคนรับงาน ค่าหิ้วตามข้อเสนอ
select bid_job(:TON, (select v from ids where k = 't1'), 35, null);
select bid_job(:PUN, (select v from ids where k = 't1'), 40, null);
insert into ids values ('b1', (select id from task_bids where task_id = (select v from ids where k = 't1') and ant_id = :TON and status = 'active'));
insert into ids values ('b2', (select id from task_bids where task_id = (select v from ids where k = 't1') and ant_id = :PUN and status = 'active'));
select pg_temp.fails(format('select accept_bid(%L, %L, %L)', :TON, (select v from ids where k = 't1'), (select v from ids where k = 'b1')), 'เฉพาะงานของคุณ');
select decline_bid(:FAH, (select v from ids where k = 't1'), (select v from ids where k = 'b2'));
select pg_temp.fails(format('select accept_bid(%L, %L, %L)', :FAH, (select v from ids where k = 't1'), (select v from ids where k = 'b2')), 'ปิดไปแล้ว');
select accept_bid(:FAH, (select v from ids where k = 't1'), (select v from ids where k = 'b1'));
select pg_temp.ok((select status = 'awaiting_payment' and ant_id = :TON and fee = 35 and total = 90 and not open_price and was_open_price
  and thread_id is not null from tasks where id = (select v from ids where k = 't1')), 'bid accepted');
select pg_temp.ok((select status = 'accepted' from task_bids where id = (select v from ids where k = 'b1')), 'bid marked accepted');
select pg_temp.fails(format('select update_task(%L, %L, %L, 20)', :FAH, (select v from ids where k = 't1'), ''), 'มีคนรับงานแล้ว');

/* ---------- D-101 วางไว้ให้ต้องมีรูป · ไม่ตอบใน 12 ชม. โอนอัตโนมัติ ---------- */
select pay_task(:FAH, (select v from ids where k = 't1'));
select start_job(:TON, (select v from ids where k = 't1'));
-- frontend2: งานที่มีค่าของต้องส่งใบเสร็จก่อน
insert into storage.objects (bucket_id, name, owner) values ('handoff', (select v from ids where k = 't1') || '/r.jpg', :TON);
select submit_receipt(:TON, (select v from ids where k = 't1'), (select v from ids where k = 't1') || '/r.jpg',
  (select items_total from tasks where id = (select v from ids where k = 't1')));
select pg_temp.fails(format('select deliver_job(%L, %L, null, %L)', :TON, (select v from ids where k = 't1'), 'drop'), 'ถ่ายรูปตอนวางของ');
select deliver_job(:TON, (select v from ids where k = 't1'), null, 'hand');
select pg_temp.ok((select status = 'delivered' and handoff = 'hand' and auto_release_at between now() + interval '11 hours' and now() + interval '13 hours'
  from tasks where id = (select v from ids where k = 't1')), 'delivered with auto release timer');
select demo_auto_release(:FAH, (select v from ids where k = 't1'));
select pg_temp.ok((select status = 'released' and auto_released and auto_release_at is null from tasks where id = (select v from ids where k = 't1')), 'auto released');
select pg_temp.ok(exists (select 1 from wallet_entries where task_id = (select v from ids where k = 't1') and user_id = :TON and kind = 'release'), 'runner paid');
select pg_temp.ok(exists (select 1 from notifications where user_id = :TON and title = 'ได้รับเงินแล้ว (โอนอัตโนมัติ)'), 'runner notified of auto release');

-- ยืนยันเองก่อนครบเวลา → ล้างตัวจับเวลา
insert into ids values ('t2', create_task(:FAH, 'custom', 'ช่วยยกของ', '{"label":"ตึก 1"}', '{"label":"ตึก 1"}', '[]', 30));
select demo_simulate_next(:FAH, (select v from ids where k = 't2'));
select demo_simulate_next(:FAH, (select v from ids where k = 't2'));
select demo_simulate_next(:FAH, (select v from ids where k = 't2'));
select demo_simulate_next(:FAH, (select v from ids where k = 't2'));
select pg_temp.ok((select status = 'delivered' and auto_release_at is not null from tasks where id = (select v from ids where k = 't2')), 'sim delivered');
select release_task(:FAH, (select v from ids where k = 't2'));
select pg_temp.ok((select status = 'released' and auto_release_at is null and not auto_released from tasks where id = (select v from ids where k = 't2')), 'manual release clears timer');

-- ลบงานได้เฉพาะงานที่ปิดแล้ว
insert into ids values ('t3', create_task(:FAH, 'custom', 'ต่อคิวแทน', '{"label":"ตึก 2"}', '{"label":"ตึก 2"}', '[]', 20));
select pg_temp.fails(format('select delete_task(%L, %L)', :FAH, (select v from ids where k = 't3')), 'หมดเวลาหรือยกเลิก');
select cancel_task(:FAH, (select v from ids where k = 't3'));
select delete_task(:FAH, (select v from ids where k = 't3'));
select pg_temp.ok(not exists (select 1 from tasks where id = (select v from ids where k = 't3')), 'deleted');

/* ---------- D-114 ตะกร้ารวมร้านในศูนย์อาหารเดียวกัน · ค่าหิ้วผู้สั่งตั้ง ---------- */
select cart_clear(:FAH);
select cart_add(:FAH, 'mh-female-dorm-01', pg_temp.plain_item('mh-female-dorm-01'), '[]', 1, '');
select pg_temp.ok((select cart_add(:FAH, 'mh-female-dorm-02', pg_temp.plain_item('mh-female-dorm-02'), '[]', 1, '') ->> 'split') = 'false', 'same canteen joins cart');
select pg_temp.ok((select (cart_add(:FAH, 'mh-male-dorm-03', pg_temp.plain_item('mh-male-dorm-03'), '[]', 1, '') ->> 'split')::boolean), 'other zone asks to split');
select pg_temp.ok((select jsonb_array_length(lines) = 2 and store_id = 'mh-female-dorm-01' from carts where user_id = :FAH), 'cart untouched by split');
select cart_set_pickup(:FAH, 'pp-library');
select pg_temp.fails(format('select checkout_cart(%L, null, 2)', :FAH), 'ค่าหิ้วขั้นต่ำ ฿');
insert into ids values ('food', checkout_cart(:FAH, null, 25));
select pg_temp.ok((select title like '2 ร้าน · โรงอาหารหอหญิง%' and fee = 25 and status = 'open' and not open_price
  from tasks where id = (select v from ids where k = 'food')), 'multi-store food order');
select pg_temp.ok((select count(*) = 2 and bool_and(detail like '(%)%') from task_items where task_id = (select v from ids where k = 'food')), 'items tagged with store');
select cart_add(:FAH, 'mh-female-dorm-01', pg_temp.plain_item('mh-female-dorm-01'), '[]', 1, '');
insert into ids values ('food2', checkout_cart(:FAH, null, 0));
select pg_temp.ok((select not open_price and fee = suggested_fee and suggested_fee is not null from tasks where id = (select v from ids where k = 'food2')), 'food fee 0 becomes suggested fee');

/* ---------- D-082 จุดนัดรับของฉัน ---------- */
select pg_temp.fails(format('select add_pickup_point(%L, %L)', :FAH, 'ab'), 'อย่างน้อย 3');
insert into ids values ('pt', add_pickup_point(:FAH, '  หน้าห้อง   CB2 301 ', 'ข้างตู้น้ำ'));
select pg_temp.ok((select name = 'หน้าห้อง CB2 301' and owner_id = :FAH and not is_example from pickup_points where id = (select v from ids where k = 'pt')), 'point added');
select pg_temp.ok(add_pickup_point(:FAH, 'หน้าห้อง CB2 301') = (select v from ids where k = 'pt'), 'same name = same point');
select pg_temp.as_user(:TON);
select pg_temp.ok(not exists (select 1 from pickup_points where id = (select v from ids where k = 'pt')), 'others cannot see my point');
select pg_temp.as_user(:FAH);
select pg_temp.ok(exists (select 1 from pickup_points where id = (select v from ids where k = 'pt')), 'owner sees point');
reset role;
select pg_temp.fails(format('select create_task(%L, %L, %L, %L, %L, %L, 20)', :TON, 'custom', 'ฝากของ',
  jsonb_build_object('label', 'x', 'pointId', (select v from ids where k = 'pt')), '{"label":"หอ"}', '[]'), 'ไม่พบจุดนัดรับ');
select pg_temp.fails(format('select delete_pickup_point(%L, %L)', :TON, (select v from ids where k = 'pt')), 'เฉพาะสถานที่ที่คุณเพิ่มเอง');
select pg_temp.fails(format('select delete_pickup_point(%L, %L)', :FAH, 'pp-library'), 'เฉพาะสถานที่ที่คุณเพิ่มเอง');
select delete_pickup_point(:FAH, (select v from ids where k = 'pt'));

/* ---------- โปรด · ชื่อ · ชื่อผู้ใช้ ---------- */
select pg_temp.ok(toggle_favorite(:FAH, 'store', 'st-cha'), 'fav on');
select pg_temp.ok(not toggle_favorite(:FAH, 'store', 'st-cha'), 'fav off');
select pg_temp.ok(toggle_favorite(:FAH, 'item', pg_temp.plain_item('mh-male-dorm-03')), 'item fav on');
select pg_temp.fails(format('select toggle_favorite(%L, %L, %L)', :FAH, 'store', 'nope'), 'ไม่พบร้าน');
-- ชื่อที่มีคำว่า waddle ถูกสงวน (กันแอบอ้างทีมงาน) → ใช้ชื่ออื่นทดสอบ
select set_my_username(:FAH, '@Fah.Kmutt');
select pg_temp.ok((select username = 'fah.kmutt' from profiles where id = :FAH), 'username normalized');
select pg_temp.fails(format('select set_my_username(%L, %L)', :TON, 'fah.kmutt'), 'มีคนใช้แล้ว');
select pg_temp.fails(format('select set_my_username(%L, %L)', :TON, 'ต้น'), 'ใช้ a-z ตัวเลข');
select set_my_name(:FAH, '  ฟ้า   ใส ');
select pg_temp.ok((select name = 'ฟ้า ใส' from profiles where id = :FAH), 'name squished');

/* ---------- ตลาด: แก้ · สถานะ · ลบ ---------- */
insert into ids values ('lst', create_listing(:FAH, 'เครื่องคิดเลข', 200, 'good', 'stationery', 'ใช้ได้ปกติ', 'pp-library'));
select pg_temp.fails(format('select update_listing(%L, %L, %L, 150, %L)', :TON, (select v from ids where k = 'lst'), 'ของฉัน', ''), 'เฉพาะสินค้าของคุณ');
select update_listing(:FAH, (select v from ids where k = 'lst'), 'เครื่องคิดเลข Casio', 150, 'ลดราคา');
select set_listing_status(:FAH, (select v from ids where k = 'lst'), 'sold');
select pg_temp.ok((select title = 'เครื่องคิดเลข Casio' and price = 150 and status = 'sold' and sold_count = 1 from listings where id = (select v from ids where k = 'lst')), 'listing edited');
select delete_listing(:FAH, (select v from ids where k = 'lst'));
select pg_temp.ok(not exists (select 1 from listings where id = (select v from ids where k = 'lst')), 'listing deleted');

/* ---------- ผู้ช่วยร้าน (D-115) ---------- */
select pg_temp.fails(format('select set_shop_staff(%L, %L, true)', :FAH, :TON), 'เฉพาะเจ้าของร้าน');
select set_shop_staff(s.owner_id, :MAY, true) from stores s where s.id = 'st-ploy-cookie';
-- D-132: ผู้ช่วยต้องตอบรับคำชวนก่อน
select pg_temp.ok((select not (:MAY = any(staff_ids)) from stores where id = 'st-ploy-cookie'), 'invite only, not staff yet');
select respond_shop_invite(:MAY, 'st-ploy-cookie', true);
select pg_temp.ok((select :MAY = any(staff_ids) from stores where id = 'st-ploy-cookie'), 'staff added');
select pg_temp.fails(format('select set_shop_staff(owner_id, %L, true) from stores where id = %L', :X9, 'st-ploy-cookie'), 'เฉพาะคน มจธ.');
select update_product(:MAY, (select id from menu_items where store_id = 'st-ploy-cookie' order by seed_order limit 1), '{"soldOut":true}');
select pg_temp.ok((select sold_out from menu_items where store_id = 'st-ploy-cookie' order by seed_order limit 1), 'staff marks sold out');
select set_shop_staff(s.owner_id, :MAY, false) from stores s where s.id = 'st-ploy-cookie';
select pg_temp.ok((select not (:MAY = any(staff_ids)) from stores where id = 'st-ploy-cookie'), 'staff removed');

/* ---------- กิจกรรม: เข้าร่วมแล้วได้ห้องกลุ่ม ---------- */
insert into ids values ('ath', join_activity(:FAH, 'a-1'));
select pg_temp.ok((select activity_id = 'a-1' from chat_threads where id = (select v from ids where k = 'ath')), 'activity thread');
select pg_temp.ok(join_activity(:FAH, 'a-1') = (select v from ids where k = 'ath'), 'join again = same thread');
select pg_temp.ok((select count(*) >= 2 from thread_members where thread_id = (select v from ids where k = 'ath')), 'host + member in thread');
select pg_temp.ok((select activity_id = 'a-1' and title like 'กลุ่ม · %' from thread_view where id = (select v from ids where k = 'ath') limit 1)
  or not exists (select 1 from information_schema.columns where table_name = 'thread_view' and column_name = 'id'), 'thread_view.activity_id');
select leave_activity(:FAH, 'a-1');
select pg_temp.ok(not exists (select 1 from thread_members where thread_id = (select v from ids where k = 'ath') and user_id = :FAH), 'left thread');

/* ---------- ห้องออเดอร์ตลาด (ผู้ซื้อ + ผู้ขาย + ไรเดอร์) ---------- */
insert into ids values ('mk_listing', (select id from listings where status = 'available' and seller_id not in (:FAH, :TON) limit 1));
insert into ids values ('mk', create_task(:FAH, 'market', 'ฝากซื้อของในตลาด', '{"label":"ร้านผู้ขาย"}', '{"label":"หอสมุด"}', '[]', 25,
  null, null, (select v from ids where k = 'mk_listing')));
select pg_temp.ok((select status = 'available' from listings where id = (select v from ids where k = 'mk_listing')), 'listing stays available (frontend2)');
select accept_job(:TON, (select v from ids where k = 'mk'));
insert into ids values ('room', (select id from chat_threads where task_id = (select v from ids where k = 'mk') and is_group));
select pg_temp.ok((select v is not null from ids where k = 'room'), 'order room created');
select pg_temp.ok((select count(*) = 3 from thread_members where thread_id = (select v from ids where k = 'room')), 'buyer + seller + rider in room');
select pg_temp.ok((select thread_id <> (select v from ids where k = 'room') from tasks where id = (select v from ids where k = 'mk')), 'private task thread kept separately');
select pg_temp.ok(exists (select 1 from messages where thread_id = (select v from ids where k = 'room') and text like '%(ผู้ซื้อ)%(ผู้ขาย)%(คนรับงาน)%'), 'room system message');
select pg_temp.as_user(:FAH);
select pg_temp.ok((select is_group from thread_view where id = (select v from ids where k = 'room')), 'thread_view.is_group');
reset role;
select withdraw_job(:TON, (select v from ids where k = 'mk'), 'busy', null);
select pg_temp.ok(not exists (select 1 from thread_members where thread_id = (select v from ids where k = 'room') and user_id = :TON), 'rider who left is removed from room');
select accept_job(:PUN, (select v from ids where k = 'mk'));
select pg_temp.ok(exists (select 1 from thread_members where thread_id = (select v from ids where k = 'room') and user_id = :PUN), 'new rider joins same room');
select pg_temp.ok((select count(*) = 1 from chat_threads where task_id = (select v from ids where k = 'mk') and is_group), 'still one room');

/* ---------- แก้ประกาศขอยืม → ข้อเสนอเดิมปิด ---------- */
insert into ids values ('rq', (select id from service_requests where requester_id = :FAH and status = 'open' limit 1));
select pg_temp.ok((select v is not null from ids where k = 'rq'), 'seed has an open request of fah');
select update_request(:FAH, (select v from ids where k = 'rq'), 'ยืมเครื่องคิดเลขหน่อย', 'สอบพรุ่งนี้', 30);
select pg_temp.ok((select title = 'ยืมเครื่องคิดเลขหน่อย' and budget = 30 and edited_at is not null from service_requests where id = (select v from ids where k = 'rq')), 'request edited');
select pg_temp.ok(not exists (select 1 from offers where request_id = (select v from ids where k = 'rq') and status = 'active'), 'edit closes offers');

/* ---------- ยกเลิกแล้วฝากซ้ำ (repost งานที่ยกเลิกเอง) ---------- */
insert into ids values ('rp', create_task(:FAH, 'custom', 'หาคนช่วยถ่ายรูป', '{"label":"ตึก 1"}', '{"label":"ตึก 1"}', '[]', 40));
select bid_job(:TON, (select v from ids where k = 'rp'), 35);
select pg_temp.fails(format('select repost_task(%L, %L)', :FAH, (select v from ids where k = 'rp')), 'ฝากซ้ำได้เฉพาะงานที่หมดเวลาหรือยกเลิกแล้ว');
select cancel_task(:FAH, (select v from ids where k = 'rp'));
select pg_temp.ok(not exists (select 1 from task_bids where task_id = (select v from ids where k = 'rp') and status = 'active'), 'cancel closes bids');
select repost_task(:FAH, (select v from ids where k = 'rp'));
select pg_temp.ok((select status = 'open' and ant_id is null and closed_reason is null and expires_at is null
  from tasks where id = (select v from ids where k = 'rp')), 'cancelled task reposted');
select pg_temp.fails(format('select repost_task(%L, %L)', :TON, (select v from ids where k = 'rp')), 'เฉพาะงานของคุณ');
-- งานนัดเวลาที่ใกล้ถึงแล้ว ฝากซ้ำไม่ได้
select cancel_task(:FAH, (select v from ids where k = 'rp'));
update tasks set gift = jsonb_build_object('deliverAt', now() + interval '10 minutes') where id = (select v from ids where k = 'rp');
select pg_temp.fails(format('select repost_task(%L, %L)', :FAH, (select v from ids where k = 'rp')), 'วันเวลาที่นัดไว้ผ่านไปแล้ว');
-- ของในตลาด: ยกเลิกคืนของ · ฝากซ้ำจองใหม่ · ของถูกจองไปแล้วฝากซ้ำไม่ได้
insert into ids values ('rp_listing', (select id from listings where status = 'available' and seller_id not in (:FAH, :TON) limit 1));
insert into ids values ('rpm', create_task(:FAH, 'market', 'ฝากซื้อของตลาดอีกชิ้น', '{"label":"ร้านผู้ขาย"}', '{"label":"หอสมุด"}', '[]', 25,
  null, null, (select v from ids where k = 'rp_listing')));
select cancel_task(:FAH, (select v from ids where k = 'rpm'));
select pg_temp.ok((select status = 'available' from listings where id = (select v from ids where k = 'rp_listing')), 'cancel releases listing');
select repost_task(:FAH, (select v from ids where k = 'rpm'));
select pg_temp.ok((select status = 'available' from listings where id = (select v from ids where k = 'rp_listing')), 'repost keeps listing available (frontend2)');
select cancel_task(:FAH, (select v from ids where k = 'rpm'));
update listings set status = 'sold' where id = (select v from ids where k = 'rp_listing');
select pg_temp.fails(format('select repost_task(%L, %L)', :FAH, (select v from ids where k = 'rpm')), 'สินค้านี้ติดจองหรือขายไปแล้ว');

/* ---------- โหมดร้านค้า · เติมข้อมูลตัวอย่างร้าน · ทวงลูกค้า ---------- */
\set PLOY '''00000000-0000-4000-8000-000000000005'''
select set_role(:PLOY, 'shop');
select pg_temp.ok((select role = 'shop' from user_prefs where user_id = :PLOY), 'shop mode');
select pg_temp.fails(format('select seed_shop_demo(%L)', :FAH), 'เปิดร้านก่อน');
select pg_temp.ok(seed_shop_demo(:PLOY) = 40, 'seed shop demo');
select pg_temp.ok((select count(*) = 40 from tasks where store_id = 'st-ploy-cookie' and note = 'DEMO: ออเดอร์ตัวอย่าง'), '40 orders');
select pg_temp.ok((select count(distinct status) >= 5 from tasks where store_id = 'st-ploy-cookie' and note = 'DEMO: ออเดอร์ตัวอย่าง'), 'mixed statuses');
select pg_temp.ok((select bool_and(items_total > 0) from tasks where store_id = 'st-ploy-cookie' and note = 'DEMO: ออเดอร์ตัวอย่าง'), 'orders have items');
select pg_temp.ok(exists (select 1 from wallet_entries where user_id = :PLOY and kind = 'release' and label like '%โอนเข้ากระเป๋าแล้ว'), 'shop sales in wallet');
select pg_temp.fails(format('select seed_shop_demo(%L)', :PLOY), 'เติมข้อมูลตัวอย่างไปแล้ว');
insert into ids values ('due', (select id from tasks where store_id = 'st-ploy-cookie' and status = 'awaiting_payment' limit 1));
select remind_shop_customer(:PLOY, (select v from ids where k = 'due'));
select pg_temp.ok(exists (select 1 from messages m join tasks t on t.thread_id = m.thread_id where t.id = (select v from ids where k = 'due') and m.text like '%ยังไม่ได้ชำระ%'), 'reminder in chat');
select pg_temp.fails(format('select remind_shop_customer(%L, %L)', :FAH, (select v from ids where k = 'due')), 'ไม่ใช่ออเดอร์ของร้านนี้');

/* ---------- แชทกลุ่มกิจกรรม: เฉพาะสมาชิก ---------- */
select pg_temp.ok(activity_chat(:FAH, 'a-1') is null, 'non-member gets no chat');
select pg_temp.ok(activity_chat(:TON, 'a-1') is not null, 'host gets chat');

/* ---------- ปุ่มรีเซ็ตข้อมูลเดโม (เฉพาะบัญชีตัวอย่าง) ---------- */
select pg_temp.fails(format('select demo_reset_by(%L, %L)', '11111111-0000-4000-8000-000000000001', 'user'), 'เฉพาะบัญชีตัวอย่าง');
select demo_reset_by(:FAH, 'shop');
select pg_temp.ok((select role = 'shop' from user_prefs where user_id = :FAH), 'reset sets mode');
select pg_temp.ok((select count(*) = 1 from stores where owner_id = :FAH and name = 'คุกกี้บ้านฟ้า'), 'shop mode opens sample shop');
select pg_temp.ok((select count(*) = 40 from tasks t join stores s on s.id = t.store_id where s.owner_id = :FAH), 'sample shop orders');
select demo_reset_by(:FAH, null);
select pg_temp.ok(not exists (select 1 from stores where owner_id = :FAH), 'plain reset = seed again');

/* ---------- เบราว์เซอร์เรียกฟังก์ชันใหม่ตรง ๆ ไม่ได้ ---------- */
select pg_temp.as_user(:FAH);
select pg_temp.fails(format('select bid_job(%L, %L, 30)', :FAH, 't-1001'), 'permission denied');
select pg_temp.fails(format('select set_my_username(%L, %L)', :FAH, 'hacker'), 'permission denied');
reset role;

select 'frontend v2: all assertions passed' as result;
rollback;
