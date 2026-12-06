-- Waddle · ลงตารางส่วนที่เหลือบนโปรเจกต์ Supabase จริง (waddle / iscylmzzzhtlroiwfjfe)
-- migration 100–500 และ seed ลงแล้ว · ไฟล์นี้ = 600, 650, 660, 700, 800, 8900, 9000 ตามลำดับ ในทรานแซกชันเดียว
-- วิธีใช้: Supabase Dashboard → SQL Editor → New query → วางทั้งไฟล์ → Run (ถ้ามีหน้าต่างเตือนคำสั่ง drop/delete ให้กดยืนยัน)
-- ล้มกลางทาง = ไม่มีอะไรเปลี่ยน (rollback ทั้งหมด) แล้วส่งข้อความ error มาให้ Claude
begin;

-- ======================== 20261207000600_requests_chat_social ========================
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

do $m$ begin if to_regclass('supabase_migrations.schema_migrations') is not null then insert into supabase_migrations.schema_migrations (version, name) values ('20261207000600', '20261207000600_requests_chat_social') on conflict do nothing; end if; end $m$;

-- ======================== 20261207000650_cart_shops_market ========================
-- Waddle · migration 650: ตะกร้าอาหาร + สั่งอาหาร (checkout) + ร้านของนักศึกษา + ลงขายในตลาด
-- เลียนแบบ lib/data/mock/index.ts (addToCart … checkoutCart, createShop … removeProduct, createListing)
-- ราคา/ชื่อ/ตัวเลือกทุกอย่างคิดจากเมนูในฐานข้อมูล ไม่เชื่อค่าจากหน้าจอ (NFR-06)
-- ทุกฟังก์ชันที่ไม่ขึ้นต้นด้วย _ เรียกผ่าน /api/rpc/<ชื่อ> เท่านั้น (สิทธิ์ตั้งใน migration 9000)

-- รายการในงานอาหารจำว่ามาจากเมนูไหน (ใช้นับยอดขายเมื่อจบงาน) — ไม่มีใน migration 100
alter table public.task_items
  add column if not exists menu_item_id text references public.menu_items(id) on delete set null;

/* ================================================================== */
/* ตัวช่วยภายใน                                                        */
/* ================================================================== */

-- ตะกร้าของผู้ใช้ (สร้างให้ถ้ายังไม่มี) · ล็อกแถวไว้จนจบ transaction
create or replace function public._cart_for_update(p_user uuid)
returns carts language plpgsql security definer set search_path = public as $$
declare c carts;
begin
  insert into carts (user_id, pickup_point_id)
  values (p_user, (select id from pickup_points order by id = 'pp-lecture' desc, id limit 1))
  on conflict (user_id) do nothing;
  select * into c from carts where user_id = p_user for update;
  return c;
end $$;

-- ตรวจตัวเลือกที่ผู้ใช้เลือกกับ option_groups ของเมนู แล้วคืน CartLineOption[] ที่ราคามาจากเมนู
-- p_options: [{groupId, optionId}] · บังคับกลุ่มที่ required และไม่เกิน max ต่อกลุ่ม
create or replace function public._resolve_options(p_item menu_items, p_options jsonb)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  v_sel jsonb := coalesce(p_options, '[]'::jsonb);
  v_group jsonb;
  v_opt jsonb;
  v_count integer;
  v_out jsonb := '[]'::jsonb;
  v_pick jsonb;
begin
  if jsonb_typeof(v_sel) <> 'array' then raise exception 'ตัวเลือกไม่ถูกต้อง'; end if;
  -- ตัวเลือกที่ส่งมาต้องมีอยู่จริงในเมนู
  for v_pick in select * from jsonb_array_elements(v_sel) loop
    if not exists (
      select 1 from jsonb_array_elements(p_item.option_groups) g, jsonb_array_elements(g->'options') o
      where g->>'id' = v_pick->>'groupId' and o->>'id' = v_pick->>'optionId'
    ) then
      raise exception 'ตัวเลือกของ "%" ไม่มีในเมนูแล้ว ลองเลือกใหม่', p_item.name;
    end if;
  end loop;
  for v_group in select * from jsonb_array_elements(p_item.option_groups) loop
    v_count := 0;
    for v_opt in select * from jsonb_array_elements(v_group->'options') loop
      if exists (select 1 from jsonb_array_elements(v_sel) s
                 where s->>'groupId' = v_group->>'id' and s->>'optionId' = v_opt->>'id') then
        v_count := v_count + 1;
        v_out := v_out || jsonb_build_array(jsonb_build_object(
          'groupId', v_group->>'id', 'optionId', v_opt->>'id',
          'name', v_opt->>'name', 'price', coalesce((v_opt->>'price')::integer, 0)));
      end if;
    end loop;
    if coalesce((v_group->>'required')::boolean, false) and v_count = 0 then
      raise exception 'เลือก "%" ก่อน', v_group->>'name';
    end if;
    if v_count > coalesce((v_group->>'max')::integer, 1) then
      raise exception '"%" เลือกได้ไม่เกิน % อย่าง', v_group->>'name', coalesce((v_group->>'max')::integer, 1);
    end if;
  end loop;
  return v_out;
end $$;

-- ผู้ติดตามทั้งหมด (ฐานลูกค้า) = ผู้ติดตามตั้งต้นของข้อมูลตัวอย่าง + คนที่กดติดตามจริง
create or replace function public._followers_count(p_user uuid)
returns integer language sql stable security definer set search_path = public as $$
  select coalesce((select base_followers from storefronts where user_id = p_user), 0)
       + (select count(*)::integer from follows where followee_id = p_user)
$$;

-- บอกผู้ติดตามว่ามีของใหม่ (D-031)
create or replace function public._notify_followers(p_seller uuid, p_title text, p_href text)
returns void language plpgsql security definer set search_path = public as $$
declare v_follower uuid;
begin
  for v_follower in select follower_id from follows where followee_id = p_seller loop
    perform _notify(v_follower, 'ของใหม่จาก ' || _user_name(p_seller), p_title, p_href, 'market');
  end loop;
end $$;

/* ================================================================== */
/* ตะกร้า                                                              */
/* ================================================================== */

-- ใส่ตะกร้า · เปลี่ยนร้าน = ล้างตะกร้าเดิม (คืน replacedStore)
create or replace function public.cart_add(
  p_actor uuid,
  p_store text,
  p_item text,
  p_options jsonb default '[]'::jsonb,
  p_qty integer default 1,
  p_note text default ''
) returns jsonb language plpgsql security definer set search_path = public as $$
declare
  c carts;
  s stores;
  m menu_items;
  v_opts jsonb;
  v_replaced boolean;
  v_lines jsonb;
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
  v_replaced := c.store_id is not null and c.store_id <> s.id and jsonb_array_length(c.lines) > 0;
  v_lines := case when c.store_id is distinct from s.id then '[]'::jsonb else c.lines end;
  if jsonb_array_length(v_lines) >= 30 then raise exception 'ตะกร้าเต็มแล้ว (สูงสุด 30 รายการ)'; end if;
  v_lines := v_lines || jsonb_build_array(jsonb_build_object(
    'lineId', gen_id('cl'),
    'itemId', m.id,
    'name', m.name,
    'art', m.art,
    'basePrice', m.price,
    'options', v_opts,
    'qty', p_qty,
    'note', trim(coalesce(p_note, ''))));
  update carts set
    store_id = s.id,
    lines = v_lines,
    round_id = case when c.store_id is distinct from s.id then null else round_id end
  where user_id = p_actor;
  return jsonb_build_object('replacedStore', v_replaced);
