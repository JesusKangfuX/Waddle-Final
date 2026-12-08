-- Waddle · migration v2-3: กติกาใหม่ของ frontend (Modhiw-main 7 ธ.ค.) บนฐานจริง
--   D-048/D-057 คนฝากตั้งค่าหิ้วเอง · 0 = ให้คนรับงานเสนอราคา · D-054 ข้อเสนอค่าหิ้ว · D-071 แก้/ลบงาน
--   D-050 งานในมอ/ตลาดเฉพาะคน มจธ. · D-082 จุดนัดรับของฉัน · D-091 ยืนยันตัวตนอัตโนมัติ
--   D-101 ส่งมอบแบบวางไว้ต้องมีรูป + โอนอัตโนมัติ · D-114 ตะกร้ารวมร้านในศูนย์อาหารเดียวกัน · D-115 ผู้ช่วยร้าน
-- ทุกฟังก์ชันที่ชื่อไม่ขึ้นต้นด้วย _ เรียกผ่าน /api/rpc (service role) โดยส่ง p_actor = ผู้ใช้ที่ล็อกอิน

/* ================================================================== */
/* ตัวช่วย                                                              */
/* ================================================================== */
create or replace function public._campus_only(p_actor uuid)
returns void language plpgsql stable security definer set search_path = public as $$
begin
  if coalesce((select type from accounts where user_id = p_actor), '') <> 'kmutt' then
    raise exception 'งานในมอและตลาดนักศึกษาใช้ได้เฉพาะคน มจธ. — บุคคลทั่วไปจ้างฟรีแลนซ์ได้';
  end if;
end $$;

-- ได้คนรับงานแล้ว: ปิดข้อเสนออื่น · รอจ่าย · เปิดห้องแชท
create or replace function public._assign_runner(p_task text, p_ant uuid, p_message text default null)
returns text language plpgsql security definer set search_path = public as $$
declare t tasks; v_thread text;
begin
  select * into t from tasks where id = p_task;
  update task_bids set status = case when ant_id = p_ant then 'accepted' else 'closed' end
  where task_id = p_task and status = 'active';
  update tasks set ant_id = p_ant, status = 'awaiting_payment', expires_at = null, updated_at = now() where id = p_task;
  perform _event(p_task, 'awaiting_payment');
  v_thread := _ensure_task_thread(p_task);
  if p_message is not null then perform _system_message(v_thread, p_message); end if;
  perform _system_message(v_thread, _user_name(p_ant) || ' รับงานแล้ว · คนฝากชำระเงิน (DEMO) แล้วคนรับงานจึงเริ่มงาน');
  return v_thread;
end $$;

-- เวลานัดของงาน (ฝากของแบบนัดเวลา · จองที่นั่งวันอื่น) ตามเวลาไทย
create or replace function public._scheduled_at(p_gift jsonb, p_library jsonb)
returns timestamptz language plpgsql immutable set search_path = public as $$
begin
  if nullif(p_gift->>'deliverAt', '') is not null then return (p_gift->>'deliverAt')::timestamptz; end if;
  if p_library is not null and coalesce(p_library->>'startTime', 'asap') <> 'asap' and nullif(p_library->>'date', '') is not null then
    return ((left(p_library->>'date', 10) || ' ' || (p_library->>'startTime'))::timestamp at time zone 'Asia/Bangkok');
  end if;
  return null;
end $$;

/* ================================================================== */
/* โพสต์งานในมอ (D-048 · D-057)                                         */
/* ================================================================== */
drop function if exists public.create_task(uuid, text, text, jsonb, jsonb, jsonb, integer, text, integer, text, jsonb, jsonb, jsonb, jsonb);
create or replace function public.create_task(
  p_actor uuid,
  p_kind text,
  p_title text,
  p_pickup jsonb,
  p_dropoff jsonb,
  p_items jsonb default '[]'::jsonb,
  p_fee integer default 0,
  p_note text default null,
  p_wait_minutes integer default null,
  p_listing_id text default null,
  p_laundry jsonb default null,
  p_library jsonb default null,
  p_parcel jsonb default null,
  p_gift jsonb default null,
  p_suggested_fee integer default null,
  p_request_category text default null,
  p_print jsonb default null
) returns text language plpgsql security definer set search_path = public as $$
declare
  v_title text := trim(coalesce(p_title, ''));
  v_items jsonb := coalesce(p_items, '[]'::jsonb);
  v_open boolean := coalesce(p_fee, 0) = 0;
  v_fee integer := coalesce(p_fee, 0);
  v_wait integer;
  v_at timestamptz;
  v_id text;
  v_total integer := 0;
  v_pos integer := 0;
  v_item jsonb;
  v_listing listings;
  v_pickup_point text := nullif(p_pickup->>'pointId', '');
  v_dropoff_point text := nullif(p_dropoff->>'pointId', '');
begin
  perform _require(p_actor, 'request');
  perform _campus_only(p_actor);
  if p_kind is null or p_kind not in ('parcel','gift','laundry','library','market','custom') then raise exception 'ประเภทงานไม่ถูกต้อง'; end if;
  if char_length(v_title) < 2 or char_length(v_title) > 120 then raise exception 'ตั้งชื่องานให้ชัดขึ้น (2–120 ตัวอักษร)'; end if;
  if coalesce(trim(p_pickup->>'label'), '') = '' or coalesce(trim(p_dropoff->>'label'), '') = '' then raise exception 'ระบุจุดรับและจุดส่ง'; end if;
  if v_pickup_point is not null and not exists (select 1 from pickup_points where id = v_pickup_point and (owner_id is null or owner_id = p_actor))
     or v_dropoff_point is not null and not exists (select 1 from pickup_points where id = v_dropoff_point and (owner_id is null or owner_id = p_actor)) then
    raise exception 'ไม่พบจุดนัดรับที่เลือก';
  end if;
  if jsonb_typeof(v_items) <> 'array' or jsonb_array_length(v_items) > 20 then raise exception 'รายการของไม่ถูกต้อง (สูงสุด 20 รายการ)'; end if;
  if char_length(coalesce(p_note, '')) > 400 then raise exception 'หมายเหตุยาวเกิน 400 ตัวอักษร'; end if;
  -- ค่าหิ้ว: คนฝากตั้งเองทุกฟอร์ม ฿5–500 · 0 = ให้คนรับงานเสนอราคา
  if not v_open and v_fee not between 5 and 500 then raise exception 'ค่าหิ้วต้องอยู่ระหว่าง ฿5–500'; end if;
  if p_request_category is not null and p_request_category not in ('buy','deliver','carry','queue','print','borrow','other') then
    raise exception 'หมวดงานไม่ถูกต้อง';
  end if;
  v_at := _scheduled_at(p_gift, p_library);
  if v_at is not null and v_at < now() then raise exception 'วันเวลาที่เลือกผ่านไปแล้ว เลือกใหม่อีกครั้ง'; end if;

  if p_kind = 'market' then
    select * into v_listing from listings where id = p_listing_id for update;
    if not found then raise exception 'ไม่พบสินค้านี้'; end if;
    if v_listing.seller_id = p_actor then raise exception 'นี่คือสินค้าของคุณเอง'; end if;
    if v_listing.status <> 'available' then raise exception 'สินค้านี้ติดจองหรือขายไปแล้ว'; end if;
    update listings set status = 'reserved' where id = v_listing.id;  -- ติดจองทันทีที่โพสต์ (D-050)
    if jsonb_array_length(v_items) = 0 then
      v_items := jsonb_build_array(jsonb_build_object('name', v_listing.title, 'qty', 1, 'price', v_listing.price));
    end if;
  end if;

  -- เวลารอคนรับ: ที่ส่งมา > งานนัดล่วงหน้า (จนก่อนเวลานัดเล็กน้อย) > ค่าตั้งต้นตามประเภท
  v_wait := case
    when p_wait_minutes between 5 and 20160 then p_wait_minutes
    when v_at is not null and floor(extract(epoch from (v_at - now())) / 60) - case when p_gift is not null then 30 else 15 end > _wait_minutes(p_kind)
      then (floor(extract(epoch from (v_at - now())) / 60) - case when p_gift is not null then 30 else 15 end)::integer
    else _wait_minutes(p_kind) end;

  insert into tasks (kind, title, requester_id, listing_id, pickup_label, pickup_point_id, dropoff_label, dropoff_point_id,
                     fee, note, expires_at, laundry, library, parcel, gift, open_price, suggested_fee, request_category, print)
  values (p_kind, v_title, p_actor, case when p_kind = 'market' then p_listing_id end,
          trim(p_pickup->>'label'), v_pickup_point, trim(p_dropoff->>'label'), v_dropoff_point,
          v_fee, nullif(trim(coalesce(p_note, '')), ''), now() + make_interval(mins => v_wait),
          p_laundry, p_library, p_parcel, p_gift, v_open, case when v_open then p_suggested_fee end, p_request_category, p_print)
  returning id into v_id;

  for v_item in select * from jsonb_array_elements(v_items) loop
    v_pos := v_pos + 1;
    if coalesce(trim(v_item->>'name'), '') = '' then raise exception 'ระบุชื่อของรายการที่ %', v_pos; end if;
    if coalesce((v_item->>'qty')::integer, 0) not between 1 and 99 then raise exception 'จำนวนต้องอยู่ระหว่าง 1–99'; end if;
    if coalesce((v_item->>'price')::integer, -1) not between 0 and 5000 then raise exception 'ราคาของต้องอยู่ระหว่าง ฿0–5,000'; end if;
    insert into task_items (task_id, position, name, qty, price, detail)
    values (v_id, v_pos, left(trim(v_item->>'name'), 80), (v_item->>'qty')::integer, (v_item->>'price')::integer,
            nullif(left(trim(coalesce(v_item->>'detail', '')), 200), ''));
    v_total := v_total + (v_item->>'qty')::integer * (v_item->>'price')::integer;
  end loop;
  update tasks set items_total = v_total where id = v_id;

  insert into task_private (task_id, contact_phone, dropoff_detail)
  values (v_id, coalesce((select phone from accounts where user_id = p_actor), ''),
          nullif(left(trim(coalesce(p_dropoff->>'privateDetail', '')), 200), ''));
  perform _event(v_id, 'open');
  perform _notify(p_actor, case when v_open then 'โพสต์งานแล้ว รอคนเสนอราคา' else 'โพสต์งานแล้ว รอคนรับ' end,
    '"' || v_title || '" ' || case when v_open then 'คนรับงานจะเสนอค่าหิ้วมาให้เลือก' else 'ใครว่างก็กดรับได้' end
    || ' ถ้าไม่มีใครรับภายใน ' || _wait_text(v_wait) || ' งานจะปิดเอง', '/tasks/' || v_id);
  return v_id;
