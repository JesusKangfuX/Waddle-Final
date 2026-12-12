-- ทดสอบแก้คณะ/ชั้นปีเอง (migration 20261212000500_profile_faculty.sql) · ทั้งไฟล์ rollback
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

-- คน มจธ.
select set_my_faculty(:TON, 'คณะวิศวกรรมศาสตร์', 2);
select pg_temp.ok((select faculty = 'คณะวิศวกรรมศาสตร์' and year = 2 from profiles where id = :TON), 'kmutt faculty + year');
select set_my_faculty(:TON, 'คณะวิทยาศาสตร์ (ป.โท)', null);
select pg_temp.ok((select faculty = 'คณะวิทยาศาสตร์ (ป.โท)' and year is null from profiles where id = :TON), 'grad level');
select pg_temp.fails(format('select set_my_faculty(%L, %L, %s)', :TON, 'คณะมั่ว', 1), 'เลือกคณะจากรายการ');
select pg_temp.fails(format('select set_my_faculty(%L, %L, %s)', :TON, 'คณะวิทยาศาสตร์ (ป.โท)', 1), 'ไม่ต้องระบุชั้นปี');
select pg_temp.fails(format('select set_my_faculty(%L, %L, %s)', :TON, 'คณะวิศวกรรมศาสตร์', 9), 'ชั้นปี 1–6');
-- บุคคลทั่วไป: คำนำหน้าคงเสมอ
insert into ids values ('ext', (select user_id::text from accounts where type <> 'kmutt' limit 1));
select set_my_faculty((select v::uuid from ids where k = 'ext'), 'คณะวิศวกรรมศาสตร์', 3);
select pg_temp.ok((select faculty = 'บุคคลทั่วไป · คณะวิศวกรรมศาสตร์' and year is null from profiles where id = (select v::uuid from ids where k = 'ext')), 'outsider keeps prefix');
select set_my_faculty((select v::uuid from ids where k = 'ext'), 'บุคคลทั่วไป · เจ้าของร้านกาแฟ');
select pg_temp.ok((select faculty = 'บุคคลทั่วไป · เจ้าของร้านกาแฟ' from profiles where id = (select v::uuid from ids where k = 'ext')), 'outsider note');
select set_my_faculty((select v::uuid from ids where k = 'ext'), '');
select pg_temp.ok((select faculty = 'บุคคลทั่วไป' from profiles where id = (select v::uuid from ids where k = 'ext')), 'outsider empty note');

rollback;
