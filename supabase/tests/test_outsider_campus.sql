-- D-133 · บุคคลทั่วไปใช้บริการในมอได้ (migration 20261213002000_outsider_campus.sql) · ทั้งไฟล์ rollback
\set ON_ERROR_STOP 1

begin;
select public.demo_reset();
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
create function pg_temp.plain_item(p_store text) returns text language sql as $$
  select m.id from menu_items m where m.store_id = p_store and not m.sold_out and coalesce(m.stock, 1) > 0
    and not exists (select 1 from jsonb_array_elements(m.option_groups) g where coalesce((g->>'required')::boolean, false))
  order by m.seed_order limit 1
$$;

\set TON '''00000000-0000-4000-8000-000000000002'''
\set X9 '''00000000-0000-4000-8000-000000000019'''
create temp table ids (k text primary key, v text);

select pg_temp.ok((select type = 'external' from accounts where user_id = :X9), 'x9 is an outsider account');
select pg_temp.ok(can_request(:X9) and not can_run(:X9) and not can_sell(:X9), 'outsider: request yes, run/sell no');

/* ---------- ฝากงานในมอ ---------- */
insert into ids values ('t', create_task(:X9, 'custom', 'ฝากซื้อน้ำ', '{"label":"หอ"}', '{"label":"หอ"}', '[]', 20));
select pg_temp.ok((select requester_id = :X9 and status = 'open' from tasks where id = (select v from ids where k = 't')), 'outsider posts campus errand');
select accept_job(:TON, (select v from ids where k = 't'));
select pg_temp.ok((select ant_id = :TON and status = 'awaiting_payment' from tasks where id = (select v from ids where k = 't')), 'KMUTT runner takes outsider errand');
select pay_task(:X9, (select v from ids where k = 't'));
select pg_temp.ok((select status = 'paid' from tasks where id = (select v from ids where k = 't')), 'outsider pays errand');

/* ---------- ขอยืมของ ---------- */
insert into ids values ('rq', create_request(:X9, 'borrow', 'ขอยืมเครื่องคิดเลข', 'ใช้สอบบ่ายนี้', '{"label":"หอสมุด"}', 'today', 60));
select pg_temp.ok(exists(select 1 from service_requests where id = (select v from ids where k = 'rq') and requester_id = :X9), 'outsider posts borrow request');

/* ---------- สั่งอาหาร ---------- */
select cart_add(:X9, 'mh-female-dorm-01', pg_temp.plain_item('mh-female-dorm-01'), '[]', 1, '');
insert into ids values ('food', checkout_cart(:X9, null, 20));
select pg_temp.ok((select requester_id = :X9 and kind = 'food' from tasks where id = (select v from ids where k = 'food')), 'outsider orders canteen food');

/* ---------- ซื้อของตลาดนักศึกษา ---------- */
insert into ids values ('l', (select id from listings where status = 'available' and seller_id <> :X9 order by id limit 1));
select cart_add_listing(:X9, (select v from ids where k = 'l'), true);
insert into ids values ('mk', checkout_cart(:X9, null, 20));
select pg_temp.ok((select requester_id = :X9 and listing_id = (select v from ids where k = 'l') from tasks where id = (select v from ids where k = 'mk')), 'outsider buys from student market');

/* ---------- กิจกรรม · ของหาย ---------- */
insert into ids values ('act', create_activity(:X9, 'วิ่งเช้า', 'exercise', now() + interval '1 day', 'โรงยิม', 4, 'วิ่งเบา ๆ'));
select pg_temp.ok(exists(select 1 from activities where id = (select v from ids where k = 'act')), 'outsider creates activity');
insert into ids values ('lf', create_lost_found(:X9, 'lost', 'กุญแจห่าน', 'หายแถวโรงยิม', 'โรงยิม', false, 'key'));
select pg_temp.ok(exists(select 1 from lost_found where id = (select v from ids where k = 'lf')), 'outsider posts lost item');

/* ---------- ยังเฉพาะคน มจธ.: ลงขาย · เปิดร้าน · รับงาน ---------- */
select pg_temp.fails(format('select create_listing(%L, %L, 100, %L, %L, %L, %L)', :X9, 'หนังสือมือสอง', 'good', 'book', '', 'pp-library'), 'มจธ.');
select pg_temp.fails(format('select create_shop(%L, %L, %L, %L, %L, %L, false, false, %L, null)', :X9, 'ร้านคนนอก', '', 'snack', 'pickup', 'pp-gym', ''), 'มจธ.');
insert into ids values ('ft', create_task(:TON, 'custom', 'ฝากซื้อขนม', '{"label":"หอ"}', '{"label":"หอ"}', '[]', 20));
select pg_temp.fails(format('select accept_job(%L, %L)', :X9, (select v from ids where k = 'ft')), 'มจธ.');

/* ---------- ไม่เหลือ _campus_only ในฟังก์ชันที่เปิดแล้ว ---------- */
select pg_temp.ok(not exists (
  select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace and n.nspname = 'public'
  where p.proname in ('create_task', 'checkout_cart', 'create_request', 'create_activity', 'create_lost_found')
    and position('_campus_only(' in pg_get_functiondef(p.oid)) > 0), 'no campus-only gate left');

rollback;
