-- Waddle · migration 660: หน้าร้าน (D-031–D-033) · ติดตาม · รีวิวโปรไฟล์ · กิจกรรม · ของหาย · ห่านกลายร่าง · ตัวช่วยเดโม
-- ข้อตกลงเดียวกับ migration 500: security definer · p_actor = ผู้ใช้ที่ล็อกอิน · เรียกผ่าน /api/rpc เท่านั้น
-- ข้อความ/กติกาเลียนแบบ lib/data/mock/index.ts
-- ฟังก์ชัน demo_* และ bump_goose เปิดผ่าน gateway เฉพาะเมื่อ ALLOW_DEMO_RPC=true (lib/server/rpc/social.ts)
-- พึ่งตัวช่วยจาก migration 600: _request_thread, _push_message (ผ่าน send_offer / accept_offer)

/* ================================================================== */
/* ตัวช่วยภายใน                                                        */
/* ================================================================== */

-- ร่างของห่าน 1–5 ตามจำนวนงาน — ตรงกับ STAGES ใน components/goose/evolution.ts (ทั้งสองสายใช้ 0/3/10/25/50)
create or replace function public._goose_level(p_count integer)
returns integer language sql immutable as $$
  select case
    when p_count >= 50 then 5 when p_count >= 25 then 4 when p_count >= 10 then 3
    when p_count >= 3 then 2 else 1 end
$$;

-- จำนวนงานสำเร็จเพิ่มขึ้นจนข้ามร่าง → ตั้ง evolution ให้หน้าจอแสดงฉากฉลอง (bumpCount ใน mock)
-- ทำงานทั้งตอนโอนเงินจริง (_release_funds) และตอนกดเดโม (bump_goose)
create or replace function public._goose_evolution()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_track text; v_from integer; v_to integer;
begin
  if new.ant_jobs_done is distinct from old.ant_jobs_done
     and _goose_level(new.ant_jobs_done) > _goose_level(old.ant_jobs_done) then
    v_track := 'ant'; v_from := _goose_level(old.ant_jobs_done); v_to := _goose_level(new.ant_jobs_done);
  elsif new.requests_done is distinct from old.requests_done
     and _goose_level(new.requests_done) > _goose_level(old.requests_done) then
    v_track := 'user'; v_from := _goose_level(old.requests_done); v_to := _goose_level(new.requests_done);
  end if;
  if v_track is not null then
    update user_prefs set evolution = jsonb_build_object('track', v_track, 'fromLevel', v_from, 'toLevel', v_to)
    where user_id = new.id;
  end if;
  return new;
end $$;

drop trigger if exists on_profile_goose_counts on public.profiles;
create trigger on_profile_goose_counts after update of requests_done, ant_jobs_done on public.profiles
  for each row execute function public._goose_evolution();

-- ตัดช่องว่างหัวท้าย + ยุบช่องว่างซ้อน (เหมือน .trim().replace(/\s+/g, " "))
create or replace function public._squish(p text)
returns text language sql immutable as $$
  select trim(regexp_replace(coalesce(p, ''), '\s+', ' ', 'g'))
$$;

-- id สินค้าทั้งหมดของผู้ขาย (ประกาศในตลาด + สินค้าในร้านของตัวเอง) = MarketItem ของคนนี้
create or replace function public._my_item_ids(p_user uuid)
returns text[] language sql stable security definer set search_path = public as $$
  select coalesce(array_agg(id), '{}') from (
    select l.id from listings l where l.seller_id = p_user and l.status <> 'sold'
    union all
    select m.id from menu_items m join stores s on s.id = m.store_id where s.owner_id = p_user
  ) x
$$;

