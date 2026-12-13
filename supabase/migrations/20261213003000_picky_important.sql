-- D-136 · แก้บัคสำคัญจากการทดสอบแบบผู้ใช้จุกจิก 13 ธ.ค. (P-01 ดาวโปรไฟล์ · P-07 ประวัติจ่ายเงินเดโม)
-- (P-02 ถึง P-06 แก้ฝั่งหน้าเว็บอย่างเดียว)
-- รันซ้ำได้ · ถ้า patch หาจุดแก้ไม่เจอ ไฟล์นี้จะหยุดทั้งไฟล์ (ไม่แก้ครึ่ง ๆ กลาง ๆ)

create or replace function pg_temp.patch(p_fn text, p_old text, p_new text) returns void language plpgsql as $$
declare
  d text := replace(pg_get_functiondef(p_fn::regprocedure), E'\r', '');
  o text := replace(p_old, E'\r', '');
  n text := replace(p_new, E'\r', '');
begin
  if position(n in d) > 0 then return; end if;
  if position(o in d) = 0 then raise exception 'patch %: ไม่พบจุดที่จะแก้', p_fn; end if;
  execute replace(d, o, n);
end $$;

/* ================================================================== */
/* P-01 · ดาวโปรไฟล์ไม่ตรงกันแต่ละหน้า                                    */
/* เดิม profiles.rating/review_count ของบัญชีตัวอย่างตั้งไว้ล่วงหน้า (เช่น 4.8 จาก 99 รีวิว)  */
/* แต่แท็บรีวิวแสดงรีวิวจริง (หลังจบงาน + ชมบนโปรไฟล์) → คิดจากรีวิวจริงชุดเดียวกันทุกที่ */
/* ================================================================== */
create or replace function public._refresh_profile_rating(p_user uuid)
returns void language sql security definer set search_path = public as $$
  update profiles p set
    rating = coalesce(s.avg_rating, 0),
    review_count = s.n
  from (
    select round(avg(x.rating)::numeric, 1) as avg_rating, count(*)::integer as n
    from (select rating from reviews where to_id = p_user
          union all
          select rating from profile_reviews where to_id = p_user) x
  ) s
  where p.id = p_user;
$$;

create or replace function public._refresh_all_profile_ratings()
returns void language sql security definer set search_path = public as $$
  update profiles p set
    rating = coalesce(s.avg_rating, 0),
    review_count = coalesce(s.n, 0)
  from profiles p2
  left join (
    select to_id, round(avg(rating)::numeric, 1) as avg_rating, count(*)::integer as n
    from (select to_id, rating from reviews union all select to_id, rating from profile_reviews) x
    group by to_id
  ) s on s.to_id = p2.id
  where p.id = p2.id
    and (p.rating is distinct from coalesce(s.avg_rating, 0) or p.review_count is distinct from coalesce(s.n, 0));
$$;

-- รีวิวเพิ่ม/แก้/ลบ (ทั้งสองตาราง) → คำนวณดาวของคนที่ถูกรีวิวใหม่
create or replace function public._review_refresh_rating()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    perform _refresh_profile_rating(new.to_id);
  elsif tg_op = 'UPDATE' then
    perform _refresh_profile_rating(new.to_id);
    if old.to_id is distinct from new.to_id then perform _refresh_profile_rating(old.to_id); end if;
  else
    perform _refresh_profile_rating(old.to_id);
  end if;
  return null;
end $$;

drop trigger if exists reviews_refresh_rating on public.reviews;
create trigger reviews_refresh_rating after insert or update or delete on public.reviews
  for each row execute function public._review_refresh_rating();
drop trigger if exists profile_reviews_refresh_rating on public.profile_reviews;
create trigger profile_reviews_refresh_rating after insert or update or delete on public.profile_reviews
  for each row execute function public._review_refresh_rating();

