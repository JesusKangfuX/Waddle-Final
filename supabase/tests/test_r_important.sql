-- D-138 · บัคสำคัญรอบ R (R-02 R-03 R-11 R-12 R-30 R-34) · ทั้งไฟล์ rollback
\set ON_ERROR_STOP 1

begin;
select public.demo_reset();
-- R-02: ทดสอบไม่ขึ้นกับเวลา — ร้านตัวอย่างเปิดตามเวลาจริง (09:00–20:00) แล้ว
update stores set open_hours = '00:00–00:00 น.' where id = 'st-ploy-cookie';

create function pg_temp.ok(cond boolean, msg text) returns void language plpgsql as $$
begin
  if not coalesce(cond, false) then raise exception 'ASSERT FAILED: %', msg; end if;
end $$;
create function pg_temp.raises(q text, needle text) returns boolean language plpgsql as $$
begin
  execute q;
  return false;
exception when others then
  return position(needle in sqlerrm) > 0;
end $$;

-- ฟ้า = ...0001 · พลอย (เจ้าของร้านคุกกี้) = ...0005 · แอดมิน = ...0010 · ต้น = ...0003

/* ---------- R-12 แอดมินเห็นบัญชีที่ถูกระงับ ---------- */
select public.admin_set_suspended('00000000-0000-4000-8000-000000000010', '00000000-0000-4000-8000-000000000004', true, 'ทดสอบ');
select pg_temp.ok((select count(*) = 1 from public.admin_list_suspended('00000000-0000-4000-8000-000000000010') where user_id = '00000000-0000-4000-8000-000000000004'), 'R-12 admin sees suspended user');
select pg_temp.ok(pg_temp.raises($q$select * from public.admin_list_suspended('00000000-0000-4000-8000-000000000001')$q$, ''), 'R-12 non-admin cannot list');
select public.admin_set_suspended('00000000-0000-4000-8000-000000000010', '00000000-0000-4000-8000-000000000004', false, null);
select pg_temp.ok((select count(*) = 0 from public.admin_list_suspended('00000000-0000-4000-8000-000000000010') where user_id = '00000000-0000-4000-8000-000000000004'), 'R-12 unsuspend removes from list');

/* ---------- R-11 ออเดอร์ร้านนักศึกษาไม่จ่ายใน 15 นาที → ยกเลิก + คืนสต็อก ---------- */
update menu_items set stock = stock - 2 where id = 'm-ck2';
insert into tasks (id, kind, title, status, requester_id, ant_id, store_id, pickup_label, dropoff_label, items_total, fee)
values ('t-r11', 'food', 'บราวนี่หนึบ x2', 'awaiting_payment', '00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000005', 'st-ploy-cookie', 'ร้าน', 'หอ', 90, 0);
insert into task_items (task_id, position, name, qty, price, menu_item_id) values ('t-r11', 0, 'บราวนี่หนึบ', 2, 45, 'm-ck2');
insert into task_events (task_id, status, at) values ('t-r11', 'awaiting_payment', now() - interval '20 minutes');
create temp table r11_before as select stock from menu_items where id = 'm-ck2';
select public._sweep_expired();
select pg_temp.ok((select status = 'cancelled' from tasks where id = 't-r11'), 'R-11 unpaid shop order cancelled');
select pg_temp.ok((select m.stock = b.stock + 2 from menu_items m, r11_before b where m.id = 'm-ck2'), 'R-11 stock restored');
-- ยังไม่ถึง 15 นาที = ไม่แตะ
insert into tasks (id, kind, title, status, requester_id, ant_id, store_id, pickup_label, dropoff_label, items_total, fee)
values ('t-r11b', 'food', 'คุกกี้ x1', 'awaiting_payment', '00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000005', 'st-ploy-cookie', 'ร้าน', 'หอ', 59, 0);
insert into task_events (task_id, status, at) values ('t-r11b', 'awaiting_payment', now() - interval '5 minutes');
select public._sweep_expired();
select pg_temp.ok((select status = 'awaiting_payment' from tasks where id = 't-r11b'), 'R-11 fresh order untouched');

/* ---------- R-30 ส่งใบเสร็จแล้วถอนตัว → ล้างใบเสร็จ คืนงบเดิม ---------- */
insert into tasks (id, kind, title, status, requester_id, ant_id, pickup_label, dropoff_label, items_total, fee, receipt)
values ('t-r30', 'custom', 'ปริ้นสไลด์', 'in_progress', '00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000003', 'ร้านปริ้น', 'หอ', 40, 25,
        '{"photo":"x","amount":40,"budget":60,"refund":20}'::jsonb);
select public._runner_left('t-r30', 'ant', 'busy', null);
select pg_temp.ok((select status = 'open' and receipt is null and items_total = 60 and ant_id is null from tasks where id = 't-r30'), 'R-30 receipt cleared, budget restored');