-- ไฟล์ในบัคเก็ตของผู้ใช้คนนี้: path "<uid>/…", "<bucket>/<uid>/…" หรือ URL สาธารณะของ Supabase Storage
create or replace function public._is_own_storage_ref(p_ref text, p_bucket text, p_user uuid)
returns boolean language sql immutable as $$
  select char_length(p_ref) <= 500 and p_ref !~ '\.\.' and (
    p_ref like p_user::text || '/%'
    or p_ref like p_bucket || '/' || p_user::text || '/%'
    or p_ref ~ ('^https://[^/]+/storage/v1/object/(public|sign)/' || p_bucket || '/' || p_user::text || '/'))
$$;

-- บอทเดโมจากข้อมูลตัวอย่าง (supabase/seed.sql): ต้น แบงก์ นัท = มด · เมย์ = ผู้ซื้อ
create or replace function public._demo_bot(p_key text)
returns uuid language sql immutable as $$
  select case p_key
    when 'ton' then '00000000-0000-4000-8000-000000000002'::uuid
    when 'may' then '00000000-0000-4000-8000-000000000003'::uuid
    when 'bank' then '00000000-0000-4000-8000-000000000004'::uuid
    when 'nut' then '00000000-0000-4000-8000-000000000006'::uuid
  end
$$;

-- เลือกมดจำลองที่ยังไม่เคยถอนตัวจากงานนี้และผู้ฝากไม่ได้บล็อก (pickSimAnt)
create or replace function public._pick_sim_ant(p_task text)
returns uuid language plpgsql stable security definer set search_path = public as $$
declare t tasks; v_pool uuid[]; v_pick uuid;
begin
  select * into t from tasks where id = p_task;
  select array_agg(b order by ord) into v_pool
  from unnest(array[_demo_bot('ton'), _demo_bot('bank'), _demo_bot('nut')]) with ordinality as x(b, ord)
  where b <> t.requester_id
    and exists (select 1 from profiles where id = b)
    and can_run(b)
    and not is_blocked_between(b, t.requester_id);
  if v_pool is null then
    raise exception 'ไม่มีมดจำลองให้ใช้ — โหลดข้อมูลตัวอย่าง (seed) ก่อน';
  end if;
  select b into v_pick from unnest(v_pool) with ordinality as x(b, ord)
  where not exists (select 1 from runner_changes c where c.task_id = t.id and c.ant_id = b)
  order by ord limit 1;
  return coalesce(v_pick, v_pool[1]);
end $$;

/* ================================================================== */
/* หน้าโปรไฟล์ร้าน (D-031, D-032)                                      */
/* ================================================================== */

-- p_banner_image: ไม่ส่ง = คงเดิม · null = ลบ · ค่า = path/URL ในบัคเก็ต banners ของตัวเอง
-- p_sections: ไม่ส่ง/null = คงเดิม · object { idสินค้า: ชื่อหมวด }
create or replace function public.update_storefront(
  p_actor uuid,
  p_theme text,
  p_banner_image text default '<keep>',
  p_headline text default '',
  p_pinned_ids text[] default '{}',
  p_bio text default '',
  p_sections jsonb default null
) returns void language plpgsql security definer set search_path = public as $$
declare
  v_headline text := _squish(p_headline);
  v_bio text := trim(coalesce(p_bio, ''));
  v_mine text[];
  v_pinned text[];
  v_next jsonb := '{}'::jsonb;
  v_key text;
  v_raw text;
  v_name text;