-- submit_review เดิมคิดดาวจากตาราง reviews อย่างเดียว (ทับค่าที่ trigger คิดรวมรีวิวโปรไฟล์) → ใช้ตัวคำนวณเดียวกัน
select pg_temp.patch('public.submit_review(uuid,text,integer,text)',
  $o$  update profiles p set
    rating = coalesce((select round(avg(r.rating)::numeric, 1) from reviews r where r.to_id = v_to), p.rating),
    review_count = (select count(*) from reviews r where r.to_id = v_to)
  where p.id = v_to;$o$,
  $n$  perform _refresh_profile_rating(v_to); -- P-01: รีวิวหลังจบงาน + รีวิวบนโปรไฟล์$n$);

revoke all on function public._refresh_profile_rating(uuid), public._refresh_all_profile_ratings(), public._review_refresh_rating()
  from public, anon, authenticated;

-- ซ่อมค่าเดิมทุกคน (รวมบัญชีตัวอย่างที่ตั้งดาวไว้ล่วงหน้า)
select public._refresh_all_profile_ratings();

/* ================================================================== */
/* P-07 · งานตัวอย่างของฟ้าที่ "จ่ายเงินแล้ว" ไม่มีรายการจ่ายในหน้าการเงิน (ค่าใช้จ่ายทั้งหมด ฿0)  */
/* → ตอนเริ่มข้อมูลเดโมใหม่ ใส่รายการจ่ายจากกระเป๋าให้งานตัวอย่างที่จ่ายแล้ว                  */
/*   และเพิ่มยอดเติมเงินตั้งต้น (cr-seed) ให้กระเป๋ายังเหลือ ฿250 เท่าเดิม                     */
/*   มีผลหลังกด "เริ่มข้อมูลเดโมใหม่" (ไม่แตะข้อมูลที่เล่นค้างอยู่ตอนนี้)                         */
/* ================================================================== */
create or replace function public._demo_seed_credit_history()
returns void language plpgsql security definer set search_path = public as $$
declare
  v_me constant uuid := '00000000-0000-4000-8000-000000000001';
  v_spent integer;
begin
  -- งานตัวอย่าง (t-1234) ที่จ่ายแล้ว และยังไม่ได้ยกเลิก/คืนเงิน
  update tasks set paid_with = 'credit'
  where requester_id = v_me and id ~ '^t-[0-9]{4}$'
    and status in ('paid', 'in_progress', 'delivered', 'released', 'disputed')
    and total - coalesce(coupon_amount, 0) > 0;
  insert into credit_entries (id, user_id, label, amount, task_id, at)
  select 'cr-seed-' || t.id, v_me, 'จ่าย “' || t.title || '” (DEMO)', -(t.total - coalesce(t.coupon_amount, 0)), t.id,
         least(t.created_at + interval '2 minutes', now())
  from tasks t
  where t.requester_id = v_me and t.id ~ '^t-[0-9]{4}$' and t.paid_with = 'credit'
    and t.status in ('paid', 'in_progress', 'delivered', 'released', 'disputed')
    and t.total - coalesce(t.coupon_amount, 0) > 0
  on conflict (id) do nothing;
  select coalesce(-sum(amount), 0)::integer into v_spent from credit_entries where user_id = v_me and id like 'cr-seed-%';
  update credit_entries set amount = 250 + v_spent where id = 'cr-seed' and user_id = v_me;
end $$;
revoke all on function public._demo_seed_credit_history() from public, anon, authenticated;

-- ท้าย demo_reset: ประวัติจ่ายเงินตัวอย่าง (P-07) + ดาวจากรีวิวจริง (P-01 · seed ตั้งดาวไว้ล่วงหน้า)
select pg_temp.patch('public.demo_reset()',
  $o$perform public.demo_admin_both_sides();$o$,
  $n$perform public.demo_admin_both_sides();
-- D-136: ประวัติจ่ายเงินของงานตัวอย่าง (P-07) · ดาวโปรไฟล์คิดจากรีวิวจริง (P-01)
perform public._demo_seed_credit_history();
perform public._refresh_all_profile_ratings();$n$);

-- R-35: ลบฟังก์ชันชั่วคราวทิ้ง (supabase db push ลงทุกไฟล์ในการเชื่อมต่อเดียว)
drop function if exists pg_temp.patch(text, text, text);
