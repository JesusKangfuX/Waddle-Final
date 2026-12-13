-- D-132 · แก้บัคที่เหลือจากรายงานตรวจ 12 ธ.ค. (ระดับเล็กน้อย)
-- ยังไม่ได้รันกับฐานข้อมูลจริง — ถ้า patch หาจุดแก้ไม่เจอ ไฟล์นี้จะหยุดทั้งไฟล์ (ไม่แก้ครึ่ง ๆ กลาง ๆ)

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
/* B-124 · รายงานกิจกรรม / บริการฟรีแลนซ์ / โพสต์หาฟรีแลนซ์ / เรื่องทั่วไป     */
/* (เดิม "เรื่องทั่วไป" ถูกเก็บเป็นรายงานตัวเอง)                           */
/* ================================================================== */
alter table public.reports drop constraint if exists reports_target_type_check;
alter table public.reports add constraint reports_target_type_check
  check (target_type in ('task','user','listing','message','lostfound','activity','gig','jobpost','general'));

select pg_temp.patch('public.create_report(uuid,text,text,text,text)',
  $o$p_target_type not in ('task','user','listing','message','lostfound') then$o$,
  $n$p_target_type not in ('task','user','listing','message','lostfound','activity','gig','jobpost','general') then$n$);
select pg_temp.patch('public.create_report(uuid,text,text,text,text)',
  $o$when 'message' then 'ข้อความ' else 'ของหาย' end,$o$,
  $n$when 'message' then 'ข้อความ' when 'activity' then 'กิจกรรม' when 'gig' then 'บริการฟรีแลนซ์'
        when 'jobpost' then 'โพสต์หาฟรีแลนซ์' when 'general' then 'เรื่องทั่วไป' else 'ของหาย' end,$n$);

/* ================================================================== */
/* B-62 · ค่าหิ้วเกิน ฿500 ขึ้นข้อความ "ขั้นต่ำ ฿10" → แยกข้อความ           */
/* ================================================================== */
do $b62$
declare f text;
begin
  for f in select p.oid::regprocedure::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.proname in ('create_task','update_task','checkout_cart')
             and pg_get_functiondef(p.oid) like '%ค่าหิ้วขั้นต่ำ ฿10''%'
  loop
    execute replace(replace(pg_get_functiondef(f::regprocedure), E'\r', ''),
      'raise exception ''ค่าหิ้วขั้นต่ำ ฿10''',
      'raise exception ''ค่าหิ้วต้องอยู่ระหว่าง ฿10–500''');
  end loop;
end $b62$;

/* ================================================================== */
/* B-113 · คนรับงานกดรับงานที่ยังรอจ่ายค้างไว้ได้ไม่เกิน 3 งาน              */
/* ================================================================== */
select pg_temp.patch('public.accept_job(uuid,text)',
  $o$  perform _assign_runner(t.id, p_actor);$o$,
  $n$  if (select count(*) from tasks where ant_id = p_actor and status = 'awaiting_payment') >= 3 then
    raise exception 'รับงานที่รอคนฝากจ่ายค้างไว้ได้ไม่เกิน 3 งาน · รอให้จ่ายหรือถอนตัวจากงานเดิมก่อน';
  end if;
  perform _assign_runner(t.id, p_actor);$n$);

/* ================================================================== */
/* B-86 · เลื่อนกำหนดส่งฟรีแลนซ์ได้ไม่เกิน 2 ครั้ง รวมไม่เกิน 14 วัน          */
/* ================================================================== */
select pg_temp.patch('public.extend_freelance_deadline(uuid,text,integer,text)',
  $o$  update tasks set freelance = jsonb_set(freelance, '{days}', to_jsonb(coalesce((freelance->>'days')::integer, 0) + p_days)),
    updated_at = now() where id = t.id;
  perform _system_message(t.thread_id, _user_name(p_actor) || ' ขอเลื่อนกำหนดส่ง +' || p_days || ' วัน · เหตุผล: ' || v_reason);
  perform _notify(t.requester_id, 'ฟรีแลนซ์ขอเลื่อนกำหนดส่ง', '"' || t.title || '" +' || p_days || ' วัน', '/tasks/' || t.id);$o$,
  $n$  if coalesce((t.freelance->>'extensions')::integer, 0) >= 2 then
    raise exception 'เลื่อนกำหนดส่งครบ 2 ครั้งแล้ว · คุยกับผู้จ้างในแชท หรือถอนตัวจากงาน';
  end if;
  if coalesce((t.freelance->>'extendedDays')::integer, 0) + p_days > 14 then
    raise exception 'เลื่อนรวมได้ไม่เกิน 14 วันต่องาน';
  end if;
  update tasks set freelance = freelance
      || jsonb_build_object('days', coalesce((freelance->>'days')::integer, 0) + p_days,
                            'extensions', coalesce((freelance->>'extensions')::integer, 0) + 1,
                            'extendedDays', coalesce((freelance->>'extendedDays')::integer, 0) + p_days),
    updated_at = now() where id = t.id;
  perform _system_message(t.thread_id, _user_name(p_actor) || ' เลื่อนกำหนดส่ง +' || p_days || ' วัน · เหตุผล: ' || v_reason || ' · ผู้จ้างไม่ตกลง เปิด “แจ้งปัญหา” ได้');
  perform _notify(t.requester_id, 'ฟรีแลนซ์เลื่อนกำหนดส่ง', '"' || t.title || '" +' || p_days || ' วัน · ไม่ตกลงเปิดแจ้งปัญหาได้', '/tasks/' || t.id);$n$);

/* ================================================================== */
/* B-89 · ปุ่ม DEMO "+1 งานสำเร็จ" ปั๊มตัวเลข "ส่งแล้ว X งาน" ของบัญชีจริงได้  */
/* → ใช้ได้เฉพาะบัญชีตัวอย่าง (บัญชีจริงขึ้นห่านตามงานที่ทำจริงเท่านั้น)       */
/* ================================================================== */
select pg_temp.patch('public.bump_goose(uuid,text,integer)',
  $o$  if p_track is null or p_track not in ('user','ant') then raise exception 'เลือกสายห่าน'; end if;$o$,
  $n$  if not _is_demo_user(p_actor) then raise exception 'ปุ่มนี้ใช้ได้เฉพาะบัญชีตัวอย่าง · ห่านของบัญชีจริงโตตามงานที่ทำจริง'; end if;
  if p_track is null or p_track not in ('user','ant') then raise exception 'เลือกสายห่าน'; end if;$n$);

/* ================================================================== */
/* B-70 · จ่ายช่องทางอื่น (ไม่ใช่กระเป๋า) แต่แจ้งเตือนว่า "คืนเข้ากระเป๋า"    */
/* → ข้อความตาม paid_with จริง (เงินเข้ากระเป๋าเฉพาะ paid_with = 'credit')  */
/* ================================================================== */
do $b70$
declare f regprocedure; d text;
begin
  for f in select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.proname in ('_refund_holds', 'submit_receipt')
  loop
    d := replace(pg_get_functiondef(f), E'\r', '');
    d := replace(d, '" คืนเข้ากระเป๋าของคุณ''',
      '" '' || case when t.paid_with = ''credit'' then ''คืนเข้ากระเป๋าของคุณ'' else ''คืนไปยังช่องทางที่จ่าย'' end');
    d := replace(d, '” คืนเข้ากระเป๋า Waddle ของคุณ''',
      '” '' || case when t.paid_with = ''credit'' then ''คืนเข้ากระเป๋า Waddle ของคุณ'' else ''คืนไปยังช่องทางที่จ่าย'' end');
    execute d;
  end loop;
