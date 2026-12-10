-- ทดสอบคูปองส่วนลด (migration 20261210002500 · D-120) · ทั้งไฟล์ rollback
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
-- คูปองตามโค้ดจากผลของ list_vouchers
create function pg_temp.v(p_list jsonb, p_code text) returns jsonb language sql as $$
  select e from jsonb_array_elements(p_list) e where e->>'code' = p_code
$$;

\set FAH '''00000000-0000-4000-8000-000000000001'''
\set TON '''00000000-0000-4000-8000-000000000002'''

/* ---------- 1. รายการคูปอง (ไม่ระบุงาน) ---------- */
create temp table l1 as select list_vouchers(:FAH) as j;
select pg_temp.ok((select pg_temp.v(j, 'WELCOME20')->>'state' = 'ready' from l1), 'welcome claimed → ready');
select pg_temp.ok((select pg_temp.v(j, 'FOOD15')->>'state' = 'claimable' from l1), 'food15 claimable');
select pg_temp.ok((select pg_temp.v(j, 'EXAMWEEK')->>'state' = 'upcoming' from l1), 'examweek upcoming');
select pg_temp.ok((select pg_temp.v(j, 'LOYKRATHONG')->>'state' = 'expired' from l1), 'claimed expired still listed');
select pg_temp.ok((select pg_temp.v(j, 'KMUTT50') is null from l1), 'unlisted code hidden');
select pg_temp.ok((select j->0->>'state' = 'ready' from l1), 'ready first');
select pg_temp.ok((select pg_temp.v(j, 'FOOD15')->>'remaining' = '200' and pg_temp.v(j, 'WELCOME20')->'discount' is null from l1), 'remaining, no task fields');
-- คนอื่นยังไม่ได้เก็บ WELCOME20
select pg_temp.ok(pg_temp.v(list_vouchers(:TON), 'WELCOME20')->>'state' = 'claimable', 'per-user claim');

/* ---------- 2. รายการคูปองสำหรับงานที่รอจ่าย (t-1008 อาหาร ฿90) ---------- */
create temp table l2 as select list_vouchers(:FAH, 't-1008') as j;
select pg_temp.ok((select (pg_temp.v(j, 'WELCOME20')->>'discount')::int = 20 and (pg_temp.v(j, 'WELCOME20')->>'usable')::boolean from l2), 'welcome 20 off');
select pg_temp.ok((select (pg_temp.v(j, 'FOOD15')->>'discount')::int = 13 from l2), 'food15 = floor(90*15%)');
select pg_temp.ok((select pg_temp.v(j, 'HIRE100')->>'reason' like '%จ้างฟรีแลนซ์%' and not (pg_temp.v(j, 'HIRE100')->>'usable')::boolean from l2), 'kind mismatch reason');
select pg_temp.ok((select pg_temp.v(j, 'LOYKRATHONG') is null from l2), 'expired hidden at checkout');
select pg_temp.ok((select pg_temp.v(j, 'EXAMWEEK')->>'reason' like 'คูปองนี้ใช้ได้ตั้งแต่%' from l2), 'upcoming reason');
select pg_temp.fails($$select list_vouchers('00000000-0000-4000-8000-000000000002', 't-1008')$$, 'ไม่พบรายการ');

/* ---------- 3. เก็บคูปอง ---------- */
select pg_temp.ok(claim_voucher(:FAH, ' kmutt 50 ')->>'state' = 'ready', 'claim by code (spaces, lowercase)');
select pg_temp.ok(claim_voucher(:FAH, 'KMUTT50')->>'claimed' = 'true', 'claim twice is fine');
select pg_temp.ok((select count(*) = 1 from user_vouchers where user_id = :FAH and voucher_id = 'vc-kmutt'), 'one claim row');
select pg_temp.ok(pg_temp.v(list_vouchers(:FAH), 'KMUTT50') is not null, 'claimed unlisted now shows');
select pg_temp.fails($$select claim_voucher('00000000-0000-4000-8000-000000000001', 'NOPE')$$, 'ไม่พบโค้ด NOPE');
select pg_temp.fails($$select claim_voucher('00000000-0000-4000-8000-000000000001', '  ')$$, 'กรอกโค้ด');
select pg_temp.fails($$select claim_voucher('00000000-0000-4000-8000-000000000002', 'LOYKRATHONG')$$, 'หมดอายุ');

