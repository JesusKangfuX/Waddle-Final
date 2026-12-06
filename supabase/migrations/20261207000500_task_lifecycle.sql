-- Waddle · migration 5: วงจรงาน + เงินพักกลาง (DEMO) — D-019 ถึง D-022
-- ลำดับ: open → awaiting_payment (มดรับ) → paid (ผู้ฝากจ่าย เงินพักกลาง) → in_progress → delivered → released (โอนให้มด)
-- นอกลำดับ: disputed · cancelled · expired
-- ทุกฟังก์ชันที่ไม่ขึ้นต้นด้วย _ เรียกผ่าน /api/rpc/<ชื่อ> เท่านั้น (service_role) · p_actor = ผู้ใช้ที่ล็อกอิน
-- ข้อความ error เป็นภาษาไทยเพราะแสดงให้ผู้ใช้เห็นตรง ๆ

/* ================================================================== */
/* ตัวช่วยภายใน                                                        */
/* ================================================================== */
create or replace function public._event(p_task text, p_status text)
returns void language sql security definer set search_path = public as $$
  insert into task_events (task_id, status) values (p_task, p_status)
$$;

create or replace function public._set_status(p_task text, p_status text)
returns void language plpgsql security definer set search_path = public as $$
begin
  update tasks set status = p_status, updated_at = now() where id = p_task;
  perform _event(p_task, p_status);
end $$;

-- ล็อกแถวงานไว้จนจบ transaction (กันสองคนกดรับงานเดียวกันพร้อมกัน)
create or replace function public._lock_task(p_task text)
returns tasks language plpgsql security definer set search_path = public as $$
declare t tasks;
begin
  select * into t from tasks where id = p_task for update;
  if not found then raise exception 'ไม่พบงานนี้'; end if;
  return t;
end $$;

create or replace function public._wait_text(p_minutes integer)
returns text language sql immutable as $$
  select case
    when p_minutes < 60 then p_minutes || ' นาที'
    when p_minutes < 1440 then round(p_minutes / 60.0) || ' ชม.'
    else round(p_minutes / 1440.0) || ' วัน' end
$$;

-- ห้องแชทของงาน (ผู้ฝาก + มด) — สร้างเมื่อมีคนรับงาน
create or replace function public._ensure_task_thread(p_task text)
returns text language plpgsql security definer set search_path = public as $$
declare t tasks; v_thread text;
begin
  select * into t from tasks where id = p_task;
  v_thread := t.thread_id;
  if v_thread is null then
    insert into chat_threads (task_id, title) values (t.id, t.title) returning id into v_thread;
    update tasks set thread_id = v_thread where id = t.id;
  end if;
  insert into thread_members (thread_id, user_id) values (v_thread, t.requester_id) on conflict do nothing;
  if t.ant_id is not null then
    insert into thread_members (thread_id, user_id) values (v_thread, t.ant_id) on conflict do nothing;
  end if;
  return v_thread;
end $$;

-- ผู้ฝากจ่าย → เงินพักกลาง (บันทึกในกระเป๋าของมดเป็น hold)
create or replace function public._hold_funds(p_task text)
returns void language plpgsql security definer set search_path = public as $$
declare t tasks;
begin
  select * into t from tasks where id = p_task;
  insert into wallet_entries (user_id, task_id, label, amount, kind)
  values (t.ant_id, t.id, t.title || ' · เงินพักกลาง', t.total, 'hold')
  on conflict (task_id, user_id) do update
    set kind = 'hold', amount = excluded.amount, label = excluded.label, at = now();
end $$;

-- คืนเงินพักกลาง (DEMO)
create or replace function public._refund_holds(p_task text)
returns void language plpgsql security definer set search_path = public as $$
declare t tasks;
begin
  select * into t from tasks where id = p_task;
  update wallet_entries set kind = 'refund', at = now() where task_id = p_task and kind = 'hold';
  perform _notify(t.requester_id, 'คืนเงินแล้ว (DEMO)',
    '฿' || t.total || ' จาก "' || t.title || '" คืนเข้ากระเป๋าของคุณ', '/tasks/' || t.id);
end $$;