end $$;

-- แก้ไขงานที่ยังไม่มีคนรับ: หมายเหตุ ค่าหิ้ว จุดส่ง → ข้อเสนอเดิมปิดทั้งหมด (D-071)
create or replace function public.update_task(p_actor uuid, p_task text, p_note text, p_fee integer, p_dropoff_point text default null)
returns void language plpgsql security definer set search_path = public as $$
declare t tasks; p pickup_points; v_fee integer := coalesce(p_fee, 0); v_open boolean;
begin
  perform _require(p_actor);
  t := _lock_task(p_task);
  if t.requester_id <> p_actor then raise exception 'แก้ไขได้เฉพาะงานของคุณ'; end if;
  if t.status <> 'open' then raise exception 'มีคนรับงานแล้ว แก้ไขไม่ได้ — ยกเลิกแล้วฝากใหม่ หรือคุยกับคนรับงานในแชท'; end if;
  v_open := v_fee = 0;
  if not v_open and v_fee not between 5 and 500 then raise exception 'ค่าหิ้วต้องอยู่ระหว่าง ฿5–500'; end if;
  if char_length(coalesce(p_note, '')) > 400 then raise exception 'หมายเหตุยาวเกิน 400 ตัวอักษร'; end if;
  if p_dropoff_point is not null and p_dropoff_point is distinct from t.dropoff_point_id then
    select * into p from pickup_points where id = p_dropoff_point and (owner_id is null or owner_id = p_actor);
    if not found then raise exception 'ไม่พบจุดนัดรับนี้'; end if;
    update tasks set
      pickup_label = case when pickup_label = dropoff_label then p.name else pickup_label end,
      pickup_point_id = case when pickup_label = dropoff_label then p.id else pickup_point_id end,
      dropoff_label = p.name, dropoff_point_id = p.id
    where id = t.id;
  end if;
  update tasks set note = nullif(trim(coalesce(p_note, '')), ''), fee = v_fee, open_price = v_open,
    suggested_fee = case when v_open then coalesce(suggested_fee, 20) else suggested_fee end,
    edited_at = now(), updated_at = now()
  where id = t.id;
  update task_bids set status = 'closed' where task_id = t.id and status = 'active';
end $$;

-- ลบงานที่หมดเวลา/ยกเลิกแล้วออกจากรายการของฉัน
create or replace function public.delete_task(p_actor uuid, p_task text)
returns void language plpgsql security definer set search_path = public as $$
declare t tasks;
begin
  perform _require(p_actor);
  t := _lock_task(p_task);
  if t.requester_id <> p_actor then raise exception 'ลบได้เฉพาะงานของคุณ'; end if;
  if t.status not in ('expired', 'cancelled') then raise exception 'ลบได้เฉพาะงานที่หมดเวลาหรือยกเลิกแล้ว'; end if;
  delete from tasks where id = t.id;
end $$;

/* ================================================================== */
/* ข้อเสนอค่าหิ้ว (D-054 · D-057)                                       */
/* ================================================================== */
create or replace function public.bid_job(p_actor uuid, p_task text, p_fee integer, p_message text default null)
returns void language plpgsql security definer set search_path = public as $$
declare t tasks; v_msg text := left(trim(coalesce(p_message, '')), 120);
begin
  perform _require(p_actor, 'run');
  perform _sweep_expired();
  t := _lock_task(p_task);
  if t.status = 'expired' then raise exception 'งานนี้หมดเวลาแล้ว'; end if;
  if t.status <> 'open' or t.ant_id is not null then raise exception 'งานนี้มีคนรับไปแล้ว'; end if;
  if t.requester_id = p_actor then raise exception 'เสนอราคางานของตัวเองไม่ได้'; end if;
  if exists (select 1 from stores s where s.id = t.store_id and s.owner_id is not null and s.delivery = 'pickup') then
    raise exception 'งานนี้เสนอค่าหิ้วไม่ได้';
  end if;
  if is_blocked_between(p_actor, t.requester_id) then raise exception 'เสนอราคางานนี้ไม่ได้'; end if;
  if p_fee is null or p_fee not between 5 and 500 then raise exception 'ค่าหิ้ว ฿5–500 (จำนวนเต็มบาท)'; end if;
  if not t.open_price and p_fee = t.fee then raise exception 'ราคาเท่ากับที่คนฝากตั้งไว้ — กดรับงานได้เลย'; end if;
  update task_bids set status = 'withdrawn' where task_id = t.id and ant_id = p_actor and status = 'active';
  insert into task_bids (task_id, ant_id, fee, message) values (t.id, p_actor, p_fee, nullif(v_msg, ''));
  perform _notify(t.requester_id, _user_name(p_actor) || ' เสนอค่าหิ้ว ฿' || p_fee,
    '"' || t.title || '" — เลือกข้อเสนอที่ชอบได้เลย', '/tasks/' || t.id);
end $$;

create or replace function public.withdraw_bid(p_actor uuid, p_task text)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform _require(p_actor);
  update task_bids set status = 'withdrawn' where task_id = p_task and ant_id = p_actor and status = 'active';
  if not found then raise exception 'ไม่มีข้อเสนอที่ยังรอคนฝากตอบ'; end if;
end $$;

create or replace function public.accept_bid(p_actor uuid, p_task text, p_bid text)
returns void language plpgsql security definer set search_path = public as $$
declare t tasks; b task_bids;
begin
  perform _require(p_actor);
  t := _lock_task(p_task);
  if t.requester_id <> p_actor then raise exception 'เลือกข้อเสนอได้เฉพาะงานของคุณ'; end if;
  if t.status <> 'open' or t.ant_id is not null then raise exception 'งานนี้มีคนรับแล้ว'; end if;
  select * into b from task_bids where id = p_bid and task_id = t.id and status = 'active';
  if not found then raise exception 'ข้อเสนอนี้ปิดไปแล้ว'; end if;
  update tasks set fee = b.fee, was_open_price = was_open_price or open_price, open_price = false where id = t.id;
  perform _assign_runner(t.id, b.ant_id, 'คนฝากเลือกข้อเสนอค่าหิ้ว ฿' || b.fee || ' ของ' || _user_name(b.ant_id));
  perform _notify(b.ant_id, 'คนฝากเลือกข้อเสนอของคุณ',
    '"' || t.title || '" ค่าหิ้ว ฿' || b.fee || ' · รอคนฝากชำระเงินแล้วเริ่มงานได้', '/ant/jobs/' || t.id);
end $$;

create or replace function public.decline_bid(p_actor uuid, p_task text, p_bid text)
returns void language plpgsql security definer set search_path = public as $$
declare t tasks;
begin
  perform _require(p_actor);
  select * into t from tasks where id = p_task;
  if not found or t.requester_id <> p_actor then raise exception 'ปฏิเสธได้เฉพาะงานของคุณ'; end if;
  update task_bids set status = 'declined' where id = p_bid and task_id = t.id and status = 'active';
end $$;

-- [demo] คนรับงานตัวอย่างเสนอค่าหิ้วเข้ามาที่งานของฉัน
create or replace function public.demo_task_bid(p_actor uuid, p_task text)
returns void language plpgsql security definer set search_path = public as $$
declare
  t tasks;
  v_taken integer;
  v_who uuid;
  v_base integer;
  v_fee integer;
  v_lines text[] := array['ของหนักหน่อย ขอเพิ่มนิดนึงนะครับ ไปได้ใน 15 นาที', 'ตอนนี้อยู่ใกล้ ๆ เลย รับได้ทันทีถ้าโอเคราคานี้', 'ขอบวกค่าเดินอีกนิด ส่งถึงหน้าห้องให้เลย'];
