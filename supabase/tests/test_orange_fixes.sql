-- ทดสอบแก้สีส้มรอบ 2 (migration 20261212000400_orange_fixes.sql) · ทั้งไฟล์ rollback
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

select pg_temp.ok(_baht(1100) = '฿1,100' and _baht(54) = '฿54' and _baht(null) = '฿0', '_baht formats thousands');

-- ห้องคุยบริการ: ข้อความเปิดห้องเป็นกลาง
update gigs set owner_id = :TON where id = 'g-logo';
insert into ids values ('room', open_gig_thread(:FAH, 'g-logo', 'สวัสดีครับ อยากได้โลโก้'));
select pg_temp.ok(exists (select 1 from messages where thread_id = (select v from ids where k = 'room') and sender_id is null
  and text like '%แล้วผู้จ้างกดยอมรับหรือปฏิเสธ'), 'neutral room note');
select pg_temp.ok(not exists (select 1 from messages where text like '%คุณกดยอมรับหรือปฏิเสธได้'), 'old room note gone');

-- งานฟรีแลนซ์ราคาเต็ม ฿1,100 → แจ้งเตือน/แชทใช้คำฟรีแลนซ์ + จุลภาค
insert into ids values ('q', send_quote(:TON, (select v from ids where k = 'room'), '{"title":"โลโก้","scope":"ร่าง 2 แบบ","price":1100,"days":4,"revisions":1}'::jsonb));
insert into ids values ('ft', accept_quote(:FAH, (select v from ids where k = 'q')));
select pay_task(:FAH, (select v from ids where k = 'ft'));
select deliver_work(:TON, (select v from ids where k = 'ft'), 'ไฟล์ครบ', 'https://drive.example.com/logo');
select release_task(:FAH, (select v from ids where k = 'ft'));
select pg_temp.ok(exists (select 1 from notifications where user_id = :TON and body = 'ผู้จ้างอนุมัติงาน "โลโก้" · ฿1,100 เข้ากระเป๋า (DEMO)'), 'freelance payout notification wording');
select pg_temp.ok(exists (select 1 from messages where thread_id = (select v from ids where k = 'room') and text like 'ผู้จ้างกด “อนุมัติงาน” · ระบบโอน ฿1,100 ให้%'), 'freelance payout chat wording');

-- งานฝากยังใช้คำเดิม
insert into ids values ('t', create_task(:FAH, 'custom', 'ฝากซื้อน้ำ', '{"label":"ร้านน้ำ"}', '{"label":"ตึก 1"}', '[]', 20));
select accept_job(:TON, (select v from ids where k = 't'));
select pay_task(:FAH, (select v from ids where k = 't'));
select start_job(:TON, (select v from ids where k = 't'));
select deliver_job(:TON, (select v from ids where k = 't'));
select release_task(:FAH, (select v from ids where k = 't'));
select pg_temp.ok(exists (select 1 from notifications where user_id = :TON and body = 'คนฝากกดได้รับของ "ฝากซื้อน้ำ" · ฿20 เข้ากระเป๋า (DEMO)'), 'errand payout wording unchanged');

rollback;