-- ผู้ฝากได้รับของ (หรือแอดมินตัดสิน) → โอนเงินให้มดทันที
create or replace function public._release_funds(p_task text)
returns void language plpgsql security definer set search_path = public as $$
declare t tasks;
begin
  select * into t from tasks where id = p_task;
  update tasks set status = 'released', expires_at = null, updated_at = now() where id = t.id;
  perform _event(t.id, 'released');
  update profiles set requests_done = requests_done + 1 where id = t.requester_id;
  update profiles set ant_jobs_done = ant_jobs_done + 1 where id = t.ant_id;
  insert into wallet_entries (user_id, task_id, label, amount, kind)
  values (t.ant_id, t.id, t.title || ' · โอนเข้ากระเป๋าแล้ว', t.total, 'release')
  on conflict (task_id, user_id) do update
    set kind = 'release', label = excluded.label, amount = excluded.amount, at = now();
  perform _notify(t.ant_id, 'ได้รับเงินแล้ว',
    'ผู้ฝากกดได้รับของ "' || t.title || '" · ฿' || t.total || ' เข้ากระเป๋า (DEMO)', '/ant/wallet');
  perform _system_message(t.thread_id,
    'ผู้ฝากกด “ได้รับของแล้ว” · ระบบโอน ฿' || t.total || ' ให้' || _user_name(t.ant_id) || 'แล้ว (DEMO)');
end $$;

-- มดถอนตัว / ผู้ฝากขอเปลี่ยนคน → งานกลับขึ้นบอร์ด (D-021)
create or replace function public._runner_left(p_task text, p_by text, p_reason text, p_note text)
returns void language plpgsql security definer set search_path = public as $$
declare
  t tasks;
  v_ant uuid;
  v_was_paid boolean;
  v_urgency text;
begin
  select * into t from tasks where id = p_task;
  v_ant := t.ant_id;
  v_was_paid := t.status in ('paid', 'in_progress');
  insert into runner_changes (task_id, ant_id, by, reason, note)
  values (t.id, v_ant, p_by, p_reason, nullif(trim(coalesce(p_note, '')), ''));
  if v_was_paid then perform _refund_holds(t.id); end if;
  perform _system_message(t.thread_id, case when p_by = 'ant'
    then _user_name(v_ant) || ' ถอนตัวจากงานนี้ · งานกลับขึ้นบอร์ดให้คนอื่นรับต่อแล้ว'
    else 'ผู้ฝากขอเปลี่ยนคนรับงาน · ห้องแชทนี้ปิดแล้ว' end);

  if t.request_id is not null then
    -- งานจากประกาศขอยืม: ปิดงานนี้ แล้วเปิดประกาศกลับขึ้นบอร์ดรับข้อเสนอใหม่
    update tasks set status = 'cancelled', updated_at = now(),
      closed_reason = case when p_by = 'ant' then 'มดถอนตัว — คำขอกลับขึ้นบอร์ดแล้ว'
                           else 'เปลี่ยนคนรับงาน — คำขอกลับขึ้นบอร์ดแล้ว' end
    where id = t.id;
    perform _event(t.id, 'cancelled');
    select urgency into v_urgency from service_requests where id = t.request_id;
    update service_requests set status = 'open', accepted_offer_id = null, task_id = null,
      opened_at = now(), expires_at = now() + make_interval(mins => _urgency_minutes(v_urgency))
    where id = t.request_id;
    update offers set status = 'withdrawn' where id = t.offer_id;
  else
    update tasks set ant_id = null, thread_id = null, round_id = null, status = 'open', updated_at = now(),
      expires_at = now() + make_interval(mins => _wait_minutes(t.kind))
    where id = t.id;
    perform _event(t.id, 'open');
  end if;

  perform _notify(t.requester_id,
    case when p_by = 'ant' then 'มดถอนตัว งานกลับขึ้นบอร์ดแล้ว' else 'เปลี่ยนคนรับงานแล้ว' end,
    '"' || t.title || '" รอคนใหม่รับงาน' || case when v_was_paid then ' · คืนเงินแล้ว จ่ายใหม่เมื่อมีคนรับ' else '' end,
    case when t.request_id is not null then '/request/' || t.request_id else '/tasks/' || t.id end);
  if p_by = 'requester' then
    perform _notify(v_ant, 'ผู้ฝากเปลี่ยนคนรับงาน', '"' || t.title || '" ไม่ต้องทำต่อแล้ว', '/ant/jobs');
  end if;
end $$;

-- ปิดงาน/ประกาศที่เลยเวลารอ (D-022) — pg_cron เรียกทุกนาที และผู้ใช้กระตุ้นได้
create or replace function public._sweep_expired()
returns boolean language plpgsql security definer set search_path = public as $$
declare
  r record;
  v_changed boolean := false;