/* ---------- 4. คำนวณก่อนจ่าย ---------- */
select pg_temp.fails($$select quote_voucher('00000000-0000-4000-8000-000000000001', 't-1008', 'KMUTT50')$$, 'ยอดขั้นต่ำ ฿150 (ยอดนี้ ฿90)');
select pg_temp.ok((select (q->>'discount')::int = 13 and (q->>'payable')::int = 77 and (q->>'total')::int = 90
  from (select quote_voucher(:FAH, 't-1008', 'food15') q) x), 'quote food15');
select pg_temp.fails($$select quote_voucher('00000000-0000-4000-8000-000000000002', 't-1008', 'FOOD15')$$, 'ไม่พบรายการ');
select pg_temp.fails($$select quote_voucher('00000000-0000-4000-8000-000000000001', 't-1009', 'FOOD15')$$, 'ตอนชำระเงิน');

/* ---------- 5. จ่ายจากกระเป๋าพร้อมคูปอง ---------- */
select pg_temp.fails($$select pay_task('00000000-0000-4000-8000-000000000001', 't-1008', 'credit', 'KMUTT50')$$, 'ยอดขั้นต่ำ');
select pg_temp.ok((select status = 'awaiting_payment' and voucher_id is null from tasks where id = 't-1008'), 'failed voucher → nothing changed');
select pay_task(:FAH, 't-1008', 'credit', 'food15');
select pg_temp.ok(_credit_balance(:FAH) = 250 - 77, 'charged total - discount');
select pg_temp.ok((select status = 'paid' and voucher_code = 'FOOD15' and voucher_discount = 13 and payable = 77 and total = 90 from tasks where id = 't-1008'), 'task voucher fields');
select pg_temp.ok((select amount = 90 and kind = 'hold' from wallet_entries where task_id = 't-1008'), 'runner still holds full total');
select pg_temp.ok((select count(*) = 1 from voucher_redemptions where task_id = 't-1008' and status = 'used' and discount = 13), 'redemption');
select pg_temp.ok((select label like '%คูปอง FOOD15 ลด ฿13%' from credit_entries where task_id = 't-1008' and amount = -77), 'credit label');
select pg_temp.ok((select voucher_code = 'FOOD15' and voucher_discount = 13 and payable = 77 and voucher_title = 'สั่งอาหารลด 15%' from task_view where id = 't-1008'), 'task_view exposes voucher');
select pg_temp.ok((pg_temp.v(list_vouchers(:FAH), 'FOOD15')->>'usedCount')::int = 1, 'used count');

/* ---------- 6. ยกเลิกก่อนเริ่มงาน → คืนเงินเท่าที่จ่าย + คืนสิทธิ์คูปอง ---------- */
select cancel_task(:FAH, 't-1008');
select pg_temp.ok(_credit_balance(:FAH) = 250, 'refunded exactly what was paid');
select pg_temp.ok((select status = 'returned' and returned_at is not null from voucher_redemptions where task_id = 't-1008'), 'voucher returned');
select pg_temp.ok((select voucher_id is null and voucher_discount = 0 and payable = total from tasks where id = 't-1008'), 'task voucher cleared');
select pg_temp.ok((pg_temp.v(list_vouchers(:FAH), 'FOOD15')->>'usedCount')::int = 0, 'use given back');
select pg_temp.ok((select body like '฿77 %' from notifications where user_id = :FAH and title = 'คืนเงินแล้ว (DEMO)' order by at desc limit 1), 'refund notice shows paid amount');

