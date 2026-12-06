-- Waddle · migration 6: ประกาศขอยืม + ข้อเสนอราคา (D-025) · แชท (D-026) · ค่าส่วนตัว · บล็อก · รายงาน · แจ้งเตือน
-- ข้อตกลงเดียวกับ migration 5: security definer · p_actor = ผู้ใช้ที่ล็อกอิน · เรียกผ่าน /api/rpc เท่านั้น
-- ข้อความ/สถานะเลียนแบบ lib/data/mock/index.ts

/* ================================================================== */
/* ตัวช่วยภายใน                                                        */
/* ================================================================== */

-- ชื่อหมวดคำขอ — ตรงกับ CATEGORY_NAME ใน mock
create or replace function public._request_category_name(p_category text)
returns text language sql immutable as $$
  select case p_category
    when 'buy' then 'ฝากซื้อของ' when 'deliver' then 'ฝากส่งของ' when 'carry' then 'ช่วยยกของ'
    when 'queue' then 'ต่อคิวแทน' when 'print' then 'ฝากปริ้นงาน' when 'borrow' then 'ขอยืมของ'
    else 'อื่น ๆ' end
$$;

-- ความยาวข้อความเสียง m:ss — ตรงกับ voiceLength ใน lib/chat.ts
create or replace function public._voice_length(p_sec integer)
returns text language sql immutable as $$
  select floor(p_sec / 60)::int || ':' || lpad((p_sec % 60)::text, 2, '0')
$$;

-- ล็อกแถวคำขอ / ข้อเสนอ
create or replace function public._lock_request(p_request text)
returns service_requests language plpgsql security definer set search_path = public as $$
declare r service_requests;
begin
  select * into r from service_requests where id = p_request for update;
  if not found then raise exception 'ไม่พบคำขอนี้'; end if;
  return r;
end $$;

create or replace function public._lock_offer(p_offer text)
returns offers language plpgsql security definer set search_path = public as $$
declare o offers;
begin
  select * into o from offers where id = p_offer for update;
  if not found then raise exception 'ไม่พบข้อเสนอนี้'; end if;
  return o;
end $$;