end $b70$;

/* ================================================================== */
/* B-70 (ต่อ) · ปุ่ม DEMO ของคนรับงานปิดงานได้ตั้งแต่ "กำลังทำ" ข้ามใบเสร็จ   */
/* → จำลองคนฝากกดได้รับของได้หลังคนรับงานกดส่งของแล้วเท่านั้น              */
/* ================================================================== */
select pg_temp.patch('public.demo_simulate_next(uuid,text)',
  $o$    elsif t.status in ('in_progress', 'delivered') then perform release_task(t.requester_id, t.id);$o$,
  $n$    elsif t.status = 'delivered' then perform release_task(t.requester_id, t.id);$n$);

/* ================================================================== */
/* B-106 · เสนอค่าหิ้วต่ำกว่าขั้นต่ำ ฿10 ได้ (฿5)                          */
/* ================================================================== */
do $b106$
declare f regprocedure;
begin
  select p.oid::regprocedure into f from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.proname = 'bid_job' limit 1;
  perform pg_temp.patch(f::text,
    $o$if p_fee is null or p_fee not between 5 and 500 then raise exception 'ค่าหิ้ว ฿5–500 (จำนวนเต็มบาท)'; end if;$o$,
    $n$if p_fee is null or p_fee not between 10 and 500 then raise exception 'ค่าหิ้ว ฿10–500 (จำนวนเต็มบาท)'; end if;$n$);
end $b106$;

/* ================================================================== */
/* B-116 · รีวิวคนรับงานได้ด้วย เมื่อแอดมินตัดสินข้อพิพาทให้คืนเงินคนฝาก       */
/* ================================================================== */
select pg_temp.patch('public.submit_review(uuid,text,integer,text)',
  $o$  if t.status <> 'released' or v_to is null then raise exception 'รีวิวได้หลังจบงานแล้ว'; end if;$o$,
  $n$  if v_to is null or not (t.status = 'released'
       or (t.status = 'cancelled' and p_actor = t.requester_id
           and exists (select 1 from disputes x where x.task_id = t.id and x.resolution = 'refund_user'))) then
    raise exception 'รีวิวได้หลังจบงานแล้ว';
  end if;$n$);

/* ================================================================== */
/* B-87 · งานปริ้นไม่มีเพดานค่าของ → รวมไม่เกิน ฿2,000 เท่างานฝากซื้อ        */
/* ================================================================== */
do $b87$
declare f regprocedure; n int := 0;
begin
  for f in select p.oid::regprocedure from pg_proc p join pg_namespace ns on ns.oid = p.pronamespace
           where ns.nspname = 'public' and p.proname = 'create_task'
             and pg_get_functiondef(p.oid) like '%p_print%'
  loop
    perform pg_temp.patch(f::text,
      $o$  update tasks set items_total = v_total where id = v_id;$o$,
      $n$  if p_print is not null and v_total > 2000 then raise exception 'ค่าปริ้นเกิน ฿2,000 — แบ่งเป็นหลายงาน'; end if;
  update tasks set items_total = v_total where id = v_id;$n$);
    n := n + 1;
  end loop;
  if n = 0 then raise exception 'B-87: ไม่พบ create_task ที่รับ p_print'; end if;
end $b87$;

/* ================================================================== */
/* B-128 · ดาวโปรไฟล์ "ค้าง" เพราะปัดทศนิยมแล้วเอาไปคิดต่อ                  */
/* → คำนวณใหม่จากตาราง reviews ทั้งหมดทุกครั้ง + ซ่อมค่าเดิมทุกคน           */
/* ================================================================== */
select pg_temp.patch('public.submit_review(uuid,text,integer,text)',
  $o$  update profiles set
    rating = round((rating * review_count + p_rating)::numeric / (review_count + 1), 1),
    review_count = review_count + 1
  where id = v_to;$o$,
  $n$  update profiles p set
    rating = coalesce((select round(avg(r.rating)::numeric, 1) from reviews r where r.to_id = v_to), p.rating),
    review_count = (select count(*) from reviews r where r.to_id = v_to)
  where p.id = v_to;$n$);

update profiles p set
  rating = s.avg_rating,
  review_count = s.n
from (select to_id, round(avg(rating)::numeric, 1) as avg_rating, count(*)::integer as n from reviews group by to_id) s
where s.to_id = p.id and p.review_count <= s.n;

/* ================================================================== */
/* B-122 / B-100 · ร้านกด "เตือนลูกค้า" รัว ๆ ได้ไม่จำกัด                    */
/* → เว้น 30 นาทีต่อออเดอร์ · ลูกค้าบล็อกร้านแล้วไม่ส่ง · ชื่อร้านไม่ซ้ำ "ร้าน" */
/* ================================================================== */
alter table public.tasks add column if not exists reminded_at timestamptz;

select pg_temp.patch('public.remind_shop_customer(uuid,text)',
  $o$  if t.status not in ('awaiting_payment', 'paid', 'in_progress', 'delivered') then raise exception 'ออเดอร์นี้ปิดแล้ว'; end if;
  v_text := case t.status
    when 'awaiting_payment' then 'ร้าน ' || s.name || ' ขอเตือนว่าออเดอร์ ฿' || t.total || ' ยังไม่ได้ชำระ · ชำระแล้วร้านเตรียมของให้ทันที'
    when 'delivered' then 'ร้าน ' || s.name || ' ส่งของให้แล้ว · ถ้าได้รับของครบช่วยกด “ได้รับของแล้ว” ด้วยนะ'
    else 'ร้าน ' || s.name || ' กำลังเตรียมของ · นัดรับที่จุดนัดรับของร้าน' end;$o$,
  $n$  if t.status not in ('awaiting_payment', 'paid', 'in_progress', 'delivered') then raise exception 'ออเดอร์นี้ปิดแล้ว'; end if;
  if t.reminded_at is not null and t.reminded_at > now() - interval '30 minutes' then
    raise exception 'เพิ่งเตือนออเดอร์นี้ไป · เตือนซ้ำได้อีกครั้งหลัง 30 นาที';
  end if;
  if is_blocked_between(t.requester_id, s.owner_id) then raise exception 'ส่งข้อความถึงลูกค้าคนนี้ไม่ได้'; end if;
  update tasks set reminded_at = now() where id = t.id;
  v_text := case when s.name ~ '^ร้าน' then s.name else 'ร้าน ' || s.name end;
  v_text := case t.status
    when 'awaiting_payment' then v_text || ' ขอเตือนว่าออเดอร์ ฿' || t.total || ' ยังไม่ได้ชำระ · ชำระแล้วร้านเตรียมของให้ทันที'
    when 'delivered' then v_text || ' ส่งของให้แล้ว · ถ้าได้รับของครบช่วยกด “ได้รับของแล้ว” ด้วยนะ'
    else v_text || ' กำลังเตรียมของ · นัดรับที่จุดนัดรับของร้าน' end;$n$);