/* ---------- 7. จ่ายแบบจำลองพร้อมคูปอง + สิทธิ์ต่อคน ---------- */
update tasks set status = 'awaiting_payment', expires_at = null where id = 't-1008';
delete from wallet_entries where task_id = 't-1008';
select pay_task(:FAH, 't-1008', 'demo', 'WELCOME20');
select pg_temp.ok((select paid_with = 'demo' and voucher_discount = 20 and payable = 70 from tasks where id = 't-1008') and _credit_balance(:FAH) = 250, 'demo + voucher');
select pg_temp.ok(pg_temp.v(list_vouchers(:FAH), 'WELCOME20')->>'state' = 'used', 'welcome used up');
-- งานที่สอง (t-1009) ทำให้รอจ่าย
update tasks set status = 'awaiting_payment' where id = 't-1009';
delete from wallet_entries where task_id = 't-1009';
select pg_temp.fails($$select pay_task('00000000-0000-4000-8000-000000000001', 't-1009', 'demo', 'WELCOME20')$$, 'ครบสิทธิ์');
-- จำนวนรวมทุกคน
update vouchers set per_user_limit = 5, total_limit = 1 where code = 'WELCOME20';
select pg_temp.fails($$select quote_voucher('00000000-0000-4000-8000-000000000001', 't-1009', 'WELCOME20')$$, 'ครบจำนวน');
select pg_temp.ok(pg_temp.v(list_vouchers(:TON), 'WELCOME20') is null, 'sold out hidden from others');
update vouchers set total_limit = null, per_user_limit = 1 where code = 'WELCOME20';
-- ประเภทงาน
select pg_temp.fails($$select pay_task('00000000-0000-4000-8000-000000000001', 't-1009', 'demo', 'FOOD15')$$, 'สั่งอาหาร เท่านั้น');
-- คูปองยังไม่เริ่ม / ปิดใช้
select pg_temp.fails($$select pay_task('00000000-0000-4000-8000-000000000001', 't-1009', 'demo', 'EXAMWEEK')$$, 'ใช้ได้ตั้งแต่');
update vouchers set active = false where code = 'KMUTT50';
select pg_temp.fails($$select pay_task('00000000-0000-4000-8000-000000000001', 't-1009', 'demo', 'KMUTT50')$$, 'ไม่พบโค้ด');
select pg_temp.ok(pg_temp.v(list_vouchers(:FAH), 'KMUTT50')->>'state' = 'expired', 'inactive shows as expired');
update vouchers set active = true where code = 'KMUTT50';
-- ไม่ส่งคูปอง = จ่ายเต็มเหมือนเดิม
select pay_task(:FAH, 't-1009');
select pg_temp.ok((select voucher_id is null and payable = total from tasks where id = 't-1009'), 'no voucher full price');

/* ---------- 8. คืนบางส่วน (โอนไปบางงวดแล้ว) → คืน ยอดที่เหลือ − ส่วนลด · คูปองถือว่าใช้แล้ว ---------- */
select cancel_task(:FAH, 't-1008');
update tasks set status = 'awaiting_payment', expires_at = null where id = 't-1008';
delete from wallet_entries where task_id = 't-1008';
select pay_task(:FAH, 't-1008', 'credit', 'FOOD15');
select pg_temp.ok(_credit_balance(:FAH) = 250 - 77, 'paid again with food15');
update wallet_entries set amount = 50 where task_id = 't-1008' and kind = 'hold';
select cancel_task(:FAH, 't-1008');
select pg_temp.ok(_credit_balance(:FAH) = 250 - 77 + (50 - 13), 'partial refund minus discount');
select pg_temp.ok((select count(*) = 1 from voucher_redemptions where task_id = 't-1008' and voucher_id = 'vc-food15' and status = 'used'), 'voucher stays used');

/* ---------- 9. ข้อความในแชทบอกคนรับงานว่าได้เต็มจำนวน (t-1001 มีห้องแชท) ---------- */
update tasks set status = 'awaiting_payment' where id = 't-1001';
delete from wallet_entries where task_id = 't-1001';
update vouchers set min_spend = 0 where code = 'KMUTT50';
select pay_task(:FAH, 't-1001', 'demo', 'KMUTT50');
select pg_temp.ok((select m.text like 'คนฝากชำระ ฿' || t.payable || ' (DEMO) แล้ว · ใช้คูปองลด ฿' || t.voucher_discount || '%เงินพักกลาง ฿' || t.total || '%'
  from messages m join tasks t on t.thread_id = m.thread_id where t.id = 't-1001' order by m.at desc limit 1), 'runner told they get full amount');

/* ---------- 10. สิทธิ์ ---------- */
select pg_temp.ok(not has_function_privilege('authenticated', 'public.list_vouchers(uuid, text)', 'execute'), 'list not for authenticated');
select pg_temp.ok(not has_function_privilege('authenticated', 'public.claim_voucher(uuid, text)', 'execute'), 'claim not for authenticated');
select pg_temp.ok(not has_function_privilege('authenticated', 'public.pay_task(uuid, text, text, text)', 'execute'), 'pay not for authenticated');
select pg_temp.ok(has_function_privilege('service_role', 'public.quote_voucher(uuid, text, text)', 'execute'), 'quote for service_role');
select pg_temp.ok(not has_table_privilege('authenticated', 'public.vouchers', 'select'), 'vouchers table closed');
select pg_temp.ok(not exists (select 1 from pg_proc where proname = 'pay_task' and pronargs = 3), 'old 3-arg pay_task dropped');

rollback;