begin
  perform _require(p_actor);
  t := _lock_task(p_task);
  if t.requester_id <> p_actor or t.status <> 'open' or t.ant_id is not null then raise exception 'งานนี้ไม่ได้รอคนรับแล้ว'; end if;
  select count(*) into v_taken from task_bids where task_id = t.id and status = 'active';
  select u into v_who from unnest(array[
      '00000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000008',
      '00000000-0000-4000-8000-000000000005', '00000000-0000-4000-8000-000000000006']::uuid[]) with ordinality as x(u, i)
  where u <> p_actor and exists (select 1 from profiles where id = u)
    and not exists (select 1 from task_bids where task_id = t.id and ant_id = u and status = 'active')
    and not is_blocked_between(p_actor, u)
  order by i limit 1;
  if v_who is null then raise exception 'มีข้อเสนอจากคนรับงานตัวอย่างครบแล้ว'; end if;
  v_base := case when t.open_price then coalesce(t.suggested_fee, 20) else t.fee end;
  v_fee := least(500, case when t.open_price then v_base + 5 * v_taken else v_base + 5 * (v_taken + 1) + 5 end);
  insert into task_bids (task_id, ant_id, fee, message) values (t.id, v_who, v_fee, v_lines[(v_taken % 3) + 1]);
  perform _notify(p_actor, _user_name(v_who) || ' เสนอค่าหิ้ว ฿' || v_fee,
    case when t.open_price then '"' || t.title || '" — เลือกข้อเสนอที่ชอบได้เลย'
         else '"' || t.title || '" — เลือกข้อเสนอ หรือรอคนรับในราคาเดิม ฿' || t.fee || ' ก็ได้' end, '/tasks/' || t.id);
end $$;

-- [demo] คนฝากเลือกข้อเสนอค่าหิ้วของฉัน (ฉันเป็นคนรับงาน)
create or replace function public.demo_accept_my_bid(p_actor uuid, p_task text)
returns void language plpgsql security definer set search_path = public as $$
declare t tasks; b task_bids;
begin
  perform _require(p_actor);
  t := _lock_task(p_task);
  select * into b from task_bids where task_id = t.id and ant_id = p_actor and status = 'active';
  if not found or t.status <> 'open' or t.ant_id is not null then raise exception 'ไม่มีข้อเสนอของคุณที่รอคนฝากตอบ'; end if;
  update tasks set fee = b.fee, was_open_price = was_open_price or open_price, open_price = false where id = t.id;
  perform _assign_runner(t.id, p_actor, 'คนฝากเลือกข้อเสนอค่าหิ้ว ฿' || b.fee || ' ของ' || _user_name(p_actor));
  perform _notify(p_actor, 'คนฝากเลือกข้อเสนอของคุณ',
    '"' || t.title || '" ค่าหิ้ว ฿' || b.fee || ' · รอคนฝากชำระเงินแล้วเริ่มงานได้', '/ant/jobs/' || t.id);
end $$;

-- รับงานราคาที่ตั้งไว้ · งานที่ให้เสนอราคาต้องเสนอแทน
create or replace function public.accept_job(p_actor uuid, p_task text)
returns void language plpgsql security definer set search_path = public as $$
declare t tasks;
begin
  perform _require(p_actor, 'run');
  perform _sweep_expired();
  t := _lock_task(p_task);
  if t.status = 'expired' then raise exception 'งานนี้หมดเวลาแล้ว'; end if;
  if t.status <> 'open' or t.ant_id is not null then raise exception 'งานนี้มีคนรับไปแล้ว'; end if;
  if t.requester_id = p_actor then raise exception 'รับงานของตัวเองไม่ได้'; end if;
  if t.open_price then raise exception 'งานนี้คนฝากรอข้อเสนอ — กด “เสนอราคา” แทน'; end if;
  if is_blocked_between(p_actor, t.requester_id) then raise exception 'รับงานนี้ไม่ได้'; end if;
  perform _assign_runner(t.id, p_actor);
  perform _notify(t.requester_id, 'มีคนรับงานแล้ว',
    _user_name(p_actor) || ' รับงาน "' || t.title || '" · ชำระเงินเพื่อให้เริ่มงาน', '/tasks/' || t.id);
end $$;

/* ================================================================== */
/* ส่งมอบ + โอนอัตโนมัติ (D-101)                                       */
/* ================================================================== */
drop function if exists public.deliver_job(uuid, text, text);
create or replace function public.deliver_job(p_actor uuid, p_task text, p_photo text default null, p_handoff text default 'hand')
returns void language plpgsql security definer set search_path = public as $$
declare t tasks; v_photo text; v_handoff text := coalesce(p_handoff, 'hand');
begin
  perform _require(p_actor);
  t := _lock_task(p_task);
  if t.ant_id is distinct from p_actor then raise exception 'ไม่ใช่งานของคุณ'; end if;
  if t.status <> 'in_progress' then raise exception 'เริ่มทำงานก่อนจึงแจ้งส่งของได้'; end if;
  if v_handoff not in ('hand', 'drop') then raise exception 'เลือกวิธีส่งมอบ'; end if;
  v_photo := _own_storage_file('handoff', t.id, p_photo, 'รูปส่งของไม่ถูกต้อง แนบรูปใหม่อีกครั้ง');
  -- วางไว้ให้ (ไม่ได้ส่งถึงมือ) ต้องมีรูปเป็นหลักฐาน — แทนรหัส 4 หลัก
  if v_handoff = 'drop' and v_photo is null then raise exception 'วางของไว้ให้: ถ่ายรูปตอนวางของไว้เป็นหลักฐานก่อน'; end if;
  update tasks set handoff_photo = coalesce(v_photo, handoff_photo), handoff = v_handoff,
    auto_release_at = now() + interval '12 hours' where id = t.id;
  perform _set_status(t.id, 'delivered');
  perform _system_message(t.thread_id, 'คนรับงานแจ้งว่า' || case when v_handoff = 'drop' then 'วางของไว้ให้แล้ว (มีรูป)' else 'ส่งของถึงมือแล้ว' end
    || ' · คนฝากได้ของครบแล้วกด “ได้รับของแล้ว” · ไม่ตอบใน 12 ชม. ระบบโอนให้อัตโนมัติ');
  perform _notify(t.requester_id, 'คนรับงานแจ้งว่าส่งของแล้ว',
    'ได้ของครบแล้วกด “ได้รับของแล้ว” เพื่อโอนเงินให้คนรับงาน — ' || t.title, '/tasks/' || t.id);
end $$;

-- ออกจาก delivered (ยืนยัน ขอแก้ แจ้งปัญหา) = หยุดนับเวลาโอนอัตโนมัติ
create or replace function public._clear_auto_release()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status <> 'delivered' then new.auto_release_at := null; end if;
  return new;
end $$;
drop trigger if exists tasks_clear_auto_release on public.tasks;
create trigger tasks_clear_auto_release before update of status on public.tasks
  for each row when (old.status = 'delivered' and new.status is distinct from 'delivered')
  execute function public._clear_auto_release();

-- ปิดงานหมดเวลา + สินค้าตลาดที่ติดจองกลับมาว่าง + โอนอัตโนมัติเมื่อเลยเวลา
create or replace function public._sweep_expired()
returns boolean language plpgsql security definer set search_path = public as $$
declare
  r record;
  v_changed boolean := false;
begin
  for r in
    select id, requester_id, title, listing_id from tasks
    where status = 'open' and expires_at is not null and expires_at <= now()
    for update skip locked
  loop
    update tasks set status = 'expired', updated_at = now(),
      closed_reason = 'ไม่มีคนรับงานภายในเวลาที่กำหนด งานปิดอัตโนมัติ'
    where id = r.id;
    update task_bids set status = 'closed' where task_id = r.id and status = 'active';
    if r.listing_id is not null then update listings set status = 'available' where id = r.listing_id and status = 'reserved'; end if;
    perform _event(r.id, 'expired');
    perform _notify(r.requester_id, 'ไม่มีคนรับงาน',
      '"' || r.title || '" ถูกนำออกจากบอร์ดแล้ว โพสต์ใหม่ได้จากประวัติ', '/tasks/' || r.id);
    v_changed := true;
  end loop;

  for r in
    select id, requester_id, title from service_requests
    where status = 'open' and expires_at < now()
    for update skip locked
  loop
    update service_requests set status = 'expired' where id = r.id;
    update offers set status = 'closed' where request_id = r.id and status = 'active';
    perform _notify(r.requester_id, 'หมดเวลา ไม่มีใครเสนอราคาที่ถูกเลือก',
      '"' || r.title || '" ถูกนำออกจากบอร์ดแล้ว', '/request/' || r.id);
    v_changed := true;
  end loop;

  for r in
    select id, requester_id, ant_id, title, thread_id from tasks
    where status = 'delivered' and auto_release_at is not null and auto_release_at <= now()
    for update skip locked
  loop
    update tasks set auto_released = true where id = r.id;
    perform _release_funds(r.id);
    perform _system_message(r.thread_id, 'ระบบโอนเงินอัตโนมัติแล้ว — ไม่ได้ยืนยันหรือแจ้งปัญหาภายใน 12 ชม.');
    perform _notify(r.requester_id, 'ระบบโอนเงินอัตโนมัติแล้ว', '"' || r.title || '" — ไม่ได้ยืนยันหรือแจ้งปัญหาภายใน 12 ชม.', '/tasks/' || r.id);
    v_changed := true;
  end loop;
  return v_changed;