-- ข้อความในห้อง (คน หรือ ระบบเมื่อ p_sender null) + อัปเดตข้อความล่าสุดของห้อง
create or replace function public._push_message(p_thread text, p_sender uuid, p_text text, p_offer text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  insert into messages (thread_id, sender_id, text, offer_id) values (p_thread, p_sender, p_text, p_offer);
  update chat_threads
    set last_message = case when p_offer is not null then coalesce(nullif(p_text, ''), 'ส่งข้อเสนอราคา') else p_text end,
        last_at = clock_timestamp()
  where id = p_thread;
end $$;

-- ห้องแชทของคำขอระหว่างผู้ฝากกับมดคนหนึ่ง (หา หรือ สร้างใหม่) — requestThread ใน mock
create or replace function public._request_thread(p_request text, p_ant uuid)
returns text language plpgsql security definer set search_path = public as $$
declare r service_requests; v_thread text;
begin
  select * into r from service_requests where id = p_request;
  select th.id into v_thread from chat_threads th
  where th.request_id = r.id
    and exists (select 1 from thread_members m where m.thread_id = th.id and m.user_id = p_ant)
  order by th.created_at limit 1;
  if v_thread is not null then return v_thread; end if;
  insert into chat_threads (request_id, title) values (r.id, r.title) returning id into v_thread;
  insert into thread_members (thread_id, user_id) values (v_thread, r.requester_id), (v_thread, p_ant)
    on conflict do nothing;
  perform _push_message(v_thread, null, 'ห้องนี้เปิดจากข้อเสนอราคา · ตกลงราคาผ่านการ์ดข้อเสนอเท่านั้น ห้ามโอนเงินนอกแอป');
  return v_thread;
end $$;

-- ตรวจว่าเป็นสมาชิกห้อง
create or replace function public._require_member(p_actor uuid, p_thread text)
returns void language plpgsql stable security definer set search_path = public as $$
begin
  if not exists (select 1 from thread_members where thread_id = p_thread and user_id = p_actor) then
    raise exception 'ไม่พบห้องแชทนี้';
  end if;
end $$;

-- แจ้งเตือนแชทให้สมาชิกคนอื่น · ห้องหนึ่งมีแจ้งเตือนที่ยังไม่อ่านได้ทีละ 1 รายการต่อคน
create or replace function public._notify_chat(p_actor uuid, p_thread text, p_body text)
returns void language plpgsql security definer set search_path = public as $$
declare m record; v_href text := '/chat/' || p_thread; v_name text := _user_name(p_actor);
begin
  for m in select user_id from thread_members where thread_id = p_thread and user_id <> p_actor loop
    update notifications set title = v_name, body = left(p_body, 80), at = clock_timestamp()
    where user_id = m.user_id and href = v_href and kind = 'chat' and not read;
    if not found then
      perform _notify(m.user_id, v_name, left(p_body, 80), v_href, 'chat');
    end if;
  end loop;
end $$;

-- ห้องนี้มีสมาชิกที่บล็อกกับผู้ส่งอยู่ไหม
create or replace function public._thread_blocked(p_actor uuid, p_thread text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from thread_members m
    where m.thread_id = p_thread and m.user_id <> p_actor and is_blocked_between(p_actor, m.user_id))
$$;

/* ================================================================== */
/* ประกาศขอยืม (D-025)                                                 */
/* ================================================================== */

create or replace function public.create_request(
  p_actor uuid,
  p_category text,
  p_title text,
  p_detail text,
  p_place jsonb,
  p_urgency text,
  p_budget integer default null
) returns text language plpgsql security definer set search_path = public as $$
declare
  v_title text := trim(coalesce(p_title, ''));
  v_detail text := trim(coalesce(p_detail, ''));
  v_point text := nullif(p_place->>'pointId', '');
  v_id text;
begin
  perform _require(p_actor, 'request');
  -- เสนอราคาใช้กับ "ขอยืมของ" เท่านั้น งานอื่นผู้ฝากตั้งค่าจ้างเอง ใครว่างก็กดรับ (create_task kind custom)
  if p_category is distinct from 'borrow' then
    raise exception 'ประกาศแบบเสนอราคาใช้กับการขอยืมของเท่านั้น งานอื่นตั้งค่าจ้างแล้วโพสต์ให้ใครก็รับได้';
  end if;
  if char_length(v_title) < 4 then raise exception 'เขียนหัวข้อให้ชัดขึ้นอีกนิด (อย่างน้อย 4 ตัวอักษร)'; end if;
  if char_length(v_title) > 80 then raise exception 'หัวข้อยาวเกิน 80 ตัวอักษร'; end if;
  if char_length(v_detail) > 400 then raise exception 'รายละเอียดยาวเกิน 400 ตัวอักษร'; end if;
  if p_urgency is null or p_urgency not in ('30m','today','week') then raise exception 'เลือกความด่วน'; end if;
  if p_budget is not null and p_budget not between 5 and 500 then raise exception 'งบต้องอยู่ระหว่าง ฿5–500'; end if;
  if coalesce(trim(p_place->>'label'), '') = '' then raise exception 'ระบุสถานที่'; end if;
  if v_point is not null and not exists (select 1 from pickup_points where id = v_point) then
    raise exception 'ไม่พบจุดนัดรับที่เลือก';
  end if;

  insert into service_requests (requester_id, category, title, detail, place_label, place_point_id, urgency,
                                opened_at, expires_at, budget, status)
  values (p_actor, p_category, v_title, v_detail, trim(p_place->>'label'), v_point, p_urgency,
          now(), now() + make_interval(mins => _urgency_minutes(p_urgency)), p_budget, 'open')
  returning id into v_id;
  perform _notify(p_actor, 'โพสต์คำขอแล้ว',
    '"' || v_title || '" ผ่านการคัดกรองอัตโนมัติ ขึ้นบอร์ดแล้ว รอข้อเสนอจากมด', '/request/' || v_id);
  return v_id;
end $$;

-- ลบคำขอ (ยังไม่ได้เลือกข้อเสนอ) · ข้อเสนอที่ยังเปิดอยู่ปิดอัตโนมัติ
create or replace function public.cancel_request(p_actor uuid, p_request text)
returns void language plpgsql security definer set search_path = public as $$
declare r service_requests; o record;
begin
  perform _require(p_actor);
  r := _lock_request(p_request);
  if r.requester_id <> p_actor then raise exception 'ลบได้เฉพาะคำขอของคุณ'; end if;
  if r.status not in ('open','expired') then raise exception 'ลบได้เฉพาะคำขอที่ยังไม่ได้เลือกข้อเสนอ'; end if;
  update service_requests set status = 'removed' where id = r.id;
  for o in select id, thread_id from offers where request_id = r.id and status = 'active' loop
    update offers set status = 'closed' where id = o.id;
    perform _push_message(o.thread_id, null, 'ผู้ฝากลบคำขอนี้แล้ว ข้อเสนอปิดอัตโนมัติ');
  end loop;
end $$;

-- ต่อเวลาคำขอ (เปิดใหม่ถ้าหมดเวลาแล้ว)
create or replace function public.extend_request(p_actor uuid, p_request text)
returns void language plpgsql security definer set search_path = public as $$
declare r service_requests;
begin
  perform _require(p_actor);
  r := _lock_request(p_request);
  if r.requester_id <> p_actor then raise exception 'ต่อเวลาได้เฉพาะคำขอของคุณ'; end if;
  if r.status not in ('open','expired') then return; end if;
  update service_requests set
    status = 'open',
    expires_at = now() + make_interval(mins => _urgency_minutes(r.urgency)),
    opened_at = coalesce(opened_at, now())
  where id = r.id;
end $$;

/* ================================================================== */
/* ข้อเสนอราคา                                                         */
/* ================================================================== */

-- มดเสนอค่ายืม/แก้ข้อเสนอ → คืน id ห้องแชท
create or replace function public.send_offer(
  p_actor uuid, p_request text, p_price integer, p_eta_min integer, p_message text
) returns text language plpgsql security definer set search_path = public as $$
declare r service_requests; v_thread text; v_offer text; v_msg text := trim(coalesce(p_message, ''));
begin
  perform _require(p_actor, 'run');
  r := _lock_request(p_request);
  if r.requester_id = p_actor then raise exception 'เสนอราคาให้คำขอของตัวเองไม่ได้'; end if;
  if r.status <> 'open' then raise exception 'คำขอนี้ปิดรับข้อเสนอแล้ว'; end if;
  if p_price is null or p_price not between 5 and 500 then raise exception 'ราคาต้องอยู่ระหว่าง ฿5–500'; end if;
  if p_eta_min is null or p_eta_min not between 5 and 1440 then raise exception 'ระบุเวลาที่จะเสร็จให้สมจริง'; end if;
  if char_length(v_msg) > 300 then raise exception 'ข้อความยาวเกิน 300 ตัวอักษร'; end if;
  if is_blocked_between(p_actor, r.requester_id) then raise exception 'เสนอราคาให้คำขอนี้ไม่ได้'; end if;

  update offers set status = 'superseded' where request_id = r.id and ant_id = p_actor and status = 'active';
  v_thread := _request_thread(r.id, p_actor);
  insert into offers (request_id, ant_id, price, eta_min, message, thread_id)
  values (r.id, p_actor, p_price, p_eta_min, v_msg, v_thread)
  returning id into v_offer;
  perform _push_message(v_thread, p_actor, 'ข้อเสนอ ฿' || p_price || ' · ถึงใน ' || p_eta_min || ' นาที', v_offer);
  -- ผู้ส่งอ่านห้องตัวเองแล้ว
  update thread_members set last_read_at = clock_timestamp() where thread_id = v_thread and user_id = p_actor;
  perform _notify(r.requester_id, 'มีข้อเสนอใหม่',
    _user_name(p_actor) || ' เสนอ ฿' || p_price || ' สำหรับ "' || r.title || '"', '/request/' || r.id);
  return v_thread;
end $$;

-- ผู้ฝากยอมรับข้อเสนอ → สร้างงานรอจ่าย (createTaskFromOffer ใน mock) · คืน id งาน
create or replace function public.accept_offer(p_actor uuid, p_offer text)
returns text language plpgsql security definer set search_path = public as $$
declare o offers; r service_requests; v_task text; x record;
begin
  perform _require(p_actor, 'request');
  o := _lock_offer(p_offer);
  r := _lock_request(o.request_id);
  if r.requester_id <> p_actor then raise exception 'ยอมรับได้เฉพาะคำขอของคุณ'; end if;
  if o.status <> 'active' or r.status <> 'open' then raise exception 'ข้อเสนอนี้ใช้ไม่ได้แล้ว'; end if;

  insert into tasks (kind, title, status, requester_id, ant_id, pickup_label, pickup_point_id,
                     dropoff_label, dropoff_point_id, fee, note, eta_min, thread_id, request_id, offer_id)
  values ('custom', r.title, 'awaiting_payment', r.requester_id, o.ant_id, r.place_label, r.place_point_id,
          r.place_label, r.place_point_id, o.price, nullif(r.detail, ''), o.eta_min, o.thread_id, r.id, o.id)
  returning id into v_task;
  insert into task_items (task_id, position, name, qty, price, detail)
  values (v_task, 1, r.title, 1, 0, _request_category_name(r.category));
  insert into task_private (task_id, contact_phone)
  values (v_task, coalesce((select phone from accounts where user_id = r.requester_id), ''));
  insert into task_events (task_id, status, at) values (v_task, 'open', r.created_at);
  perform _event(v_task, 'awaiting_payment');

  update offers set status = 'accepted' where id = o.id;
  update service_requests set status = 'matched', accepted_offer_id = o.id, task_id = v_task where id = r.id;
  update chat_threads set task_id = v_task where id = o.thread_id;
  for x in select id, thread_id from offers where request_id = r.id and id <> o.id and status = 'active' loop
    update offers set status = 'closed' where id = x.id;
    perform _push_message(x.thread_id, null, 'ผู้ฝากเลือกข้อเสนออื่นแล้ว ข้อเสนอนี้ปิดอัตโนมัติ ขอบคุณที่เสนอราคา');
  end loop;
  perform _push_message(o.thread_id, null,
    'ยอมรับข้อเสนอ ฿' || o.price || ' แล้ว · ผู้ฝากชำระ (DEMO) แล้วมดจึงเริ่มงาน เงินพักกลางจนผู้ฝากกด “ได้รับของแล้ว”');

  perform _notify(r.requester_id, 'เลือกข้อเสนอแล้ว',
    _user_name(o.ant_id) || ' · ฿' || o.price || ' — ชำระ (DEMO) เพื่อเริ่มงาน', '/checkout?task=' || v_task);
  perform _notify(o.ant_id, 'ข้อเสนอได้รับการยอมรับ',
    '"' || r.title || '" · ฿' || o.price || ' — รอผู้ฝากชำระเงิน', '/ant/jobs/' || v_task);
  return v_task;
end $$;

create or replace function public.decline_offer(p_actor uuid, p_offer text)
returns void language plpgsql security definer set search_path = public as $$
declare o offers;
begin
  perform _require(p_actor);
  o := _lock_offer(p_offer);
  if not exists (select 1 from service_requests where id = o.request_id and requester_id = p_actor) then raise exception 'ปฏิเสธได้เฉพาะข้อเสนอในคำขอของคุณ'; end if;
  if o.status <> 'active' then return; end if;
  update offers set status = 'declined' where id = o.id;
  perform _push_message(o.thread_id, null, 'ผู้ฝากปฏิเสธข้อเสนอนี้');
end $$;

/* ================================================================== */
/* แชท (D-026)                                                         */
/* ================================================================== */

create or replace function public.send_message(p_actor uuid, p_thread text, p_text text)
returns void language plpgsql security definer set search_path = public as $$
declare v_body text := trim(coalesce(p_text, ''));
begin
  perform _require(p_actor);
  perform _require_member(p_actor, p_thread);
  if v_body = '' then return; end if;
  if char_length(v_body) > 2000 then raise exception 'ข้อความยาวเกิน 2,000 ตัวอักษร'; end if;
  if _thread_blocked(p_actor, p_thread) then raise exception 'ส่งข้อความไม่ได้ — คุณหรืออีกฝ่ายบล็อกกันอยู่'; end if;
  perform _push_message(p_thread, p_actor, v_body);
  update thread_members set last_read_at = clock_timestamp() where thread_id = p_thread and user_id = p_actor;
  perform _notify_chat(p_actor, p_thread, v_body);
end $$;

-- ข้อความเสียง (สูงสุด 1 นาที) · p_path = ไฟล์ใน bucket voice
create or replace function public.send_voice_message(p_actor uuid, p_thread text, p_duration integer, p_path text default null)
returns void language plpgsql security definer set search_path = public as $$
declare v_sec integer;
begin
  perform _require(p_actor);
  perform _require_member(p_actor, p_thread);
  if p_duration is null then raise exception 'ไม่พบความยาวของข้อความเสียง'; end if;
  if _thread_blocked(p_actor, p_thread) then raise exception 'ส่งข้อความไม่ได้ — คุณหรืออีกฝ่ายบล็อกกันอยู่'; end if;
  v_sec := greatest(1, least(60, p_duration));
  insert into messages (thread_id, sender_id, text, voice_path, voice_duration)
  values (p_thread, p_actor, '', nullif(p_path, ''), v_sec);
  update chat_threads set last_message = 'ข้อความเสียง ' || _voice_length(v_sec), last_at = clock_timestamp()
  where id = p_thread;
  update thread_members set last_read_at = clock_timestamp() where thread_id = p_thread and user_id = p_actor;
  perform _notify_chat(p_actor, p_thread, 'ส่งข้อความเสียง ' || _voice_length(v_sec));
end $$;

create or replace function public.mark_thread_read(p_actor uuid, p_thread text)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform _require(p_actor);
  perform _require_member(p_actor, p_thread);
  update thread_members set last_read_at = clock_timestamp() where thread_id = p_thread and user_id = p_actor;
  update notifications set read = true
  where user_id = p_actor and kind = 'chat' and href = '/chat/' || p_thread and not read;
end $$;

-- เปิด/หาห้องคุยกับผู้ขาย/เจ้าของประกาศของหาย — openThread ใน mock · คืน id ห้อง
create or replace function public.open_thread(
  p_actor uuid, p_user uuid, p_title text, p_listing_id text default null, p_lost_found_id text default null
) returns text language plpgsql security definer set search_path = public as $$
declare v_thread text; v_title text := left(trim(coalesce(p_title, '')), 80);
begin
  perform _require(p_actor);
  if p_user is null or not exists (select 1 from profiles where id = p_user) then raise exception 'ไม่พบผู้ใช้นี้'; end if;
  if p_user = p_actor then raise exception 'คุยกับตัวเองไม่ได้'; end if;
  if is_blocked_between(p_actor, p_user) then raise exception 'คุยกับผู้ใช้นี้ไม่ได้'; end if;
  if v_title = '' then raise exception 'ไม่พบหัวข้อแชท'; end if;
  if p_listing_id is not null and not exists (select 1 from listings where id = p_listing_id) then
    raise exception 'ไม่พบสินค้านี้';
  end if;
  if p_lost_found_id is not null and not exists (select 1 from lost_found where id = p_lost_found_id) then
    raise exception 'ไม่พบประกาศนี้';
  end if;

  select th.id into v_thread from chat_threads th
  where case
          when p_listing_id is not null then th.listing_id = p_listing_id
          when p_lost_found_id is not null then th.lost_found_id = p_lost_found_id
          else th.title = v_title and th.listing_id is null and th.lost_found_id is null
               and th.task_id is null and th.request_id is null end
    and exists (select 1 from thread_members m where m.thread_id = th.id and m.user_id = p_actor)
    and exists (select 1 from thread_members m where m.thread_id = th.id and m.user_id = p_user)
  order by th.created_at limit 1;
  if v_thread is not null then return v_thread; end if;

  insert into chat_threads (listing_id, lost_found_id, title) values (p_listing_id, p_lost_found_id, v_title)
  returning id into v_thread;
  insert into thread_members (thread_id, user_id) values (v_thread, p_actor), (v_thread, p_user);
  insert into messages (thread_id, sender_id, text) values (v_thread, null,
    case when p_lost_found_id is not null
      then 'ห้ามโอนเงินหรือส่งของมีค่าผ่านมด นัดคืนที่จุดนัดรับเท่านั้น'
      else 'นัดรับที่จุดนัดรับ · ห้ามซื้อขายสินค้าต้องห้าม' end);
  update chat_threads set last_message = 'เริ่มคุยกันได้เลย', last_at = clock_timestamp() where id = v_thread;
  update thread_members set last_read_at = clock_timestamp() where thread_id = v_thread and user_id = p_actor;
  return v_thread;
end $$;

-- ปัก/เลิกปักหมุด (สูงสุด 5 ห้อง ล่าสุดอยู่หน้า — MAX_PINNED ใน lib/chat.ts)
create or replace function public.set_thread_pinned(p_actor uuid, p_thread text, p_pinned boolean)
returns void language plpgsql security definer set search_path = public as $$
declare v_rest text[];
begin
  perform _require(p_actor);
  insert into user_prefs (user_id) values (p_actor) on conflict do nothing;
  select array_remove(pinned_thread_ids, p_thread) into v_rest from user_prefs where user_id = p_actor for update;
  if coalesce(p_pinned, false) then
    perform _require_member(p_actor, p_thread);
    if cardinality(v_rest) >= 5 then raise exception 'ปักหมุดได้สูงสุด 5 แชท — เลิกปักหมุดแชทอื่นก่อน'; end if;
    update user_prefs set pinned_thread_ids = array_prepend(p_thread, v_rest) where user_id = p_actor;
  else
    update user_prefs set pinned_thread_ids = v_rest where user_id = p_actor;
  end if;
end $$;

-- ชื่อเล่นที่ฉันตั้งให้คนอื่น (เห็นเฉพาะฉัน) · ค่าว่าง = ลบ
create or replace function public.set_nickname(p_actor uuid, p_user uuid, p_nickname text)
returns void language plpgsql security definer set search_path = public as $$
declare v_name text := regexp_replace(trim(coalesce(p_nickname, '')), '\s+', ' ', 'g');
begin
  perform _require(p_actor);
  if p_user is null or not exists (select 1 from profiles where id = p_user) then raise exception 'ไม่พบผู้ใช้นี้'; end if;
  insert into user_prefs (user_id) values (p_actor) on conflict do nothing;
  if v_name = '' then
    update user_prefs set nicknames = nicknames - p_user::text where user_id = p_actor;
    return;
  end if;
  if char_length(v_name) > 20 then raise exception 'ชื่อเล่นยาวได้ไม่เกิน 20 ตัวอักษร'; end if;
  update user_prefs set nicknames = nicknames || jsonb_build_object(p_user::text, v_name) where user_id = p_actor;
end $$;

/* ================================================================== */
/* โหมด / บล็อก                                                        */
/* ================================================================== */

create or replace function public.set_role(p_actor uuid, p_role text)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform _require(p_actor);
  if p_role is null or p_role not in ('user','ant') then raise exception 'โหมดไม่ถูกต้อง'; end if;
  if p_role = 'ant' and not can_run(p_actor) then raise exception 'รับงานได้เฉพาะคน มจธ.'; end if;
  insert into user_prefs (user_id, role) values (p_actor, p_role)
  on conflict (user_id) do update set role = excluded.role;
end $$;

create or replace function public.set_ant_online(p_actor uuid, p_online boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform _require(p_actor);
  if coalesce(p_online, false) and not can_run(p_actor) then raise exception 'รับงานได้เฉพาะคน มจธ.'; end if;
  insert into user_prefs (user_id, ant_online) values (p_actor, coalesce(p_online, false))
  on conflict (user_id) do update set ant_online = excluded.ant_online;
end $$;

create or replace function public.block_user(p_actor uuid, p_user uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform _require(p_actor);
  if p_user is null or not exists (select 1 from profiles where id = p_user) then raise exception 'ไม่พบผู้ใช้นี้'; end if;
  if p_user = p_actor then raise exception 'บล็อกตัวเองไม่ได้'; end if;
  insert into user_blocks (user_id, blocked_id) values (p_actor, p_user) on conflict do nothing;
end $$;

create or replace function public.unblock_user(p_actor uuid, p_user uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform _require(p_actor);
  delete from user_blocks where user_id = p_actor and blocked_id = p_user;
end $$;

/* ================================================================== */
/* รายงาน (ไม่คัดกรองคำ — ต้องยกคำพูดของผู้กระทำได้ D-023) · แจ้งเตือน   */
/* ================================================================== */

create or replace function public.create_report(
  p_actor uuid, p_target_type text, p_target_id text, p_reason text, p_detail text
) returns text language plpgsql security definer set search_path = public as $$
declare v_id text; v_admin uuid;
begin
  perform _require(p_actor);
  if p_target_type is null or p_target_type not in ('task','user','listing','message','lostfound') then
    raise exception 'สิ่งที่รายงานไม่ถูกต้อง';
  end if;
  if coalesce(trim(p_target_id), '') = '' then raise exception 'สิ่งที่รายงานไม่ถูกต้อง'; end if;
  if p_reason is null or p_reason not in ('unsafe','prohibited_item','academic_dishonesty','harassment','scam','other') then
    raise exception 'เลือกเหตุผล';
  end if;
  if char_length(coalesce(p_detail, '')) > 1000 then raise exception 'รายละเอียดยาวเกิน 1,000 ตัวอักษร'; end if;
  insert into reports (reporter_id, target_type, target_id, reason, detail)
  values (p_actor, p_target_type, trim(p_target_id), p_reason, trim(coalesce(p_detail, '')))
  returning id into v_id;
  for v_admin in select id from profiles where is_admin loop
    perform _notify(v_admin, 'มีรายงานใหม่', p_reason || ' · ' || p_target_type, '/admin/reports', 'system');
  end loop;
  return v_id;
end $$;

create or replace function public.set_report_status(p_actor uuid, p_report text, p_status text)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform _require(p_actor, 'admin');
  if p_status is null or p_status not in ('open','reviewing','closed') then raise exception 'สถานะไม่ถูกต้อง'; end if;
  update reports set status = p_status where id = p_report;
  if not found then raise exception 'ไม่พบรายงานนี้'; end if;
end $$;

create or replace function public.mark_all_notifications_read(p_actor uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform _require(p_actor);
  update notifications set read = true where user_id = p_actor and not read;
end $$;
