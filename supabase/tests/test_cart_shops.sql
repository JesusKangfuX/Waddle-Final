-- ทดสอบตะกร้า สั่งอาหาร ร้านนักศึกษา ตลาด (migration 650) · รันผ่าน supabase/tests/run.sh
-- ใช้ร้าน/เมนู/รอบจาก seed.sql: st-padaeng (ค่าหิ้ว 10, m-1 มีตัวเลือกบังคับ), st-ploy-cookie (ร้านพลอย รับเอง, m-ck1 stock 12),
-- รอบ r-1 ของต้น (st-padaeng, fee_share 5, เหลือ 3 ที่)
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

-- R = ผู้ซื้อ (คน มจธ. ยืนยันอีเมล) · O = คน มจธ. บัตรผ่าน (เปิดร้านได้) · X = คนนอกยังไม่ยืนยัน · K = คน มจธ. ยังไม่ยืนยันบัตร
insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data) values
  ('44444444-0000-4000-8000-000000000001', 'buyer.f1@mail.kmutt.ac.th', now(), '{"name":"ผู้ซื้อทดสอบ"}'),
  ('44444444-0000-4000-8000-000000000002', 'owner.f1@mail.kmutt.ac.th', now(), '{"name":"เจ้าของร้านทดสอบ"}'),
  ('44444444-0000-4000-8000-000000000003', 'outsider.f1@gmail.com', now(), '{"name":"คนนอกทดสอบ"}'),
  ('44444444-0000-4000-8000-000000000004', 'nocard.f1@mail.kmutt.ac.th', now(), '{"name":"ยังไม่ยืนยันบัตร"}');
update accounts set student_card = 'approved' where user_id = '44444444-0000-4000-8000-000000000002';
update accounts set phone = '0899999999' where user_id = '44444444-0000-4000-8000-000000000001';

\set R '''44444444-0000-4000-8000-000000000001'''
\set O '''44444444-0000-4000-8000-000000000002'''
\set X '''44444444-0000-4000-8000-000000000003'''
\set K '''44444444-0000-4000-8000-000000000004'''
\set PLOY '''00000000-0000-4000-8000-000000000005'''
\set TON '''00000000-0000-4000-8000-000000000002'''
-- D-131: ฐานบังคับเวลาเปิดร้าน → เปิดทุกร้านไว้ตลอด ผลทดสอบไม่ขึ้นกับเวลาที่รัน
update stores set open_hours = '00:00–00:00', is_open = true;

create temp table ids (k text primary key, v text);

/* ---------- ตะกร้า: ราคาและตัวเลือกมาจากเมนู ---------- */
select pg_temp.fails(format('select cart_add(%L, %L, %L, %L, 1, %L)', :R, 'st-padaeng', 'm-1', '[]', ''), 'เลือก "ระดับความเผ็ด" ก่อน');
select pg_temp.fails(format('select cart_add(%L, %L, %L, %L, 1, %L)', :R, 'st-padaeng', 'm-1',
  '[{"groupId":"spicy","optionId":"mild"},{"groupId":"egg","optionId":"fried"},{"groupId":"egg","optionId":"omelet"},{"groupId":"egg","optionId":"extra"}]', ''),
  '"ท็อปปิ้ง" เลือกได้ไม่เกิน 2 อย่าง');
select pg_temp.fails(format('select cart_add(%L, %L, %L, %L, 1, %L)', :R, 'st-padaeng', 'm-1',
  '[{"groupId":"spicy","optionId":"mild"},{"groupId":"egg","optionId":"gold","price":0}]', ''), 'ไม่มีในเมนูแล้ว');
select pg_temp.fails(format('select cart_add(%L, %L, %L, %L, 100, %L)', :R, 'st-padaeng', 'm-1', '[{"groupId":"spicy","optionId":"mild"}]', ''), 'จำนวนต้องอยู่ระหว่าง 1–99');
select pg_temp.fails(format('select cart_add(%L, %L, %L, %L, 1, %L)', :R, 'st-cha', 'm-1', '[]', ''), 'ไม่พบเมนูนี้');

-- ส่ง price มากับตัวเลือกก็ไม่มีผล
select pg_temp.ok((select cart_add(:R, 'st-padaeng', 'm-1',
  '[{"groupId":"spicy","optionId":"mild","price":0},{"groupId":"egg","optionId":"fried","price":0}]', 2, 'ไม่ใส่ผัก') ->> 'replacedStore') = 'false', 'first add no replace');
