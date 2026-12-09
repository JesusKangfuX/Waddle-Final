-- ทดสอบฟรีแลนซ์บนฐานจริง (migration 20261210000900 เป็นต้นไป) · ทั้งไฟล์ rollback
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

/* ---------- 1. ดูบริการฟรีแลนซ์ ---------- */
select pg_temp.ok((select count(*) >= 18 from gigs), 'seed gigs loaded');
select pg_temp.ok((select owner_id is not null and min_price > 0 and jsonb_array_length(portfolio) > 0 from gigs where id = 'g-web-shop'), 'g-web-shop complete');
select pg_temp.ok((select bool_and(r ? 'fromId' and (r->>'fromId') ~ '^[0-9a-f-]{36}$') from gigs, jsonb_array_elements(reviews) r), 'review authors are uuids');
select pg_temp.ok((select (portfolio->0->>'photo') like '/freelance/%' from gigs where id = 'g-web-shop'), 'portfolio photo path');

-- คนที่ยังไม่ล็อกอินดูได้ · เขียนตรงไม่ได้
set local role anon;
select pg_temp.ok((select count(*) >= 18 from gigs), 'anon can read gigs');
select pg_temp.fails($$insert into gigs (owner_id, category, title, min_price) values ('00000000-0000-4000-8000-000000000001', 'web', 'x', 100)$$, 'permission denied');
reset role;
select set_config('request.jwt.claim.sub', :FAH, true);
set local role authenticated;
select pg_temp.ok((select count(*) >= 18 from gigs), 'user can read gigs');
select pg_temp.fails($$update gigs set min_price = 1 where id = 'g-web-shop'$$, 'permission denied');
reset role;

select 'freelance: all assertions passed' as result;
rollback;