begin
  perform _require(p_actor, 'request');
  if p_theme is null or p_theme not in ('orange','pink','sky','mint','grape','sun') then
    raise exception 'เลือกธีมแบนเนอร์';
  end if;
  if char_length(v_headline) > 40 then raise exception 'ข้อความบนแบนเนอร์ยาวได้ไม่เกิน 40 ตัวอักษร'; end if;
  if char_length(v_bio) > 160 then raise exception 'แนะนำตัวยาวได้ไม่เกิน 160 ตัวอักษร'; end if;

  v_mine := _my_item_ids(p_actor);
  select coalesce(array_agg(id order by ord), '{}') into v_pinned
  from (select id, min(ord) as ord from unnest(coalesce(p_pinned_ids, '{}')) with ordinality as x(id, ord)
        where id = any(v_mine) group by id) p;
  if cardinality(v_pinned) > 3 then raise exception 'ปักหมุดสินค้าแนะนำได้สูงสุด 3 ชิ้น'; end if;

  if p_banner_image is distinct from '<keep>' and p_banner_image is not null
     and not _is_own_storage_ref(p_banner_image, 'banners', p_actor) then
    raise exception 'ไฟล์แบนเนอร์ต้องเป็นรูปภาพที่อัปโหลดแล้ว';
  end if;

  if p_sections is not null then
    if jsonb_typeof(p_sections) <> 'object' then raise exception 'หมวดหมู่ในร้านไม่ถูกต้อง'; end if;
    for v_key, v_raw in select key, value from jsonb_each_text(p_sections) loop
      v_name := _squish(v_raw);
      if v_name = '' or not (v_key = any(v_mine)) then continue; end if;
      if char_length(v_name) > 20 then
        raise exception 'ชื่อหมวด "%…" ยาวเกิน 20 ตัวอักษร', left(v_name, 12);
      end if;
      v_next := v_next || jsonb_build_object(v_key, v_name);
    end loop;
    if (select count(distinct value) from jsonb_each_text(v_next)) > 8 then
      raise exception 'ตั้งหมวดย่อยในร้านได้สูงสุด 8 หมวด';
    end if;
  end if;

  insert into storefronts (user_id, theme, headline, pinned_ids, sections, banner_image, updated_at)
  values (p_actor, p_theme, v_headline, v_pinned, coalesce(case when p_sections is not null then v_next end, '{}'::jsonb),
          case when p_banner_image is distinct from '<keep>' then p_banner_image end, now())
  on conflict (user_id) do update set
    theme = excluded.theme,
    headline = excluded.headline,
    pinned_ids = excluded.pinned_ids,
    sections = case when p_sections is not null then v_next else storefronts.sections end,
    banner_image = case when p_banner_image is distinct from '<keep>' then p_banner_image else storefronts.banner_image end,
    updated_at = now();
  update profiles set bio = nullif(v_bio, '') where id = p_actor;
end $$;