select pg_temp.ok((select (lines->0->>'basePrice')::int = 40 and (lines->0->'options'->1->>'price')::int = 10
  and lines->0->'options'->1->>'name' = 'ไข่ดาว' and lines->0->>'name' = 'ข้าวแกง 2 อย่าง' and lines->0->>'lineId' like 'cl-%'
  and store_id = 'st-padaeng' from carts where user_id = :R), 'server-side line pricing');

-- ร้านต่างศูนย์อาหาร = ถามก่อน (split) · ยืนยันแทนที่ (p_replace) = ล้างตะกร้าเดิม (D-114)
select pg_temp.ok((select cart_add(:R, 'st-cha', 'm-8', '[{"groupId":"sweet","optionId":"50"}]', 1, '') ->> 'split') = 'true'
  or (select _store_group(a) = _store_group(b) from stores a, stores b where a.id = 'st-padaeng' and b.id = 'st-cha'), 'other group asks first');
select pg_temp.ok((select cart_add(:R, 'st-cha', 'm-8', '[{"groupId":"sweet","optionId":"50"}]', 1, '', true) ->> 'split') = 'false', 'replace confirmed');
select pg_temp.ok((select store_id = 'st-cha' and jsonb_array_length(lines) = 1 from carts where user_id = :R), 'cart now st-cha only');
select cart_update_qty(:R, (select lines->0->>'lineId' from carts where user_id = :R), 3);
select pg_temp.ok((select (lines->0->>'qty')::int = 3 from carts where user_id = :R), 'qty updated');
select cart_update_qty(:R, (select lines->0->>'lineId' from carts where user_id = :R), 0);
select pg_temp.ok((select store_id is null and round_id is null and jsonb_array_length(lines) = 0 from carts where user_id = :R), 'empty cart clears store');
select pg_temp.fails(format('select checkout_cart(%L, null)', :R), 'ตะกร้าว่าง');

/* ---------- สั่งอาหารปกติ → ขึ้นบอร์ดรอมดรับ ---------- */
select cart_add(:R, 'st-padaeng', 'm-1', '[{"groupId":"spicy","optionId":"mild"},{"groupId":"egg","optionId":"fried"}]', 2, 'ไม่ใส่ผัก');
select pg_temp.fails(format('select cart_set_pickup(%L, %L)', :R, 'pp-nowhere'), 'ไม่พบจุดนัดรับ');
select cart_set_pickup(:R, 'pp-library');
insert into ids values ('food', checkout_cart(:R, 'ฝากต่อคิวด้วย'));
select pg_temp.ok((select kind = 'food' and status = 'open' and ant_id is null and fee = 10 and items_total = 100 and total = 110
  and store_id = 'st-padaeng' and expires_at is null and dropoff_point_id = 'pp-library' and dropoff_label = 'หน้าหอสมุด'
  and pickup_label = 'ข้าวแกงป้าแดง · โรงอาหารกลาง' and note = 'ฝากต่อคิวด้วย'
  from tasks where id = (select v from ids where k = 'food')), 'normal food order');
select pg_temp.ok((select name = 'ข้าวแกง 2 อย่าง' and qty = 2 and price = 50 and detail = 'เผ็ดน้อย · ไข่ดาว · ไม่ใส่ผัก' and menu_item_id = 'm-1'
  from task_items where task_id = (select v from ids where k = 'food')), 'item detail and price');
select pg_temp.ok((select contact_phone = '0899999999' from task_private where task_id = (select v from ids where k = 'food')), 'contact stored');
select pg_temp.ok((select store_id is null and jsonb_array_length(lines) = 0 and pickup_point_id = 'pp-library' from carts where user_id = :R), 'cart cleared keeps pickup');
select pg_temp.ok((select array_agg(status order by id) = array['open'] from task_events where task_id = (select v from ids where k = 'food')), 'open event');

/* ---------- ร้านนักศึกษาแบบรับเอง → รอจ่าย เจ้าของร้านเป็นคนรับ ค่าหิ้ว 0 ---------- */
select cart_add(:R, 'st-ploy-cookie', 'm-ck1', '[]', 2, '');
insert into ids values ('shop', checkout_cart(:R, null));
select pg_temp.ok((select status = 'awaiting_payment' and ant_id = :PLOY and fee = 0 and total = 118 and thread_id is not null
  and expires_at is null and dropoff_label = 'รับเองที่ หน้าหอสมุด' and dropoff_point_id = 'pp-library'
  from tasks where id = (select v from ids where k = 'shop')), 'shop pickup preassigned');