/* ================================================================== */
/* B-131 / B-100 · ตะกร้าหลายร้าน: เช็กว่าทุกร้านในตะกร้ายังเปิดอยู่ตอนกดสั่ง  */
/* (เดิมเช็กแค่ร้านหลักของตะกร้า)                                         */
/* ================================================================== */
select pg_temp.patch('public.checkout_cart(uuid,text,integer,text)',
  $o$  if not _store_open_now(s) then raise exception 'ร้านปิดแล้ว สั่งได้เมื่อร้านเปิด'; end if;$o$,
  $n$  if not _store_open_now(s) then raise exception 'ร้านปิดแล้ว สั่งได้เมื่อร้านเปิด'; end if;
  if exists (select 1 from jsonb_array_elements(c.lines) l join stores x on x.id = l->>'storeId'
             where not _store_open_now(x)) then
    raise exception '%', (select x.name || ' ปิดอยู่ตอนนี้ — เอาเมนูร้านนี้ออก หรือกลับมาสั่งตอนร้านเปิด'
                          from jsonb_array_elements(c.lines) l join stores x on x.id = l->>'storeId'
                          where not _store_open_now(x) limit 1);
  end if;$n$);

/* ================================================================== */
/* B-127 · ใครก็ให้ดาวโปรไฟล์คนอื่นได้ → เฉพาะคนที่เคยมีงานหรือแชทซื้อขายกัน  */
/* ================================================================== */
select pg_temp.patch('public.submit_profile_review(uuid,uuid,integer,text,text[])',
  $o$  if p_rating is null or p_rating not between 1 and 5 then raise exception 'เลือกดาว 1–5 ดวง'; end if;$o$,
  $n$  if not exists (select 1 from tasks t where (t.requester_id = p_actor and t.ant_id = p_user) or (t.requester_id = p_user and t.ant_id = p_actor))
     -- B-64: ซื้อของตลาดแล้วคนอื่นไปรับให้ → ยังรีวิวผู้ขายได้
     and not exists (select 1 from tasks t join listings l on l.id = t.listing_id where t.requester_id = p_actor and l.seller_id = p_user)
     and not exists (select 1 from chat_threads th
                     join thread_members a on a.thread_id = th.id and a.user_id = p_actor
                     join thread_members b on b.thread_id = th.id and b.user_id = p_user
                     where th.listing_id is not null) then
    raise exception 'รีวิวได้เฉพาะคนที่เคยซื้อขายหรือทำงานด้วยกัน';
  end if;
  if p_rating is null or p_rating not between 1 and 5 then raise exception 'เลือกดาว 1–5 ดวง'; end if;$n$);

/* ================================================================== */
/* B-130 · บล็อกแล้วซ่อนแค่ฝั่งคนกดบล็อก → คืนรายชื่อทั้งสองทางให้ผู้ใช้ที่ล็อกอิน */
/* (คืนแค่ id ไม่บอกว่าใครบล็อกใคร)                                       */
/* ================================================================== */
create or replace function public.my_block_peers()
returns setof uuid language sql stable security definer set search_path = public as $$
  select blocked_id from user_blocks where user_id = auth.uid()
  union
  select user_id from user_blocks where blocked_id = auth.uid();
$$;
revoke all on function public.my_block_peers() from public, anon;
grant execute on function public.my_block_peers() to authenticated;

/* ================================================================== */
/* B-79 · คนจัดยกเลิกกิจกรรมได้ · เจ้าของลบประกาศของหายได้                  */
/* ================================================================== */
create or replace function public.cancel_activity(p_actor uuid, p_activity text)
returns void language plpgsql security definer set search_path = public as $$
declare a activities; r record;
begin
  perform _require(p_actor);
  select * into a from activities where id = p_activity for update;
  if not found then raise exception 'ไม่พบกิจกรรมนี้'; end if;
  if a.host_id <> p_actor then raise exception 'ยกเลิกได้เฉพาะคนจัดกิจกรรม'; end if;
  for r in select user_id from activity_participants where activity_id = a.id and user_id <> p_actor loop
    perform _notify(r.user_id, 'กิจกรรมถูกยกเลิก', '"' || a.title || '" — คนจัดยกเลิกกิจกรรมนี้แล้ว', '/activities');
  end loop;
  delete from activities where id = a.id;  -- ผู้เข้าร่วม/ห้องแชทกลุ่มลบตาม (on delete cascade)
end $$;
revoke all on function public.cancel_activity(uuid, text) from public, anon, authenticated;
grant execute on function public.cancel_activity(uuid, text) to service_role;

create or replace function public.delete_lost_found(p_actor uuid, p_id text)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform _require(p_actor);
  if not exists (select 1 from lost_found where id = p_id) then raise exception 'ไม่พบประกาศนี้'; end if;
  if not exists (select 1 from lost_found where id = p_id and poster_id = p_actor) then raise exception 'ลบได้เฉพาะประกาศของคุณ'; end if;
  delete from lost_found where id = p_id;
end $$;
revoke all on function public.delete_lost_found(uuid, text) from public, anon, authenticated;
grant execute on function public.delete_lost_found(uuid, text) to service_role;

/* ================================================================== */
/* B-51 · บุคลากร มจธ. ที่ไม่ได้อยู่คณะ เลือก "บุคลากร / หน่วยงานอื่นใน มจธ." ได้ */
/* ================================================================== */
select pg_temp.patch('public.set_my_faculty(uuid,text,integer)',
  $o$'สถาบันวิทยาการหุ่นยนต์ภาคสนาม'];$o$,
  $n$'สถาบันวิทยาการหุ่นยนต์ภาคสนาม', 'บุคลากร / หน่วยงานอื่นใน มจธ.'];$n$);

/* ================================================================== */
/* B-98 · ข้อความสิทธิ์ขายชัดขึ้น · ลบ "จุดของฉัน" ที่ยังใช้อยู่ → บอกว่าใช้ที่ไหน */
/* ================================================================== */
select pg_temp.patch('public._require(uuid,text)',
  $o$raise exception 'เปิดร้านได้เฉพาะคน มจธ.';$o$,
  $n$raise exception 'ลงขาย/เปิดร้านได้เมื่อยืนยันบัตรนักศึกษาหรือบุคลากร มจธ. แล้ว';$n$);

select pg_temp.patch('public.delete_pickup_point(uuid,text)',
  $o$  delete from pickup_points where id = p_point and owner_id = p_actor;$o$,
  $n$  begin
    delete from pickup_points where id = p_point and owner_id = p_actor;
  exception when foreign_key_violation then
    raise exception 'สถานที่นี้ยังใช้อยู่ในประกาศขาย ร้าน รอบสั่งรวม หรือคำขอ · เปลี่ยนจุดนัดรับในรายการนั้นก่อนแล้วค่อยลบ';
  end;$n$);

/* ================================================================== */
/* B-78 · เข้าร่วมกิจกรรมหลังปิดรับสมัคร/หลังเริ่มแล้วไม่ได้ (เดิมเช็กแค่ที่นั่งเต็ม) */
/* ================================================================== */
select pg_temp.patch('public.join_activity(uuid,text)',
  $o$    if (select count(*) from activity_participants where activity_id = a.id) >= a.capacity then raise exception 'กิจกรรมนี้เต็มแล้ว'; end if;$o$,
  $n$    if a.deadline is not null and a.deadline < now() then raise exception 'ปิดรับสมัครกิจกรรมนี้แล้ว'; end if;
    if a.start_at < now() then raise exception 'กิจกรรมนี้เริ่มไปแล้ว'; end if;
    if (select count(*) from activity_participants where activity_id = a.id) >= a.capacity then raise exception 'กิจกรรมนี้เต็มแล้ว'; end if;$n$);