end $$;

-- [demo] ทำเหมือนเลยเวลาโอนอัตโนมัติแล้ว
create or replace function public.demo_auto_release(p_actor uuid, p_task text)
returns void language plpgsql security definer set search_path = public as $$
declare t tasks;
begin
  perform _require(p_actor);
  t := _lock_task(p_task);
  if p_actor <> t.requester_id and p_actor is distinct from t.ant_id then raise exception 'จำลองได้เฉพาะงานของคุณ'; end if;
  if t.status <> 'delivered' then raise exception 'ใช้ได้หลังส่งของ/ส่งงานแล้วและรอยืนยัน'; end if;
  update tasks set auto_release_at = now() - interval '1 second' where id = t.id;
  perform _sweep_expired();
end $$;

-- [demo] เดินขั้นถัดไป: งานที่ให้เสนอราคา → ใช้ราคาแนะนำ · ส่งของแบบส่งถึงมือ
create or replace function public.demo_simulate_next(p_actor uuid, p_task text)
returns void language plpgsql security definer set search_path = public as $$
declare t tasks; v_ant uuid;
begin
  perform _require(p_actor);
  t := _lock_task(p_task);
  if p_actor <> t.requester_id and p_actor is distinct from t.ant_id then raise exception 'จำลองได้เฉพาะงานของคุณ'; end if;
  if t.ant_id = p_actor then
    if t.status = 'awaiting_payment' then perform pay_task(t.requester_id, t.id);
    elsif t.status in ('in_progress', 'delivered') then perform release_task(t.requester_id, t.id);
    end if;
    return;
  end if;
  case t.status
    when 'open' then
      v_ant := _pick_sim_ant(t.id);
      if t.open_price then
        update tasks set fee = coalesce(suggested_fee, 20), open_price = false, was_open_price = true where id = t.id;
      end if;
      perform _assign_runner(t.id, v_ant);
      perform _notify(t.requester_id, 'มีคนรับงานแล้ว', _user_name(v_ant) || ' รับงาน "' || t.title || '" · ชำระเงินเพื่อให้เริ่มงาน', '/tasks/' || t.id);
    when 'awaiting_payment' then perform pay_task(p_actor, t.id);
    when 'paid' then perform start_job(t.ant_id, t.id);
    when 'in_progress' then
      perform deliver_job(t.ant_id, t.id, null, 'hand');
      update tasks set handoff_photo = 'demo-photo' where id = t.id and handoff_photo is null;
    else return;
  end case;
end $$;

/* ================================================================== */
/* ตะกร้า: รวมร้านในศูนย์อาหารเดียวกัน (D-114) · ค่าหิ้วที่ผู้สั่งตั้ง        */
/* ================================================================== */
create or replace function public._store_group(s stores)
returns text language sql immutable as $$
  select case when s.canteen = 'campus' then 'campus:' || s.location else coalesce(s.canteen, 'store:' || s.id) end
$$;

drop function if exists public.cart_add(uuid, text, text, jsonb, integer, text);
create or replace function public.cart_add(
  p_actor uuid, p_store text, p_item text, p_options jsonb default '[]'::jsonb, p_qty integer default 1, p_note text default '',
  p_replace boolean default false
) returns jsonb language plpgsql security definer set search_path = public as $$
declare
  c carts; s stores; cs stores; m menu_items; v_opts jsonb; v_split boolean; v_lines jsonb;
begin
  perform _require(p_actor);
  select * into s from stores where id = p_store;
  if not found then raise exception 'ไม่พบร้านนี้'; end if;
  select * into m from menu_items where id = p_item and store_id = s.id;
  if not found then raise exception 'ไม่พบเมนูนี้'; end if;
  if not s.is_open and not s.preorder then raise exception 'ร้านปิดอยู่ตอนนี้'; end if;
  if m.sold_out or m.stock = 0 then raise exception '% หมดแล้ว', m.name; end if;
  if p_qty is null or p_qty not between 1 and 99 then raise exception 'จำนวนต้องอยู่ระหว่าง 1–99'; end if;
  if m.stock is not null and p_qty > m.stock then raise exception '% เหลือ % ชิ้น', m.name, m.stock; end if;
  if char_length(coalesce(p_note, '')) > 200 then raise exception 'หมายเหตุยาวเกิน 200 ตัวอักษร'; end if;
  v_opts := _resolve_options(m, p_options);
  c := _cart_for_update(p_actor);
  select * into cs from stores where id = c.store_id;
  v_split := jsonb_array_length(c.lines) > 0 and cs.id is not null and _store_group(cs) <> _store_group(s);
  if v_split and not coalesce(p_replace, false) then return jsonb_build_object('replacedStore', false, 'split', true); end if;
  v_lines := case when v_split or jsonb_array_length(c.lines) = 0 then '[]'::jsonb else c.lines end;
  if jsonb_array_length(v_lines) >= 30 then raise exception 'ตะกร้าเต็มแล้ว (สูงสุด 30 รายการ)'; end if;
  v_lines := v_lines || jsonb_build_array(jsonb_build_object(
    'lineId', gen_id('cl'), 'itemId', m.id, 'storeId', s.id, 'storeName', s.name, 'name', m.name, 'art', m.art,
    'basePrice', m.price, 'options', v_opts, 'qty', p_qty, 'note', trim(coalesce(p_note, ''))));
  update carts set
    store_id = case when v_split or jsonb_array_length(c.lines) = 0 then s.id else store_id end,
    lines = v_lines,
    round_id = case when v_split then null else round_id end
  where user_id = p_actor;
  return jsonb_build_object('replacedStore', v_split, 'split', false);
end $$;

drop function if exists public.checkout_cart(uuid, text);
create or replace function public.checkout_cart(p_actor uuid, p_note text default null, p_fee integer default null)
returns text language plpgsql security definer set search_path = public as $$
declare
  c carts; s stores; r order_rounds; m menu_items;
  v_line jsonb; v_opts jsonb; v_need record;
  v_shop_pickup boolean; v_pre boolean; v_open boolean;
  v_shop_point pickup_points; v_point pickup_points;
  v_fee integer; v_ant uuid; v_id text; v_pos integer := 0; v_total integer := 0; v_price integer; v_detail text;
  v_thread text; v_summary text; v_names text[]; v_multi boolean; v_title text; v_pickup text;