-- ติดตาม / เลิกติดตาม (ฐานลูกค้า)
create or replace function public.set_follow(p_actor uuid, p_user uuid, p_follow boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform _require(p_actor);
  if p_user = p_actor then raise exception 'ติดตามตัวเองไม่ได้'; end if;
  if p_user is null or not exists (select 1 from profiles where id = p_user) then raise exception 'ไม่พบผู้ใช้นี้'; end if;
  if coalesce(p_follow, false) then
    if exists (select 1 from user_blocks where user_id = p_actor and blocked_id = p_user) then
      raise exception 'ปลดบล็อกก่อนจึงติดตามได้';
    end if;
    insert into follows (follower_id, followee_id) values (p_actor, p_user) on conflict do nothing;
  else
    delete from follows where follower_id = p_actor and followee_id = p_user;
  end if;
end $$;

-- รูปโปรไฟล์: null = อักษรย่อ · 'preset:goose-*' (AVATAR_PRESETS) · หรือรูปในบัคเก็ต avatars ของตัวเอง
create or replace function public.set_my_avatar(p_actor uuid, p_avatar text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform _require(p_actor);
  if p_avatar is not null
     and p_avatar not in ('preset:goose-orange','preset:goose-sky','preset:goose-pink',
                          'preset:goose-mint','preset:goose-sun','preset:goose-grape')
     and not _is_own_storage_ref(p_avatar, 'avatars', p_actor) then
    raise exception 'รูปโปรไฟล์ไม่ถูกต้อง';
  end if;
  update profiles set avatar = p_avatar where id = p_actor;
end $$;

-- รีวิวบนหน้าโปรไฟล์: คนละ 1 รีวิวต่อโปรไฟล์ เขียนใหม่ = แก้ของเดิม · รีวิวตัวเองไม่ได้
create or replace function public.submit_profile_review(
  p_actor uuid, p_user uuid, p_rating integer, p_comment text, p_tags text[] default '{}'
) returns void language plpgsql security definer set search_path = public as $$
declare
  v_comment text := trim(coalesce(p_comment, ''));
  v_tags text[];
begin
  perform _require(p_actor, 'request');
  if p_user = p_actor then raise exception 'รีวิวตัวเองไม่ได้'; end if;
  if p_user is null or not exists (select 1 from profiles where id = p_user) then raise exception 'ไม่พบผู้ใช้นี้'; end if;
  if p_rating is null or p_rating not between 1 and 5 then raise exception 'เลือกดาว 1–5 ดวง'; end if;
  if char_length(v_comment) < 4 then raise exception 'เขียนรีวิวอย่างน้อย 4 ตัวอักษร'; end if;
  if char_length(v_comment) > 300 then raise exception 'รีวิวยาวได้ไม่เกิน 300 ตัวอักษร'; end if;
  -- แท็กสั้น ๆ สูงสุด 4 อัน (input.tags.slice(0, 4) ใน mock)
  select coalesce(array_agg(t order by ord), '{}') into v_tags
  from (select left(_squish(t), 30) as t, ord from unnest(coalesce(p_tags, '{}')) with ordinality as x(t, ord)
        where _squish(t) <> '' order by ord limit 4) s;
  insert into profile_reviews (to_id, from_id, rating, comment, tags)
  values (p_user, p_actor, p_rating, v_comment, v_tags)
  on conflict (to_id, from_id) do update
    set rating = excluded.rating, comment = excluded.comment, tags = excluded.tags, at = now();
end $$;

/* ================================================================== */
/* กิจกรรม (หาเพื่อนทำกิจกรรม)                                          */
/* ================================================================== */
create or replace function public.create_activity(
  p_actor uuid, p_title text, p_category text, p_start_at timestamptz,
  p_place text, p_capacity integer, p_description text default ''
) returns text language plpgsql security definer set search_path = public as $$
declare v_id text; v_title text := trim(coalesce(p_title, '')); v_place text := trim(coalesce(p_place, ''));
begin
  perform _require(p_actor, 'request');
  if char_length(v_title) < 2 or char_length(v_title) > 80 then raise exception 'ตั้งชื่อกิจกรรม 2–80 ตัวอักษร'; end if;
  if p_category is null or p_category not in ('camp','competition','sport','exercise','study_buddy') then
    raise exception 'เลือกประเภทกิจกรรม';
  end if;
  if p_start_at is null or p_start_at < now() - interval '5 minutes' then
    raise exception 'เลือกวันเวลาที่ยังไม่ผ่านไป';
  end if;
  if v_place = '' then raise exception 'ระบุสถานที่'; end if;
  if p_capacity is null or p_capacity not between 2 and 50 then raise exception 'จำนวนคน 2–50 คน'; end if;
  if char_length(coalesce(p_description, '')) > 1000 then raise exception 'รายละเอียดยาวเกิน 1,000 ตัวอักษร'; end if;
  insert into activities (host_id, title, category, start_at, place, capacity, description)
  values (p_actor, v_title, p_category, p_start_at, v_place, p_capacity, trim(coalesce(p_description, '')))
  returning id into v_id;
  insert into activity_participants (activity_id, user_id) values (v_id, p_actor);
  return v_id;
end $$;

create or replace function public.join_activity(p_actor uuid, p_activity text)
returns void language plpgsql security definer set search_path = public as $$
declare a activities;
begin
  perform _require(p_actor);
  select * into a from activities where id = p_activity for update;
  if not found then raise exception 'ไม่พบกิจกรรม'; end if;
  if exists (select 1 from activity_participants where activity_id = a.id and user_id = p_actor) then return; end if;
  if (select count(*) from activity_participants where activity_id = a.id) >= a.capacity then
    raise exception 'กิจกรรมนี้เต็มแล้ว';
  end if;
  insert into activity_participants (activity_id, user_id) values (a.id, p_actor);
end $$;

create or replace function public.leave_activity(p_actor uuid, p_activity text)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform _require(p_actor);
  delete from activity_participants where activity_id = p_activity and user_id = p_actor;
end $$;

/* ================================================================== */
/* ของหาย / เจอของ                                                     */
/* ================================================================== */
create or replace function public.create_lost_found(
  p_actor uuid, p_type text, p_title text, p_description text, p_place text,
  p_valuable boolean default false, p_category text default 'other'
) returns text language plpgsql security definer set search_path = public as $$
declare v_id text; v_title text := trim(coalesce(p_title, ''));
begin
  perform _require(p_actor, 'request');
  if p_type is null or p_type not in ('lost','found') then raise exception 'เลือกว่าของหายหรือเจอของ'; end if;
  if char_length(v_title) < 2 or char_length(v_title) > 80 then raise exception 'ตั้งชื่อโพสต์ 2–80 ตัวอักษร'; end if;
  if coalesce(p_category, 'other') not in ('card','electronics','bag','bottle','book','key','other') then
    raise exception 'เลือกประเภทของ';
  end if;
  if char_length(coalesce(p_description, '')) > 600 then raise exception 'รายละเอียดยาวเกิน 600 ตัวอักษร'; end if;
  insert into lost_found (type, title, description, place, poster_id, valuable, category)
  values (p_type, v_title, trim(coalesce(p_description, '')), trim(coalesce(p_place, '')), p_actor,
          coalesce(p_valuable, false), coalesce(p_category, 'other'))
  returning id into v_id;
  return v_id;
end $$;

create or replace function public.resolve_lost_found(p_actor uuid, p_id text)
returns void language plpgsql security definer set search_path = public as $$
declare v_poster uuid;
begin
  perform _require(p_actor);
  select poster_id into v_poster from lost_found where id = p_id for update;
  if not found then raise exception 'ไม่พบโพสต์นี้'; end if;
  if v_poster <> p_actor and not is_admin(p_actor) then raise exception 'ปิดโพสต์ได้เฉพาะโพสต์ของคุณ'; end if;
  update lost_found set status = 'resolved' where id = p_id;
end $$;

/* ================================================================== */
/* ห่านประจำตัว                                                        */
/* ================================================================== */

-- [demo] เพิ่ม/ลดจำนวนงานสำเร็จเพื่อดูห่านกลายร่าง · ฉากฉลองตั้งโดย trigger _goose_evolution
create or replace function public.bump_goose(p_actor uuid, p_track text, p_by integer default 1)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform _require(p_actor);
  if p_track is null or p_track not in ('user','ant') then raise exception 'เลือกสายห่าน'; end if;
  if p_by is null or p_by not between -100 and 100 then raise exception 'จำนวนไม่ถูกต้อง'; end if;
  if p_track = 'user' then
    update profiles set requests_done = greatest(0, requests_done + p_by) where id = p_actor;
  else
    update profiles set ant_jobs_done = greatest(0, ant_jobs_done + p_by) where id = p_actor;
  end if;
end $$;

-- ดูฉากฉลองแล้ว
create or replace function public.clear_evolution(p_actor uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform _require(p_actor);
  update user_prefs set evolution = null where user_id = p_actor;
end $$;

/* ================================================================== */
/* ตัวช่วยเดโม (คนทดสอบมีบัญชีเดียว → บอทเล่นอีกฝั่ง)                  */
/* ================================================================== */

-- [demo] เลื่อนสถานะแทนอีกฝ่าย (simulateNext) — เรียกได้เฉพาะผู้ฝากหรือมดของงานนี้
create or replace function public.demo_simulate_next(p_actor uuid, p_task text)
returns void language plpgsql security definer set search_path = public as $$
declare t tasks;
begin
  perform _require(p_actor);
  t := _lock_task(p_task);
  if p_actor <> t.requester_id and p_actor is distinct from t.ant_id then
    raise exception 'จำลองได้เฉพาะงานของคุณ';
  end if;

  -- ฉันเป็นมด → จำลองฝั่งผู้ฝาก
  if t.ant_id = p_actor then
    if t.status = 'awaiting_payment' then
      perform pay_task(t.requester_id, t.id);
    elsif t.status in ('in_progress', 'delivered') then
      perform release_task(t.requester_id, t.id);
    end if;
    return;
  end if;

  -- ฉันเป็นผู้ฝาก → จำลองฝั่งมด
  case t.status
    when 'open' then
      perform accept_job(_pick_sim_ant(t.id), t.id);
    when 'awaiting_payment' then
      perform pay_task(p_actor, t.id);
    when 'paid' then
      perform start_job(t.ant_id, t.id);
    when 'in_progress' then
      perform deliver_job(t.ant_id, t.id, 'demo-photo');
    else
      return;
  end case;
end $$;

-- [demo] มดของงานนี้มีเหตุฉุกเฉินแล้วถอนตัว (ดูจากฝั่งผู้ฝาก)
create or replace function public.demo_runner_withdraw(p_actor uuid, p_task text)
returns void language plpgsql security definer set search_path = public as $$
declare t tasks;
begin
  perform _require(p_actor);
  t := _lock_task(p_task);
  if p_actor <> t.requester_id and p_actor is distinct from t.ant_id then
    raise exception 'จำลองได้เฉพาะงานของคุณ';
  end if;
  if t.ant_id is null or t.status not in ('awaiting_payment','paid','in_progress') then
    raise exception 'ยังไม่มีมดรับงานนี้ หรือส่งของไปแล้ว';
  end if;
  perform _runner_left(t.id, 'ant', 'emergency', 'จำลองเหตุฉุกเฉิน');
end $$;

-- [demo] ทำให้งาน/ประกาศของฉันหมดเวลาทันที แล้วกวาดปิด
create or replace function public.demo_expire(p_actor uuid, p_type text, p_id text)
returns void language plpgsql security definer set search_path = public as $$
declare v_owner uuid;
begin
  perform _require(p_actor);
  if p_type = 'task' then
    select requester_id into v_owner from tasks where id = p_id for update;
    if not found then raise exception 'ไม่พบงานนี้'; end if;
    if v_owner <> p_actor and not is_admin(p_actor) then raise exception 'จำลองได้เฉพาะงานของคุณ'; end if;
    update tasks set expires_at = now() - interval '1 second' where id = p_id and status = 'open';
  elsif p_type = 'request' then
    select requester_id into v_owner from service_requests where id = p_id for update;
    if not found then raise exception 'ไม่พบคำขอนี้'; end if;
    if v_owner <> p_actor and not is_admin(p_actor) then raise exception 'จำลองได้เฉพาะคำขอของคุณ'; end if;
    update service_requests set expires_at = now() - interval '1 second' where id = p_id and status = 'open';
  else
    raise exception 'ประเภทไม่ถูกต้อง';
  end if;
  perform _sweep_expired();
end $$;

-- [demo] เดินเวลาให้บอทเสนอราคาเข้ามาตามลำดับ (tickRequest + SIM_OFFERS)
-- หน้าประกาศเรียกทุก 2 วินาที: คนที่ไม่ใช่เจ้าของ = ไม่ทำอะไร (ไม่ error)
create or replace function public.demo_tick_request(p_actor uuid, p_request text)
returns void language plpgsql security definer set search_path = public as $$
declare
  r service_requests;
  v_elapsed numeric;
  s record;
  v_price integer;
begin
  perform _require(p_actor);
  perform _sweep_expired();
  select * into r from service_requests where id = p_request for update;
  if not found or r.requester_id <> p_actor or r.status <> 'open' or r.opened_at is null then return; end if;
  v_elapsed := extract(epoch from (now() - r.opened_at));
  for s in
    select * from (values
      (_demo_bot('ton'), 5, 0, 15, 'ว่างอยู่พอดี เดินผ่านแถวนั้นครับ'),
      (_demo_bot('nut'), 11, -5, 25, 'รับได้ครับ ขอเวลาเดินไปนิดนึง'),
      (_demo_bot('bank'), 19, 10, 10, 'อยู่ใกล้มาก ไปถึงใน 10 นาที')
    ) as sim(ant_id, after_sec, delta, eta, message)
  loop
    continue when v_elapsed < s.after_sec;
    continue when s.ant_id = r.requester_id;
    continue when not exists (select 1 from profiles where id = s.ant_id) or not can_run(s.ant_id);
    continue when exists (select 1 from offers where request_id = r.id and ant_id = s.ant_id);
    continue when is_blocked_between(s.ant_id, r.requester_id);
    v_price := least(500, greatest(10, coalesce(r.budget, 40) + s.delta));
    perform send_offer(s.ant_id, r.id, v_price, s.eta, s.message);
  end loop;
end $$;

-- [demo] ให้ผู้ฝาก (คนอื่น) ยอมรับข้อเสนอของฉัน → งานรอจ่าย · คืน id งาน
create or replace function public.demo_simulate_requester_accept(p_actor uuid, p_offer text)
returns text language plpgsql security definer set search_path = public as $$
declare o offers; r service_requests;
begin
  perform _require(p_actor);
  select * into o from offers where id = p_offer for update;
  if not found then raise exception 'ไม่พบข้อเสนอนี้'; end if;
  if o.ant_id <> p_actor then raise exception 'จำลองได้เฉพาะข้อเสนอของคุณ'; end if;
  select * into r from service_requests where id = o.request_id for update;
  if o.status <> 'active' or r.status <> 'open' then raise exception 'ข้อเสนอนี้ใช้ไม่ได้แล้ว'; end if;
  return accept_offer(r.requester_id, o.id);
end $$;

-- [demo] จำลองออเดอร์ใหม่เข้าร้านของฉัน (ผู้ซื้อ = บอท เมย์) · คืน id งาน
create or replace function public.demo_simulate_shop_order(p_actor uuid)
returns text language plpgsql security definer set search_path = public as $$
declare
  st stores;
  m menu_items;
  v_buyer uuid := _demo_bot('may');
  v_qty integer;
  v_point pickup_points;
  v_task text;
  v_thread text;
begin
  perform _require(p_actor);
  select * into st from stores where owner_id = p_actor;
  if not found then raise exception 'เปิดร้านก่อน'; end if;
  select * into m from menu_items
  where store_id = st.id and coalesce(stock, 1) > 0 and not sold_out
  order by created_at, id limit 1 for update;
  if not found then raise exception 'เพิ่มสินค้าที่ยังมีของก่อน'; end if;
  if v_buyer = p_actor then v_buyer := _demo_bot('ton'); end if;
  if not exists (select 1 from profiles where id = v_buyer) then
    raise exception 'ไม่มีผู้ซื้อจำลอง — โหลดข้อมูลตัวอย่าง (seed) ก่อน';
  end if;
  v_qty := least(2, coalesce(m.stock, 2));
  if m.stock is not null then update menu_items set stock = stock - v_qty where id = m.id; end if;
  select * into v_point from pickup_points where id = st.pickup_point_id;

  insert into tasks (kind, title, status, requester_id, ant_id, store_id, pickup_label,
                     dropoff_label, dropoff_point_id, items_total, fee)
  values ('food', st.name, 'awaiting_payment', v_buyer, p_actor, st.id, st.name || ' · ' || st.location,
          'รับเองที่ ' || coalesce(v_point.name, 'จุดนัดรับของร้าน'), v_point.id, m.price * v_qty, 0)
  returning id into v_task;
  insert into task_items (task_id, position, name, qty, price) values (v_task, 1, m.name, v_qty, m.price);
  insert into task_private (task_id, contact_phone) values (v_task, '09x-xxx-5555 (ตัวอย่าง)');
  perform _event(v_task, 'open');
  perform _event(v_task, 'awaiting_payment');
  v_thread := _ensure_task_thread(v_task);
  perform _system_message(v_thread, _user_name(v_buyer) || ' สั่ง ' || m.name || ' × ' || v_qty
    || ' · นัดรับที่จุดนัดรับของร้าน ผู้ซื้อกด “ได้รับของแล้ว” เงินเข้าร้านทันที');
  perform pay_task(v_buyer, v_task);
  perform _notify(p_actor, 'ออเดอร์ใหม่เข้าร้าน', _user_name(v_buyer) || ' สั่ง ' || m.name || ' × ' || v_qty, '/shop/manage');
  return v_task;
end $$;

-- [demo] ผู้ขายคนนี้ลงของใหม่ → ผู้ติดตามได้แจ้งเตือน "ของใหม่จาก …" · คืน id ประกาศ
create or replace function public.demo_seller_post_new(p_actor uuid, p_user uuid)
returns text language plpgsql security definer set search_path = public as $$
declare
  v_cat text;
  v_title text; v_price integer; v_lcat text; v_art text; v_tone text;
  v_id text;
  v_name text;
  f record;
begin
  perform _require(p_actor);
  if p_user = p_actor then raise exception 'ใช้กับร้านของคนอื่น'; end if;
  if p_user is null or not exists (select 1 from profiles where id = p_user) then raise exception 'ไม่พบผู้ใช้นี้'; end if;
  -- หมวดของสินค้าขายดีที่สุดของร้าน (ประกาศ + สินค้าในร้าน)
  select cat into v_cat from (
    select l.category as cat, l.sold_count as sold from listings l where l.seller_id = p_user and l.status <> 'sold'
    union all
    select case when m.art = 'drink' then 'drink' when m.art in ('snack','dessert') then 'snack' else 'food' end, m.sold_count
    from menu_items m join stores s on s.id = m.store_id where s.owner_id = p_user
  ) x order by sold desc limit 1;
  -- DEMO_NEW_ITEMS ใน mock
  select title, price, lcat, art, tone into v_title, v_price, v_lcat, v_art, v_tone from (values
    ('food', 'ข้าวผัดกะเพรากล่องใหม่ (สั่งล่วงหน้า)', 45, 'food', 'rice', 'orange'),
    ('snack', 'คุกกี้ช็อกชิปรสใหม่ ถุงเล็ก', 35, 'snack', 'dessert', 'sun'),
    ('drink', 'ชาเขียวมะลิขวด รสใหม่', 35, 'drink', 'drink', 'grass'),
    ('other', 'สติกเกอร์ลายใหม่ ชุดพิเศษ', 29, 'sticker', null, 'red')
  ) as d(key, title, price, lcat, art, tone)
  where key = case when v_cat in ('food','snack','drink') then v_cat else 'other' end;

  insert into listings (seller_id, title, price, condition, category, description, pickup_point_id, tone, art, is_example)
  values (p_user, v_title, v_price, 'new', v_lcat, 'ของใหม่ล่าสุดของร้านนี้ (ตัวอย่าง)',
          (select id from pickup_points where id = 'pp-library'), v_tone, v_art, true)
  returning id into v_id;

  v_name := _user_name(p_user);
  for f in select follower_id from follows where followee_id = p_user loop
    perform _notify(f.follower_id, 'ของใหม่จาก ' || v_name, v_title, '/market/' || v_id, 'market');
  end loop;
  insert into storefronts (user_id, updated_at) values (p_user, now())
  on conflict (user_id) do update set updated_at = now();
  return v_id;
end $$;
