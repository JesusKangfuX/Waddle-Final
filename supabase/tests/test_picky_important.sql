-- D-136 / P-01 · ดาวโปรไฟล์คิดจากรีวิวจริง (หลังจบงาน + บนโปรไฟล์) · ทั้งไฟล์ rollback
\set ON_ERROR_STOP 1

begin;
select public.demo_reset();

create function pg_temp.ok(cond boolean, msg text) returns void language plpgsql as $$
begin
  if not coalesce(cond, false) then raise exception 'ASSERT FAILED: %', msg; end if;
end $$;

create temp view expected as
  select p.id, p.rating, p.review_count, coalesce(s.avg_rating, 0) as want_rating, coalesce(s.n, 0) as want_n
  from profiles p
  left join (select to_id, round(avg(rating)::numeric, 1) as avg_rating, count(*)::int as n
             from (select to_id, rating from reviews union all select to_id, rating from profile_reviews) x group by to_id) s
    on s.to_id = p.id;

-- หลัง demo_reset ทุกคนดาวตรงกับรีวิวจริง (เดิมบัญชีตัวอย่างตั้งไว้ล่วงหน้า เช่น 4.8 จาก 99)
select pg_temp.ok((select bool_and(rating = want_rating and review_count = want_n) from expected), 'all ratings match real reviews after reset');
select pg_temp.ok((select review_count < 99 from profiles where id = '00000000-0000-4000-8000-000000000002'), 'seed fake count gone');

-- รีวิวบนโปรไฟล์ใหม่ → นับรวมทันที (trigger)
insert into profile_reviews (to_id, from_id, rating, comment, tags)
values ('00000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000003', 1, 'ทดสอบดาวต่ำ', '{}')
on conflict (to_id, from_id) do update set rating = 1;
select pg_temp.ok((select bool_and(rating = want_rating and review_count = want_n) from expected where id = '00000000-0000-4000-8000-000000000002'), 'profile review counted');

-- ลบรีวิว → คิดใหม่
delete from profile_reviews where to_id = '00000000-0000-4000-8000-000000000002' and from_id = '00000000-0000-4000-8000-000000000003';
select pg_temp.ok((select bool_and(rating = want_rating and review_count = want_n) from expected where id = '00000000-0000-4000-8000-000000000002'), 'deleted review recounted');

-- คนไม่มีรีวิว = 0 (หน้าจอแสดง "ใหม่")
select pg_temp.ok((select bool_and(rating = 0) from expected where want_n = 0), 'no reviews = 0');

-- submit_review ไม่ทับค่าที่รวมรีวิวโปรไฟล์ (ใช้ตัวคำนวณเดียวกัน)
select pg_temp.ok(position('_refresh_profile_rating(v_to)' in pg_get_functiondef('public.submit_review(uuid,text,integer,text)'::regprocedure)) > 0, 'submit_review uses shared refresh');

rollback;
\echo 'test_picky_important: ok'