begin
  perform _require(p_actor, 'request');
  perform _campus_only(p_actor);
  c := _cart_for_update(p_actor);
  select * into s from stores where id = c.store_id;
  if not found or jsonb_array_length(c.lines) = 0 then raise exception 'ตะกร้าว่าง'; end if;
  if s.owner_id = p_actor then raise exception 'สั่งซื้อจากร้านของตัวเองไม่ได้'; end if;
  if char_length(coalesce(p_note, '')) > 400 then raise exception 'หมายเหตุยาวเกิน 400 ตัวอักษร'; end if;

  for v_need in
    select l->>'itemId' as item_id, sum((l->>'qty')::integer)::integer as qty from jsonb_array_elements(c.lines) l group by 1
  loop
    select * into m from menu_items where id = v_need.item_id for update;
    if not found then raise exception 'มีเมนูที่ร้านเลิกขายแล้วในตะกร้า ลบออกก่อนสั่ง'; end if;
    if m.sold_out then raise exception '% หมดแล้ว', m.name; end if;
    if m.stock is not null and m.stock < v_need.qty then raise exception '% เหลือ % ชิ้น', m.name, m.stock; end if;
  end loop;

  v_shop_pickup := s.owner_id is not null and s.delivery = 'pickup';
  select * into v_shop_point from pickup_points where id = s.pickup_point_id;
  select * into v_point from pickup_points where id = c.pickup_point_id;
  if c.round_id is not null and not v_shop_pickup then
    select * into r from order_rounds where id = c.round_id for update;
    if found then
      if r.store_id <> s.id then raise exception 'รอบนี้เป็นของร้านอื่น'; end if;
      if r.depart_at <= now() then
        update carts set round_id = null where user_id = p_actor;
        raise exception 'รอบนี้ออกไปแล้ว — สั่งแบบปกติ หรือรอรอบถัดไป';
      end if;
      if r.slots_left <= 0 then raise exception 'รอบนี้เต็มแล้ว'; end if;
      if r.ant_id = p_actor then raise exception 'คุณเป็นคนหิ้วรอบนี้เอง สั่งผ่านรอบนี้ไม่ได้'; end if;
    end if;
  end if;
  -- ออเดอร์ปกติ = ผู้สั่งตั้งค่าหิ้วเอง (0 = ให้คนรับงานเสนอราคา) · สั่งรวมรอบ = ส่วนแบ่งของรอบ · รับเองที่ร้านนักศึกษา = 0
  v_open := not v_shop_pickup and r.id is null and coalesce(p_fee, -1) = 0;
  v_fee := case when v_shop_pickup or v_open then 0 when r.id is not null then r.fee_share else coalesce(p_fee, s.fee) end;
  if not v_shop_pickup and r.id is null and not v_open and v_fee not between 5 and 500 then raise exception 'ค่าหิ้วต้องอยู่ระหว่าง ฿5–500'; end if;
  if r.id is not null then update order_rounds set slots_left = slots_left - 1 where id = r.id; end if;
  update menu_items mi set stock = mi.stock - n.qty
  from (select l->>'itemId' as item_id, sum((l->>'qty')::integer)::integer as qty from jsonb_array_elements(c.lines) l group by 1) n
  where mi.id = n.item_id and mi.stock is not null;

  v_ant := case when v_shop_pickup then s.owner_id when r.id is not null then r.ant_id end;
  v_pre := v_ant is not null;
  if v_pre and is_blocked_between(p_actor, v_ant) then raise exception 'สั่งจากร้านหรือรอบนี้ไม่ได้'; end if;
  select array_agg(distinct coalesce(l->>'storeName', s.name)) into v_names from jsonb_array_elements(c.lines) l;
  v_multi := cardinality(v_names) > 1;
  v_title := case when v_multi then cardinality(v_names) || ' ร้าน · ' || coalesce(case s.canteen
      when 'girls' then 'โรงอาหารหอหญิง (S6)' when 'boys' then 'โรงอาหารหอชาย (S5)' when 'kfc' then 'ศูนย์อาหาร KFC (S14)' end, s.location)
    else s.name end;
  v_pickup := case when v_multi then array_to_string(v_names, ' + ') || ' · ' || s.location else s.name || ' · ' || s.location end;

  insert into tasks (kind, title, status, requester_id, ant_id, store_id, round_id, pickup_label, dropoff_label, dropoff_point_id,
                     fee, note, eta_min, expires_at, open_price, suggested_fee)
  values ('food', left(v_title, 120), case when v_pre then 'awaiting_payment' else 'open' end, p_actor, v_ant, s.id, r.id, v_pickup,
          case when v_shop_pickup then 'รับเองที่ ' || coalesce(v_shop_point.name, 'จุดนัดรับของร้าน') else coalesce(v_point.name, 'จุดนัดรับ') end,
          case when v_shop_pickup then v_shop_point.id else v_point.id end,
          v_fee, nullif(trim(coalesce(p_note, '')), ''), s.eta_min,
          case when v_pre then null else now() + make_interval(mins => _wait_minutes('food')) end, v_open, case when v_open then s.fee end)
  returning id into v_id;

  for v_line in select * from jsonb_array_elements(c.lines) loop
    v_pos := v_pos + 1;
    select * into m from menu_items where id = v_line->>'itemId';
    v_opts := _resolve_options(m, coalesce((select jsonb_agg(jsonb_build_object('groupId', o->>'groupId', 'optionId', o->>'optionId'))
                from jsonb_array_elements(v_line->'options') o), '[]'::jsonb));
    v_price := m.price + coalesce((select sum((o->>'price')::integer) from jsonb_array_elements(v_opts) o), 0);
    select nullif(concat_ws(' · ', case when v_multi then '(' || coalesce(v_line->>'storeName', s.name) || ')' end,
                  nullif(string_agg(o->>'name', ' · '), ''), nullif(trim(coalesce(v_line->>'note', '')), '')), '')
    into v_detail from jsonb_array_elements(v_opts) o;
    insert into task_items (task_id, position, name, qty, price, detail, menu_item_id)
    values (v_id, v_pos, m.name, (v_line->>'qty')::integer, v_price, left(v_detail, 200), m.id);
    v_total := v_total + v_price * (v_line->>'qty')::integer;
  end loop;
  update tasks set items_total = v_total where id = v_id;
  insert into task_private (task_id, contact_phone) values (v_id, coalesce((select phone from accounts where user_id = p_actor), ''));
  perform _event(v_id, 'open');
  if v_pre then
    perform _event(v_id, 'awaiting_payment');
    v_thread := _ensure_task_thread(v_id);
    perform _system_message(v_thread, case when v_shop_pickup then s.name || ' รับออเดอร์แล้ว · ชำระ (DEMO) แล้วนัดรับที่จุดนัดรับของร้าน'
      else _user_name(v_ant) || ' รับงานแล้ว (สั่งรวมรอบ) · ชำระ (DEMO) เพื่อเริ่มงาน' end);
    select string_agg((l->>'name') || ' × ' || (l->>'qty'), ', ') into v_summary from jsonb_array_elements(c.lines) l;
    perform _notify(v_ant, case when v_shop_pickup then 'ออเดอร์ใหม่เข้าร้าน' else 'มีคนสั่งรวมรอบ' end,
      _user_name(p_actor) || ' สั่ง ' || v_summary, case when v_shop_pickup then '/shop/manage' else '/ant/jobs/' || v_id end);
  end if;
  update carts set store_id = null, lines = '[]'::jsonb, round_id = null where user_id = p_actor;
  return v_id;
end $$;

/* ================================================================== */
/* จุดนัดรับของฉัน (D-082)                                              */
/* ================================================================== */
create or replace function public.add_pickup_point(p_actor uuid, p_name text, p_hint text default null)
returns text language plpgsql security definer set search_path = public as $$
declare v_name text := regexp_replace(trim(coalesce(p_name, '')), '\s+', ' ', 'g');
        v_hint text := regexp_replace(trim(coalesce(p_hint, '')), '\s+', ' ', 'g');
        v_id text;
begin
  perform _require(p_actor);
  if char_length(v_name) < 3 then raise exception 'บอกชื่อสถานที่ให้ชัดขึ้นอีกนิด (อย่างน้อย 3 ตัวอักษร)'; end if;
  if char_length(v_name) > 60 or char_length(v_hint) > 60 then raise exception 'ชื่อสถานที่และจุดสังเกตยาวได้ไม่เกิน 60 ตัวอักษร'; end if;
  select id into v_id from pickup_points where owner_id = p_actor and name = v_name;
  if v_id is not null then return v_id; end if;
  if (select count(*) from pickup_points where owner_id = p_actor) >= 20 then raise exception 'เพิ่มสถานที่ได้สูงสุด 20 แห่ง ลบแห่งที่ไม่ใช้ก่อน'; end if;
  insert into pickup_points (id, name, area, hint, owner_id, is_example)
  values (gen_id('pt'), v_name, 'จุดของฉัน', coalesce(nullif(v_hint, ''), 'กรอกเอง'), p_actor, false)
  returning id into v_id;
  return v_id;
end $$;

create or replace function public.delete_pickup_point(p_actor uuid, p_point text)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform _require(p_actor);
  if not exists (select 1 from pickup_points where id = p_point and owner_id = p_actor) then raise exception 'ลบได้เฉพาะสถานที่ที่คุณเพิ่มเอง'; end if;
  -- งาน/ร้านที่อ้างถึงยังเก็บชื่อสถานที่ไว้ในป้ายของงาน
  update tasks set pickup_point_id = null where pickup_point_id = p_point;
  update tasks set dropoff_point_id = null where dropoff_point_id = p_point;
  update carts set pickup_point_id = null where pickup_point_id = p_point;
  delete from pickup_points where id = p_point and owner_id = p_actor;
end $$;

/* ================================================================== */
/* ตลาด: แก้ประกาศ / สถานะ / ลบ                                         */
/* ================================================================== */
create or replace function public.update_listing(p_actor uuid, p_listing text, p_title text, p_price integer, p_description text)
returns void language plpgsql security definer set search_path = public as $$
declare l listings; v_title text := trim(coalesce(p_title, ''));
begin
  perform _require(p_actor);
  select * into l from listings where id = p_listing for update;
  if not found then raise exception 'ไม่พบสินค้านี้'; end if;
  if l.seller_id <> p_actor then raise exception 'แก้ได้เฉพาะสินค้าของคุณ'; end if;
  if char_length(v_title) < 3 then raise exception 'ตั้งชื่อสินค้าอย่างน้อย 3 ตัวอักษร'; end if;
  if char_length(v_title) > 80 then raise exception 'ชื่อสินค้ายาวเกิน 80 ตัวอักษร'; end if;
  if p_price is null or p_price not between 1 and 100000 then raise exception 'ราคา ฿1–100,000'; end if;
  if char_length(coalesce(p_description, '')) > 600 then raise exception 'รายละเอียดยาวเกิน 600 ตัวอักษร'; end if;
  update listings set title = v_title, price = p_price, description = trim(coalesce(p_description, '')) where id = l.id;
end $$;