/* ================================================================== */
/* B-126 · บล็อกแล้วเลิกติดตามกันทั้งสองทาง (เดิมคนที่ถูกบล็อกยังอยู่ในผู้ติดตาม) */
/* ================================================================== */
select pg_temp.patch('public.block_user(uuid,uuid)',
  $o$  insert into user_blocks (user_id, blocked_id) values (p_actor, p_user) on conflict do nothing;$o$,
  $n$  insert into user_blocks (user_id, blocked_id) values (p_actor, p_user) on conflict do nothing;
  delete from follows where (follower_id = p_actor and followee_id = p_user) or (follower_id = p_user and followee_id = p_actor);$n$);
delete from public.follows f using public.user_blocks b
where (f.follower_id = b.user_id and f.followee_id = b.blocked_id) or (f.follower_id = b.blocked_id and f.followee_id = b.user_id);

/* ================================================================== */
/* B-121 · ชื่อปลอมเป็นทีมงาน (ฝั่งฐานข้อมูล · กฎเดียวกับ reservedNameProblem ใน lib/moderation.ts) */
/* ================================================================== */
create or replace function public._staff_like_name(p_name text, p_username boolean default false)
returns boolean language sql immutable set search_path = public as $$
  with n as (select regexp_replace(lower(translate(coalesce(p_name, ''), '01345@$', 'oieasas')), '[\s._\-·|/\\()\[\]]+', '', 'g') as v)
  select v ~ '(แอดมิน|admin|ทีมงาน|ทางการ|official|support|moderator|เจ้าหน้าที่|ผู้ดูแลระบบ|staff|ซัพพอร์ต)'
      or (p_username and v ~ '(waddle|วอดเดิล)')
      or (not p_username and v ~ '(waddle|วอดเดิล)' and v ~ '(ระบบ|system|team|ทีม)')
  from n
$$;

select pg_temp.patch('public.set_my_name(uuid,text)',
  $o$  update profiles set name = v_name where id = p_actor;$o$,
  $n$  if _staff_like_name(v_name) then raise exception 'ชื่อนี้ดูเหมือนบัญชีทีมงาน/ทางการของ Waddle ใช้ไม่ได้ ลองชื่ออื่น'; end if;
  update profiles set name = v_name where id = p_actor;$n$);

select pg_temp.patch('public.set_my_username(uuid,text)',
  $o$  if v in ('admin', 'waddle', 'support', 'official', 'moderator') then$o$,
  $n$  if v in ('admin', 'waddle', 'support', 'official', 'moderator') or _staff_like_name(v, true) then$n$);

/* ================================================================== */
/* B-81 · คูปองส่งฟรีไม่ลดค่ายืม (งานจากคำขอยืม) · ตรงกับ couponValue() ใน lib/rewards.ts */
/* ================================================================== */
create or replace function public._coupon_value(c user_coupons, t tasks) returns integer
language sql immutable set search_path = public as $$
  select case when c.kind = 'freeship'
    then case when t.kind in ('freelance', 'market') or t.open_price or t.request_category = 'borrow' then 0 else least(c.amount, t.fee) end
    else least(c.amount, t.total) end
$$;

/* ================================================================== */
/* B-35/B-100 · ภารกิจเหรียญไม่นับงานที่ยกเลิก/หมดเวลา และประกาศที่ลบไปแล้ว (เดิมโพสต์แล้วยกเลิกก็ได้เหรียญ) */
/* ================================================================== */
create or replace function public._quest_progress(p_user uuid, p_quest text) returns integer
language sql stable security definer set search_path = public as $$
  select case p_quest
    when 'order' then (select count(*) from tasks where requester_id = p_user and kind <> 'freelance'
                       and status not in ('cancelled', 'expired')
                       and (created_at at time zone 'Asia/Bangkok')::date = _bkk_today())
    when 'review' then (select count(*) from reviews where from_id = p_user and (at at time zone 'Asia/Bangkok')::date = _bkk_today())
    when 'listing' then (select count(*) from listings where seller_id = p_user and not is_example
                         and (created_at at time zone 'Asia/Bangkok')::date = _bkk_today())
    else 0 end::integer
$$;

/* ================================================================== */
/* B-35 · แก้ไขงานแล้วค่าหิ้วต่ำกว่าขั้นต่ำตามจำนวนชิ้นของออเดอร์อาหารได้ (ตะกร้า 6 ชิ้น ≥ ฿20)          */
/* B-100 · แก้ไขงานแล้วข้อเสนอค่าหิ้วถูกปิดเงียบ ๆ → แจ้งคนที่เสนอไว้ให้เสนอใหม่                      */
/* ================================================================== */
select pg_temp.patch('public.update_task(uuid,text,text,integer,text)',
  $o$  if char_length(coalesce(p_note, '')) > 400 then raise exception 'หมายเหตุยาวเกิน 400 ตัวอักษร'; end if;$o$,
  $n$  if char_length(coalesce(p_note, '')) > 400 then raise exception 'หมายเหตุยาวเกิน 400 ตัวอักษร'; end if;
  if not v_open and t.kind = 'food' then
    declare v_qty integer := (select coalesce(sum(qty), 0) from task_items where task_id = t.id);
            v_min integer;
    begin
      v_min := case when v_qty >= 6 then 20 when v_qty >= 4 then 15 else 10 end;  -- = cartMinFee() ใน features/food/cart-math.ts
      if v_fee < v_min then raise exception 'ออเดอร์นี้ค่าหิ้วขั้นต่ำ ฿% (ตามจำนวนชิ้น)', v_min; end if;
    end;
  end if;$n$);

select pg_temp.patch('public.update_task(uuid,text,text,integer,text)',
  $o$  update task_bids set status = 'closed' where task_id = t.id and status = 'active';$o$,
  $n$  perform _notify(b.ant_id, 'คนฝากแก้ไขงาน · ข้อเสนอเดิมถูกปิด',
                   '“' || t.title || '” มีการแก้ไข · ดูรายละเอียดล่าสุดแล้วเสนอใหม่ได้', '/ant/jobs/' || t.id)
  from task_bids b where b.task_id = t.id and b.status = 'active' and b.ant_id <> p_actor;
  update task_bids set status = 'closed' where task_id = t.id and status = 'active';$n$);

/* ================================================================== */
/* B-35 · บุคคลทั่วไปโพสต์ขอยืมของ/สร้างกิจกรรม/ลงของหายได้ ทั้งที่ D-123 ให้แค่จ้างฟรีแลนซ์และทักแชท */
/* ================================================================== */
select pg_temp.patch('public.create_request(uuid,text,text,text,jsonb,text,integer)',
  $o$perform _require(p_actor, 'request');$o$,
  $n$perform _require(p_actor, 'request');
  perform _campus_only(p_actor);$n$);
select pg_temp.patch('public.create_activity(uuid,text,text,timestamptz,text,integer,text,jsonb)',
  $o$perform _require(p_actor, 'request');$o$,
  $n$perform _require(p_actor, 'request');
  perform _campus_only(p_actor);$n$);