begin
  for r in
    select id, requester_id, title from tasks
    where status = 'open' and expires_at is not null and expires_at <= now()
    for update skip locked
  loop
    update tasks set status = 'expired', updated_at = now(),
      closed_reason = 'ไม่มีคนรับงานภายในเวลาที่กำหนด งานปิดอัตโนมัติ'
    where id = r.id;
    perform _event(r.id, 'expired');
    perform _notify(r.requester_id, 'หมดเวลา ไม่มีคนรับงาน',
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
  return v_changed;
end $$;

/* ================================================================== */
/* ผู้ฝาก                                                              */
/* ================================================================== */

-- โพสต์งานบริการ (ทุกแบบยกเว้นอาหาร ซึ่งสร้างจากตะกร้า) · ค่าบริการคิดที่นี่ ไม่เชื่อค่าจากหน้าจอ (NFR-06)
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
  p_gift jsonb default null
) returns text language plpgsql security definer set search_path = public as $$
declare
  v_title text := trim(coalesce(p_title, ''));
  v_items jsonb := coalesce(p_items, '[]'::jsonb);
  v_fee integer;
  v_wait integer;
  v_id text;
  v_total integer := 0;
  v_pos integer := 0;
  v_item jsonb;
  v_listing listings;
  v_per integer;
  v_bags integer;
  v_pickup_point text := nullif(p_pickup->>'pointId', '');
  v_dropoff_point text := nullif(p_dropoff->>'pointId', '');
begin
  perform _require(p_actor, 'request');
  if p_kind is null or p_kind not in ('parcel','gift','laundry','library','market','custom') then
    raise exception 'ประเภทงานไม่ถูกต้อง';
  end if;
  if char_length(v_title) < 2 or char_length(v_title) > 80 then
    raise exception 'ตั้งชื่องานให้ชัดขึ้น (2–80 ตัวอักษร)';
  end if;
  if coalesce(trim(p_pickup->>'label'), '') = '' or coalesce(trim(p_dropoff->>'label'), '') = '' then
    raise exception 'ระบุจุดรับและจุดส่ง';
  end if;
  if v_pickup_point is not null and not exists (select 1 from pickup_points where id = v_pickup_point)
     or v_dropoff_point is not null and not exists (select 1 from pickup_points where id = v_dropoff_point) then
    raise exception 'ไม่พบจุดนัดรับที่เลือก';
  end if;
  if jsonb_typeof(v_items) <> 'array' or jsonb_array_length(v_items) > 20 then
    raise exception 'รายการของไม่ถูกต้อง (สูงสุด 20 รายการ)';
  end if;
  if char_length(coalesce(p_note, '')) > 400 then raise exception 'หมายเหตุยาวเกิน 400 ตัวอักษร'; end if;

  -- ค่าบริการและราคาตามประเภทงาน (lib/pricing.ts)
  case p_kind
    when 'parcel' then
      if coalesce(p_parcel->>'size', '') not in ('S','M','L') then raise exception 'เลือกขนาดพัสดุ'; end if;
      v_fee := _pricing('parcel.' || (p_parcel->>'size'));
    when 'gift' then
      if coalesce(trim(p_gift->>'recipientName'), '') = '' then raise exception 'ระบุชื่อผู้รับ'; end if;
      v_fee := _pricing('gift');
    when 'laundry' then
      if coalesce(p_laundry->>'service', '') not in ('wash_dry','wash_dry_fold') then raise exception 'เลือกบริการซักผ้า'; end if;
      v_bags := coalesce((p_laundry->>'bags')::integer, 0);
      if v_bags not between 1 and 10 then raise exception 'จำนวนถุง 1–10 ถุง'; end if;
      v_per := _pricing('laundry.' || (p_laundry->>'service'));
      v_fee := _pricing('laundry.fee');
      v_items := jsonb_build_array(jsonb_build_object(
        'name', coalesce(nullif(v_items->0->>'name', ''), case when p_laundry->>'service' = 'wash_dry' then 'ซัก + อบ' else 'ซัก + อบ + พับ' end),
        'qty', v_bags, 'price', v_per));
    when 'library' then
      v_fee := _pricing('library');
    when 'market' then
      select * into v_listing from listings where id = p_listing_id;
      if not found then raise exception 'ไม่พบสินค้านี้'; end if;
      if v_listing.status <> 'available' then raise exception 'สินค้านี้ถูกจองหรือขายไปแล้ว'; end if;
      if v_listing.seller_id = p_actor then raise exception 'ฝากซื้อของตัวเองไม่ได้'; end if;
      v_fee := _pricing('market');
      v_items := jsonb_build_array(jsonb_build_object('name', v_listing.title, 'qty', 1, 'price', v_listing.price));
    when 'custom' then
      v_fee := coalesce(p_fee, 0);
      if v_fee not between 5 and 500 then raise exception 'ค่าจ้างต้องอยู่ระหว่าง ฿5–500'; end if;
  end case;

  v_wait := case when p_wait_minutes between 5 and 10080 then p_wait_minutes else _wait_minutes(p_kind) end;

  insert into tasks (kind, title, requester_id, listing_id, pickup_label, pickup_point_id, dropoff_label, dropoff_point_id,
                     fee, note, expires_at, laundry, library, parcel, gift)
  values (p_kind, v_title, p_actor, case when p_kind = 'market' then p_listing_id end,
          trim(p_pickup->>'label'), v_pickup_point, trim(p_dropoff->>'label'), v_dropoff_point,
          v_fee, nullif(trim(coalesce(p_note, '')), ''), now() + make_interval(mins => v_wait),
          p_laundry, p_library, p_parcel, p_gift)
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
  perform _notify(p_actor, 'โพสต์งานแล้ว รอคนรับ',
    '"' || v_title || '" ใครว่างก็กดรับได้ ถ้าไม่มีใครรับภายใน ' || _wait_text(v_wait) || ' งานจะปิดเอง', '/tasks/' || v_id);
  return v_id;