select pg_temp.ok((select stock = 10 from menu_items where id = 'm-ck1'), 'stock decremented');
select pg_temp.ok((select array_agg(status order by id) = array['open','awaiting_payment'] from task_events where task_id = (select v from ids where k = 'shop')), 'preassigned events');
select pg_temp.ok(exists (select 1 from notifications where user_id = :PLOY and title = 'ออเดอร์ใหม่เข้าร้าน'), 'owner notified');
select pg_temp.ok((select count(*) = 2 from thread_members m join tasks t on t.thread_id = m.thread_id where t.id = (select v from ids where k = 'shop')), 'shop thread members');

-- ของไม่พอ (รวมทุกบรรทัดของเมนูเดียวกัน) → ไม่ตัดสต็อก
select cart_add(:R, 'st-ploy-cookie', 'm-ck2', '[]', 8, '');
select cart_add(:R, 'st-ploy-cookie', 'm-ck2', '[]', 1, 'ขอถุงแยก');
select pg_temp.fails(format('select checkout_cart(%L, null)', :R), 'บราวนี่หนึบ เหลือ 8 ชิ้น');
select pg_temp.ok((select stock = 8 from menu_items where id = 'm-ck2'), 'stock untouched after failure');
select cart_clear(:R);
select pg_temp.fails(format('select cart_add(%L, %L, %L, %L, 1, %L)', :R, 'st-ploy-cookie', 'm-ck3', '[]', ''), 'หมดแล้ว');
select pg_temp.fails(format('select cart_add(%L, %L, %L, %L, 13, %L)', :R, 'st-ploy-cookie', 'm-ck1', '[]', ''), 'เหลือ 10 ชิ้น');

-- เจ้าของสั่งร้านตัวเองไม่ได้
select cart_add(:PLOY, 'st-ploy-cookie', 'm-ck1', '[]', 1, '');
select pg_temp.fails(format('select checkout_cart(%L, null)', :PLOY), 'สั่งซื้อจากร้านของตัวเองไม่ได้');
select cart_clear(:PLOY);

/* ---------- สั่งรวมรอบ → มดของรอบรับ ค่าหิ้ว = fee_share ---------- */
select cart_add(:R, 'mh-female-dorm-05', 'mh-female-dorm-05-m1', '[]', 1, '');
select pg_temp.fails(format('select cart_set_round(%L, %L)', :R, 'r-2'), 'รอบนี้เป็นของร้านอื่น');
select cart_set_round(:R, 'r-1');
select pg_temp.ok((select round_id = 'r-1' and pickup_point_id = 'pp-lecture' from carts where user_id = :R), 'round set moves pickup');
insert into ids values ('round', checkout_cart(:R, null));
select pg_temp.ok((select status = 'awaiting_payment' and ant_id = :TON and fee = 5 and round_id = 'r-1' and items_total = 39
  from tasks where id = (select v from ids where k = 'round')), 'round order');
select pg_temp.ok((select slots_left = 2 from order_rounds where id = 'r-1'), 'round slot used');
-- มดของรอบสั่งผ่านรอบตัวเองไม่ได้
select cart_add(:TON, 'mh-female-dorm-05', 'mh-female-dorm-05-m1', '[]', 1, '');
select cart_set_round(:TON, 'r-1');
select pg_temp.fails(format('select checkout_cart(%L, null)', :TON), 'คุณเป็นคนหิ้วรอบนี้เอง');
select cart_clear(:TON);
-- รอบที่ออกไปแล้วเลือกไม่ได้
update order_rounds set depart_at = now() - interval '1 minute' where id = 'r-1';
select cart_add(:R, 'mh-female-dorm-05', 'mh-female-dorm-05-m1', '[]', 1, '');
select pg_temp.fails(format('select cart_set_round(%L, %L)', :R, 'r-1'), 'รอบนี้ออกไปแล้ว');
select cart_clear(:R);

/* ---------- จบงาน → นับยอดขาย ---------- */
select pay_task(:R, (select v from ids where k = 'shop'));
select start_job(:PLOY, (select v from ids where k = 'shop'));
select deliver_job(:PLOY, (select v from ids where k = 'shop'), null);
select pg_temp.ok((select sold_count = 142 from menu_items where id = 'm-ck1'), 'not counted before release');
select release_task(:R, (select v from ids where k = 'shop'));
select pg_temp.ok((select sold_count = 144 from menu_items where id = 'm-ck1'), 'sold_count bumped on release');