select pg_temp.patch('public.create_lost_found(uuid,text,text,text,text,boolean,text)',
  $o$perform _require(p_actor, 'request');$o$,
  $n$perform _require(p_actor, 'request');
  perform _campus_only(p_actor);$n$);

/* ================================================================== */
/* B-24 · ชื่อผู้รับของขวัญ/การ์ดข้อความ/ชื่อผู้รับปลายทางพัสดุ อ่านได้จาก task_view ก่อนจ่าย       */
/* (ต่อจาก B-84 ที่ซ่อน labelName/tracking/photo แล้ว · กฎเดียวกัน: คนฝาก + คนรับงานหลังจ่าย + แอดมิน) */
/* ================================================================== */
do $b24$
declare v text := pg_get_viewdef('public.task_view'::regclass, true);
begin
  if position('recipientName' in v) = 0 then
    -- pg_get_viewdef จัดรูป CASE ใหม่ (ตัวพิมพ์ใหญ่ + ::text) → ใช้ regex ที่ใช้ได้ทั้งสองแบบ
    v := regexp_replace(v, $r$('photo'(::text)?)(\s+end\s+as\s+parcel)$r$, $n$\1 - 'receiverName'::text\3$n$, 'i');
    v := regexp_replace(v, $r$(^|\s)t\.gift,$r$, $n$\1CASE WHEN auth.uid() = t.requester_id OR public.is_admin(auth.uid())
            OR (auth.uid() = t.ant_id AND t.status IN ('paid', 'in_progress', 'delivered', 'released', 'disputed'))
         THEN t.gift ELSE t.gift - 'recipientName'::text - 'message'::text END AS gift,$n$);
    if position('receiverName' in v) = 0 or position('recipientName' in v) = 0 then
      raise exception 'task_view (B-24): ไม่พบจุดที่จะแก้';
    end if;
    execute 'create or replace view public.task_view with (security_invoker = true) as ' || v;
  end if;
end $b24$;

/* ================================================================== */
/* B-35 · คนที่ไม่ได้ล็อกอินอ่าน profiles.is_admin ได้ (ไล่หาบัญชีแอดมินได้)                       */
/* anon อ่านได้ทุกคอลัมน์ยกเว้น is_admin · คนล็อกอินเหมือนเดิม (หน้าโปรไฟล์ตัวเองใช้ select *)       */
/* ================================================================== */
do $b35$
declare cols text;
begin
  select string_agg(quote_ident(column_name), ', ' order by ordinal_position) into cols
  from information_schema.columns
  where table_schema = 'public' and table_name = 'profiles' and column_name <> 'is_admin';
  revoke select on public.profiles from anon;
  execute format('grant select (%s) on public.profiles to anon', cols);
end $b35$;

/* ================================================================== */
/* B-35 · งวดเงินฟรีแลนซ์: งวดสุดท้าย = ราคา − ผลรวมงวดอื่นที่ "ปัดเศษ" → ติดลบได้กับเปอร์เซ็นต์แปลก ๆ   */
/* ปัดลงแทน → ผลรวมงวดอื่นไม่เกินราคา งวดสุดท้ายไม่ติดลบ (ตรงกับ toMilestones ใน lib/skills.ts)       */
/* ================================================================== */
select pg_temp.patch('public.accept_quote(uuid,text)',
  $o$else round(q.price * (m->>'percent')::numeric / 100)::int end;$o$,
  $n$else floor(q.price * (m->>'percent')::numeric / 100)::int end;$n$);
select pg_temp.patch('public.accept_proposal(uuid,text)',
  $o$else round(pr.price * (m->>'percent')::numeric / 100)::int end;$o$,
  $n$else floor(pr.price * (m->>'percent')::numeric / 100)::int end;$n$);

/* ================================================================== */
/* B-100 · สั่งของในตลาด: ฐานใช้ราคาที่หน้าเว็บส่งมา (ผู้ขายแก้ราคาระหว่างนั้น = ได้ราคาเก่า ·            */
/* เรียก RPC เองตั้งราคาเป็น ฿0 ได้) → ใช้ชื่อ/ราคาจากประกาศเสมอ                                       */
/* ================================================================== */
select pg_temp.patch('public.create_task(uuid,text,text,jsonb,jsonb,jsonb,integer,text,integer,text,jsonb,jsonb,jsonb,jsonb,integer,text,jsonb)',
  $o$    if jsonb_array_length(v_items) = 0 then
      v_items := jsonb_build_array(jsonb_build_object('name', v_listing.title, 'qty', 1, 'price', v_listing.price));$o$,
  $n$    if true then  -- B-100: ไม่เชื่อราคาจากหน้าเว็บ
      v_items := jsonb_build_array(jsonb_build_object('name', v_listing.title, 'qty', 1, 'price', v_listing.price));$n$);

/* ================================================================== */
/* B-99 · ชวนผู้ช่วยร้านได้แม้บล็อกกันอยู่ · แจ้งเตือนบอกว่า "รับออเดอร์ได้" ทั้งที่ออเดอร์ผูกกับเจ้าของร้าน  */
/* ================================================================== */
select pg_temp.patch('public.set_shop_staff(uuid,uuid,boolean)',
  $o$    if cardinality(s.staff_ids) >= 5 then raise exception 'มีผู้ช่วยได้สูงสุด 5 คน'; end if;$o$,
  $n$    if cardinality(s.staff_ids) >= 5 then raise exception 'มีผู้ช่วยได้สูงสุด 5 คน'; end if;
    if is_blocked_between(p_actor, p_user) then raise exception 'ชวนไม่ได้ — คุณหรืออีกฝ่ายบล็อกกันอยู่'; end if;$n$);
select pg_temp.patch('public.set_shop_staff(uuid,uuid,boolean)',
  $o$s.name || ' — รับออเดอร์และตอบแชทได้แล้ว'$o$,
  $n$s.name || ' — ดูออเดอร์ เตือนลูกค้า และตอบแชทของร้านได้แล้ว'$n$);

/* ================================================================== */
/* B-79 (ต่อ) · เจ้าของแก้ไขประกาศของหาย · คนจัดแก้ไขกิจกรรม (เดิมต้องลบแล้วโพสต์ใหม่)                 */
/* ประเภทประกาศ/ประเภทกิจกรรมเปลี่ยนไม่ได้ · ที่นั่งลดต่ำกว่าคนที่เข้าร่วมแล้วไม่ได้ · เปลี่ยนวันเวลา/สถานที่ = แจ้งสมาชิก */
/* ================================================================== */
create or replace function public.update_lost_found(p_actor uuid, p_id text, p_title text, p_description text, p_place text,
  p_valuable boolean default false, p_category text default 'other')