end $$;

-- ผู้ฝากจ่าย — ได้หลังมีคนรับงานแล้วเท่านั้น
create or replace function public.pay_task(p_actor uuid, p_task text)
returns void language plpgsql security definer set search_path = public as $$
declare t tasks;
begin
  perform _require(p_actor);
  t := _lock_task(p_task);
  if t.requester_id <> p_actor then raise exception 'ชำระได้เฉพาะงานของคุณ'; end if;
  if t.status <> 'awaiting_payment' or t.ant_id is null then raise exception 'ชำระได้หลังมีคนรับงานแล้วเท่านั้น'; end if;
  perform _set_status(t.id, 'paid');
  perform _hold_funds(t.id);
  perform _system_message(t.thread_id, 'ผู้ฝากชำระ ฿' || t.total || ' (DEMO) แล้ว · เงินพักกลางไว้ เริ่มงานได้เลย');
  perform _notify(t.ant_id, 'ผู้ฝากจ่ายเงินแล้ว', '"' || t.title || '" เริ่มงานได้เลย', '/ant/jobs/' || t.id);
  perform _notify(t.requester_id, 'ชำระเงิน (DEMO) แล้ว',
    t.title || ' — เงินพักกลางไว้จนคุณกด “ได้รับของแล้ว”', '/tasks/' || t.id);
end $$;

-- ผู้ฝากยกเลิก — ได้ถึงก่อนมดเริ่มงาน (จ่ายแล้วคืนเต็ม)
create or replace function public.cancel_task(p_actor uuid, p_task text)
returns void language plpgsql security definer set search_path = public as $$
declare t tasks; v_paid boolean;
begin
  perform _require(p_actor);
  t := _lock_task(p_task);
  if t.requester_id <> p_actor then raise exception 'ยกเลิกได้เฉพาะงานของคุณ'; end if;
  if t.status not in ('open','awaiting_payment','paid') then
    raise exception 'มดเริ่มงานแล้ว ยกเลิกไม่ได้ — ใช้ “มีปัญหากับงานนี้” หรือ SOS';
  end if;
  v_paid := t.status = 'paid';
  update tasks set status = 'cancelled', expires_at = null, updated_at = now(),
    closed_reason = case when v_paid then 'ผู้ฝากยกเลิก · คืนเงินเต็มจำนวน (DEMO)' else 'ผู้ฝากยกเลิก' end
  where id = t.id;
  perform _event(t.id, 'cancelled');
  if v_paid then perform _refund_holds(t.id); end if;
  if t.request_id is not null then update service_requests set status = 'removed' where id = t.request_id; end if;
  perform _system_message(t.thread_id, 'ผู้ฝากยกเลิกงานนี้แล้ว');
  perform _notify(t.ant_id, 'ผู้ฝากยกเลิกงาน', '"' || t.title || '" ถูกยกเลิกแล้ว', '/ant/jobs/' || t.id);
