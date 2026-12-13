-- ทดสอบกระเป๋า Waddle + ถอนรายได้ (migration 20261210002100) · ทั้งไฟล์ rollback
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
create function pg_temp.as_user(p uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', p::text, true);
  perform set_config('role', 'authenticated', true);
end $$;
create function pg_temp.as_db() returns void language plpgsql as $$
begin
  perform set_config('role', 'postgres', true);
  perform set_config('request.jwt.claim.sub', '', true);
end $$;

\set FAH '''00000000-0000-4000-8000-000000000001'''
\set TON '''00000000-0000-4000-8000-000000000002'''

/* ---------- 1. ยอดเริ่มต้นจากข้อมูลเดโม ---------- */
select pg_temp.ok(_credit_balance(:FAH) = 250, 'seed balance 250');
-- P-07: งานตัวอย่างที่จ่ายแล้วมีรายการจ่ายในประวัติ · ยอดเติมตั้งต้น = ฿250 + ที่จ่ายไป
select pg_temp.ok((select count(*) > 0 from credit_entries where user_id = :FAH and id like 'cr-seed-t-%' and amount < 0), 'seeded payment history');
select pg_temp.ok((select bool_and(t.paid_with = 'credit' and c.amount = -(t.total - coalesce(t.coupon_amount, 0)))
                   from credit_entries c join tasks t on t.id = c.task_id where c.id like 'cr-seed-t-%'), 'seeded payments match task totals');
select pg_temp.ok((select amount = 250 - (select sum(amount) from credit_entries where id like 'cr-seed-t-%') from credit_entries where id = 'cr-seed'), 'seed top-up covers payments');
select pg_temp.ok((select count(*) = 0 from credit_entries c join tasks t on t.id = c.task_id
                   where c.id like 'cr-seed-t-%' and t.status in ('cancelled', 'expired', 'open', 'awaiting_payment')), 'no payment rows for unpaid tasks');
select pg_temp.ok((select at < (select min(at) from credit_entries where id like 'cr-seed-t-%') from credit_entries where id = 'cr-seed'), 'top-up before payments');
select public.demo_reset();
select pg_temp.ok(_credit_balance(:FAH) = 250 and (select count(*) from credit_entries where id like 'cr-seed-t-%') > 0, 'reset again keeps 250');

/* ---------- 2. เติมเงิน ---------- */
select pg_temp.fails($$select top_up('00000000-0000-4000-8000-000000000001', 10, 'K PLUS')$$, '฿20–5,000');
select pg_temp.fails($$select top_up('00000000-0000-4000-8000-000000000001', 5001, 'K PLUS')$$, '฿20–5,000');
select pg_temp.fails($$select top_up('00000000-0000-4000-8000-000000000001', 100, '  ')$$, 'ช่องทาง');
select pg_temp.ok(top_up(:FAH, 100, 'SCB EASY') = 350, 'top up returns new balance');
select pg_temp.ok((select bank = 'SCB EASY' and amount = 100 from credit_entries where user_id = :FAH and label like 'เติมเงินผ่าน SCB EASY%'), 'top up logged');

/* ---------- 3. จ่ายงานจากกระเป๋า ---------- */
-- ยอดไม่พอ → ไม่ตัดเงิน งานยังรอจ่าย
insert into credit_entries (id, user_id, label, amount) values ('cr-drain', :FAH, 'test drain', -300);
select pg_temp.fails($$select pay_task('00000000-0000-4000-8000-000000000001', 't-1008', 'credit')$$, 'ไม่พอ');
select pg_temp.ok((select status = 'awaiting_payment' from tasks where id = 't-1008'), 'not paid when short');
delete from credit_entries where id = 'cr-drain';
select pg_temp.fails($$select pay_task('00000000-0000-4000-8000-000000000001', 't-1008', 'bitcoin')$$, 'ช่องทางชำระ');
select pay_task(:FAH, 't-1008', 'credit');
select pg_temp.ok((select status = 'paid' and paid_with = 'credit' from tasks where id = 't-1008'), 'paid with credit');
select pg_temp.ok(_credit_balance(:FAH) = 260, 'balance 350 - 90');
select pg_temp.ok((select amount = -90 from credit_entries where user_id = :FAH and amount < 0 and task_id = 't-1008'), 'payment entry');
select pg_temp.ok((select kind = 'hold' from wallet_entries where task_id = 't-1008'), 'escrow hold');

/* ---------- 4. คนรับงานยกเลิกให้งานที่จ่ายจากกระเป๋า → คืนเข้ากระเป๋า (frontend2: คนฝากยกเลิกเองไม่ได้หลังจ่าย) ---------- */
select pg_temp.fails($$select cancel_task('00000000-0000-4000-8000-000000000001', 't-1008')$$, 'ยกเลิกเองไม่ได้');
select runner_cancel_job((select ant_id from tasks where id = 't-1008'), 't-1008');
select pg_temp.ok(_credit_balance(:FAH) = 350, 'refunded to credit');
select pg_temp.ok((select count(*) = 1 from credit_entries where task_id = 't-1008' and amount = 90 and label like 'คืนเงิน%'), 'one refund entry');

-- จ่ายแบบจำลอง (ค่าเริ่มต้น) ไม่แตะกระเป๋า และคืนเงินก็ไม่เข้ากระเป๋า
update tasks set status = 'awaiting_payment', expires_at = null where id = 't-1008';
delete from wallet_entries where task_id = 't-1008';
update tasks set ant_id = '00000000-0000-4000-8000-000000000004' where id = 't-1008';
select pay_task(:FAH, 't-1008');
select pg_temp.ok((select paid_with = 'demo' from tasks where id = 't-1008') and _credit_balance(:FAH) = 350, 'demo pay leaves credit');
select runner_cancel_job((select ant_id from tasks where id = 't-1008'), 't-1008');
select pg_temp.ok(_credit_balance(:FAH) = 350, 'demo refund not credited');

/* ---------- 5. ถอนรายได้ ---------- */
-- ฟ้ามีรายได้ที่โอนแล้ว ฿62 ในข้อมูลเดโม (frontend2)
select pg_temp.ok((select sum(amount) = 62 from wallet_entries where user_id = :FAH and kind = 'release'), 'seed released income 62');
select pg_temp.fails($$select withdraw_earnings('00000000-0000-4000-8000-000000000001', 'rider', 10, 'K PLUS')$$, 'ขั้นต่ำ');
select pg_temp.fails($$select withdraw_earnings('00000000-0000-4000-8000-000000000001', 'rider', 70, 'K PLUS')$$, 'ไม่พอ');
select pg_temp.fails($$select withdraw_earnings('00000000-0000-4000-8000-000000000001', 'shop', 20, 'K PLUS')$$, 'Host');
select pg_temp.fails($$select withdraw_earnings('00000000-0000-4000-8000-000000000001', 'boss', 20, 'K PLUS')$$, 'ประเภท');
select pg_temp.ok((select (withdraw_earnings(:FAH, 'rider', 20, 'K PLUS ••1234')->>'amount')::int = 20), 'withdraw 20');
-- ถอนเข้ากระเป๋า Waddle (frontend2) → เงินเข้ากระเป๋าทันที
select pg_temp.ok(_credit_balance(:FAH) = 350, 'credit before');
select withdraw_earnings(:FAH, 'rider', 20, 'WADDLE_WALLET');
select pg_temp.ok(_credit_balance(:FAH) = 370, 'withdraw to Waddle wallet');
select pg_temp.fails($$select withdraw_earnings('00000000-0000-4000-8000-000000000001', 'rider', 30, 'K PLUS')$$, 'ไม่พอ');
select pg_temp.ok((select count(*) = 2 from payouts where user_id = :FAH), 'payout logged');

/* ---------- 6. สิทธิ์อ่าน ---------- */
select pg_temp.as_user(:FAH);
select pg_temp.ok((select count(*) > 0 from credit_entries) and (select bool_and(user_id = :FAH) from credit_entries), 'fah sees own credit');
select pg_temp.ok((select count(*) = 2 from payouts), 'fah sees own payouts');
select pg_temp.fails($$insert into credit_entries (user_id, label, amount) values ('00000000-0000-4000-8000-000000000001', 'free money', 9999)$$, 'permission denied');
select pg_temp.as_user(:TON);
select pg_temp.ok((select count(*) = 0 from credit_entries where user_id = :FAH), 'others cannot see fah credit');
select pg_temp.ok((select count(*) = 0 from payouts), 'others cannot see fah payouts');
select pg_temp.as_db();
select pg_temp.fails('set local role anon; select count(*) from credit_entries', 'permission denied');
reset role;
select pg_temp.fails('set local role authenticated; select top_up(''00000000-0000-4000-8000-000000000001'', 100, ''x'')', 'permission denied');
reset role;

rollback;