returns void language plpgsql security definer set search_path = public as $$
declare p lost_found; v_title text := btrim(coalesce(p_title, ''));
begin
  perform _require(p_actor, 'request');
  select * into p from lost_found where id = p_id for update;
  if not found then raise exception 'ไม่พบประกาศนี้'; end if;
  if p.poster_id <> p_actor then raise exception 'แก้ไขได้เฉพาะประกาศของคุณ'; end if;
  if p.status <> 'open' then raise exception 'ประกาศนี้ปิดแล้ว แก้ไขไม่ได้'; end if;
  if char_length(v_title) < 2 or char_length(v_title) > 80 then raise exception 'ตั้งชื่อโพสต์ 2–80 ตัวอักษร'; end if;
  if coalesce(p_category, 'other') not in ('card','electronics','bag','bottle','book','key','other') then raise exception 'เลือกประเภทของ'; end if;
  if btrim(coalesce(p_place, '')) = '' then raise exception 'ระบุสถานที่'; end if;
  if char_length(coalesce(p_description, '')) > 600 then raise exception 'รายละเอียดยาวเกิน 600 ตัวอักษร'; end if;
  update lost_found set title = v_title, description = btrim(coalesce(p_description, '')), place = btrim(p_place),
    valuable = coalesce(p_valuable, false), category = coalesce(p_category, 'other')
  where id = p.id;
end $$;
revoke all on function public.update_lost_found(uuid, text, text, text, text, boolean, text) from public, anon, authenticated;
grant execute on function public.update_lost_found(uuid, text, text, text, text, boolean, text) to service_role;

create or replace function public.update_activity(p_actor uuid, p_activity text, p_title text, p_start_at timestamptz, p_place text,
  p_capacity integer, p_description text default '', p_extra jsonb default null)
returns void language plpgsql security definer set search_path = public as $$
declare
  a activities; r record; v_count integer;
  v_title text := btrim(coalesce(p_title, '')); v_place text := btrim(coalesce(p_place, ''));
  e jsonb := coalesce(p_extra, '{}'::jsonb);
  v_link text := nullif(btrim(coalesce(e->>'link', '')), '');
  v_level text := nullif(e->>'level', '');
  v_deadline timestamptz;
begin
  perform _require(p_actor, 'request');
  select * into a from activities where id = p_activity for update;
  if not found then raise exception 'ไม่พบกิจกรรมนี้'; end if;
  if a.host_id <> p_actor then raise exception 'แก้ไขได้เฉพาะคนจัดกิจกรรม'; end if;
  if a.start_at < now() then raise exception 'กิจกรรมเริ่มไปแล้ว แก้ไขไม่ได้'; end if;
  if char_length(v_title) < 2 or char_length(v_title) > 80 then raise exception 'ตั้งชื่อกิจกรรม 2–80 ตัวอักษร'; end if;
  if p_start_at is null or p_start_at < now() - interval '5 minutes' then raise exception 'เลือกวันเวลาที่ยังไม่ผ่านไป'; end if;
  if v_place = '' then raise exception 'ระบุสถานที่'; end if;
  select count(*) into v_count from activity_participants where activity_id = a.id;
  if p_capacity is null or p_capacity not between 2 and 50 then raise exception 'จำนวนคน 2–50 คน'; end if;
  if p_capacity < v_count then raise exception 'มีคนเข้าร่วมแล้ว % คน ตั้งจำนวนคนต่ำกว่านี้ไม่ได้', v_count; end if;
  if char_length(coalesce(p_description, '')) > 1000 then raise exception 'รายละเอียดยาวเกิน 1,000 ตัวอักษร'; end if;
  if v_link is not null and v_link !~* '^https?://' then raise exception 'ลิงก์ต้องขึ้นต้นด้วย http:// หรือ https://'; end if;
  if v_level is not null and v_level not in ('all', 'beginner', 'mid', 'pro') then v_level := null; end if;
  begin v_deadline := nullif(e->>'deadline', '')::timestamptz; exception when others then v_deadline := null; end;
  update activities set title = v_title, start_at = p_start_at, place = v_place, capacity = p_capacity,
    description = btrim(coalesce(p_description, '')),
    poster = case when e ? 'poster' then _own_public_image(p_actor, e->>'poster') else poster end,
    deadline = v_deadline,
    team_size = case when (e->>'teamSize') ~ '^\d+$' and (e->>'teamSize')::integer between 1 and 20 then (e->>'teamSize')::integer end,
    prize = left(nullif(btrim(coalesce(e->>'prize', '')), ''), 120),
    days = case when (e->>'days') ~ '^\d+$' and (e->>'days')::integer between 1 and 30 then (e->>'days')::integer end,
    link = left(v_link, 300), level = v_level,
    subject = left(nullif(btrim(coalesce(e->>'subject', '')), ''), 80),
    bring = left(nullif(btrim(coalesce(e->>'bring', '')), ''), 200)
  where id = a.id;
  if a.start_at is distinct from p_start_at or a.place is distinct from v_place then
    for r in select user_id from activity_participants where activity_id = a.id and user_id <> p_actor loop
      perform _notify(r.user_id, 'กิจกรรมมีการเปลี่ยนแปลง', '"' || v_title || '" — คนจัดเปลี่ยนวันเวลาหรือสถานที่ ตรวจรายละเอียดอีกครั้ง', '/activities/' || a.id);
    end loop;
  end if;
end $$;
revoke all on function public.update_activity(uuid, text, text, timestamptz, text, integer, text, jsonb) from public, anon, authenticated;
grant execute on function public.update_activity(uuid, text, text, timestamptz, text, integer, text, jsonb) to service_role;