end $$;

-- ผู้ฝากกด "ได้รับของแล้ว" → โอนเงินให้มดทันที (ไม่มีรหัส 4 หลัก — D-020)
create or replace function public.release_task(p_actor uuid, p_task text)
returns void language plpgsql security definer set search_path = public as $$
declare t tasks;
begin
  perform _require(p_actor);
  t := _lock_task(p_task);
  if t.requester_id <> p_actor then raise exception 'ยืนยันได้เฉพาะงานของคุณ'; end if;
  if t.status not in ('in_progress','delivered') then raise exception 'กดได้รับของได้หลังมดเริ่มงานแล้ว'; end if;
  perform _release_funds(t.id);
end $$;

-- ผู้ฝากขอเปลี่ยนคนรับงาน (ก่อนมดเริ่มงาน)
create or replace function public.replace_runner(p_actor uuid, p_task text)
returns void language plpgsql security definer set search_path = public as $$
declare t tasks;
begin
  perform _require(p_actor);
  t := _lock_task(p_task);
  if t.requester_id <> p_actor then raise exception 'เปลี่ยนคนรับงานได้เฉพาะงานของคุณ'; end if;
  if t.ant_id is null or t.status not in ('awaiting_payment','paid') then
    raise exception 'เปลี่ยนคนรับงานได้ก่อนมดเริ่มงานเท่านั้น';
  end if;
  perform _runner_left(t.id, 'requester', 'replaced', null);
end $$;

-- โพสต์งานที่หมดเวลาอีกครั้ง
create or replace function public.repost_task(p_actor uuid, p_task text)
returns void language plpgsql security definer set search_path = public as $$
declare t tasks;
begin
  perform _require(p_actor, 'request');
  t := _lock_task(p_task);
  if t.requester_id <> p_actor then raise exception 'โพสต์ซ้ำได้เฉพาะงานของคุณ'; end if;
  if t.status <> 'expired' then raise exception 'โพสต์ซ้ำได้เฉพาะงานที่หมดเวลา'; end if;
  update tasks set status = 'open', closed_reason = null, updated_at = now(),
    expires_at = now() + make_interval(mins => _wait_minutes(t.kind))
  where id = t.id;
  perform _event(t.id, 'open');
end $$;

-- ข้อพิพาท: หลังจ่ายเงินและก่อนโอนให้มด · เงินยังพักกลางจนแอดมินตัดสิน
create or replace function public.open_dispute(p_actor uuid, p_task text, p_reason text, p_detail text)
returns void language plpgsql security definer set search_path = public as $$
declare t tasks; v_admin uuid;
begin
  perform _require(p_actor);
  t := _lock_task(p_task);
  if p_actor <> t.requester_id and p_actor is distinct from t.ant_id then
    raise exception 'เปิดข้อพิพาทได้เฉพาะคนในงานนี้';
  end if;
  if t.status not in ('paid','in_progress','delivered') then
    raise exception 'เปิดข้อพิพาทได้หลังจ่ายเงินและก่อนโอนเงินให้มด';
  end if;
  if p_reason is null or p_reason not in ('not_received','wrong_item','damaged','behavior','other') then
    raise exception 'เลือกเหตุผล';
  end if;
  if char_length(coalesce(p_detail, '')) > 1000 then raise exception 'รายละเอียดยาวเกิน 1,000 ตัวอักษร'; end if;
  insert into disputes (task_id, reason, detail, opened_by)
  values (t.id, p_reason, trim(coalesce(p_detail, '')), p_actor)
  on conflict (task_id) do update set reason = excluded.reason, detail = excluded.detail,
    opened_by = excluded.opened_by, opened_at = now(), resolution = null, resolved_at = null, resolved_by = null;
  perform _set_status(t.id, 'disputed');
  perform _system_message(t.thread_id, 'เปิดข้อพิพาทแล้ว แอดมินจะตรวจสอบ เงินยังพักกลาง');
  for v_admin in select id from profiles where is_admin loop
    perform _notify(v_admin, 'มีข้อพิพาทใหม่', t.title, '/admin/disputes/' || t.id, 'system');
  end loop;
end $$;