end $$;

-- แก้จำนวน · 0 หรือน้อยกว่า = ลบรายการ · ตะกร้าว่าง = ล้างร้านและรอบ
create or replace function public.cart_update_qty(p_actor uuid, p_line text, p_qty integer)
returns void language plpgsql security definer set search_path = public as $$
declare c carts; v_lines jsonb;
begin
  perform _require(p_actor);
  if p_qty is null or p_qty > 99 then raise exception 'จำนวนต้องอยู่ระหว่าง 1–99'; end if;
  c := _cart_for_update(p_actor);
  if p_qty <= 0 then
    select coalesce(jsonb_agg(l), '[]'::jsonb) into v_lines
    from jsonb_array_elements(c.lines) l where l->>'lineId' is distinct from p_line;
  else
    select coalesce(jsonb_agg(case when l->>'lineId' = p_line then jsonb_set(l, '{qty}', to_jsonb(p_qty)) else l end), '[]'::jsonb)
    into v_lines from jsonb_array_elements(c.lines) l;
  end if;
  update carts set
    lines = v_lines,
    store_id = case when jsonb_array_length(v_lines) = 0 then null else store_id end,
    round_id = case when jsonb_array_length(v_lines) = 0 then null else round_id end
  where user_id = p_actor;
end $$;

create or replace function public.cart_set_pickup(p_actor uuid, p_point text)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform _require(p_actor);
  if not exists (select 1 from pickup_points where id = p_point) then raise exception 'ไม่พบจุดนัดรับที่เลือก'; end if;
  perform _cart_for_update(p_actor);
  update carts set pickup_point_id = p_point where user_id = p_actor;
end $$;

-- เลือกรอบสั่งรวม (null = ไม่ใช้รอบ) · เลือกรอบแล้วจุดรับเปลี่ยนตามรอบ
create or replace function public.cart_set_round(p_actor uuid, p_round text)
returns void language plpgsql security definer set search_path = public as $$
declare c carts; r order_rounds;
begin
  perform _require(p_actor);
  c := _cart_for_update(p_actor);
  if p_round is null then
    update carts set round_id = null where user_id = p_actor;
    return;
  end if;
  select * into r from order_rounds where id = p_round;
  if not found then raise exception 'ไม่พบรอบสั่งรวมนี้'; end if;
  if c.store_id is not null and r.store_id <> c.store_id then raise exception 'รอบนี้เป็นของร้านอื่น'; end if;
  update carts set round_id = r.id, pickup_point_id = coalesce(r.pickup_point_id, pickup_point_id) where user_id = p_actor;
end $$;