/* ================================================================== */
/* B-99 (ต่อ) · ผู้ช่วยร้านกด "เริ่มเตรียม / พร้อมให้รับ / ส่งแล้ว" ในออเดอร์ร้านได้                      */
/* (ออเดอร์ผูก ant_id = เจ้าของร้าน · เงินยังเข้าเจ้าของร้านเหมือนเดิม) · ผู้ช่วยออกจากร้านเองได้          */
/* ================================================================== */
create or replace function public._acts_as_ant(t tasks, p_actor uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select t.ant_id = p_actor
      or (t.store_id is not null and exists (
            select 1 from stores st where st.id = t.store_id and st.owner_id = t.ant_id and p_actor = any(st.staff_ids)));
$$;
revoke all on function public._acts_as_ant(tasks, uuid) from public, anon, authenticated;

select pg_temp.patch('public.start_job(uuid,text)',
  $o$  if t.ant_id is distinct from p_actor then raise exception 'ไม่ใช่งานของคุณ'; end if;$o$,
  $n$  if not coalesce(_acts_as_ant(t, p_actor), false) then raise exception 'ไม่ใช่งานของคุณ'; end if;$n$);
select pg_temp.patch('public.deliver_job(uuid,text,text,text)',
  $o$  if t.ant_id is distinct from p_actor then raise exception 'ไม่ใช่งานของคุณ'; end if;$o$,
  $n$  if not coalesce(_acts_as_ant(t, p_actor), false) then raise exception 'ไม่ใช่งานของคุณ'; end if;$n$);
select pg_temp.patch('public.mark_order_ready(uuid,text)',
  $o$  if t.ant_id is distinct from p_actor or not exists$o$,
  $n$  if not coalesce(_acts_as_ant(t, p_actor), false) or not exists$n$);

create or replace function public.leave_shop_staff(p_actor uuid)
returns void language plpgsql security definer set search_path = public as $$
declare s stores;
begin
  perform _require(p_actor);
  select * into s from stores where p_actor = any(staff_ids) for update;
  if not found then raise exception 'คุณไม่ได้เป็นผู้ช่วยร้านไหน'; end if;
  update stores set staff_ids = array_remove(staff_ids, p_actor) where id = s.id;
  perform _notify(s.owner_id, 'ผู้ช่วยออกจากร้านแล้ว', _user_name(p_actor) || ' ออกจากการเป็นผู้ช่วยร้าน ' || s.name, '/shop/manage', 'system');
end $$;
revoke all on function public.leave_shop_staff(uuid) from public, anon, authenticated;
grant execute on function public.leave_shop_staff(uuid) to service_role;

/* ================================================================== */
/* B-112 · คะแนนร้านในฐานจริงไม่เคยเปลี่ยน · ร้านที่เปิดเองขึ้น "ร้านใหม่" ตลอดไป                       */
/* → ตาราง store_reviews + submit_store_review (ร้านที่คนรับงานคนอื่นไปรับให้)                          */
/*   ร้านส่งเอง: รีวิวคนรับงาน (= เจ้าของร้าน) นับเข้าคะแนนร้านด้วย                                     */
/*   เก็บผลรวมดาว (rating_sum) แล้วหารใหม่ทุกครั้ง → ไม่คลาดเพราะปัดทศนิยมซ้ำ (บทเรียน B-128)           */
/* ================================================================== */
alter table public.stores add column if not exists rating_sum numeric not null default 0;
update public.stores set rating_sum = rating * rating_count where rating_sum = 0 and rating_count > 0;

create table if not exists public.store_reviews (
  id text primary key default public.gen_id('sr'),
  task_id text not null references public.tasks(id) on delete cascade,
  store_id text not null references public.stores(id) on delete cascade,
  from_id uuid not null references public.profiles(id) on delete cascade,
  rating smallint not null check (rating between 1 and 5),
  comment text not null default '' check (char_length(comment) <= 300),
  at timestamptz not null default now(),
  unique (task_id, store_id)
);
create index if not exists store_reviews_store_idx on public.store_reviews (store_id, at desc);
alter table public.store_reviews enable row level security;
drop policy if exists store_reviews_read on public.store_reviews;
create policy store_reviews_read on public.store_reviews for select using (true);
revoke all on public.store_reviews from anon, authenticated;
grant select on public.store_reviews to anon, authenticated;
grant all on public.store_reviews to service_role;

create or replace function public._bump_store_rating(p_store text, p_rating integer)
returns void language sql security definer set search_path = public as $$
  update stores set rating_sum = rating_sum + p_rating, rating_count = rating_count + 1,
    rating = round((rating_sum + p_rating) / (rating_count + 1), 1)
  where id = p_store;
$$;
revoke all on function public._bump_store_rating(text, integer) from public, anon, authenticated;

create or replace function public.submit_store_review(p_actor uuid, p_task text, p_store text, p_rating integer, p_comment text default '')
returns void language plpgsql security definer set search_path = public as $$
declare t tasks; s stores;
begin
  perform _require(p_actor);
  select * into t from tasks where id = p_task;
  if not found then raise exception 'ไม่พบงานนี้'; end if;
  if t.requester_id <> p_actor then raise exception 'รีวิวได้เฉพาะออเดอร์ของคุณ'; end if;
  if t.status <> 'released' then raise exception 'รีวิวร้านได้หลังได้รับของแล้ว'; end if;
  select * into s from stores where id = coalesce(p_store, t.store_id);
  if not found then raise exception 'ไม่พบร้านนี้'; end if;
  if s.id is distinct from t.store_id and not exists (
       select 1 from task_items ti join menu_items m on m.id = ti.menu_item_id where ti.task_id = t.id and m.store_id = s.id) then
    raise exception 'ร้านนี้ไม่ได้อยู่ในออเดอร์';
  end if;
  if s.owner_id is not null and s.owner_id = t.ant_id then raise exception 'ร้านส่งเอง — ให้ดาวร้านในรีวิวคนรับงานได้เลย'; end if;
  if p_rating is null or p_rating not between 1 and 5 then raise exception 'ให้คะแนน 1–5 ดาว'; end if;
  if char_length(coalesce(p_comment, '')) > 300 then raise exception 'รีวิวยาวเกิน 300 ตัวอักษร'; end if;
  if exists (select 1 from store_reviews where task_id = t.id and store_id = s.id) then raise exception 'รีวิวร้านนี้ไปแล้ว'; end if;
  insert into store_reviews (task_id, store_id, from_id, rating, comment) values (t.id, s.id, p_actor, p_rating, btrim(coalesce(p_comment, '')));
  perform _bump_store_rating(s.id, p_rating);
  if s.owner_id is not null then
    perform _notify(s.owner_id, 'ร้านได้รีวิวใหม่ ' || p_rating || ' ดาว', s.name || coalesce(' — “' || nullif(btrim(p_comment), '') || '”', ''), '/shop/manage', 'system');
  end if;
end $$;
revoke all on function public.submit_store_review(uuid, text, text, integer, text) from public, anon, authenticated;
grant execute on function public.submit_store_review(uuid, text, text, integer, text) to service_role;

-- ร้านส่งเอง: คนฝากรีวิวคนรับงาน (เจ้าของร้าน) → นับเข้าคะแนนร้านด้วย
select pg_temp.patch('public.submit_review(uuid,text,integer,text)',
  $o$    review_count = (select count(*) from reviews r where r.to_id = v_to)
  where p.id = v_to;$o$,
  $n$    review_count = (select count(*) from reviews r where r.to_id = v_to)
  where p.id = v_to;
  if p_actor = t.requester_id and v_to = t.ant_id then
    perform _bump_store_rating(st.id, p_rating) from stores st where st.id = t.store_id and st.owner_id = t.ant_id;
  end if;$n$);

/* ================================================================== */
/* B-29 · แชท "รอคุณตอบ" (awaitingReply) ในฐานจริง · ข้อความล่าสุดที่มาจากคน (ไม่นับบรรทัดระบบ) ต่อห้อง    */
/* ใช้ security_invoker → เห็นเฉพาะห้องที่ฉันอยู่ (RLS ของ messages)                                      */
/* ================================================================== */
create or replace view public.thread_last_sender_view with (security_invoker = true) as
select distinct on (m.thread_id) m.thread_id, m.sender_id
from public.messages m
where m.sender_id is not null
order by m.thread_id, m.at desc, m.id desc;
revoke all on public.thread_last_sender_view from anon, authenticated;
grant select on public.thread_last_sender_view to authenticated;
grant all on public.thread_last_sender_view to service_role;

/* ================================================================== */
/* B-99 (ต่อ) · ชวนผู้ช่วยร้าน = ส่งคำชวน (invited_ids) → อีกฝ่ายกดตอบรับ/ปฏิเสธเอง                       */
/* (เดิมใส่ชื่อเข้า staff_ids ทันทีโดยไม่ถาม) · เป็นผู้ช่วยได้ทีละร้าน · มีร้านของตัวเองแล้วรับไม่ได้        */
/* สร้าง set_shop_staff ใหม่ทั้งตัว (แทน patch B-99 ข้างบน)                                              */
/* ================================================================== */
alter table public.stores add column if not exists invited_ids uuid[] not null default '{}';

create or replace function public.set_shop_staff(p_actor uuid, p_user uuid, p_add boolean)
returns void language plpgsql security definer set search_path = public as $$
declare s stores;
begin
  perform _require(p_actor);
  select * into s from stores where owner_id = p_actor for update;
  if not found then raise exception 'เฉพาะเจ้าของร้าน (Host) เท่านั้น'; end if;
  if p_add then
    if p_user = p_actor then raise exception 'คุณเป็นเจ้าของร้านอยู่แล้ว'; end if;
    if not exists (select 1 from accounts where user_id = p_user and type = 'kmutt') then raise exception 'ชวนได้เฉพาะคน มจธ.'; end if;
    if p_user = any(s.staff_ids) then raise exception 'คนนี้เป็นผู้ช่วยร้านอยู่แล้ว'; end if;
    if p_user = any(s.invited_ids) then raise exception 'ส่งคำชวนไปแล้ว รออีกฝ่ายตอบรับ'; end if;
    if cardinality(s.staff_ids) + cardinality(s.invited_ids) >= 5 then raise exception 'มีผู้ช่วยได้สูงสุด 5 คน (รวมคำชวนที่รอตอบรับ)'; end if;
    if is_blocked_between(p_actor, p_user) then raise exception 'ชวนไม่ได้ — คุณหรืออีกฝ่ายบล็อกกันอยู่'; end if;
    update stores set invited_ids = array_append(invited_ids, p_user) where id = s.id;
    perform _notify(p_user, 'ชวนคุณเป็นผู้ช่วยร้าน ' || s.name,
      _user_name(p_actor) || ' ชวนให้ช่วยดูออเดอร์ เตือนลูกค้า และตอบแชทของร้าน · ตอบรับหรือปฏิเสธได้ที่หน้ารายได้ (โหมดร้านค้า)', '/finance', 'system');
  else
    update stores set staff_ids = array_remove(staff_ids, p_user), invited_ids = array_remove(invited_ids, p_user) where id = s.id;
  end if;
end $$;

create or replace function public.respond_shop_invite(p_actor uuid, p_store text, p_accept boolean)
returns void language plpgsql security definer set search_path = public as $$
declare s stores;
begin
  perform _require(p_actor);
  select * into s from stores where id = p_store for update;
  if not found or not (p_actor = any(s.invited_ids)) then raise exception 'ไม่พบคำชวนนี้ (อาจถูกยกเลิกแล้ว)'; end if;
  update stores set invited_ids = array_remove(invited_ids, p_actor) where id = s.id;
  if not coalesce(p_accept, false) then
    perform _notify(s.owner_id, 'คำชวนผู้ช่วยร้านถูกปฏิเสธ', _user_name(p_actor) || ' ปฏิเสธคำชวนเป็นผู้ช่วยร้าน ' || s.name, '/finance', 'system');
    return;
  end if;
  if exists (select 1 from stores where owner_id = p_actor) then raise exception 'คุณมีร้านของตัวเองอยู่แล้ว — เป็นผู้ช่วยร้านอื่นไม่ได้'; end if;
  if exists (select 1 from stores where id <> s.id and p_actor = any(staff_ids)) then raise exception 'คุณเป็นผู้ช่วยร้านอื่นอยู่ — ออกจากร้านเดิมก่อน'; end if;
  update stores set staff_ids = array_append(array_remove(staff_ids, p_actor), p_actor) where id = s.id;
  perform _notify(s.owner_id, 'ผู้ช่วยร้านตอบรับแล้ว', _user_name(p_actor) || ' เป็นผู้ช่วยร้าน ' || s.name || ' แล้ว', '/finance', 'system');
end $$;
revoke all on function public.respond_shop_invite(uuid, text, boolean) from public, anon, authenticated;
grant execute on function public.respond_shop_invite(uuid, text, boolean) to service_role;

/* ================================================================== */
/* B-64 · รูปปกบริการ "ออกแบบโลโก้ + นามบัตร" เป็นแจกันดอกไม้ (ผลงาน pf-10 ใช้รูปผิด) → เอารูปออก ใช้อีโมจิแทน */
/* ================================================================== */
update public.gigs set portfolio = (
  select jsonb_agg(case when x->>'id' = 'pf-10' then x - 'photo' else x end order by n)
  from jsonb_array_elements(portfolio) with ordinality as t(x, n))
where id = 'g-logo' and portfolio::text like '%card-florist%';
select pg_temp.patch('public.demo_reset()',
  $o$, 'photo', to_jsonb('/freelance/card-florist.jpg'::text)$o$,
  $n$ /* B-64: ไม่มีรูปนามบัตรจริง */$n$);

/* ================================================================== */
/* B-29 · ถอน "รายได้ร้าน" กับ "รายได้ไรเดอร์" ฐานจริงหักจากก้อนเดียวกัน → แยกยอดตามกฎเดียวกับหน้าการเงิน       */
/* (features/provider/earnings.ts looksLikeShopOrder: งาน food ที่ค่าหิ้ว 0 ไม่ใช่ให้เสนอราคา และมี store_id = ยอดขายร้าน) */
/* ================================================================== */
select pg_temp.patch('public.withdraw_earnings(uuid,text,integer,text)',
  $o$  select coalesce((select sum(amount) from wallet_entries where user_id = p_actor and kind = 'release'), 0)
       - coalesce((select sum(amount) from payouts where user_id = p_actor), 0)
    into v_avail;$o$,
  $n$  select coalesce((select sum(w.amount) from wallet_entries w left join tasks t on t.id = w.task_id
                    where w.user_id = p_actor and w.kind = 'release'
                      and (coalesce(t.kind = 'food' and t.fee = 0 and not t.open_price and t.store_id is not null, false)) = (p_scope = 'shop')), 0)
       - coalesce((select sum(amount) from payouts where user_id = p_actor and scope = p_scope), 0)
    into v_avail;$n$);

/* ================================================================== */
/* B-100 · ฟรีแลนซ์แบ่งงวด + คูปอง ถูกยกเลิกหลังโอนงวดแรก:                                                */
/*   ข้อความ "คืนเงินส่วนที่ยังไม่โอน" ใช้ยอดพักก่อนหักคูปอง (ขัดกับเงินที่คืนจริง) · คูปองไม่คืนทั้งที่ส่วนลดถูกหักกลับแล้ว */
/* ================================================================== */
select pg_temp.patch('public.runner_cancel_job(uuid,text,text)',
  $o$then 'คืนเงินส่วนที่ยังไม่โอน ฿' || v_held || ' ให้คนฝาก$o$,
  $n$then 'คืนเงินส่วนที่ยังไม่โอน ฿' || greatest(v_held - coalesce(t.coupon_amount, 0), 0)
        || case when t.coupon_id is not null then ' (หักส่วนลดคูปองที่ Waddle ออกให้ · คืนคูปองให้ใช้ใหม่)' else '' end || ' ให้คนฝาก$n$);

select pg_temp.patch('public._credit_refund_trg()',
  $o$    if t.coupon_id is not null and new.amount >= t.total then$o$,
  $n$    -- B-100: คืนบางส่วนก็หักส่วนลดกลับไปแล้ว (v_back) → คืนคูปองด้วย ไม่ให้คนฝากเสียคูปองฟรี ๆ
    if t.coupon_id is not null then$n$);

-- R-35: ลบฟังก์ชันชั่วคราวทิ้ง (supabase db push ลงทุกไฟล์ในการเชื่อมต่อเดียว)
drop function if exists pg_temp.patch(text, text, text);