-- รีวิวหลังจบงาน: ฝั่งละ 1 ครั้ง · คะแนนของผู้ถูกรีวิวปรับแบบสะสม (ไม่ล้างคะแนนตั้งต้นของข้อมูลตัวอย่าง)
create or replace function public.submit_review(p_actor uuid, p_task text, p_rating integer, p_comment text default '')
returns void language plpgsql security definer set search_path = public as $$
declare t tasks; v_to uuid;
begin
  perform _require(p_actor);
  select * into t from tasks where id = p_task;
  if not found then raise exception 'ไม่พบงานนี้'; end if;
  if p_actor = t.requester_id then v_to := t.ant_id;
  elsif p_actor = t.ant_id then v_to := t.requester_id;
  else raise exception 'รีวิวได้เฉพาะคนในงานนี้'; end if;
  if t.status <> 'released' or v_to is null then raise exception 'รีวิวได้หลังจบงานแล้ว'; end if;
  if p_rating is null or p_rating not between 1 and 5 then raise exception 'ให้คะแนน 1–5 ดาว'; end if;
  if char_length(coalesce(p_comment, '')) > 400 then raise exception 'รีวิวยาวเกิน 400 ตัวอักษร'; end if;
  if exists (select 1 from reviews where task_id = t.id and from_id = p_actor) then
    raise exception 'คุณรีวิวงานนี้ไปแล้ว';
  end if;
  insert into reviews (task_id, from_id, to_id, rating, comment)
  values (t.id, p_actor, v_to, p_rating, trim(coalesce(p_comment, '')));
  update profiles set
    rating = round((rating * review_count + p_rating)::numeric / (review_count + 1), 1),
    review_count = review_count + 1
  where id = v_to;
end $$;

/* ================================================================== */
/* มด (ผู้รับงาน)                                                      */
/* ================================================================== */

-- มดกดรับงาน → หายจากบอร์ด รอผู้ฝากจ่าย · คนแรกที่กดได้งาน (ล็อกแถว)
create or replace function public.accept_job(p_actor uuid, p_task text)
returns void language plpgsql security definer set search_path = public as $$
declare t tasks; v_thread text;
begin
  perform _require(p_actor, 'run');
  perform _sweep_expired();
  t := _lock_task(p_task);
  if t.status = 'expired' then raise exception 'งานนี้หมดเวลาแล้ว'; end if;
  if t.status <> 'open' or t.ant_id is not null then raise exception 'งานนี้มีคนรับไปแล้ว'; end if;
  if t.requester_id = p_actor then raise exception 'รับงานของตัวเองไม่ได้'; end if;
  if is_blocked_between(p_actor, t.requester_id) then raise exception 'รับงานนี้ไม่ได้'; end if;
  update tasks set ant_id = p_actor, status = 'awaiting_payment', expires_at = null, updated_at = now() where id = t.id;
  perform _event(t.id, 'awaiting_payment');
  v_thread := _ensure_task_thread(t.id);
  perform _system_message(v_thread, _user_name(p_actor) || ' รับงานแล้ว · ผู้ฝากชำระเงิน (DEMO) แล้วมดจึงเริ่มงาน');
  perform _notify(t.requester_id, 'มีคนรับงานแล้ว',
    _user_name(p_actor) || ' รับงาน "' || t.title || '" · ชำระเงินเพื่อให้เริ่มงาน', '/tasks/' || t.id);
end $$;

create or replace function public.start_job(p_actor uuid, p_task text)
returns void language plpgsql security definer set search_path = public as $$
declare t tasks;
begin
  perform _require(p_actor);
  t := _lock_task(p_task);
  if t.ant_id is distinct from p_actor then raise exception 'ไม่ใช่งานของคุณ'; end if;
  if t.status = 'awaiting_payment' then raise exception 'รอผู้ฝากชำระเงินก่อน แล้วค่อยเริ่มงาน'; end if;
  if t.status <> 'paid' then return; end if;
  perform _set_status(t.id, 'in_progress');
  perform _system_message(t.thread_id, 'มดเริ่มทำงานแล้ว');
  perform _notify(t.requester_id, 'มดเริ่มงานแล้ว', t.title, '/tasks/' || t.id);
end $$;