create or replace function public.cart_clear(p_actor uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform _require(p_actor);
  perform _cart_for_update(p_actor);
  update carts set store_id = null, lines = '[]'::jsonb, round_id = null where user_id = p_actor;
end $$;

/* ================================================================== */
/* สั่งอาหาร: ตะกร้า → งาน                                              */
/* ================================================================== */
-- ร้านนักศึกษาแบบรับเอง / สั่งรวมรอบ = มีคนรับงานอยู่แล้ว → รอจ่ายทันที · อื่น ๆ = ขึ้นบอร์ดรอมดรับ
create or replace function public.checkout_cart(p_actor uuid, p_note text default null)
returns text language plpgsql security definer set search_path = public as $$
declare
  c carts;
  s stores;
  r order_rounds;
  m menu_items;
  v_line jsonb;
  v_opts jsonb;
  v_need record;
  v_shop_pickup boolean;
  v_pre boolean;
  v_shop_point pickup_points;
  v_point pickup_points;
  v_fee integer;
  v_ant uuid;
  v_id text;
  v_pos integer := 0;
  v_total integer := 0;
  v_price integer;
  v_detail text;
  v_thread text;
  v_summary text;
begin
  perform _require(p_actor, 'request');
  c := _cart_for_update(p_actor);
  select * into s from stores where id = c.store_id;
  if not found or jsonb_array_length(c.lines) = 0 then raise exception 'ตะกร้าว่าง'; end if;
  if s.owner_id = p_actor then raise exception 'สั่งซื้อจากร้านของตัวเองไม่ได้'; end if;
  if char_length(coalesce(p_note, '')) > 400 then raise exception 'หมายเหตุยาวเกิน 400 ตัวอักษร'; end if;

  -- ของต้องพอ (รวมจำนวนของเมนูเดียวกันทุกบรรทัด) แล้วค่อยตัดสต็อก — ล็อกแถวเมนูไว้กันขายเกิน
  for v_need in
    select l->>'itemId' as item_id, sum((l->>'qty')::integer)::integer as qty
    from jsonb_array_elements(c.lines) l group by 1
  loop
    select * into m from menu_items where id = v_need.item_id and store_id = s.id for update;
    if not found then raise exception 'มีเมนูที่ร้านเลิกขายแล้วในตะกร้า ลบออกก่อนสั่ง'; end if;
    if m.sold_out then raise exception '% หมดแล้ว', m.name; end if;
    if m.stock is not null and m.stock < v_need.qty then raise exception '% เหลือ % ชิ้น', m.name, m.stock; end if;
  end loop;
  update menu_items mi set stock = mi.stock - n.qty
  from (select l->>'itemId' as item_id, sum((l->>'qty')::integer)::integer as qty
        from jsonb_array_elements(c.lines) l group by 1) n
  where mi.id = n.item_id and mi.stock is not null;

  v_shop_pickup := s.owner_id is not null and s.delivery = 'pickup';
  select * into v_shop_point from pickup_points where id = s.pickup_point_id;
  select * into v_point from pickup_points where id = c.pickup_point_id;
  if c.round_id is not null and not v_shop_pickup then
    select * into r from order_rounds where id = c.round_id for update;
    if found then
      if r.store_id <> s.id then raise exception 'รอบนี้เป็นของร้านอื่น'; end if;
      if r.depart_at <= now() then raise exception 'รอบนี้ออกเดินทางไปแล้ว เลือกรอบใหม่หรือไม่ใช้รอบ'; end if;
      if r.slots_left <= 0 then raise exception 'รอบนี้เต็มแล้ว'; end if;
      if r.ant_id = p_actor then raise exception 'คุณเป็นคนหิ้วรอบนี้เอง สั่งผ่านรอบนี้ไม่ได้'; end if;
      update order_rounds set slots_left = slots_left - 1 where id = r.id;
    end if;
  end if;

  v_ant := case when v_shop_pickup then s.owner_id when r.id is not null then r.ant_id end;
  v_pre := v_ant is not null;
  v_fee := case when v_shop_pickup then 0 when r.id is not null then r.fee_share else s.fee end;
  if v_pre and is_blocked_between(p_actor, v_ant) then raise exception 'สั่งจากร้านหรือรอบนี้ไม่ได้'; end if;

  insert into tasks (kind, title, status, requester_id, ant_id, store_id, round_id,
                     pickup_label, dropoff_label, dropoff_point_id, fee, note, eta_min, expires_at)
  values ('food', s.name, case when v_pre then 'awaiting_payment' else 'open' end, p_actor, v_ant, s.id, r.id,
          s.name || ' · ' || s.location,
          case when v_shop_pickup then 'รับเองที่ ' || coalesce(v_shop_point.name, 'จุดนัดรับของร้าน')
               else coalesce(v_point.name, 'จุดนัดรับ') end,
          case when v_shop_pickup then v_shop_point.id else v_point.id end,
          v_fee, nullif(trim(coalesce(p_note, '')), ''), s.eta_min,
          case when v_pre then null else now() + make_interval(mins => _wait_minutes('food')) end)
  returning id into v_id;

  -- รายการ: ราคา = ราคาเมนูปัจจุบัน + ตัวเลือก (คิดใหม่จากเมนู ณ ตอนสั่ง)
  for v_line in select * from jsonb_array_elements(c.lines) loop
    v_pos := v_pos + 1;
    select * into m from menu_items where id = v_line->>'itemId';
    v_opts := _resolve_options(m,
      coalesce((select jsonb_agg(jsonb_build_object('groupId', o->>'groupId', 'optionId', o->>'optionId'))
                from jsonb_array_elements(v_line->'options') o), '[]'::jsonb));
    v_price := m.price + coalesce((select sum((o->>'price')::integer) from jsonb_array_elements(v_opts) o), 0);
    select nullif(concat_ws(' · ', nullif(string_agg(o->>'name', ' · '), ''), nullif(trim(coalesce(v_line->>'note', '')), '')), '')
    into v_detail from jsonb_array_elements(v_opts) o;
    insert into task_items (task_id, position, name, qty, price, detail, menu_item_id)
    values (v_id, v_pos, m.name, (v_line->>'qty')::integer, v_price, left(v_detail, 200), m.id);
    v_total := v_total + v_price * (v_line->>'qty')::integer;
  end loop;
  update tasks set items_total = v_total where id = v_id;

  insert into task_private (task_id, contact_phone)
  values (v_id, coalesce((select phone from accounts where user_id = p_actor), ''));
  perform _event(v_id, 'open');

  if v_pre then
    perform _event(v_id, 'awaiting_payment');
    v_thread := _ensure_task_thread(v_id);
    perform _system_message(v_thread, case when v_shop_pickup
      then s.name || ' รับออเดอร์แล้ว · ชำระ (DEMO) แล้วนัดรับที่จุดนัดรับของร้าน'
      else _user_name(v_ant) || ' รับงานแล้ว (สั่งรวมรอบ) · ชำระ (DEMO) เพื่อเริ่มงาน' end);
    select string_agg((l->>'name') || ' × ' || (l->>'qty'), ', ') into v_summary from jsonb_array_elements(c.lines) l;
    if v_shop_pickup then
      perform _notify(v_ant, 'ออเดอร์ใหม่เข้าร้าน', _user_name(p_actor) || ' สั่ง ' || v_summary, '/shop/manage');
    else
      perform _notify(v_ant, 'มีคนสั่งรวมรอบ', _user_name(p_actor) || ' สั่ง ' || v_summary, '/ant/jobs/' || v_id);
    end if;
  end if;

  update carts set store_id = null, lines = '[]'::jsonb, round_id = null where user_id = p_actor;
  return v_id;
end $$;

-- จบงานอาหาร → นับยอดขายของเมนู (ใช้จัด "ขายดีตอนนี้")
create or replace function public._bump_sold_count()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  update menu_items m set sold_count = m.sold_count + i.qty
  from (select menu_item_id, sum(qty)::integer as qty from task_items
        where task_id = new.id and menu_item_id is not null group by 1) i
  where m.id = i.menu_item_id;
  return new;
end $$;

drop trigger if exists tasks_food_sold_count on public.tasks;
create trigger tasks_food_sold_count
  after update of status on public.tasks
  for each row
  when (new.status = 'released' and old.status is distinct from 'released' and new.kind = 'food' and new.store_id is not null)
  execute function public._bump_sold_count();

/* ================================================================== */
/* ร้านของนักศึกษา (FR-31..34)                                         */
/* ================================================================== */
create or replace function public.create_shop(
  p_actor uuid,
  p_name text,
  p_tagline text,
  p_category text,
  p_delivery text,
  p_pickup_point text,
  p_homemade boolean,
  p_preorder boolean,
  p_open_hours text,
  p_allergens text default null
) returns text language plpgsql security definer set search_path = public as $$
declare
  v_name text := trim(coalesce(p_name, ''));
  v_point pickup_points;
  v_id text;
begin
  perform _require(p_actor, 'sell');
  if exists (select 1 from stores where owner_id = p_actor) then raise exception 'บัญชีนี้มีร้านแล้ว'; end if;
  if char_length(v_name) < 3 then raise exception 'ตั้งชื่อร้านอย่างน้อย 3 ตัวอักษร'; end if;
  if char_length(v_name) > 40 then raise exception 'ชื่อร้านยาวเกิน 40 ตัวอักษร'; end if;
  if p_category is null or p_category not in ('rice','noodle','drink','snack','healthy','dessert') then
    raise exception 'เลือกหมวดร้าน';
  end if;
  if p_delivery is null or p_delivery not in ('pickup','runner') then raise exception 'เลือกวิธีส่งของ'; end if;
  if coalesce(p_homemade, false) and coalesce(trim(p_allergens), '') = '' then
    raise exception 'ของกินทำเองต้องระบุส่วนผสมที่อาจแพ้';
  end if;
  select * into v_point from pickup_points where id = p_pickup_point;
  if not found then raise exception 'ไม่พบจุดนัดรับที่เลือก'; end if;
  if char_length(coalesce(p_tagline, '')) > 80 then raise exception 'คำโปรยยาวเกิน 80 ตัวอักษร'; end if;
  if char_length(coalesce(p_allergens, '')) > 200 then raise exception 'ส่วนผสมที่อาจแพ้ยาวเกิน 200 ตัวอักษร'; end if;
  if char_length(coalesce(p_open_hours, '')) > 60 then raise exception 'เวลาเปิดยาวเกิน 60 ตัวอักษร'; end if;

  insert into stores (id, name, category, tagline, location, rating, rating_count, eta_min, fee, distance_m,
                      is_open, open_hours, tone, is_example, owner_id, homemade, preorder, delivery,
                      pickup_point_id, allergens)
  values (gen_id('shop'), v_name, p_category,
          coalesce(nullif(trim(coalesce(p_tagline, '')), ''), 'ร้านใหม่ในมอ'),
          'ร้านนักศึกษา · รับที่' || v_point.name, 5, 0, 10,
          case when p_delivery = 'pickup' then 0 else 10 end, 300,
          true, coalesce(nullif(trim(coalesce(p_open_hours, '')), ''), 'ทุกวัน'), 'grass', false, p_actor,
          coalesce(p_homemade, false), coalesce(p_preorder, false), p_delivery, v_point.id,
          nullif(trim(coalesce(p_allergens, '')), ''))
  returning id into v_id;
  perform _notify(p_actor, 'เปิดร้านแล้ว', v_name || ' พร้อมขาย เพิ่มสินค้าชิ้นแรกได้เลย', '/shop/manage', 'system');
  return v_id;
end $$;

-- p_patch: { isOpen?, tagline?, openHours?, preorder? }
create or replace function public.update_shop(p_actor uuid, p_patch jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare s stores; v_patch jsonb := coalesce(p_patch, '{}'::jsonb);
begin
  perform _require(p_actor);
  select * into s from stores where owner_id = p_actor for update;
  if not found then raise exception 'ยังไม่มีร้าน'; end if;
  if v_patch ? 'tagline' and char_length(coalesce(v_patch->>'tagline', '')) > 80 then raise exception 'คำโปรยยาวเกิน 80 ตัวอักษร'; end if;
  if v_patch ? 'openHours' and char_length(coalesce(v_patch->>'openHours', '')) > 60 then raise exception 'เวลาเปิดยาวเกิน 60 ตัวอักษร'; end if;
  update stores set
    is_open = case when v_patch ? 'isOpen' then coalesce((v_patch->>'isOpen')::boolean, is_open) else is_open end,
    preorder = case when v_patch ? 'preorder' then coalesce((v_patch->>'preorder')::boolean, preorder) else preorder end,
    tagline = case when v_patch ? 'tagline' then coalesce(nullif(trim(coalesce(v_patch->>'tagline', '')), ''), 'ร้านใหม่ในมอ') else tagline end,
    open_hours = case when v_patch ? 'openHours' then coalesce(nullif(trim(coalesce(v_patch->>'openHours', '')), ''), 'ทุกวัน') else open_hours end
  where id = s.id;
end $$;

create or replace function public.add_product(
  p_actor uuid,
  p_name text,
  p_description text,
  p_price integer,
  p_stock integer,
  p_allergens text default null
) returns text language plpgsql security definer set search_path = public as $$
declare
  s stores;
  v_name text := trim(coalesce(p_name, ''));
  v_id text;
begin
  perform _require(p_actor, 'sell');
  select * into s from stores where owner_id = p_actor;
  if not found then raise exception 'เปิดร้านก่อน'; end if;
  if char_length(v_name) < 2 then raise exception 'ใส่ชื่อสินค้า'; end if;
  if char_length(v_name) > 50 then raise exception 'ชื่อสินค้ายาวเกิน 50 ตัวอักษร'; end if;
  if p_price is null or p_price not between 5 and 500 then raise exception 'ราคาต้องอยู่ระหว่าง ฿5–500'; end if;
  if p_stock is not null and p_stock not between 0 and 999 then raise exception 'จำนวนต้องอยู่ระหว่าง 0–999'; end if;
  if char_length(coalesce(p_description, '')) > 200 then raise exception 'รายละเอียดยาวเกิน 200 ตัวอักษร'; end if;
  if s.homemade and coalesce(trim(coalesce(p_allergens, s.allergens)), '') = '' then raise exception 'ระบุส่วนผสมที่อาจแพ้'; end if;
  insert into menu_items (id, store_id, name, description, price, section, art, option_groups, stock, allergens, sold_count)
  values (gen_id('p'), s.id, v_name, trim(coalesce(p_description, '')), p_price, 'สินค้า', s.category, '[]'::jsonb,
          p_stock, coalesce(nullif(trim(coalesce(p_allergens, '')), ''), s.allergens), 0)
  returning id into v_id;
  perform _notify_followers(p_actor, v_name, '/food/' || s.id || '/' || v_id);
  return v_id;
end $$;

-- p_patch: { price?, stock? (null = ไม่จำกัด), name?, description? }
create or replace function public.update_product(p_actor uuid, p_product text, p_patch jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare
  m menu_items;
  v_patch jsonb := coalesce(p_patch, '{}'::jsonb);
  v_name text;
  v_price integer;
  v_stock integer;
begin
  perform _require(p_actor);
  select mi.* into m from menu_items mi join stores s on s.id = mi.store_id
  where mi.id = p_product and s.owner_id = p_actor for update of mi;
  if not found then raise exception 'ไม่พบสินค้า'; end if;
  if v_patch ? 'name' then
    v_name := trim(coalesce(v_patch->>'name', ''));
    if char_length(v_name) < 2 then raise exception 'ใส่ชื่อสินค้า'; end if;
    if char_length(v_name) > 50 then raise exception 'ชื่อสินค้ายาวเกิน 50 ตัวอักษร'; end if;
  end if;
  if v_patch ? 'price' then
    v_price := (v_patch->>'price')::integer;
    if v_price is null or v_price not between 5 and 500 then raise exception 'ราคาต้องอยู่ระหว่าง ฿5–500'; end if;
  end if;
  if v_patch ? 'stock' then
    v_stock := (v_patch->>'stock')::integer;
    if v_stock is not null and v_stock not between 0 and 999 then raise exception 'จำนวนต้องอยู่ระหว่าง 0–999'; end if;
  end if;
  if v_patch ? 'description' and char_length(coalesce(v_patch->>'description', '')) > 200 then
    raise exception 'รายละเอียดยาวเกิน 200 ตัวอักษร';
  end if;
  update menu_items set
    name = case when v_patch ? 'name' then v_name else name end,
    price = case when v_patch ? 'price' then v_price else price end,
    stock = case when v_patch ? 'stock' then v_stock else stock end,
    description = case when v_patch ? 'description' then trim(coalesce(v_patch->>'description', '')) else description end
  where id = m.id;
end $$;

create or replace function public.remove_product(p_actor uuid, p_product text)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform _require(p_actor);
  delete from menu_items mi using stores s
  where mi.id = p_product and s.id = mi.store_id and s.owner_id = p_actor;
end $$;

/* ================================================================== */
/* ลงขายในตลาด                                                         */
/* ================================================================== */
-- mock ใช้สิทธิ์ "request" (ผู้ใช้ที่ยืนยันแล้ว) ไม่ใช่ "sell" — คงไว้ตาม mock
create or replace function public.create_listing(
  p_actor uuid,
  p_title text,
  p_price integer,
  p_condition text,
  p_category text,
  p_description text,
  p_pickup_point text
) returns text language plpgsql security definer set search_path = public as $$
declare
  v_title text := trim(coalesce(p_title, ''));
  v_id text;
  v_fans integer;
begin
  perform _require(p_actor, 'sell');  -- คนขาย = คน มจธ. ที่ยืนยันบัตรแล้วเท่านั้น (CONTINUE.md ข้อ 4)
  if char_length(v_title) < 2 then raise exception 'ใส่ชื่อสินค้า'; end if;
  if char_length(v_title) > 80 then raise exception 'ชื่อสินค้ายาวเกิน 80 ตัวอักษร'; end if;
  if p_price is null or p_price not between 5 and 50000 then raise exception 'ราคาต้องอยู่ระหว่าง ฿5–50,000'; end if;
  if p_condition is null or p_condition not in ('new','like_new','good','fair') then raise exception 'เลือกสภาพสินค้า'; end if;
  if p_category is null or p_category not in ('food','snack','drink','dorm','sticker','stationery','craft','book','electronics','fashion','sport','other') then
    raise exception 'เลือกหมวดสินค้า';
  end if;
  if char_length(coalesce(p_description, '')) > 600 then raise exception 'รายละเอียดยาวเกิน 600 ตัวอักษร'; end if;
  if not exists (select 1 from pickup_points where id = p_pickup_point) then raise exception 'ไม่พบจุดนัดรับที่เลือก'; end if;
  insert into listings (seller_id, title, price, condition, category, description, pickup_point_id, tone, status, sold_count, is_example)
  values (p_actor, v_title, p_price, p_condition, p_category, trim(coalesce(p_description, '')), p_pickup_point,
          'orange', 'available', 0, false)
  returning id into v_id;
  v_fans := _followers_count(p_actor);
  if v_fans > 0 then
    perform _notify(p_actor, 'แจ้งผู้ติดตามแล้ว', 'บอกผู้ติดตาม ' || v_fans || ' คนว่าคุณลง "' || v_title || '"',
      '/users/' || p_actor, 'market');
  end if;
  perform _notify_followers(p_actor, v_title, '/market/' || v_id);
  return v_id;
end $$;

do $m$ begin if to_regclass('supabase_migrations.schema_migrations') is not null then insert into supabase_migrations.schema_migrations (version, name) values ('20261207000650', '20261207000650_cart_shops_market') on conflict do nothing; end if; end $m$;

-- ======================== 20261207000660_social_demo ========================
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

do $m$ begin if to_regclass('supabase_migrations.schema_migrations') is not null then insert into supabase_migrations.schema_migrations (version, name) values ('20261207000660', '20261207000660_social_demo') on conflict do nothing; end if; end $m$;

-- ======================== 20261207000700_storage_verification ========================
-- Waddle · migration 7: ไฟล์อัปโหลด (Supabase Storage) + ยืนยันตัวตนฝั่งเซิร์ฟเวอร์ (FR-26, FR-27, FR-30, NFR-05)
-- path ในแต่ละ bucket (docs/BACKEND.md §8): avatars/<userId>/… · banners/<userId>/… · id-docs/<userId>/…
--                                          handoff/<taskId>/… · voice/<threadId>/…
-- ชื่อไฟล์ใน storage.objects ไม่มีชื่อ bucket นำหน้า → (storage.foldername(name))[1] = โฟลเดอร์แรก

/* ================================================================== */
/* 1. Buckets                                                          */
/* ================================================================== */
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('avatars', 'avatars', true,  2 * 1024 * 1024, array['image/jpeg','image/png','image/webp']),
  ('banners', 'banners', true,  5 * 1024 * 1024, array['image/jpeg','image/png','image/webp']),
  ('handoff', 'handoff', false, 5 * 1024 * 1024, array['image/jpeg','image/png','image/webp']),
  ('voice',   'voice',   false, 1 * 1024 * 1024, array['audio/webm','audio/ogg','audio/mp4','audio/mpeg']),
  ('id-docs', 'id-docs', false, 5 * 1024 * 1024, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;

/* ================================================================== */
/* 2. สิทธิ์ไฟล์ (RLS บน storage.objects)                               */
/*    อัปโหลดต้องมี INSERT · อัปโหลดทับ (upsert) ต้องมี SELECT + UPDATE   */
/*    bucket public ดาวน์โหลดผ่าน public URL ได้โดยไม่ผ่าน policy        */
/*    server ลบไฟล์ด้วย service role (ข้าม RLS) → ไม่มี policy ลบ id-docs  */
/* ================================================================== */
drop policy if exists waddle_profile_images_select on storage.objects;
drop policy if exists waddle_profile_images_insert on storage.objects;
drop policy if exists waddle_profile_images_update on storage.objects;
drop policy if exists waddle_profile_images_delete on storage.objects;
drop policy if exists waddle_id_docs_insert on storage.objects;
drop policy if exists waddle_id_docs_select on storage.objects;
drop policy if exists waddle_handoff_insert on storage.objects;
drop policy if exists waddle_handoff_select on storage.objects;
drop policy if exists waddle_voice_insert on storage.objects;
drop policy if exists waddle_voice_select on storage.objects;

-- รูปโปรไฟล์และแบนเนอร์: จัดการได้เฉพาะในโฟลเดอร์ของตัวเอง
create policy waddle_profile_images_select on storage.objects for select to authenticated
  using (bucket_id in ('avatars','banners') and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy waddle_profile_images_insert on storage.objects for insert to authenticated
  with check (bucket_id in ('avatars','banners') and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy waddle_profile_images_update on storage.objects for update to authenticated
  using (bucket_id in ('avatars','banners') and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id in ('avatars','banners') and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy waddle_profile_images_delete on storage.objects for delete to authenticated
  using (bucket_id in ('avatars','banners') and (storage.foldername(name))[1] = (select auth.uid())::text);

-- เอกสารยืนยันตัวตน: อัปได้เฉพาะโฟลเดอร์ตัวเอง · เห็นเฉพาะเจ้าของและแอดมิน · ผู้ใช้ลบเองไม่ได้ (ระบบลบหลังตรวจ)
create policy waddle_id_docs_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'id-docs' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy waddle_id_docs_select on storage.objects for select to authenticated
  using (bucket_id = 'id-docs'
    and ((storage.foldername(name))[1] = (select auth.uid())::text or public.is_admin((select auth.uid()))));

-- รูปตอนส่งของ: อัปได้เฉพาะมดของงานนั้นตอนกำลังทำ · เห็นได้เฉพาะผู้ฝาก มด แอดมิน
create policy waddle_handoff_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'handoff' and exists (
    select 1 from public.tasks t
    where t.id = (storage.foldername(name))[1]
      and t.ant_id = (select auth.uid())
      and t.status = 'in_progress'));
create policy waddle_handoff_select on storage.objects for select to authenticated
  using (bucket_id = 'handoff' and exists (
    select 1 from public.tasks t
    where t.id = (storage.foldername(name))[1]
      and (t.requester_id = (select auth.uid()) or t.ant_id = (select auth.uid()) or public.is_admin((select auth.uid())))));

-- ข้อความเสียง: สมาชิกห้องแชทเท่านั้น
create policy waddle_voice_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'voice' and public.is_thread_member((storage.foldername(name))[1]));
create policy waddle_voice_select on storage.objects for select to authenticated
  using (bucket_id = 'voice' and public.is_thread_member((storage.foldername(name))[1]));

/* ================================================================== */
/* 3. ตัวช่วยตรวจเอกสาร                                                */
/* ================================================================== */

-- เลขบัตรประชาชนไทย 13 หลัก หลักสุดท้ายเป็น check digit — ตรงกับ isThaiIdValid ใน lib/identity.ts
create or replace function public._thai_id_valid(p_id text)
returns boolean language plpgsql immutable as $$
declare
  d text := regexp_replace(coalesce(p_id, ''), '[^0-9]', '', 'g');
  s integer := 0;
begin
  if char_length(d) <> 13 then return false; end if;
  for i in 1..12 loop
    s := s + substr(d, i, 1)::integer * (14 - i);
  end loop;
  return (11 - s % 11) % 10 = substr(d, 13, 1)::integer;
end $$;

-- รับ path ไฟล์ใน bucket id-docs ทั้งแบบ "<uid>/x.jpg" และ "id-docs/<uid>/x.jpg"
-- ต้องอยู่ในโฟลเดอร์ของผู้ใช้และอัปโหลดไว้จริงแล้ว · คืนชื่อไฟล์แบบไม่มีชื่อ bucket
create or replace function public._own_id_doc(p_actor uuid, p_path text, p_missing text)
returns text language plpgsql stable security definer set search_path = public as $$
declare v text := trim(coalesce(p_path, ''));
begin
  if v = '' then raise exception '%', p_missing; end if;
  if v like 'id-docs/%' then v := substr(v, 9); end if;
  if v like '/%' or position('..' in v) > 0 or split_part(v, '/', 1) <> p_actor::text or split_part(v, '/', 2) = '' then
    raise exception 'ไฟล์เอกสารไม่ถูกต้อง อัปโหลดใหม่อีกครั้ง';
  end if;
  if not exists (select 1 from storage.objects o where o.bucket_id = 'id-docs' and o.name = v) then
    raise exception 'ไม่พบไฟล์เอกสาร อัปโหลดใหม่อีกครั้ง';
  end if;
  return v;
end $$;

-- ตรวจคำขอหนึ่งรายการ (ใช้ร่วมระหว่างแอดมินกับปุ่ม DEMO) · คืนรายการไฟล์ที่ต้องลบ (FR-30)
create or replace function public._apply_verification(p_request text, p_approve boolean, p_reviewer uuid, p_reason text)
returns text[] language plpgsql security definer set search_path = public as $$
declare
  v verification_requests;
  v_status text := case when p_approve then 'approved' else 'rejected' end;
begin
  select * into v from verification_requests where id = p_request for update;
  if not found then raise exception 'ไม่พบคำขอยืนยันตัวตน'; end if;
  if v.status <> 'pending' then raise exception 'คำขอนี้ตรวจไปแล้ว'; end if;

  -- เก็บแค่ผล ผู้ตรวจ วันที่ — ลบรายการไฟล์ออกจากแถว
  update verification_requests
    set status = v_status, reviewed_by = p_reviewer, reviewed_at = now(),
        reason = nullif(trim(coalesce(p_reason, '')), ''), doc_paths = '{}'
  where id = v.id;

  if v.kind = 'student_card' then
    update accounts set student_card = v_status, updated_at = now() where user_id = v.user_id;
  else
    update accounts set id_card = v_status, updated_at = now() where user_id = v.user_id;
  end if;

  -- ผ่านขั้นสุดท้ายแล้ว = verified (คน มจธ.: อีเมล + บัตรนักศึกษา · คนนอก: บัตรประชาชน)
  update profiles p set verified = coalesce((
    select case when a.type = 'kmutt' then a.email_verified and a.student_card = 'approved'
                else a.id_card = 'approved' end
    from accounts a where a.user_id = p.id), false)
  where p.id = v.user_id;

  if p_approve then
    perform _notify(v.user_id, 'ยืนยันตัวตนสำเร็จ', 'เอกสารผ่านการตรวจแล้ว ใช้งานได้เต็มที่', '/profile', 'system');
  else
    perform _notify(v.user_id, 'เอกสารยืนยันตัวตนไม่ผ่าน',
      coalesce(nullif(trim(coalesce(p_reason, '')), '') || ' — ', '') || 'ส่งเอกสารใหม่ได้ที่หน้ายืนยันตัวตน', '/verify', 'system');
  end if;
  return v.doc_paths;
end $$;

create or replace function public._notify_admins_verification(p_user uuid, p_kind text)
returns void language plpgsql security definer set search_path = public as $$
declare v_admin uuid;
begin
  for v_admin in select id from profiles where is_admin loop
    perform _notify(v_admin, 'มีเอกสารรอตรวจ',
      _user_name(p_user) || ' ส่ง' || case when p_kind = 'student_card' then 'บัตรนักศึกษา' else 'บัตรประชาชน' end,
      '/admin/users', 'system');
  end loop;
end $$;

/* ================================================================== */
/* 4. ฟังก์ชันที่เรียกผ่าน /api/rpc                                     */
/* ================================================================== */

-- คน มจธ. ขั้นที่ 2: รหัสนักศึกษา 11 หลัก + รูปบัตร (FR-26)
create or replace function public.submit_student_card(p_actor uuid, p_student_id text, p_doc_path text)
returns text language plpgsql security definer set search_path = public as $$
declare
  a accounts;
  v_sid text := trim(coalesce(p_student_id, ''));
  v_path text;
  v_id text;
begin
  perform _require(p_actor);
  select * into a from accounts where user_id = p_actor for update;
  if not found or a.type <> 'kmutt' or not a.email_verified then raise exception 'ยืนยันอีเมล มจธ. ก่อน'; end if;
  if a.student_card = 'approved' then raise exception 'บัตรนักศึกษาผ่านการตรวจแล้ว'; end if;
  if a.student_card = 'pending' then raise exception 'บัตรนักศึกษารอตรวจอยู่ รอแอดมินสักครู่'; end if;
  if v_sid !~ '^[0-9]{11}$' then raise exception 'รหัสนักศึกษาต้องเป็นตัวเลข 11 หลัก'; end if;
  if exists (select 1 from accounts where student_id = v_sid and user_id <> p_actor and student_card = 'approved') then
    raise exception 'รหัสนักศึกษานี้ใช้ยืนยันบัญชีอื่นไปแล้ว';
  end if;
  v_path := _own_id_doc(p_actor, p_doc_path, 'แนบรูปบัตรนักศึกษา');

  insert into verification_requests (user_id, kind, student_id, doc_paths)
  values (p_actor, 'student_card', v_sid, array[v_path])
  returning id into v_id;
  update accounts set student_id = v_sid, student_card = 'pending', updated_at = now() where user_id = p_actor;
  perform _notify_admins_verification(p_actor, 'student_card');
  return v_id;
end $$;

-- คนนอก: เลขบัตรประชาชน 13 หลัก + รูปบัตร + เซลฟี่คู่บัตร + ยินยอม (FR-27)
-- เก็บเลขบัตรแค่ 4 หลักท้าย (NFR-05)
create or replace function public.submit_id_card(p_actor uuid, p_id_number text, p_card_path text, p_selfie_path text, p_consent boolean)
returns text language plpgsql security definer set search_path = public as $$
declare
  a accounts;
  v_digits text := regexp_replace(coalesce(p_id_number, ''), '[^0-9]', '', 'g');
  v_card text;
  v_selfie text;
  v_id text;
begin
  perform _require(p_actor);
  select * into a from accounts where user_id = p_actor for update;
  if not found then raise exception 'กรุณาเข้าสู่ระบบก่อน'; end if;
  if a.type = 'kmutt' then raise exception 'บัญชี มจธ. ยืนยันตัวตนด้วยบัตรนักศึกษา'; end if;
  if a.id_card = 'approved' then raise exception 'บัตรประชาชนผ่านการตรวจแล้ว'; end if;
  if a.id_card = 'pending' then raise exception 'บัตรประชาชนรอตรวจอยู่ รอแอดมินสักครู่'; end if;
  if not coalesce(p_consent, false) then raise exception 'ต้องยินยอมให้ตรวจข้อมูลบัตรก่อน'; end if;
  if not _thai_id_valid(v_digits) then raise exception 'เลขบัตรประชาชนไม่ถูกต้อง'; end if;
  if coalesce(trim(p_card_path), '') = '' or coalesce(trim(p_selfie_path), '') = '' then
    raise exception 'แนบรูปบัตรและรูปถ่ายคู่บัตร';
  end if;
  v_card := _own_id_doc(p_actor, p_card_path, 'แนบรูปบัตรและรูปถ่ายคู่บัตร');
  v_selfie := _own_id_doc(p_actor, p_selfie_path, 'แนบรูปบัตรและรูปถ่ายคู่บัตร');
  if v_card = v_selfie then raise exception 'แนบรูปบัตรและรูปถ่ายคู่บัตรแยกกัน'; end if;

  insert into verification_requests (user_id, kind, id_last4, doc_paths)
  values (p_actor, 'id_card', right(v_digits, 4), array[v_card, v_selfie])
  returning id into v_id;
  update accounts set id_card = 'pending', consent_at = now(), updated_at = now() where user_id = p_actor;
  perform _notify_admins_verification(p_actor, 'id_card');
  return v_id;
end $$;

-- แอดมินอนุมัติ/ปฏิเสธ (ปฏิเสธต้องมีเหตุผล) → คืน {docPaths} ให้ server ลบไฟล์ใน bucket id-docs
create or replace function public.review_verification(p_actor uuid, p_request text, p_approve boolean, p_reason text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_paths text[];
begin
  perform _require(p_actor, 'admin');
  if p_approve is null then raise exception 'เลือกผลการตรวจ'; end if;
  if not p_approve and coalesce(trim(p_reason), '') = '' then raise exception 'ระบุเหตุผลที่ไม่ผ่าน'; end if;
  if char_length(coalesce(p_reason, '')) > 300 then raise exception 'เหตุผลยาวเกิน 300 ตัวอักษร'; end if;
  v_paths := _apply_verification(p_request, p_approve, p_actor, p_reason);
  return jsonb_build_object('docPaths', to_jsonb(coalesce(v_paths, '{}'::text[])));
end $$;

-- DEMO: อนุมัติเอกสารที่รอตรวจของตัวเองแทนแอดมิน (เปิดเฉพาะเมื่อ ALLOW_DEMO_RPC=true)
create or replace function public.demo_approve_verification(p_actor uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_req text;
  v_paths text[] := '{}';
  v_changed boolean := false;
begin
  perform _require(p_actor);
  for v_req in
    select id from verification_requests where user_id = p_actor and status = 'pending' order by submitted_at
  loop
    v_paths := v_paths || _apply_verification(v_req, true, null, 'DEMO: อนุมัติแทนแอดมิน');
    v_changed := true;
  end loop;

  -- บัญชีที่สถานะรอตรวจแต่ไม่มีแถวคำขอ (เช่น ข้อมูลตัวอย่าง)
  update accounts set
    student_card = case when student_card = 'pending' then 'approved' else student_card end,
    id_card = case when id_card = 'pending' then 'approved' else id_card end,
    updated_at = now()
  where user_id = p_actor and (student_card = 'pending' or id_card = 'pending');
  if found then
    v_changed := true;
    update profiles p set verified = coalesce((
      select case when a.type = 'kmutt' then a.email_verified and a.student_card = 'approved'
                  else a.id_card = 'approved' end
      from accounts a where a.user_id = p.id), false)
    where p.id = p_actor;
    if not exists (select 1 from notifications where user_id = p_actor and title = 'ยืนยันตัวตนสำเร็จ' and at > now() - interval '5 seconds') then
      perform _notify(p_actor, 'ยืนยันตัวตนสำเร็จ', 'เอกสารผ่านการตรวจแล้ว ใช้งานได้เต็มที่', '/profile', 'system');
    end if;
  end if;
  return jsonb_build_object('docPaths', to_jsonb(v_paths), 'changed', v_changed);
end $$;

do $m$ begin if to_regclass('supabase_migrations.schema_migrations') is not null then insert into supabase_migrations.schema_migrations (version, name) values ('20261207000700', '20261207000700_storage_verification') on conflict do nothing; end if; end $m$;

-- ======================== 20261207000800_cron_realtime ========================
-- Waddle · migration 8: ปิดงานหมดเวลาทุกนาที (pg_cron, D-022) + Realtime
-- ฐานข้อมูลทดสอบในเครื่องไม่มี pg_cron → ข้ามส่วนนั้นไป migration ยังผ่าน

/* ---------- pg_cron: เรียก _sweep_expired() ทุก 1 นาที ---------- */
-- วิธีติดตั้งตามคู่มือ Supabase Cron: create extension pg_cron with schema pg_catalog
do $$
begin
  if not exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    raise notice 'pg_cron ไม่มีในฐานข้อมูลนี้ — ข้ามการตั้งงานปิดงานหมดเวลา';
    return;
  end if;
  create extension if not exists pg_cron with schema pg_catalog;
  grant usage on schema cron to postgres;
  grant all privileges on all tables in schema cron to postgres;
  -- ลบงานชื่อเดิมก่อน (รันซ้ำได้)
  perform cron.unschedule(jobid) from cron.job where jobname = 'waddle-sweep-expired';
  perform cron.schedule('waddle-sweep-expired', '* * * * *', 'select public._sweep_expired()');
end $$;

/* ---------- Realtime: เพิ่มตารางเข้า publication supabase_realtime ---------- */
-- หน้าจอฟังการเปลี่ยนแปลงแล้วดึงข้อมูลใหม่ผ่านวิว (ไม่ใช้ค่า old ของแถว)
-- จึงไม่ต้องตั้ง replica identity full: Realtime ส่ง INSERT/UPDATE ตาม RLS ของคนที่ฟังอยู่แล้ว
-- (ข้อจำกัดของ Supabase: DELETE ไม่ผ่าน RLS และส่งมาแค่ primary key)
do $$
declare t text;
begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    create publication supabase_realtime;
  end if;
  foreach t in array array['messages','chat_threads','tasks','notifications','offers'] loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

do $m$ begin if to_regclass('supabase_migrations.schema_migrations') is not null then insert into supabase_migrations.schema_migrations (version, name) values ('20261207000800', '20261207000800_cron_realtime') on conflict do nothing; end if; end $m$;

-- ======================== 20261207008900_advisor_fixes ========================
-- Waddle · migration 8900: แก้ตามผล Supabase advisors (security + performance) บนโปรเจกต์จริง
-- ต้องรันหลัง 800 และก่อน 9000 (9000 คุมสิทธิ์ฟังก์ชันทั้งหมด ต้องอยู่ท้ายสุดเสมอ)
-- ไม่มีคำสั่ง drop/delete ใด ๆ — ใช้ alter/revoke/create index if not exists ทั้งไฟล์ รันซ้ำได้

/* ---------- 1. สิทธิ์ของวิว + default privileges ---------- */
-- โปรเจกต์จริงยังมี default privileges ของ role postgres ที่ให้ anon/authenticated ได้ทุกสิทธิ์
-- กับตาราง/วิว/sequence ใหม่ใน public → วิวที่สร้างหลัง revoke ใน 400 ได้ INSERT/UPDATE/DELETE/TRUNCATE ติดมาด้วย
revoke all on public.task_view, public.thread_view, public.user_summary_view from anon, authenticated;
grant select on public.task_view, public.thread_view to authenticated;
grant select on public.user_summary_view to anon, authenticated;

-- ปิดต้นเหตุ: ตาราง/วิว/sequence/ฟังก์ชันที่สร้างใหม่ใน public จะไม่ได้สิทธิ์อัตโนมัติอีก (ต้อง grant เองตามหลักใน 400/9000)
alter default privileges for role postgres in schema public revoke all on tables from anon, authenticated;
alter default privileges for role postgres in schema public revoke all on sequences from anon, authenticated;
alter default privileges for role postgres in schema public revoke execute on functions from public, anon, authenticated;

/* ---------- 2. function_search_path_mutable ---------- */
-- ฟังก์ชันคำนวณล้วน ไม่แตะตาราง → ใช้ search_path ว่างได้ (pg_catalog ถูกค้นเสมอ)
alter function public._wait_minutes(text) set search_path = '';
alter function public._urgency_minutes(text) set search_path = '';
alter function public._pricing(text) set search_path = '';
alter function public._is_kmutt_email(text) set search_path = '';
alter function public._wait_text(integer) set search_path = '';

/* ---------- 3. auth_rls_initplan: เรียก auth.uid() ครั้งเดียวต่อคิวรี ไม่ใช่ทุกแถว ---------- */
-- เงื่อนไขเหมือนใน 400 ทุกตัว แค่ห่อ auth.uid() ด้วย (select ...)
alter policy own_or_admin on public.accounts
  using (user_id = (select auth.uid()) or public.is_admin((select auth.uid())));
alter policy own_or_admin on public.verification_requests
  using (user_id = (select auth.uid()) or public.is_admin((select auth.uid())));
alter policy own on public.user_prefs using (user_id = (select auth.uid()));
alter policy own on public.user_blocks using (user_id = (select auth.uid()));
alter policy own on public.wallet_entries using (user_id = (select auth.uid()));
alter policy own on public.notifications using (user_id = (select auth.uid()));
alter policy own on public.carts using (user_id = (select auth.uid()));
alter policy own_or_admin on public.reports
  using (reporter_id = (select auth.uid()) or public.is_admin((select auth.uid())));
alter policy admin_only on public.moderation_log using (public.is_admin((select auth.uid())));

alter policy task_visible on public.tasks using (
  requester_id = (select auth.uid())
  or ant_id = (select auth.uid())
  or status = 'open'
  or public.is_admin((select auth.uid()))
  or exists (select 1 from public.stores s where s.id = tasks.store_id and s.owner_id = (select auth.uid()))
);

alter policy contact_after_payment on public.task_private using (
  exists (
    select 1 from public.tasks t
    where t.id = task_private.task_id
      and (t.requester_id = (select auth.uid())
        or public.is_admin((select auth.uid()))
        or (t.ant_id = (select auth.uid()) and t.status in ('paid','in_progress','delivered','disputed')))
  )
);

alter policy request_visible on public.service_requests using (
  requester_id = (select auth.uid())
  or status = 'open'
  or public.is_admin((select auth.uid()))
  or public.has_offer_on(id)
);

alter policy offer_visible on public.offers using (
  ant_id = (select auth.uid())
  or public.is_admin((select auth.uid()))
  or public.owns_request(request_id)
);

/* ---------- 4. unindexed_foreign_keys: index ครอบทุก FK ที่ยังไม่มี ---------- */
create index if not exists activities_host_id_idx on public.activities (host_id);
create index if not exists activity_participants_user_id_idx on public.activity_participants (user_id);
create index if not exists carts_pickup_point_id_idx on public.carts (pickup_point_id);
create index if not exists carts_round_id_idx on public.carts (round_id);
create index if not exists carts_store_id_idx on public.carts (store_id);
create index if not exists chat_threads_listing_id_idx on public.chat_threads (listing_id);
create index if not exists chat_threads_lost_found_id_idx on public.chat_threads (lost_found_id);
create index if not exists chat_threads_request_id_idx on public.chat_threads (request_id);
create index if not exists chat_threads_task_id_idx on public.chat_threads (task_id);
create index if not exists disputes_opened_by_idx on public.disputes (opened_by);
create index if not exists disputes_resolved_by_idx on public.disputes (resolved_by);
create index if not exists listings_pickup_point_id_idx on public.listings (pickup_point_id);
create index if not exists lost_found_poster_id_idx on public.lost_found (poster_id);
create index if not exists messages_offer_id_idx on public.messages (offer_id);
create index if not exists messages_sender_id_idx on public.messages (sender_id);
create index if not exists moderation_log_user_id_idx on public.moderation_log (user_id);
create index if not exists offers_ant_id_idx on public.offers (ant_id);
create index if not exists offers_thread_id_idx on public.offers (thread_id);
create index if not exists order_rounds_ant_id_idx on public.order_rounds (ant_id);
create index if not exists order_rounds_pickup_point_id_idx on public.order_rounds (pickup_point_id);
create index if not exists order_rounds_store_id_idx on public.order_rounds (store_id);
create index if not exists profile_reviews_from_id_idx on public.profile_reviews (from_id);
create index if not exists reports_reporter_id_idx on public.reports (reporter_id);
create index if not exists reviews_from_id_idx on public.reviews (from_id);
create index if not exists runner_changes_ant_id_idx on public.runner_changes (ant_id);
create index if not exists runner_changes_task_id_idx on public.runner_changes (task_id);
create index if not exists service_requests_accepted_offer_id_idx on public.service_requests (accepted_offer_id);
create index if not exists service_requests_place_point_id_idx on public.service_requests (place_point_id);
create index if not exists service_requests_task_id_idx on public.service_requests (task_id);
create index if not exists stores_pickup_point_id_idx on public.stores (pickup_point_id);
create index if not exists tasks_dropoff_point_id_idx on public.tasks (dropoff_point_id);
create index if not exists tasks_listing_id_idx on public.tasks (listing_id);
create index if not exists tasks_offer_id_idx on public.tasks (offer_id);
create index if not exists tasks_pickup_point_id_idx on public.tasks (pickup_point_id);
create index if not exists tasks_request_id_idx on public.tasks (request_id);
create index if not exists tasks_round_id_idx on public.tasks (round_id);
create index if not exists tasks_store_id_idx on public.tasks (store_id);
create index if not exists tasks_thread_id_idx on public.tasks (thread_id);
create index if not exists user_blocks_blocked_id_idx on public.user_blocks (blocked_id);
create index if not exists verification_requests_reviewed_by_idx on public.verification_requests (reviewed_by);

do $m$ begin if to_regclass('supabase_migrations.schema_migrations') is not null then insert into supabase_migrations.schema_migrations (version, name) values ('20261207008900', '20261207008900_advisor_fixes') on conflict do nothing; end if; end $m$;

-- ======================== 20261207009000_function_grants ========================
-- Waddle · migration สุดท้าย: สิทธิ์เรียกฟังก์ชัน (รันหลังทุกไฟล์ที่สร้างฟังก์ชัน — เพิ่มไฟล์ใหม่ให้เลขน้อยกว่านี้)
-- 1) ไม่มีใครเรียกฟังก์ชันใน public ได้เลย ยกเว้น service_role (= /api/rpc ฝั่งเซิร์ฟเวอร์)
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on all functions in schema public to service_role;

-- 2) ตัวช่วยที่ RLS และวิวต้องใช้ ต้องเรียกได้ในสิทธิ์ของคนที่อ่าน
grant execute on function
  public.can_request(uuid), public.can_run(uuid), public.can_sell(uuid), public.is_admin(uuid),
  public.is_thread_member(text), public.is_blocked_between(uuid, uuid),
  public.has_offer_on(text), public.owns_request(text)
to anon, authenticated;

do $m$ begin if to_regclass('supabase_migrations.schema_migrations') is not null then insert into supabase_migrations.schema_migrations (version, name) values ('20261207009000', '20261207009000_function_grants') on conflict do nothing; end if; end $m$;

commit;
select 'Waddle: ลงตารางครบแล้ว' as result;