/* ---------- R-34 ผู้ขายถอนตัวจากออเดอร์ตลาดนัดรับเอง → ยกเลิก ประกาศกลับมาขาย ---------- */
update listings set status = 'reserved' where id = 'l-1';
insert into tasks (id, kind, title, status, requester_id, ant_id, listing_id, pickup_label, dropoff_label, items_total, fee)
values ('t-r34', 'market', 'ของตลาด', 'awaiting_payment', '00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000003', 'l-1', 'หน้าหอสมุด', 'รับเองที่ หน้าหอสมุด', 180, 0);
select public.withdraw_job('00000000-0000-4000-8000-000000000003', 't-r34', 'busy', null);
select pg_temp.ok((select status = 'cancelled' and closed_reason like 'ผู้ขายยกเลิกออเดอร์%' from tasks where id = 't-r34'), 'R-34 seller withdraw cancels order');
select pg_temp.ok((select status = 'available' from listings where id = 'l-1'), 'R-34 listing back to available');

/* ---------- R-03 "ขายแล้ว" ไม่ยกเลิกออเดอร์ที่จ่ายแล้ว ---------- */
insert into tasks (id, kind, title, status, requester_id, ant_id, listing_id, pickup_label, dropoff_label, items_total, fee)
values ('t-r03p', 'market', 'ของตลาด', 'paid', '00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000003', 'l-1', 'หน้าหอสมุด', 'รับเองที่ หน้าหอสมุด', 180, 0);
select pg_temp.ok(pg_temp.raises($q$select public.set_listing_status('00000000-0000-4000-8000-000000000003', 'l-1', 'sold')$q$, 'มีผู้ซื้อจ่ายเงินแล้ว'), 'R-03 sold blocked while paid order');
select pg_temp.ok((select status = 'paid' from tasks where id = 't-r03p'), 'R-03 paid order kept');
-- ผู้ซื้อได้ของ → ประกาศปิดเอง
update tasks set status = 'released' where id = 't-r03p';
select pg_temp.ok((select status = 'sold' from listings where id = 'l-1'), 'R-03 release marks listing sold');
-- ออเดอร์ที่ยังไม่จ่าย → ยกเลิกเมื่อกดขายแล้ว
update listings set status = 'available' where id = 'l-3';
insert into tasks (id, kind, title, status, requester_id, listing_id, pickup_label, dropoff_label, items_total, fee)
values ('t-r03o', 'market', 'ของตลาด', 'open', '00000000-0000-4000-8000-000000000001', 'l-3', 'จุดนัด', 'หอ', 100, 20);
select public.set_listing_status('00000000-0000-4000-8000-000000000004', 'l-3', 'sold');
select pg_temp.ok((select status = 'cancelled' from tasks where id = 't-r03o'), 'R-03 unpaid order cancelled on sold');

/* ---------- R-02 เวลาเปิดร้าน ---------- */
select pg_temp.ok(public._valid_open_hours('09:00–20:00 น.') and public._valid_open_hours('18:00-02:00') and not public._valid_open_hours('9 โมงเช้า ถึง 2 ทุ่ม') and not public._valid_open_hours('25:00–26:00'), 'R-02 hours validator');
select pg_temp.ok(pg_temp.raises($q$select public.update_shop('00000000-0000-4000-8000-000000000005', '{"openHours":"9 โมงเช้า ถึง 2 ทุ่ม"}')$q$, 'ใส่เวลาแบบ'), 'R-02 update_shop rejects bad hours');
select public.update_shop('00000000-0000-4000-8000-000000000005', '{"openHours":"10:00–22:00 น."}');
select pg_temp.ok((select open_hours = '10:00–22:00 น.' from stores where id = 'st-ploy-cookie'), 'R-02 owner can edit hours');
select pg_temp.ok(position('สั่งล่วงหน้าได้ถึง 20:00 น.' in pg_get_functiondef('public.demo_reset()'::regprocedure)) = 0, 'R-02 demo store uses real hours');
-- "ถึง 20:00" แบบเก่า: หลัง 20:00 ปิด (ฐานเดิมอ่านไม่ออกแล้วถือว่าเปิด)
update stores set open_hours = 'สั่งล่วงหน้าได้ถึง 20:00 น.', is_open = true where id = 'st-ploy-cookie';
select pg_temp.ok((select public._store_open_now(st) = ((extract(hour from now() at time zone 'Asia/Bangkok') * 60 + extract(minute from now() at time zone 'Asia/Bangkok')) < 1200)
                   from stores st where id = 'st-ploy-cookie'), 'R-02 close-only hours parsed');

rollback;
\echo 'test_r_important: ok'