-- มดแจ้งส่งของ (รูปไม่บังคับ — path ใน bucket handoff)
create or replace function public.deliver_job(p_actor uuid, p_task text, p_photo text default null)
returns void language plpgsql security definer set search_path = public as $$
declare t tasks;
begin
  perform _require(p_actor);
  t := _lock_task(p_task);
  if t.ant_id is distinct from p_actor then raise exception 'ไม่ใช่งานของคุณ'; end if;
  if t.status <> 'in_progress' then raise exception 'เริ่มทำงานก่อนจึงแจ้งส่งของได้'; end if;
  update tasks set handoff_photo = coalesce(nullif(p_photo, ''), handoff_photo) where id = t.id;
  perform _set_status(t.id, 'delivered');
  perform _system_message(t.thread_id, 'มดแจ้งว่าส่งของแล้ว · ผู้ฝากได้ของครบแล้วกด “ได้รับของแล้ว” เงินจะโอนให้มดทันที');
  perform _notify(t.requester_id, 'มดแจ้งว่าส่งของแล้ว',
    'ได้ของครบแล้วกด “ได้รับของแล้ว” เพื่อโอนเงินให้มด — ' || t.title, '/tasks/' || t.id);
end $$;

-- มดถอนตัว/เหตุฉุกเฉิน (ก่อนแจ้งส่งของ) · ฉุกเฉิน/ไม่ปลอดภัย → สร้างรายงานให้ทีมอัตโนมัติ
create or replace function public.withdraw_job(p_actor uuid, p_task text, p_reason text, p_note text default null)
returns void language plpgsql security definer set search_path = public as $$
declare t tasks;
begin
  perform _require(p_actor);
  t := _lock_task(p_task);
  if t.ant_id is distinct from p_actor then raise exception 'ถอนตัวได้เฉพาะงานที่คุณรับไว้'; end if;
  if t.status not in ('awaiting_payment','paid','in_progress') then
    raise exception 'ส่งของไปแล้ว ถอนตัวไม่ได้ — ใช้ SOS หรือแชทกับผู้ฝาก';
  end if;
  if p_reason is null or p_reason not in ('emergency','busy','requester_asked','unsafe','other') then
    raise exception 'เลือกเหตุผลที่ถอนตัว';
  end if;
  if char_length(coalesce(p_note, '')) > 300 then raise exception 'หมายเหตุยาวเกิน 300 ตัวอักษร'; end if;
  if p_reason in ('emergency','unsafe') then
    insert into reports (reporter_id, target_type, target_id, reason, detail)
    values (p_actor, 'task', t.id, 'unsafe',
      'มดถอนตัวกลางงาน: ' || case when p_reason = 'emergency' then 'เหตุฉุกเฉิน' else 'รู้สึกไม่ปลอดภัย' end
      || coalesce(' — ' || nullif(trim(p_note), ''), ''));
  end if;
  perform _runner_left(t.id, 'ant', p_reason, p_note);
end $$;

-- ใครที่ล็อกอินก็กระตุ้นให้ปิดงานหมดเวลาได้ (pg_cron ทำทุกนาทีอยู่แล้ว)
create or replace function public.sweep_expired(p_actor uuid)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  perform _require(p_actor);
  return _sweep_expired();
end $$;

/* ================================================================== */
/* แอดมิน: ตัดสินข้อพิพาท                                              */
/* ================================================================== */
create or replace function public.resolve_dispute(p_actor uuid, p_task text, p_resolution text)
returns void language plpgsql security definer set search_path = public as $$
declare t tasks;
begin
  perform _require(p_actor, 'admin');
  t := _lock_task(p_task);
  if p_resolution not in ('refund_user','release_ant') then raise exception 'ผลการตัดสินไม่ถูกต้อง'; end if;
  if t.status <> 'disputed' or not exists (select 1 from disputes where task_id = t.id and resolution is null) then
    raise exception 'งานนี้ไม่มีข้อพิพาทที่รอตัดสิน';
  end if;
  update disputes set resolution = p_resolution, resolved_at = now(), resolved_by = p_actor where task_id = t.id;
  if p_resolution = 'release_ant' then
    perform _release_funds(t.id);
  else
    update tasks set status = 'cancelled', updated_at = now(), closed_reason = 'แอดมินตัดสินคืนเงินผู้ฝาก (DEMO)' where id = t.id;
    perform _event(t.id, 'cancelled');
    perform _refund_holds(t.id);
  end if;
  perform _system_message(t.thread_id, case when p_resolution = 'release_ant'
    then 'แอดมินตัดสิน: โอนเงินให้มด (DEMO)' else 'แอดมินตัดสิน: คืนเงินผู้ฝาก (DEMO)' end);
end $$;