/* ---------- เปิดร้าน ---------- */
select pg_temp.fails(format('select create_shop(%L, %L, %L, %L, %L, %L, false, false, %L, null)', :X, 'ร้านคนนอก', '', 'snack', 'pickup', 'pp-gym', ''), 'เปิดร้านได้เมื่อยืนยันบัตร');
select pg_temp.fails(format('select create_shop(%L, %L, %L, %L, %L, %L, false, false, %L, null)', :K, 'ร้านยังไม่ยืนยัน', '', 'snack', 'pickup', 'pp-gym', ''), 'เปิดร้านได้เมื่อยืนยันบัตร');
select pg_temp.fails(format('select create_shop(%L, %L, %L, %L, %L, %L, true, false, %L, %L)', :O, 'คุกกี้ทดสอบ', '', 'dessert', 'pickup', 'pp-gym', '', ' '), 'ต้องระบุส่วนผสมที่อาจแพ้');
select pg_temp.fails(format('select create_shop(%L, %L, %L, %L, %L, %L, false, false, %L, null)', :O, 'ab', '', 'dessert', 'pickup', 'pp-gym', ''), 'อย่างน้อย 3 ตัวอักษร');
select pg_temp.fails(format('select create_shop(%L, %L, %L, %L, %L, %L, false, false, %L, null)', :O, 'ร้านทดสอบ', '', 'dessert', 'drone', 'pp-gym', ''), 'เลือกวิธีส่งของ');
insert into ids values ('store', create_shop(:O, 'คุกกี้ทดสอบ', '', 'dessert', 'pickup', 'pp-gym', true, false, '', 'นม ไข่'));
select pg_temp.ok((select owner_id = :O and fee = 0 and is_open and tagline = 'ร้านใหม่ในมอ' and open_hours = 'ทุกวัน'
  and location = 'ร้านนักศึกษา · รับที่หน้าโรงยิม' and allergens = 'นม ไข่' and not is_example and id like 'shop-%'
  from stores where id = (select v from ids where k = 'store')), 'shop created with mock defaults');
select pg_temp.fails(format('select create_shop(%L, %L, %L, %L, %L, %L, false, false, %L, null)', :O, 'ร้านที่สอง', '', 'snack', 'runner', 'pp-gym', ''), 'บัญชีนี้มีร้านแล้ว');
select pg_temp.ok(not exists (select 1 from notifications where user_id = :O and title = 'เปิดร้านแล้ว'), 'no self notification on open shop');

/* ---------- สินค้า ---------- */
insert into follows (follower_id, followee_id) values (:R, :O);
select pg_temp.fails(format('select add_product(%L, %L, %L, 1000, 5, null)', :O, 'คุกกี้', ''), 'ราคาต้องอยู่ระหว่าง ฿5–500');
select pg_temp.fails(format('select add_product(%L, %L, %L, 50, 5, null)', :O, 'x', ''), 'ใส่ชื่อสินค้า');
select pg_temp.fails(format('select add_product(%L, %L, %L, 50, 5000, null)', :O, 'คุกกี้', ''), 'จำนวนต้องอยู่ระหว่าง 0–999');
select pg_temp.fails(format('select add_product(%L, %L, %L, 50, 5, null)', :R, 'คุกกี้', ''), 'เปิดร้านได้เมื่อยืนยันบัตร');
insert into ids values ('p', add_product(:O, 'คุกกี้ช็อก', 'กรอบนอกนุ่มใน', 50, null, null));
select pg_temp.ok((select stock is null and allergens = 'นม ไข่' and section = 'สินค้า' and art = 'dessert' and price = 50
  from menu_items where id = (select v from ids where k = 'p')), 'product inherits shop allergens');
select pg_temp.ok(exists (select 1 from notifications where user_id = :R and title = 'ของใหม่จาก เจ้าของร้านทดสอบ'), 'followers notified');
select pg_temp.fails(format('select update_product(%L, %L, %L)', :R, (select v from ids where k = 'p'), '{"price":40}'), 'ไม่พบสินค้า');
select pg_temp.fails(format('select update_product(%L, %L, %L)', :O, (select v from ids where k = 'p'), '{"price":600}'), 'ราคาต้องอยู่ระหว่าง');
select update_product(:O, (select v from ids where k = 'p'), '{"stock":3,"name":"คุกกี้ช็อกชิป"}');
select pg_temp.ok((select stock = 3 and name = 'คุกกี้ช็อกชิป' and price = 50 from menu_items where id = (select v from ids where k = 'p')), 'product patched');
select update_product(:O, (select v from ids where k = 'p'), '{"stock":null}');
select pg_temp.ok((select stock is null from menu_items where id = (select v from ids where k = 'p')), 'stock unlimited again');