create or replace function public.set_listing_status(p_actor uuid, p_listing text, p_status text)
returns void language plpgsql security definer set search_path = public as $$
declare l listings;
begin
  perform _require(p_actor);
  select * into l from listings where id = p_listing for update;
  if not found then raise exception 'ไม่พบสินค้านี้'; end if;
  if l.seller_id <> p_actor then raise exception 'แก้ได้เฉพาะสินค้าของคุณ'; end if;
  if p_status not in ('available', 'reserved', 'sold') then raise exception 'สถานะไม่ถูกต้อง'; end if;
  if p_status <> 'sold' and exists (select 1 from tasks where kind = 'market' and listing_id = l.id and status not in ('released', 'cancelled', 'expired')) then
    raise exception 'มีคนรับงานส่งของชิ้นนี้อยู่ — รองานจบหรือให้ผู้ซื้อยกเลิกก่อน';
  end if;
  update listings set status = p_status, sold_count = sold_count + case when p_status = 'sold' and l.status <> 'sold' then 1 else 0 end where id = l.id;
end $$;

create or replace function public.delete_listing(p_actor uuid, p_listing text)
returns void language plpgsql security definer set search_path = public as $$
declare l listings;
begin
  perform _require(p_actor);
  select * into l from listings where id = p_listing for update;
  if not found then return; end if;
  if l.seller_id <> p_actor then raise exception 'ลบได้เฉพาะสินค้าของคุณ'; end if;
  if exists (select 1 from tasks where kind = 'market' and listing_id = l.id and status not in ('released', 'cancelled', 'expired')) then
    raise exception 'มีงานส่งของชิ้นนี้ค้างอยู่ — ลบได้หลังงานจบ';
  end if;
  update tasks set listing_id = null where listing_id = l.id;
  update chat_threads set listing_id = null where listing_id = l.id;
  delete from listings where id = l.id;
end $$;

/* ================================================================== */
/* ร้าน/เมนูโปรด                                                        */
/* ================================================================== */
create or replace function public.toggle_favorite(p_actor uuid, p_kind text, p_id text)
returns boolean language plpgsql security definer set search_path = public as $$
declare v_on boolean;
begin
  perform _require(p_actor);
  insert into user_prefs (user_id) values (p_actor) on conflict do nothing;
  if p_kind = 'store' then
    if not exists (select 1 from stores where id = p_id) then raise exception 'ไม่พบร้านนี้'; end if;
    select p_id = any(favorite_store_ids) into v_on from user_prefs where user_id = p_actor for update;
    update user_prefs set favorite_store_ids = case when v_on then array_remove(favorite_store_ids, p_id) else array_append(favorite_store_ids, p_id) end
    where user_id = p_actor;
  elsif p_kind = 'item' then
    if not exists (select 1 from menu_items where id = p_id) then raise exception 'ไม่พบเมนูนี้'; end if;
    select p_id = any(favorite_item_ids) into v_on from user_prefs where user_id = p_actor for update;
    update user_prefs set favorite_item_ids = case when v_on then array_remove(favorite_item_ids, p_id) else array_append(favorite_item_ids, p_id) end
    where user_id = p_actor;
  else
    raise exception 'ประเภทไม่ถูกต้อง';
  end if;
  return not v_on;
end $$;

/* ================================================================== */
/* ผู้ช่วยร้าน (D-115) · ทวงลูกค้า · สินค้าหมด                              */
/* ================================================================== */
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
    if cardinality(s.staff_ids) >= 5 then raise exception 'มีผู้ช่วยได้สูงสุด 5 คน'; end if;
    update stores set staff_ids = array_append(array_remove(staff_ids, p_user), p_user) where id = s.id;
    perform _notify(p_user, 'คุณได้รับเชิญเป็นผู้ช่วยร้าน', s.name || ' — รับออเดอร์และตอบแชทได้แล้ว', '/shop/manage', 'system');
  else
    update stores set staff_ids = array_remove(staff_ids, p_user) where id = s.id;
  end if;
end $$;

create or replace function public.remind_shop_customer(p_actor uuid, p_task text)
returns void language plpgsql security definer set search_path = public as $$
declare t tasks; s stores; v_text text;
begin
  perform _require(p_actor);
  select * into t from tasks where id = p_task;
  select * into s from stores where id = t.store_id;
  if t.id is null or s.id is null or (s.owner_id is distinct from p_actor and not p_actor = any(s.staff_ids)) then
    raise exception 'ไม่ใช่ออเดอร์ของร้านนี้';
  end if;
  if t.status not in ('awaiting_payment', 'paid', 'in_progress', 'delivered') then raise exception 'ออเดอร์นี้ปิดแล้ว'; end if;
  v_text := case t.status
    when 'awaiting_payment' then 'ร้าน ' || s.name || ' ขอเตือนว่าออเดอร์ ฿' || t.total || ' ยังไม่ได้ชำระ · ชำระแล้วร้านเตรียมของให้ทันที'
    when 'delivered' then 'ร้าน ' || s.name || ' ส่งของให้แล้ว · ถ้าได้รับของครบช่วยกด “ได้รับของแล้ว” ด้วยนะ'
    else 'ร้าน ' || s.name || ' กำลังเตรียมของ · นัดรับที่จุดนัดรับของร้าน' end;
  perform _system_message(_ensure_task_thread(t.id), v_text);
  perform _notify(t.requester_id, 'ข้อความจากร้าน ' || s.name, v_text, '/tasks/' || t.id);
end $$;

