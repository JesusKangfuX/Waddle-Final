-- ทดสอบ migration 8980: user_summary_view.phone เห็นเฉพาะคู่ผู้ฝาก↔มดของงานที่จ่ายแล้ว (ปุ่มโทรในแชท)
-- ต้องโหลด seed (t-1001 ฟ้า→ต้น in_progress) — รันผ่าน supabase/tests/run.sh · ทั้งไฟล์ rollback
\set ON_ERROR_STOP 1

begin;
select public.demo_reset();

create function pg_temp.ok(cond boolean, msg text) returns void language plpgsql as $$
begin
  if not coalesce(cond, false) then raise exception 'ASSERT FAILED: %', msg; end if;
end $$;
create function pg_temp.as_user(p uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', coalesce(p::text, ''), true);
  perform set_config('role', case when p is null then 'anon' else 'authenticated' end, true);
end $$;
create function pg_temp.phone_of(p uuid) returns text language sql as $$
  select phone from public.user_summary_view where id = p
$$;

\set FAH '''00000000-0000-4000-8000-000000000001'''
\set TON '''00000000-0000-4000-8000-000000000002'''
\set MAY '''00000000-0000-4000-8000-000000000003'''

-- 1) ฟ้า (ผู้ฝาก t-1001) เห็นเบอร์ต้น (มด) · ต้นเห็นเบอร์ฟ้า
select pg_temp.as_user(:FAH);
select pg_temp.ok(pg_temp.phone_of(:TON) like '08x-xxx-1123%', 'ผู้ฝากเห็นเบอร์มดของงานที่จ่ายแล้ว');
-- 2) ไม่มีงานที่จ่ายแล้วด้วยกัน → ไม่เห็น · เบอร์ตัวเองไม่อยู่ในวิวนี้
select pg_temp.ok(pg_temp.phone_of(:MAY) is null, 'ไม่ใช่คู่งาน → ไม่เห็นเบอร์');
select pg_temp.ok(pg_temp.phone_of(:FAH) is null, 'เบอร์ตัวเองไม่อยู่ในวิว (อ่านจาก accounts แทน)');
select pg_temp.ok((select count(*) from public.user_summary_view where phone is not null) between 1 and 6, 'เห็นเบอร์แค่คู่งานไม่กี่คน ไม่ใช่ทุกคน');
select pg_temp.as_user(:TON);
select pg_temp.ok(pg_temp.phone_of(:FAH) like '08x-xxx-2468%', 'มดเห็นเบอร์ผู้ฝากของงานที่จ่ายแล้ว');
-- 3) คนนอกที่ไม่ได้ล็อกอิน: อ่านวิวได้ แต่ไม่มีเบอร์ใครเลย
select pg_temp.as_user(null);
select pg_temp.ok((select count(*) from public.user_summary_view) > 0, 'anon ยังอ่านโปรไฟล์ได้');
select pg_temp.ok((select count(*) from public.user_summary_view where phone is not null) = 0, 'anon ไม่เห็นเบอร์ใคร');
-- 4) งานจบแล้ว (released) → เบอร์หายไป
reset role;
update public.tasks set status = 'released' where id in ('t-1001', 't-1009');  -- seed v2 มีงานจ่ายแล้วของคู่นี้ 2 งาน
select pg_temp.as_user(:FAH);
select pg_temp.ok(pg_temp.phone_of(:TON) is null, 'งานจบแล้วไม่เห็นเบอร์อีกฝ่าย');
reset role;

select 'counterpart phone: all assertions passed' as result;
rollback;