-- ปิดร้าน → สั่งไม่ได้ (ร้านไม่รับสั่งล่วงหน้า)
select update_shop(:O, '{"isOpen":false,"tagline":"อบสดทุกวัน"}');
select pg_temp.ok((select not is_open and tagline = 'อบสดทุกวัน' and not preorder from stores where owner_id = :O), 'shop patched');
select pg_temp.fails(format('select cart_add(%L, %L, %L, %L, 1, %L)', :R, (select v from ids where k = 'store'), (select v from ids where k = 'p'), '[]', ''), 'ร้านปิดอยู่ตอนนี้');
select pg_temp.fails(format('select update_shop(%L, %L)', :R, '{"isOpen":true}'), 'ยังไม่มีร้าน');
select remove_product(:O, (select v from ids where k = 'p'));
select pg_temp.ok(not exists (select 1 from menu_items where id = (select v from ids where k = 'p')), 'product removed');

/* ---------- ลงขายในตลาด ---------- */
select pg_temp.fails(format('select create_listing(%L, %L, 100, %L, %L, %L, %L)', :X, 'หนังสือมือสอง', 'good', 'book', '', 'pp-library'), 'เปิดร้านได้เมื่อยืนยันบัตร');
select pg_temp.fails(format('select create_listing(%L, %L, 100, %L, %L, %L, %L)', :R, 'หนังสือมือสอง', 'good', 'book', '', 'pp-library'), 'เปิดร้านได้เมื่อยืนยันบัตร');
select pg_temp.fails(format('select create_listing(%L, %L, 3, %L, %L, %L, %L)', :O, 'หนังสือมือสอง', 'good', 'book', '', 'pp-library'), 'ราคาต้องอยู่ระหว่าง ฿5–5,000');
select pg_temp.fails(format('select create_listing(%L, %L, 100, %L, %L, %L, %L)', :O, 'หนังสือมือสอง', 'broken', 'book', '', 'pp-library'), 'เลือกสภาพสินค้า');
insert into ids values ('l', create_listing(:O, 'หนังสือแคลคูลัส 2', 150, 'good', 'book', 'มีโน้ตนิดหน่อย', 'pp-library'));
select pg_temp.ok((select seller_id = :O and status = 'available' and tone = 'orange' and not is_example and sold_count = 0
  from listings where id = (select v from ids where k = 'l')), 'listing created');

/* ---------- browser เรียกตรงไม่ได้ · ตะกร้าเห็นเฉพาะของตัวเอง ---------- */
select pg_temp.as_user(:R);
select pg_temp.fails($$select cart_add('44444444-0000-4000-8000-000000000001', 'st-padaeng', 'm-11', '[]', 1, '')$$, 'permission denied');
select pg_temp.fails($$select checkout_cart('44444444-0000-4000-8000-000000000001', null)$$, 'permission denied');
select pg_temp.fails($$update menu_items set price = 5$$, 'permission denied');
select pg_temp.ok((select count(*) = 1 and bool_and(user_id = '44444444-0000-4000-8000-000000000001') from carts), 'own cart only');
select pg_temp.as_db();

-- ตะกร้าเก็บรูปจริงของเมนู + เมนูอาหารที่มีคำว่า "น้ำ" ไม่ถูกจัดเป็นเครื่องดื่ม (migration 2200)
select pg_temp.ok((select art = 'noodle' from menu_items where name = 'ก๋วยเตี๋ยวหมูน้ำตก' limit 1), 'น้ำตก noodle is not a drink');
select cart_clear(:R);
select cart_add(:R, s.id, m.id, '[]', 1, '') from menu_items m join stores s on s.id = m.store_id
where m.photo is not null and m.option_groups = '[]'::jsonb and s.is_open and not m.sold_out and coalesce(m.stock, 1) > 0 limit 1;
select pg_temp.ok((select (lines->0->>'photo') is not null from carts where user_id = :R), 'cart line keeps photo');
select 'cart, shops, market: all assertions passed' as result;