-- p_patch: { price?, stock? (null = ไม่จำกัด), name?, description?, soldOut? }
create or replace function public.update_product(p_actor uuid, p_product text, p_patch jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare m menu_items; v_patch jsonb := coalesce(p_patch, '{}'::jsonb); v_name text; v_price integer; v_stock integer;
begin
  perform _require(p_actor);
  select mi.* into m from menu_items mi join stores s on s.id = mi.store_id
  where mi.id = p_product and (s.owner_id = p_actor or p_actor = any(s.staff_ids)) for update of mi;
  if not found then raise exception 'ไม่พบสินค้า'; end if;
  if v_patch ? 'name' then
    v_name := trim(coalesce(v_patch->>'name', ''));
    if char_length(v_name) < 2 or char_length(v_name) > 50 then raise exception 'ชื่อสินค้า 2–50 ตัวอักษร'; end if;
  end if;
  if v_patch ? 'price' then
    v_price := (v_patch->>'price')::integer;
    if v_price is null or v_price not between 5 and 500 then raise exception 'ราคาต้องอยู่ระหว่าง ฿5–500'; end if;
  end if;
  if v_patch ? 'stock' then
    v_stock := (v_patch->>'stock')::integer;
    if v_stock is not null and v_stock not between 0 and 999 then raise exception 'จำนวนต้องอยู่ระหว่าง 0–999'; end if;
  end if;
  if v_patch ? 'description' and char_length(coalesce(v_patch->>'description', '')) > 200 then raise exception 'รายละเอียดยาวเกิน 200 ตัวอักษร'; end if;
  update menu_items set
    name = case when v_patch ? 'name' then v_name else name end,
    price = case when v_patch ? 'price' then v_price else price end,
    stock = case when v_patch ? 'stock' then v_stock else stock end,
    description = case when v_patch ? 'description' then trim(coalesce(v_patch->>'description', '')) else description end,
    sold_out = case when v_patch ? 'soldOut' then coalesce((v_patch->>'soldOut')::boolean, sold_out) else sold_out end
  where id = m.id;
end $$;

/* ================================================================== */
/* บัญชี: ชื่อที่แสดง · ชื่อผู้ใช้                                       */
/* ================================================================== */
create or replace function public.set_my_name(p_actor uuid, p_name text)
returns void language plpgsql security definer set search_path = public as $$
declare v_name text := regexp_replace(trim(coalesce(p_name, '')), '\s+', ' ', 'g');
begin
  perform _require(p_actor);
  if char_length(v_name) < 2 or char_length(v_name) > 30 then raise exception 'ชื่อที่แสดง 2–30 ตัวอักษร (ชื่อเล่นก็ได้)'; end if;
  update profiles set name = v_name where id = p_actor;
end $$;

create or replace function public.set_my_username(p_actor uuid, p_username text)
returns void language plpgsql security definer set search_path = public as $$
declare v text := lower(trim(coalesce(p_username, '')));
begin
  perform _require(p_actor);
  v := regexp_replace(v, '^@', '');
  if v = '' then update profiles set username = null where id = p_actor; return; end if;
  if v !~ '^[a-z][a-z0-9_.]{2,19}$' then raise exception 'ชื่อผู้ใช้ 3–20 ตัว ใช้ a-z ตัวเลข _ . และขึ้นต้นด้วยตัวอักษร'; end if;
  if v in ('admin', 'waddle', 'support', 'official', 'moderator') then raise exception 'ชื่อผู้ใช้นี้ถูกสงวนไว้ ลองชื่ออื่น'; end if;
  if exists (select 1 from profiles where lower(username) = v and id <> p_actor) then raise exception 'ชื่อผู้ใช้นี้มีคนใช้แล้ว ลองชื่ออื่น'; end if;
  update profiles set username = v where id = p_actor;
end $$;

/* ================================================================== */
/* แก้ประกาศขอยืม (D-071)                                               */
/* ================================================================== */
create or replace function public.update_request(p_actor uuid, p_request text, p_title text, p_detail text, p_budget integer default null)
returns void language plpgsql security definer set search_path = public as $$
declare r service_requests; v_title text := trim(coalesce(p_title, '')); v_thread text;
begin
  perform _require(p_actor);
  r := _lock_request(p_request);
  if r.requester_id <> p_actor then raise exception 'แก้ไขได้เฉพาะประกาศของคุณ'; end if;
  if r.status <> 'open' then raise exception 'แก้ไขได้เฉพาะประกาศที่ยังเปิดรับข้อเสนอ'; end if;
  if char_length(v_title) < 4 then raise exception 'เขียนหัวข้อให้ชัดขึ้นอีกนิด (อย่างน้อย 4 ตัวอักษร)'; end if;
  if char_length(v_title) > 80 then raise exception 'หัวข้อยาวเกิน 80 ตัวอักษร'; end if;
  if char_length(coalesce(p_detail, '')) > 400 then raise exception 'รายละเอียดยาวเกิน 400 ตัวอักษร'; end if;
  if nullif(p_budget, 0) is not null and p_budget not between 1 and 500 then raise exception 'งบต้องอยู่ระหว่าง ฿1–500'; end if;
  update service_requests set title = v_title, detail = trim(coalesce(p_detail, '')), budget = nullif(p_budget, 0) where id = r.id;
  -- ข้อเสนอเดิมอิงข้อมูลเก่า → ปิดทั้งหมด แจ้งในแชทให้ดูใหม่แล้วเสนออีกครั้ง (D-071)
  for v_thread in select o.thread_id from offers o where o.request_id = r.id and o.status = 'active' and o.thread_id is not null loop
    perform _system_message(v_thread, 'คนฝากแก้ไขประกาศ ข้อเสนอเดิมปิดอัตโนมัติ — ดูรายละเอียดล่าสุดแล้วเสนอใหม่ได้');
  end loop;
  update offers set status = 'closed' where request_id = r.id and status = 'active';
end $$;

/* ================================================================== */
/* กิจกรรม: เข้าร่วมแล้วได้ห้องแชทกลุ่ม                                   */
/* ================================================================== */
create or replace function public._activity_thread(p_activity text)
returns text language plpgsql security definer set search_path = public as $$
declare a activities; v_thread text;
begin
  select * into a from activities where id = p_activity;
  select id into v_thread from chat_threads where activity_id = a.id;
  if v_thread is null then
    insert into chat_threads (activity_id, title) values (a.id, 'กลุ่ม · ' || a.title) returning id into v_thread;
    perform _system_message(v_thread, 'ห้องกลุ่มของ "' || a.title || '" · คุยนัดแนะกันได้ที่นี่');
  end if;
  insert into thread_members (thread_id, user_id) values (v_thread, a.host_id) on conflict do nothing;
  insert into thread_members (thread_id, user_id)
  select v_thread, p.user_id from activity_participants p where p.activity_id = a.id on conflict do nothing;
  return v_thread;
end $$;

drop function if exists public.join_activity(uuid, text);
create or replace function public.join_activity(p_actor uuid, p_activity text)
returns text language plpgsql security definer set search_path = public as $$
declare a activities;
begin
  perform _require(p_actor);
  select * into a from activities where id = p_activity for update;
  if not found then raise exception 'ไม่พบกิจกรรม'; end if;
  if not exists (select 1 from activity_participants where activity_id = a.id and user_id = p_actor) then
    if (select count(*) from activity_participants where activity_id = a.id) >= a.capacity then raise exception 'กิจกรรมนี้เต็มแล้ว'; end if;
    insert into activity_participants (activity_id, user_id) values (a.id, p_actor);
  end if;
  return _activity_thread(a.id);
end $$;

create or replace function public.leave_activity(p_actor uuid, p_activity text)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform _require(p_actor);
  delete from activity_participants where activity_id = p_activity and user_id = p_actor;
  delete from thread_members m using chat_threads th
  where th.activity_id = p_activity and m.thread_id = th.id and m.user_id = p_actor
    and not exists (select 1 from activities a where a.id = p_activity and a.host_id = p_actor);
end $$;

-- แชทกลุ่มของกิจกรรม: เฉพาะเจ้าของและคนที่เข้าร่วม (ไม่ใช่สมาชิก = null)
create or replace function public.activity_chat(p_actor uuid, p_activity text)
returns text language plpgsql security definer set search_path = public as $$
begin
  perform _require(p_actor);
  if not exists (select 1 from activities a where a.id = p_activity and (a.host_id = p_actor
      or exists (select 1 from activity_participants p where p.activity_id = a.id and p.user_id = p_actor))) then
    return null;
  end if;
  return _activity_thread(p_activity);
end $$;

/* ================================================================== */
/* โหมดร้านค้า (D-115)                                                  */
/* ================================================================== */
create or replace function public.set_role(p_actor uuid, p_role text)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform _require(p_actor);
  if p_role is null or p_role not in ('user','ant','shop') then raise exception 'โหมดไม่ถูกต้อง'; end if;
  if p_role = 'ant' and not can_run(p_actor) then raise exception 'รับงานได้เฉพาะคน มจธ.'; end if;
  insert into user_prefs (user_id, role) values (p_actor, p_role)
  on conflict (user_id) do update set role = excluded.role;
end $$;

-- [demo] เติมสินค้าและออเดอร์ย้อนหลังให้ร้านของฉัน (เห็นยอดขาย/ออเดอร์ทันที)
create or replace function public.seed_shop_demo(p_actor uuid)
returns integer language plpgsql security definer set search_path = public as $$
declare
  s stores;
  v_point pickup_points;
  v_products text[];
  v_customers uuid[];
  v_recent text[] := array['awaiting_payment','awaiting_payment','paid','paid','in_progress','in_progress','delivered','delivered','released'];
  v_flow text[] := array['awaiting_payment','paid','in_progress','delivered','released'];
  v_total constant integer := 40;
  i integer; k integer; v_days integer; v_created timestamptz; v_status text; v_id text; v_cust uuid;
  v_lines integer; v_pick integer; v_qty integer; m menu_items; v_items_total integer; v_upto integer; v_thread text;
begin
  perform _require(p_actor, 'sell');
  select * into s from stores where owner_id = p_actor for update;
  if not found then raise exception 'เปิดร้านก่อน'; end if;
  if exists (select 1 from tasks where store_id = s.id and note = 'DEMO: ออเดอร์ตัวอย่าง') then raise exception 'เติมข้อมูลตัวอย่างไปแล้ว'; end if;
  perform setseed(0.2026);
  insert into menu_items (id, store_id, name, description, price, section, art, option_groups, stock, allergens, sold_count, photo)
  select gen_id('p'), s.id, c.name, c.description, c.price, c.section, c.art, '[]'::jsonb, c.stock, s.allergens, 0, c.photo
  from (values
    ('คุกกี้ช็อกชิป (กล่อง 6 ชิ้น)', 'ช็อกชิปเยอะ ขอบกรอบ กลางนุ่ม', 59, '/products/cookie.jpg', 'dessert', 18, 'คุกกี้', 1),
    ('บราวนี่หนึบ', 'ช็อกโกแลตเข้มข้น ชิ้นใหญ่', 45, '/products/brownie.jpg', 'dessert', 3, 'บราวนี่', 2),
    ('คุกกี้เนยสด (กล่อง 6 ชิ้น)', 'หอมเนย ละลายในปาก', 55, '/products/butter-cookie.jpg', 'dessert', 0, 'คุกกี้', 3),
    ('เค้กกล้วยหอม', 'ชิ้นใหญ่ นุ่มชุ่ม', 35, '/products/banana-cake.jpg', 'dessert', 22, 'เค้ก', 4),
    ('ชาไทยขวด 250 มล.', 'ชงสดทุกเช้า หวานน้อย', 30, '/products/thai-tea.jpg', 'drink', 4, 'เครื่องดื่ม', 5),
    ('แซนด์วิชทูน่า', 'ขนมปังนุ่ม ทูน่าเต็มคำ', 40, '/products/sandwich.jpg', 'snack', 15, 'ของว่าง', 6),
    ('ขนมปังปิ้งนมสด', 'กรอบนอกนุ่มใน ราดนมข้น', 25, '/products/toast.jpg', 'snack', 30, 'ของว่าง', 7)
  ) as c(name, description, price, photo, art, stock, section, ord)
  where not exists (select 1 from menu_items x where x.store_id = s.id and x.name = c.name)
  order by c.ord;
  select array_agg(id order by price desc) into v_products from menu_items where store_id = s.id;
  select array_agg(id) into v_customers from profiles
  where id <> p_actor and id = any(array['00000000-0000-4000-8000-000000000003','00000000-0000-4000-8000-000000000002',
    '00000000-0000-4000-8000-000000000006','00000000-0000-4000-8000-000000000004','00000000-0000-4000-8000-000000000007',
    '00000000-0000-4000-8000-000000000008','00000000-0000-4000-8000-000000000009','00000000-0000-4000-8000-000000000005']::uuid[]);
  if coalesce(cardinality(v_customers), 0) = 0 or coalesce(cardinality(v_products), 0) = 0 then raise exception 'ไม่มีข้อมูลตัวอย่างให้เติม'; end if;
  select * into v_point from pickup_points where id = s.pickup_point_id;

  for i in 1..v_total loop
    v_days := case when i <= 9 then 0 else floor((i - 10)::numeric / (v_total - 9) * 28)::integer + 1 end;
    v_created := now() - make_interval(days => v_days) - make_interval(mins => floor(random() * 480)::integer + case when i <= 9 then (i - 1) * 25 else 0 end);
    v_status := case when i <= 9 then v_recent[i] when (i - 1) % 11 = 0 then 'cancelled' when (i - 1) % 13 = 0 and v_days <= 6 then 'delivered' else 'released' end;
    v_cust := v_customers[1 + floor(random() * random() * cardinality(v_customers))::integer];
    insert into tasks (kind, title, status, created_at, updated_at, requester_id, ant_id, store_id, pickup_label, dropoff_label, dropoff_point_id,
                       fee, note, eta_min, auto_release_at)
    values ('food', s.name, v_status, v_created, v_created, v_cust, p_actor, s.id, s.name || ' · ' || s.location,
            'รับเองที่ ' || coalesce(v_point.name, 'จุดนัดรับของร้าน'), v_point.id, 0, 'DEMO: ออเดอร์ตัวอย่าง', s.eta_min,
            case when v_status = 'delivered' then greatest(v_created + interval '12 hours', now() + interval '1 hour') end)
    returning id into v_id;
    v_lines := 1 + case when random() < 0.35 then 1 else 0 end;
    v_items_total := 0;
    for k in 1..v_lines loop
      v_pick := 1 + floor(random() * random() * cardinality(v_products))::integer;
      select * into m from menu_items where id = v_products[v_pick];
      continue when exists (select 1 from task_items where task_id = v_id and menu_item_id = m.id);
      v_qty := 1 + floor(random() * 3)::integer;
      insert into task_items (task_id, position, name, qty, price, menu_item_id) values (v_id, k, m.name, v_qty, m.price, m.id);
      v_items_total := v_items_total + v_qty * m.price;
      if v_status = 'released' then update menu_items set sold_count = sold_count + v_qty where id = m.id; end if;
    end loop;
    update tasks set items_total = v_items_total where id = v_id;
    insert into task_private (task_id, contact_phone) values (v_id, '09x-xxx-5555 (ตัวอย่าง)');
    insert into task_events (task_id, status, at) values (v_id, 'open', v_created);
    v_upto := case when v_status = 'cancelled' then 1 else array_position(v_flow, v_status) end;
    for k in 1..v_upto loop
      insert into task_events (task_id, status, at) values (v_id, v_flow[k], v_created + make_interval(mins => (k - 1) * 12 + 2));
    end loop;
    if v_status = 'cancelled' then insert into task_events (task_id, status, at) values (v_id, 'cancelled', v_created + interval '30 minutes'); end if;
    v_thread := _ensure_task_thread(v_id);
    update chat_threads set last_at = v_created, last_message = 'ออเดอร์ตัวอย่าง' where id = v_thread;
    insert into wallet_entries (user_id, task_id, label, amount, kind, at)
    select p_actor, v_id, s.name || ' · ' || x.label, v_items_total, x.kind, v_created + x.after
    from (values
      ('released', 'โอนเข้ากระเป๋าแล้ว', 'release', interval '60 minutes'),
      ('paid', 'เงินที่ระบบถือไว้', 'hold', interval '14 minutes'),
      ('in_progress', 'เงินที่ระบบถือไว้', 'hold', interval '14 minutes'),
      ('delivered', 'เงินที่ระบบถือไว้', 'hold', interval '14 minutes'),
      ('cancelled', 'คืนเงินลูกค้า (ยกเลิก)', 'refund', interval '32 minutes')
    ) as x(status, label, kind, after)
    where x.status = v_status;
  end loop;
  perform _notify(p_actor, 'เติมข้อมูลตัวอย่างร้านแล้ว', 'เพิ่มสินค้าและออเดอร์ย้อนหลัง ' || v_total || ' รายการ (DEMO)', '/shop/manage', 'system');
  return v_total;
end $$;

/* ================================================================== */
/* ยืนยันตัวตนอัตโนมัติ ไม่ต้องรอแอดมิน (D-091)                           */
/* คืน { approved, docPaths } → /api/rpc ลบรูปเอกสารทิ้งทันที (after: removeVerifiedDocs) */
/* ================================================================== */
drop function if exists public.submit_student_card(uuid, text, text);
create or replace function public.submit_student_card(p_actor uuid, p_student_id text, p_doc_path text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare a accounts; v_sid text := trim(coalesce(p_student_id, '')); v_path text; v_id text;
begin
  perform _require(p_actor);
  select * into a from accounts where user_id = p_actor for update;
  if not found or a.type <> 'kmutt' or not a.email_verified then raise exception 'ยืนยันอีเมล มจธ. ก่อน'; end if;
  if a.student_card = 'approved' then raise exception 'บัตรนักศึกษาผ่านการตรวจแล้ว'; end if;
  if v_sid !~ '^[0-9]{11}$' then raise exception 'รหัสนักศึกษาต้องเป็นตัวเลข 11 หลัก'; end if;
  if exists (select 1 from accounts where student_id = v_sid and user_id <> p_actor and student_card = 'approved') then
    raise exception 'รหัสนักศึกษานี้ใช้ยืนยันบัญชีอื่นไปแล้ว';
  end if;
  v_path := _own_id_doc(p_actor, p_doc_path, 'แนบรูปบัตรนักศึกษา');
  update verification_requests set status = 'rejected', reason = 'ส่งใหม่', reviewed_at = now(), doc_paths = '{}'
  where user_id = p_actor and kind = 'student_card' and status = 'pending';
  insert into verification_requests (user_id, kind, student_id, doc_paths) values (p_actor, 'student_card', v_sid, array[v_path])
  returning id into v_id;
  update accounts set student_id = v_sid, student_card = 'pending', updated_at = now() where user_id = p_actor;
  return jsonb_build_object('approved', true, 'docPaths', to_jsonb(_apply_verification(v_id, true, null, null)));
end $$;

drop function if exists public.submit_id_card(uuid, text, text, text, boolean);
create or replace function public.submit_id_card(p_actor uuid, p_id_number text, p_card_path text, p_selfie_path text, p_consent boolean)
returns jsonb language plpgsql security definer set search_path = public as $$
declare a accounts; v_digits text := regexp_replace(coalesce(p_id_number, ''), '[^0-9]', '', 'g'); v_card text; v_selfie text; v_id text;
begin
  perform _require(p_actor);
  select * into a from accounts where user_id = p_actor for update;
  if not found then raise exception 'กรุณาเข้าสู่ระบบก่อน'; end if;
  if a.type = 'kmutt' then raise exception 'บัญชี มจธ. ยืนยันตัวตนด้วยบัตรนักศึกษา'; end if;
  if a.id_card = 'approved' then raise exception 'บัตรประชาชนผ่านการตรวจแล้ว'; end if;
  if not coalesce(p_consent, false) then raise exception 'ต้องยินยอมให้ตรวจข้อมูลบัตรก่อน'; end if;
  if not _thai_id_valid(v_digits) then raise exception 'เลขบัตรประชาชนไม่ถูกต้อง'; end if;
  if coalesce(trim(p_card_path), '') = '' or coalesce(trim(p_selfie_path), '') = '' then raise exception 'แนบรูปบัตรและรูปถ่ายคู่บัตร'; end if;
  v_card := _own_id_doc(p_actor, p_card_path, 'แนบรูปบัตรและรูปถ่ายคู่บัตร');
  v_selfie := _own_id_doc(p_actor, p_selfie_path, 'แนบรูปบัตรและรูปถ่ายคู่บัตร');
  if v_card = v_selfie then raise exception 'แนบรูปบัตรและรูปถ่ายคู่บัตรแยกกัน'; end if;
  update verification_requests set status = 'rejected', reason = 'ส่งใหม่', reviewed_at = now(), doc_paths = '{}'
  where user_id = p_actor and kind = 'id_card' and status = 'pending';
  insert into verification_requests (user_id, kind, id_last4, doc_paths) values (p_actor, 'id_card', right(v_digits, 4), array[v_card, v_selfie])
  returning id into v_id;
  update accounts set id_card = 'pending', consent_at = now(), updated_at = now() where user_id = p_actor;
  return jsonb_build_object('approved', true, 'docPaths', to_jsonb(_apply_verification(v_id, true, null, null)));
end $$;

/* ================================================================== */
/* สิทธิ์: เรียกได้เฉพาะ service_role (/api/rpc) — ฐานจริงรัน 9000 ไปแล้ว   */
/* ================================================================== */
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on all functions in schema public to service_role;
grant execute on function public.is_admin(uuid), public.is_thread_member(text), public.has_offer_on(text), public.owns_request(text) to authenticated;
grant execute on function public.counterpart_phone(uuid) to anon, authenticated;
